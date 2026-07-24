/**
 * Sequential per-workspace document numbering (orders, invoices, POs).
 * Counts existing rows (including soft-deleted, so numbers are never reused)
 * and formats `<PREFIX>-00001`. Call inside the same transaction that creates
 * the row; the (workspace_id, number) unique index is the final guard.
 */
export async function nextNumber(Model, workspaceId, prefix, t) {
  const count = await Model.count({
    where: { workspace_id: workspaceId },
    paranoid: false,
    transaction: t,
  });
  return `${prefix}-${String(count + 1).padStart(5, '0')}`;
}
