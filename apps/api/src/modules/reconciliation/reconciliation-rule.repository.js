import { db } from '../../db/models/index.js';

const { ReconciliationRule, Account, BankAccount } = db;

const includes = [
  { model: Account, as: 'actionAccount', attributes: ['id', 'code', 'name', 'type'] },
  { model: BankAccount, as: 'bankAccount', attributes: ['id', 'name'] },
];

// Evaluation order. The trailing `id` is not decoration: without it two rules
// sharing a priority would be returned in whatever order the storage engine
// felt like, so an auto-apply rule could post to a different account on
// different runs. ULIDs are monotonic, so ties resolve to "oldest rule wins".
const EVAL_ORDER = [
  ['priority', 'ASC'],
  ['id', 'ASC'],
];

export const reconciliationRuleRepository = {
  async findById(id, workspaceId) {
    return ReconciliationRule.findOne({
      where: { id, workspace_id: workspaceId },
      include: includes,
    });
  },

  async list(workspaceId, { is_active: isActive, bank_account_id: bankAccountId, limit = 100 } = {}) {
    const where = { workspace_id: workspaceId };
    if (typeof isActive === 'boolean') where.is_active = isActive;
    if (bankAccountId) where.bank_account_id = bankAccountId;
    return ReconciliationRule.findAll({ where, include: includes, order: EVAL_ORDER, limit });
  },

  /** Rules the engine evaluates, already in evaluation order. */
  async listActive(workspaceId) {
    return ReconciliationRule.findAll({
      where: { workspace_id: workspaceId, is_active: true },
      order: EVAL_ORDER,
      raw: true,
    });
  },

  async create(data) {
    return ReconciliationRule.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await ReconciliationRule.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return ReconciliationRule.destroy({ where: { id, workspace_id: workspaceId } });
  },
};
