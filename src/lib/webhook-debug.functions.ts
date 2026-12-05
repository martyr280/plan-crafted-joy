import { createServerFn } from "@tanstack/react-start";
import { requireAnyRole, INBOUND_READ_ROLES } from "@/lib/role-gate.server";
import { denyLegacyBranchAccess } from "@/lib/branch-guard";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { z } from "zod";

export const listWebhookDeliveries = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator(z.object({ limit: z.number().int().min(1).max(200).default(50) }).parse)
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId, INBOUND_READ_ROLES);
    const { data: rows, error } = await supabaseAdmin
      .from("inbound_emails")
      .select("id, message_id, from_addr, from_name, to_addr, subject, status, classification, confidence, ai_summary, error, received_at, processed_at")
      .order("received_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { rows: rows ?? [] };
  });

export const getWebhookDelivery = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator(z.object({ id: z.string().uuid() }).parse)
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId, INBOUND_READ_ROLES);
    const { data: row, error } = await supabaseAdmin
      .from("inbound_emails")
      .select("id, message_id, from_addr, from_name, to_addr, subject, status, classification, confidence, ai_summary, ai_extracted, body_text, body_html, error, headers, attachments, raw_payload, received_at, processed_at")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { row };
  });