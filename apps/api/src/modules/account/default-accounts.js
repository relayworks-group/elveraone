/**
 * Default Australian SMB chart of accounts, plus the semantic codes the posting
 * service resolves against. `is_system: true` accounts are the ones the posting
 * engine relies on — they cannot be renamed away from their meaning by code.
 */

// Semantic name → account code. The posting service looks accounts up by code.
export const SYSTEM_CODES = {
  BANK: '1000',
  ACCOUNTS_RECEIVABLE: '1100',
  INVENTORY: '1200',
  GST_PAID: '1300',
  ACCOUNTS_PAYABLE: '2000',
  PAYG_PAYABLE: '2100',
  GST_COLLECTED: '2200',
  SUPER_PAYABLE: '2300',
  WAGES_PAYABLE: '2400',
  SALES_REVENUE: '4000',
  COGS: '5000',
  GENERAL_EXPENSE: '6000',
  WAGES_EXPENSE: '6200',
  SUPER_EXPENSE: '6250',
};

export const DEFAULT_ACCOUNTS = [
  // ─── Assets ───
  { code: '1000', name: 'Business Bank Account', type: 'asset', is_system: true },
  { code: '1100', name: 'Accounts Receivable', type: 'asset', is_system: true },
  { code: '1200', name: 'Inventory', type: 'asset', is_system: true },
  { code: '1300', name: 'GST Paid (Input Tax Credits)', type: 'asset', is_system: true },

  // ─── Liabilities ───
  { code: '2000', name: 'Accounts Payable', type: 'liability', is_system: true },
  { code: '2100', name: 'PAYG Withholding Payable', type: 'liability', is_system: true },
  { code: '2200', name: 'GST Collected', type: 'liability', is_system: true },
  { code: '2300', name: 'Superannuation Payable', type: 'liability', is_system: true },
  { code: '2400', name: 'Wages Payable', type: 'liability', is_system: true },

  // ─── Equity ───
  { code: '3000', name: "Owner's Equity", type: 'equity', is_system: false },
  { code: '3100', name: 'Retained Earnings', type: 'equity', is_system: false },

  // ─── Revenue ───
  { code: '4000', name: 'Sales Revenue', type: 'revenue', is_system: true },
  { code: '4100', name: 'Other Income', type: 'revenue', is_system: false },

  // ─── Cost of sales ───
  { code: '5000', name: 'Cost of Goods Sold', type: 'expense', is_system: true },

  // ─── Operating expenses ───
  { code: '6000', name: 'General Expenses', type: 'expense', is_system: true },
  { code: '6100', name: 'Rent', type: 'expense', is_system: false },
  { code: '6200', name: 'Wages & Salaries', type: 'expense', is_system: true },
  { code: '6250', name: 'Superannuation Expense', type: 'expense', is_system: true },
  { code: '6300', name: 'Bank Fees', type: 'expense', is_system: false },
  { code: '6400', name: 'Marketing & Advertising', type: 'expense', is_system: false },
  { code: '6500', name: 'Office Supplies', type: 'expense', is_system: false },
];
