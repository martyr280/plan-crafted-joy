// Single switch for sending Order Intake approvals to P21. The bridge "order.submit"
// handler does not create a real P21 order yet, so this stays false until it does.
// Shared by the server functions and the Order Intake page — keep it free of server-only imports.
export const P21_ORDER_SUBMIT_ENABLED: boolean = false;

export const P21_SUBMIT_NOT_CONNECTED_MESSAGE =
  "P21 submission isn't connected yet. This order stays pending; nothing was sent to P21.";

export function assertP21OrderSubmitEnabled(): void {
  if (!P21_ORDER_SUBMIT_ENABLED) throw new Error(P21_SUBMIT_NOT_CONNECTED_MESSAGE);
}
