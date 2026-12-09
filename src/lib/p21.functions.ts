import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { denyLegacyBranchAccess } from "@/lib/branch-guard";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { assertAdmin, runJob, bucketFor, applyE2GSnapshot, applyPricerSync, isTransientBackendError, sanitizeBridgeSql } from "./p21.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { assertP21OrderSubmitEnabled } from "./p21-order-submit";

const EnqueueSchema = z.object({
  kind: z.string().min(1).max(64),
  payload: z.record(z.string(), z.any()).optional(),
  timeoutMs: z.number().int().min(1000).max(120000).optional(),
});

export const enqueueP21Job = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => EnqueueSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.kind.trim().toLowerCase() === "order.submit") assertP21OrderSubmitEnabled();
    return runJob(data.kind, data.payload, data.timeoutMs);
  });

export const getBridgeStatus = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    try {
      await assertAdmin(context.supabase, context.userId);
      const { data: agents, error: agentsError } = await supabaseAdmin
        .from("p21_bridge_agents")
        .select("*")
        .order("last_seen_at", { ascending: false });
      if (agentsError) throw agentsError;

      const { data: recent, error: recentError } = await supabaseAdmin
        .from("p21_bridge_jobs")
        // NOTE: payload/result are intentionally excluded — bridge job results can be
        // multi-MB (e.g. pricer.sync returns ~14k rows), and pulling 50 of them into the
        // Worker blows the memory limit and 502s this endpoint.
        .select("id, kind, status, created_at, claimed_at, completed_at, error")
        .order("created_at", { ascending: false })
        .limit(50);
      if (recentError) throw recentError;

      const counts = { pending: 0, claimed: 0, done: 0, error: 0 };
      for (const j of recent ?? []) {
        if (j.status in counts) (counts as any)[j.status]++;
      }

      const [{ count: pendingCount, error: pendingError }, { count: failedCount, error: failedError }] = await Promise.all([
        supabaseAdmin.from("p21_bridge_jobs").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabaseAdmin.from("p21_bridge_jobs").select("id", { count: "exact", head: true }).eq("status", "error"),
      ]);
      if (pendingError) throw pendingError;
      if (failedError) throw failedError;

      return {
        agents: agents ?? [],
        pendingCount: pendingCount ?? 0,
        failedCount: failedCount ?? 0,
        recent: recent ?? [],
        counts,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : (error as any)?.message ?? String(error);
      if (!isTransientBackendError(message)) throw error;
      console.warn("getBridgeStatus transient backend error; returning safe fallback", {
        message: message.slice(0, 300),
      });
      return {
        agents: [],
        pendingCount: 0,
        failedCount: 0,
        recent: [],
        counts: { pending: 0, claimed: 0, done: 0, error: 0 },
        transientError: message.slice(0, 300),
      };
    }
  });

// Fetch payload/result for a single job on demand. Kept out of getBridgeStatus
// because these blobs can be multiple MB each.
export const getBridgeJobDetail = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: job, error } = await supabaseAdmin
      .from("p21_bridge_jobs")
      .select("id, kind, status, error, payload, result")
      .eq("id", data.jobId)
      .single();
    if (error || !job) throw new Error(error?.message ?? "Job not found");

    const MAX = 200_000; // ~200KB of JSON per blob is plenty for inspection
    const clamp = (v: unknown) => {
      if (v == null) return v;
      const text = JSON.stringify(v);
      if (text.length <= MAX) return v;
      return {
        truncated: true,
        bytes: text.length,
        note: `Output too large to display (${text.length.toLocaleString()} chars). Showing first ${MAX.toLocaleString()} chars.`,
        preview: text.slice(0, MAX),
      };
    };

    return { ...job, payload: clamp(job.payload), result: clamp(job.result) };
  });

export const retryBridgeJob = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: orig, error } = await supabaseAdmin
      .from("p21_bridge_jobs")
      .select("kind, payload")
      .eq("id", data.jobId)
      .single();
    if (error || !orig) throw new Error("Job not found");
    // Sanitize on requeue too: an old job row may still carry the comment /
    // semicolon-laden SQL that the deployed agent build rejects.
    const rawPayload: any = orig.payload ?? {};
    const payload =
      typeof rawPayload?.sql === "string"
        ? { ...rawPayload, sql: sanitizeBridgeSql(rawPayload.sql) }
        : rawPayload;
    const { data: created, error: insErr } = await supabaseAdmin
      .from("p21_bridge_jobs")
      .insert({ kind: orig.kind, payload })
      .select("id")
      .single();

    if (insErr || !created) throw new Error(insErr?.message ?? "Failed to requeue");
    return { jobId: created.id };
  });

const SalesSchema = z.object({
  repCode: z.string().nullable().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const fetchSalesData = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => SalesSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { result } = await runJob("sales.query", data, 60000);
    const rows = ((result as any)?.rows ?? []) as Array<{
      rep_code: string;
      customer_id: string;
      customer_name: string;
      net_sales: number;
      order_count: number;
    }>;

    const totals = rows.reduce(
      (acc, r) => {
        acc.net += Number(r.net_sales) || 0;
        acc.orders += Number(r.order_count) || 0;
        return acc;
      },
      { net: 0, orders: 0 }
    );

    await supabaseAdmin.from("sales_cache").insert({
      rep_code: data.repCode ?? "ALL",
      period: "custom",
      date_from: data.dateFrom,
      date_to: data.dateTo,
      data: { rows, totals },
    });

    return { rows, totals, dateFrom: data.dateFrom, dateTo: data.dateTo };
  });

export const syncArAging = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const buildSql = (whereClause: string) => `
      SELECT
        ih.customer_id,
        c.customer_name,
        CAST(NULL AS VARCHAR(255))                AS customer_email,
        ih.invoice_no                             AS invoice_number,
        ISNULL(ih.total_amount, 0) - ISNULL(ih.amount_paid, 0) AS amount_due,
        ih.net_due_date                           AS due_date,
        DATEDIFF(day, ih.net_due_date, GETDATE()) AS days_past_due
      FROM dbo.invoice_hdr ih
      JOIN dbo.customer    c ON c.customer_id = ih.customer_id
      WHERE ISNULL(ih.total_amount, 0) > ISNULL(ih.amount_paid, 0)
        AND ${whereClause}
    `;

    const allRows: Array<{
      customer_id: string;
      customer_name: string;
      customer_email: string | null;
      invoice_number: string;
      amount_due: number;
      due_date: string;
      days_past_due: number;
    }> = [];

    const clauses = ["DATEDIFF(day, ih.net_due_date, GETDATE()) <= 0"];
    for (let startDay = 1; startDay <= 120; startDay += 10) {
      const endDay = Math.min(startDay + 9, 120);
      clauses.push(`DATEDIFF(day, ih.net_due_date, GETDATE()) BETWEEN ${startDay} AND ${endDay}`);
    }

    for (const whereClause of clauses) {
      const sql = buildSql(whereClause);
      const { result } = await runJob("sql.select", { sql }, 120000);
      const batchRows = ((result as any)?.rows ?? []) as Array<{
        customer_id: string;
        customer_name: string;
        customer_email: string | null;
        invoice_number: string;
        amount_due: number;
        due_date: string;
        days_past_due: number;
      }>;
      allRows.push(...batchRows);
    }

    if (allRows.length === 0) return { imported: 0 };

    await supabaseAdmin.from("ar_aging").delete().neq("id", "00000000-0000-0000-0000-000000000000");

    const toInsert = allRows.map((r) => ({
      customer_id: String(r.customer_id),
      customer_name: r.customer_name,
      customer_email: r.customer_email,
      invoice_number: String(r.invoice_number),
      amount_due: Number(r.amount_due),
      due_date: r.due_date,
      days_past_due: Number(r.days_past_due),
      bucket: bucketFor(Number(r.days_past_due)),
      collection_status: "none",
    }));

    for (let i = 0; i < toInsert.length; i += 500) {
      const { error } = await supabaseAdmin.from("ar_aging").insert(toInsert.slice(i, i + 500));
      if (error) throw new Error(`AR insert failed: ${error.message}`);
    }

    return { imported: toInsert.length };
  });

export const testP21ApiConnection = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { result } = await runJob("p21.api.test", {}, 30000);
    return result as { ok: boolean; baseUrl: string; tokenPrefix: string; fetchedAt: string };
  });

const ODataQuerySchema = z
  .object({
    "$filter": z.string().max(2000).optional(),
    "$select": z.string().max(500).optional(),
    "$orderby": z.string().max(200).optional(),
    "$top": z.number().int().min(1).max(5000).optional(),
    "$skip": z.number().int().min(0).optional(),
    "$count": z.boolean().optional(),
  })
  .strict();

const QueryViewSchema = z.object({
  view: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_]+$/, "view must be alphanumeric/underscore"),
  query: ODataQuerySchema.optional(),
});

export const queryP21View = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => QueryViewSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { result } = await runJob("p21.api.query", data, 60000);
    return result as { rows: any[]; count: number };
  });

export const syncE2GReport = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    return applyE2GSnapshot();
  });

export const applyE2GSnapshotServerOnly = createServerOnlyFn(applyE2GSnapshot);

export const syncPricerFromP21 = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    return applyPricerSync();
  });

export const applyPricerSyncServerOnly = createServerOnlyFn(applyPricerSync);




const SubmitSchema = z.object({
  orderId: z.string().uuid(),
  // Idempotency key — must equal orderId. One order can produce at most one P21 submission.
  idempotencyKey: z.string().uuid(),
});

export const submitOrderToP21 = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => {
    const parsed = SubmitSchema.parse(input);
    if (parsed.idempotencyKey !== parsed.orderId) throw new Error("idempotencyKey must equal orderId");
    return parsed;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", userId);
    const allowed = (roles ?? []).some((r: any) => r.role === "admin" || r.role === "ops_orders");
    if (!allowed) throw new Error("Not authorized to submit orders");

    // P21 order creation is not connected yet: stop before the claim, any write, or a bridge job.
    assertP21OrderSubmitEnabled();

    // Atomic claim: only one request can move pending_review -> approved (in-flight).
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from("orders")
      .update({ status: "approved", reviewed_by: userId, reviewed_at: new Date().toISOString() })
      .eq("id", data.orderId)
      .eq("status", "pending_review")
      .is("p21_order_id", null)
      .select("id, customer_id, customer_name, po_number, line_items")
      .maybeSingle();
    if (claimErr) throw new Error(claimErr.message);

    if (!claimed) {
      const { data: existing, error } = await supabaseAdmin
        .from("orders")
        .select("status, p21_order_id")
        .eq("id", data.orderId)
        .maybeSingle();
      if (error || !existing) throw new Error("Order not found");
      if (existing.p21_order_id) return { p21OrderId: existing.p21_order_id as string, alreadySubmitted: true };
      if (existing.status === "approved") throw new Error("This order is already being submitted to P21");
      throw new Error(`Order cannot be submitted (status: ${existing.status})`);
    }
    const order = claimed;

    const lines = ((order.line_items as any[]) ?? []).map((li: any) => ({
      sku: li.sku,
      qty: Number(li.qty) || 0,
      unitPrice: Number(li.unit_price) || 0,
    }));

    let p21OrderId: string | undefined;
    try {
      const { result } = await runJob(
        "order.submit",
        { customerId: order.customer_id, poNumber: order.po_number, lines, idempotencyKey: data.idempotencyKey },
        60000
      );
      p21OrderId = (result as any)?.p21_order_id;
      if (!p21OrderId) throw new Error("Bridge did not return a P21 order id");
    } catch (e) {
      // Release the claim so the order can be retried.
      await supabaseAdmin
        .from("orders")
        .update({ status: "pending_review" })
        .eq("id", order.id)
        .eq("status", "approved")
        .is("p21_order_id", null);
      throw e;
    }

    await supabaseAdmin
      .from("orders")
      .update({
        status: "submitted_to_p21",
        p21_order_id: p21OrderId,
        p21_submitted_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    await supabaseAdmin.from("order_acknowledgements").insert({
      order_id: order.id,
      content: `Order ${p21OrderId} submitted to P21 for ${order.customer_name}.`,
    });

    await supabaseAdmin.from("activity_events").insert({
      event_type: "order.submitted",
      entity_type: "order",
      entity_id: p21OrderId,
      actor_id: userId,
      message: `Order ${p21OrderId} submitted to P21 (${order.customer_name})`,
    });

    return { p21OrderId, alreadySubmitted: false };
  });

const SqlSchema = z.object({
  sql: z.string().min(1).max(20000),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  maxRows: z.number().int().min(1).max(50000).optional(),
});

export const runP21Sql = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((input) => SqlSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const trimmed = data.sql.trim().replace(/;\s*$/, "");
    // Strip string literals and line/block comments before scanning for
    // forbidden write keywords, so a SELECT that mentions "delete" in a
    // string or comment still passes.
    const scrubbed = trimmed
      .replace(/'(?:''|[^'])*'/g, "''")
      .replace(/--[^\n]*/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|truncate|merge|exec|execute|grant|revoke|backup|restore|bulk)\b/i;
    if (FORBIDDEN.test(scrubbed)) {
      throw new Error("Only read-only queries are allowed (SELECT / WITH / DECLARE).");
    }
    const head = scrubbed.replace(/^;\s*/, "").trimStart().slice(0, 8).toLowerCase();
    if (!head.startsWith("select") && !head.startsWith("with") && !head.startsWith("declare")) {
      throw new Error("Query must start with SELECT, WITH, or DECLARE.");
    }
    let result: any;
    try {
      const out = await runJob(
        "sql.select",
        { sql: data.sql, params: data.params ?? {}, slug: "adhoc" },
        60000
      );
      result = out.result;
    } catch (e: any) {
      const msg = e?.message ?? String(e);
      // Log full SQL + params server-side for debugging.
      console.error("[runP21Sql] bridge job failed", {
        error: msg,
        sql: data.sql,
        params: data.params ?? {},
      });
      // Surface the offending SQL (truncated) in the UI error message.
      const preview = data.sql.length > 1200 ? data.sql.slice(0, 1200) + "\n…[truncated]" : data.sql;
      throw new Error(`${msg}\n\n--- SQL sent to bridge ---\n${preview}`);
    }
    const r = result as { rows?: any[]; count?: number; truncated?: boolean };
    const rows = Array.isArray(r?.rows) ? r.rows : [];
    const sliced = data.maxRows ? rows.slice(0, data.maxRows) : rows;
    return {
      rows: sliced,
      count: typeof r?.count === "number" ? r.count : rows.length,
      truncated: Boolean(r?.truncated) || sliced.length < rows.length,
    };
  });

