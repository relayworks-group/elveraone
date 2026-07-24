import { Op } from 'sequelize';
import { NotFoundError } from '../../lib/errors.js';
import { encryptField, decryptField } from '../../lib/crypto.js';
import { db } from '../../db/models/index.js';
import { staffRepository } from './staff.repository.js';

const { Payrun, PayrunItem } = db;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Australian financial year runs 1 July – 30 June. Return the ISO date of the
// FY start that `ref` falls within.
function financialYearStart(ref = new Date()) {
  const y = ref.getUTCFullYear();
  const startYear = ref.getUTCMonth() >= 6 ? y : y - 1; // month 6 = July
  return `${startYear}-07-01`;
}

// Year-to-date gross/PAYG/super/net for one employee, summed from the items of
// processed or paid pay runs whose payment date falls in the current FY.
async function ytdFor(workspaceId, staffId) {
  const fyStart = financialYearStart();
  const runs = await Payrun.findAll({
    where: {
      workspace_id: workspaceId,
      status: { [Op.in]: ['processed', 'paid'] },
      payment_date: { [Op.gte]: fyStart },
    },
    attributes: ['id'],
    raw: true,
  });
  const runIds = runs.map((r) => r.id);
  const base = { gross: 0, tax: 0, super: 0, net: 0, fy_start: fyStart };
  if (!runIds.length) return base;
  const items = await PayrunItem.findAll({
    where: { workspace_id: workspaceId, staff_id: staffId, payrun_id: { [Op.in]: runIds } },
    raw: true,
  });
  const sum = (f) => round2(items.reduce((a, i) => a + Number(i[f] || 0), 0));
  return {
    gross: sum('gross'),
    tax: sum('tax'),
    super: sum('super_amount'),
    net: sum('net'),
    fy_start: fyStart,
  };
}

// Strip separators so '062-000' and '062000' store identical digits.
function digits(v) {
  return String(v ?? '').replace(/\D/g, '');
}

function maskDigits(hint, len) {
  if (!hint) return null;
  return '•'.repeat(Math.max(0, len - hint.length)) + hint;
}

// The API never returns full TFN / bank details — only a masked hint built
// from the stored last-3/last-4 columns, so a list read decrypts nothing.
function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    job_title: r.job_title,
    pay_basis: r.pay_basis,
    pay_rate: Number(r.pay_rate),
    standard_hours: r.standard_hours != null ? Number(r.standard_hours) : null,
    pay_frequency: r.pay_frequency,
    super_fund_name: r.super_fund_name,
    super_member_number: r.super_member_number,
    super_rate: r.super_rate != null ? Number(r.super_rate) : null,
    start_date: r.start_date,
    status: r.status,
    annual_leave_balance: r.annual_leave_balance != null ? Number(r.annual_leave_balance) : 0,
    sick_leave_balance: r.sick_leave_balance != null ? Number(r.sick_leave_balance) : 0,
    tfn_masked: r.tfn_last3 ? maskDigits(r.tfn_last3, 9) : null,
    bank_bsb_masked: r.bank_bsb_last3 ? maskDigits(r.bank_bsb_last3, 6) : null,
    bank_account_masked: r.bank_account_last4 ? maskDigits(r.bank_account_last4, 8) : null,
    has_tfn: !!r.tfn_encrypted,
    has_bank: !!r.bank_account_encrypted,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

// Turn a sensitive input into { <col>_encrypted, <col>_last<n> }. A non-empty
// value encrypts + records the hint; an explicit '' / null clears both; an
// absent value (undefined) leaves the columns untouched.
function encryptInto(target, field, value, workspaceId, hintCol, hintLen) {
  if (value === undefined) return;
  const clean = digits(value);
  if (!clean) {
    target[`${field}_encrypted`] = null;
    target[hintCol] = null;
    return;
  }
  target[`${field}_encrypted`] = encryptField(clean, workspaceId);
  target[hintCol] = clean.slice(-hintLen);
}

function applySensitive(target, data, workspaceId) {
  encryptInto(target, 'tfn', data.tfn, workspaceId, 'tfn_last3', 3);
  encryptInto(target, 'bank_bsb', data.bank_bsb, workspaceId, 'bank_bsb_last3', 3);
  encryptInto(target, 'bank_account', data.bank_account, workspaceId, 'bank_account_last4', 4);
}

export const staffService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await staffRepository.list(workspaceId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await staffRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Staff member');
    const data = project(row);
    data.ytd = await ytdFor(workspaceId, id);
    return data;
  },

  async create(workspaceId, data, ctx = {}) {
    const record = {
      workspace_id: workspaceId,
      name: String(data.name).trim(),
      email: blankToNull(data.email),
      phone: blankToNull(data.phone),
      job_title: blankToNull(data.job_title),
      pay_basis: data.pay_basis || 'salary',
      pay_rate: data.pay_rate,
      standard_hours: data.standard_hours ?? null,
      pay_frequency: data.pay_frequency || 'fortnightly',
      super_fund_name: blankToNull(data.super_fund_name),
      super_member_number: blankToNull(data.super_member_number),
      super_rate: data.super_rate ?? null,
      start_date: blankToNull(data.start_date),
      status: data.status || 'active',
      annual_leave_balance: data.annual_leave_balance ?? 0,
      sick_leave_balance: data.sick_leave_balance ?? 0,
      created_by_user_id: ctx.userId || null,
    };
    applySensitive(record, data, workspaceId);
    const row = await staffRepository.create(record);
    return project(row);
  },

  async update(workspaceId, id, data) {
    const existing = await staffRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Staff member');

    const next = {};
    const passthrough = [
      'pay_basis',
      'pay_rate',
      'standard_hours',
      'pay_frequency',
      'super_rate',
      'status',
      'annual_leave_balance',
      'sick_leave_balance',
    ];
    if (data.name !== undefined) next.name = String(data.name).trim();
    for (const f of ['email', 'phone', 'job_title', 'super_fund_name', 'super_member_number', 'start_date']) {
      if (data[f] !== undefined) next[f] = blankToNull(data[f]);
    }
    for (const f of passthrough) {
      if (data[f] !== undefined) next[f] = data[f];
    }
    applySensitive(next, data, workspaceId);

    await staffRepository.update(id, workspaceId, next);
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await staffRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Staff member');
    await staffRepository.remove(id, workspaceId);
    return { id, deleted: true };
  },

  // Internal only (payment-file / STP generation) — decrypts the bank details.
  // Never wired to an HTTP GET.
  async getBankDetails(workspaceId, id) {
    const row = await staffRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Staff member');
    return {
      bsb: decryptField(row.bank_bsb_encrypted, workspaceId),
      account: decryptField(row.bank_account_encrypted, workspaceId),
      tfn: decryptField(row.tfn_encrypted, workspaceId),
    };
  },
};
