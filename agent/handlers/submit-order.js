import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";

const STORE_FILE = "order-submit-idempotency.json";

// idempotencyKey -> Promise<result> for submits currently in progress.
const inflight = new Map();

function dataDir() {
  if (process.env.AGENT_DATA_DIR) return process.env.AGENT_DATA_DIR;
  if (process.execPath) return dirname(process.execPath);
  return process.cwd();
}

function storePath() {
  return join(dataDir(), STORE_FILE);
}

function loadStore() {
  const path = storePath();
  if (!existsSync(path)) return {};
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
}

function saveStore(store) {
  const path = storePath();
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  renameSync(tmp, path);
}

// P21 order creation is not wired up yet. Until it is, order.submit refuses every
// job (including replays from the local store) so it can never report an order id.
const ORDER_CREATION_IMPLEMENTED = false;
const NOT_IMPLEMENTED = "order.submit is not implemented: P21 order creation is not connected yet (no order was created)";

// payload: { customerId, poNumber, lines: [{ sku, qty, unitPrice }], idempotencyKey }
export async function submitOrder(payload) {
  if (!ORDER_CREATION_IMPLEMENTED) throw new Error(NOT_IMPLEMENTED);
  const { customerId, poNumber, lines, idempotencyKey } = payload ?? {};
  if (typeof idempotencyKey !== "string" || !idempotencyKey.trim()) {
    throw new Error("idempotencyKey is required (non-empty string)");
  }
  const key = idempotencyKey.trim();

  const store = loadStore();
  if (store[key]) {
    console.log(`[order.submit] replayed cached result for key=${key}`);
    return { ...store[key], replayed: true };
  }

  if (inflight.has(key)) {
    console.log(`[order.submit] coalesced concurrent submit for key=${key}`);
    const result = await inflight.get(key);
    return { ...result, replayed: true };
  }

  // Register the in-flight entry before any await so a concurrent submit for
  // the same key always finds it and coalesces instead of creating a duplicate.
  let resolveFn, rejectFn;
  const promise = new Promise((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  inflight.set(key, promise);

  (async () => {
    try {
      // Re-check in case another process wrote the store meanwhile.
      const again = loadStore();
      if (again[key]) {
        resolveFn(again[key]);
        return;
      }
      if (!customerId || !Array.isArray(lines) || lines.length === 0) {
        throw new Error("customerId and lines[] are required");
      }
      // TODO: create the order with the real P21 order-creation stored procedure / API
      // (query() from ../sql.js), then store the real result: again[key] = result;
      // saveStore(again); resolveFn(result). Never return a made-up order id.
      throw new Error(NOT_IMPLEMENTED);
    } catch (e) {
      rejectFn(e);
    } finally {
      inflight.delete(key);
    }
  })();

  return await promise;
}
