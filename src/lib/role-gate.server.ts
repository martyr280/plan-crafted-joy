// Server-side role gates for server functions that read with the service-role client.
// The service-role client bypasses row-level security, so each handler must re-apply
// the same role rule the table's read policy enforces. Fails closed on lookup errors.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const INBOUND_READ_ROLES = ["admin", "ops_orders", "ops_ar", "ops_logistics"] as const;
export const ORDER_ROLES = ["admin", "ops_orders"] as const;
export const PRICE_READ_ROLES = ["admin", "ops_orders", "ops_ar", "ops_logistics"] as const;
export const PRICER_PUB_ROLES = ["admin", "ops_orders", "ops_ar", "sales_rep"] as const;
export const LOGISTICS_ADMIN_ROLES = ["admin", "ops_logistics_admin"] as const;

async function rolesOf(userId: string): Promise<string[]> {
  if (!userId) throw new Error("Authentication required");
  const { data, error } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error("Unable to verify access");
  const roles = (data ?? []).map((r: any) => String(r.role));
  if (roles.includes("branch_manager")) return [];
  return roles;
}

export async function userHasAnyRole(userId: string, allowed?: readonly string[]): Promise<boolean> {
  const roles = await rolesOf(userId);
  if (!allowed) return roles.length > 0;
  return roles.some((r) => allowed.includes(r));
}

/** Throws unless the user holds one of `allowed` (or, with no list, any app role). */
export async function requireAnyRole(userId: string, allowed?: readonly string[]): Promise<void> {
  if (!(await userHasAnyRole(userId, allowed))) throw new Error("You do not have access to this data");
}
