import { NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { encryptField } from '../../lib/encryption.js';
import { staffRepository, encodeCursor } from './staff.repository.js';

const { StaffMember } = db;

// Sensitive fields are write-only over the API: they are encrypted on write and
// never returned. Reads expose only whether each is set, so the UI can show a
// "•••• (set)" affordance without the plaintext ever leaving the server.
const SENSITIVE = [
  ['tfn', 'tfn_encrypted'],
  ['bank_bsb', 'bank_bsb_encrypted'],
  ['bank_account', 'bank_account_encrypted'],
];

/** Strip ciphertext columns, expose presence booleans. */
export function toSafeStaff(row) {
  if (!row) return row;
  const j = typeof row.toJSON === 'function' ? row.toJSON() : { ...row };
  j.tfn_set = !!j.tfn_encrypted;
  j.bank_bsb_set = !!j.bank_bsb_encrypted;
  j.bank_account_set = !!j.bank_account_encrypted;
  delete j.tfn_encrypted;
  delete j.bank_bsb_encrypted;
  delete j.bank_account_encrypted;
  return j;
}

/** Map create/update input to persisted columns, encrypting sensitive fields. */
function buildColumns(workspaceId, data, { partial } = {}) {
  const cols = {};
  const passthrough = [
    'first_name',
    'last_name',
    'email',
    'phone',
    'employment_type',
    'pay_basis',
    'pay_rate',
    'standard_hours',
    'tax_scale',
    'claims_tax_free_threshold',
    'has_help_debt',
    'super_rate',
    'super_fund_name',
    'super_member_number',
    'bank_account_name',
    'start_date',
    'end_date',
    'is_active',
  ];
  for (const key of passthrough) {
    if (!partial || key in data) cols[key] = data[key];
  }
  for (const [input, column] of SENSITIVE) {
    if (!partial || input in data) {
      cols[column] = data[input] ? encryptField(workspaceId, String(data[input])) : null;
    }
  }
  return cols;
}

export const staffService = {
  async list(workspaceId, query) {
    const { q, is_active, cursor, limit } = query;
    const rows = await staffRepository.list(workspaceId, { q, is_active, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data: data.map(toSafeStaff), next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await staffRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Staff member');
    return toSafeStaff(row);
  },

  async create(workspaceId, data) {
    const row = await StaffMember.create({
      workspace_id: workspaceId,
      ...buildColumns(workspaceId, data),
    });
    return toSafeStaff(row);
  },

  async update(workspaceId, id, data) {
    const existing = await staffRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Staff member');
    await existing.update(buildColumns(workspaceId, data, { partial: true }));
    return toSafeStaff(existing);
  },

  async remove(workspaceId, id) {
    const existing = await staffRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Staff member');
    await staffRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};
