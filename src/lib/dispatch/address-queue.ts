export type AddressQueueBoardRow = {
  ship_to_id?: string | number | null;
  customer_id?: string | number | null;
  customer_name?: string | null;
  ship2_name?: string | null;
  ship2_addr1?: string | null;
  ship2_addr2?: string | null;
  ship2_city?: string | null;
  ship2_state?: string | null;
  ship2_zip?: string | null;
  route_code?: string | null;
};

/** Saved open tickets supply addresses even before a dispatch run is built. */
export function queueRowsFromBoard(boardRows: AddressQueueBoardRow[], knownShipToIds: Set<string>) {
  const queue = new Map<string, {
    id: null;
    p21_ship_to_id: string;
    customer_id: string | number | null;
    customer_name: string | null;
    raw_addr1: string | null;
    raw_addr2: string | null;
    raw_city: string | null;
    raw_state: string | null;
    raw_zip: string | null;
    verified: false;
    samsara_address_id: null;
    match_confidence: null;
    match_method: null;
    notes: string;
    hold_reason: "unmapped_address";
    ticket_count: number;
    source: "board";
  }>();
  const routes = new Map<string, Set<string>>();
  for (const row of boardRows) {
    const key = String(row.ship_to_id ?? "").trim();
    if (!key || knownShipToIds.has(key)) continue;
    let entry = queue.get(key);
    if (!entry) {
      entry = {
        id: null, p21_ship_to_id: key,
        customer_id: row.customer_id ?? null,
        customer_name: row.customer_name || row.ship2_name || null,
        raw_addr1: row.ship2_addr1 ?? null,
        raw_addr2: row.ship2_addr2 ?? null,
        raw_city: row.ship2_city ?? null,
        raw_state: row.ship2_state ?? null,
        raw_zip: row.ship2_zip ?? null,
        verified: false, samsara_address_id: null,
        match_confidence: null, match_method: null,
        notes: "", hold_reason: "unmapped_address", ticket_count: 0, source: "board",
      };
      queue.set(key, entry);
      routes.set(key, new Set());
    }
    entry.ticket_count++;
    const code = String(row.route_code ?? "").trim();
    if (code) routes.get(key)?.add(code);
  }
  for (const [key, entry] of queue) {
    entry.notes = `Open tickets: ${entry.ticket_count} on ${[...(routes.get(key) ?? [])].sort().join(", ")}`;
  }
  return [...queue.values()];
}