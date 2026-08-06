import { Op, fn, col, literal } from 'sequelize';
import { db } from '../../db/models/index.js';
import { ValidationError } from '../../lib/errors.js';
import { ensureDefaultChart } from '../accounting/chart.js';

const { Journal, JournalEntry, Account, BusinessSettings } = db;

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

// Side an account naturally carries a positive balance on. Used to
// decide whether the running balance is a DR or CR figure in the
// trial-balance output.
const NATURAL_SIDE = {
  asset: 'dr',
  expense: 'dr',
  liability: 'cr',
  equity: 'cr',
  income: 'cr',
};

export const reportService = {
  /**
   * GET /v1/reports/trial-balance
   *
   * Returns one row per account that has any postings in the period,
   * with summed debits + credits, the net balance, and the side that
   * balance falls on (DR for assets/expenses, CR for liabilities/
   * equity/income).
   *
   * Implementation: single GROUP-BY query against `journal_entries`
   * joined to its parent `journals` (so we can filter by `date`) and
   * to `accounts` (so the projection carries `code / name / type`).
   * Postgres-style sum + filter; MySQL handles it identically.
   *
   * Caveats:
   *   - The `basis` param is currently informational — we already only
   *     have cash-basis-equivalent postings in the system. When pure-
   *     accrual issue-time invoice postings ship (`source_type=
   *     'invoice_issue'`), `basis=cash` will additionally exclude
   *     those rows so a cash-basis BAS only sums money-moved entries.
   *   - Soft-deleted accounts are still included so their historical
   *     postings appear in the report (the join's `paranoid: false`
   *     handles that).
   */
  async trialBalance(workspaceId, query) {
    // Ensure the chart exists so a brand-new workspace returns at
    // least the system-key accounts (even when all zero).
    await ensureDefaultChart(workspaceId);

    const { from, to, hide_zero } = query;

    // Build the journals-side filter. `date` is a DATEONLY column;
    // string comparison works because YYYY-MM-DD sorts lexically.
    const journalWhere = { workspace_id: workspaceId };
    const journalAnd = [];
    if (from) journalAnd.push({ date: { [Op.gte]: from } });
    if (to) journalAnd.push({ date: { [Op.lte]: to } });
    if (journalAnd.length) journalWhere[Op.and] = journalAnd;

    // The grouped query — one row per (account_id) within the period.
    const rows = await JournalEntry.findAll({
      attributes: [
        'account_id',
        [fn('SUM', col('JournalEntry.debit')), 'total_debit'],
        [fn('SUM', col('JournalEntry.credit')), 'total_credit'],
        [fn('COUNT', col('JournalEntry.id')), 'entry_count'],
      ],
      where: { workspace_id: workspaceId },
      include: [
        {
          model: Journal,
          attributes: [],
          required: true,
          where: journalWhere,
        },
        {
          model: Account,
          as: 'account',
          attributes: ['id', 'code', 'name', 'type', 'system_key'],
          required: true,
          // Include soft-deleted accounts so historical postings still
          // appear under their original account in the report.
          paranoid: false,
        },
      ],
      group: ['JournalEntry.account_id', 'account.id'],
      // ORDER BY the account code so reports come out in chart order
      // (1000s before 4000s, exactly what an accountant expects).
      order: [literal('`account`.`code` ASC')],
      raw: true,
      nest: true,
    });

    let totalDebit = 0;
    let totalCredit = 0;
    const accounts = [];
    for (const r of rows) {
      const dr = round2(Number(r.total_debit));
      const cr = round2(Number(r.total_credit));
      const net = round2(dr - cr); // positive → DR-side; negative → CR-side
      const acc = r.account || {};
      const side = NATURAL_SIDE[acc.type] || 'dr';
      // Conventional trial-balance display: each account shows its
      // balance on its natural side (so a CR-natured account credits
      // its net balance), and the contra side reads zero. We expose
      // BOTH `total_debit / total_credit` (raw activity for the
      // period) AND `balance_*` (display columns).
      const isDrBalance = net >= 0;
      const balanceDr = isDrBalance ? net : 0;
      const balanceCr = isDrBalance ? 0 : -net;

      if (hide_zero && dr === 0 && cr === 0) continue;

      totalDebit = round2(totalDebit + dr);
      totalCredit = round2(totalCredit + cr);

      accounts.push({
        account_id: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        system_key: acc.system_key,
        side,
        total_debit: dr,
        total_credit: cr,
        balance_debit: balanceDr,
        balance_credit: balanceCr,
        entry_count: Number(r.entry_count) || 0,
      });
    }

    // Every set of balanced journals must produce a TB whose total
    // debits equal total credits. If they don't, a journal is
    // unbalanced — we surface this as a `balanced: false` flag so the
    // UI can light up an alert. We don't throw because reporting on a
    // broken ledger is more useful than refusing to render it.
    return {
      data: {
        from: from || null,
        to: to || null,
        basis: query.basis,
        accounts,
        total_debit: totalDebit,
        total_credit: totalCredit,
        balanced: round2(totalDebit - totalCredit) === 0,
      },
    };
  },

  /**
   * GET /v1/reports/balance-sheet
   *
   * Point-in-time snapshot: sums every journal entry dated on or
   * before `asOf` (default: today). Accounts are partitioned by
   * `type` into assets / liabilities / equity and each carries a
   * signed `balance` on its natural side.
   *
   * Income and expense accounts DON'T appear directly on a balance
   * sheet — their net (income − expense) is "Current Year Earnings"
   * which sits under equity. Without this roll-up the accounting
   * identity Assets = Liabilities + Equity wouldn't hold.
   *
   * The endpoint exposes:
   *   - `assets[]`        — DR-natured balances (each is dr - cr)
   *   - `liabilities[]`   — CR-natured balances (each is cr - dr)
   *   - `equity[]`        — explicit equity accounts (3xxx in the chart)
   *   - `current_year_earnings` — derived from income & expense rolls
   *   - `totals.{assets, liabilities, equity}` and the identity
   *     check `balanced` so the UI can light up an alert if the
   *     ledger ever drifts.
   *
   * `basis` is informational today (see TB comment).
   */
  async balanceSheet(workspaceId, query) {
    await ensureDefaultChart(workspaceId);

    const asOf = query.asOf || new Date().toISOString().slice(0, 10);
    const { hide_zero } = query;

    const journalWhere = {
      workspace_id: workspaceId,
      date: { [Op.lte]: asOf },
    };

    // Same grouped query as TB, no date floor.
    const rows = await JournalEntry.findAll({
      attributes: [
        'account_id',
        [fn('SUM', col('JournalEntry.debit')), 'total_debit'],
        [fn('SUM', col('JournalEntry.credit')), 'total_credit'],
      ],
      where: { workspace_id: workspaceId },
      include: [
        {
          model: Journal,
          attributes: [],
          required: true,
          where: journalWhere,
        },
        {
          model: Account,
          as: 'account',
          attributes: ['id', 'code', 'name', 'type', 'system_key'],
          required: true,
          paranoid: false,
        },
      ],
      group: ['JournalEntry.account_id', 'account.id'],
      order: [literal('`account`.`code` ASC')],
      raw: true,
      nest: true,
    });

    const assets = [];
    const liabilities = [];
    const equity = [];
    let incomeNet = 0; // income credits − income debits (positive = profit)
    let expenseNet = 0; // expense debits − expense credits (positive = cost)

    for (const r of rows) {
      const dr = round2(Number(r.total_debit));
      const cr = round2(Number(r.total_credit));
      const acc = r.account || {};
      const naturalSide = NATURAL_SIDE[acc.type] || 'dr';

      // Sign convention: balance is on the account's natural side.
      // Assets/expenses report `dr - cr`; everyone else reports `cr - dr`.
      const balance = naturalSide === 'dr' ? round2(dr - cr) : round2(cr - dr);

      const projected = {
        account_id: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        system_key: acc.system_key,
        balance,
      };

      switch (acc.type) {
        case 'asset':
          if (!hide_zero || balance !== 0) assets.push(projected);
          break;
        case 'liability':
          if (!hide_zero || balance !== 0) liabilities.push(projected);
          break;
        case 'equity':
          if (!hide_zero || balance !== 0) equity.push(projected);
          break;
        case 'income':
          incomeNet = round2(incomeNet + (cr - dr));
          break;
        case 'expense':
          expenseNet = round2(expenseNet + (dr - cr));
          break;
        default:
          // Unknown type — skip rather than throwing; a future chart
          // extension shouldn't break the report.
          break;
      }
    }

    // Current Year Earnings — the income/expense net rolls up here on
    // the balance sheet. Positive = profit (credit-balance line under
    // equity); negative = loss (debit-balance line, shown as negative
    // equity so the identity still holds).
    const currentYearEarnings = round2(incomeNet - expenseNet);

    const totals = {
      assets: round2(assets.reduce((s, a) => s + a.balance, 0)),
      liabilities: round2(liabilities.reduce((s, a) => s + a.balance, 0)),
      equity: round2(equity.reduce((s, a) => s + a.balance, 0) + currentYearEarnings),
    };
    const balanced = round2(totals.assets - (totals.liabilities + totals.equity)) === 0;

    return {
      data: {
        as_of: asOf,
        basis: query.basis,
        assets,
        liabilities,
        equity,
        current_year_earnings: currentYearEarnings,
        totals,
        balanced,
      },
    };
  },

  /**
   * GET /v1/reports/profit-and-loss
   *
   * Income statement for the period [from, to]. Partitioned as a real
   * P&L:
   *
   *   Revenue           (income accounts, CR-natured)
   *   Cost of Sales     (system_key='cogs' — split out so we can
   *                      report Gross Profit separately from operating
   *                      expenses, the standard AU presentation)
   *   = Gross Profit
   *   Operating Expenses (every other expense account)
   *   = Net Profit
   *
   * Every line shows the period's net activity on the account's
   * natural side (positive numbers throughout — the P&L reader
   * shouldn't have to mentally negate anything). A loss surfaces as
   * a negative `net_profit`.
   */
  async profitAndLoss(workspaceId, query) {
    await ensureDefaultChart(workspaceId);

    const { from, to, hide_zero } = query;

    const journalWhere = { workspace_id: workspaceId };
    const journalAnd = [];
    if (from) journalAnd.push({ date: { [Op.gte]: from } });
    if (to) journalAnd.push({ date: { [Op.lte]: to } });
    if (journalAnd.length) journalWhere[Op.and] = journalAnd;

    const rows = await JournalEntry.findAll({
      attributes: [
        'account_id',
        [fn('SUM', col('JournalEntry.debit')), 'total_debit'],
        [fn('SUM', col('JournalEntry.credit')), 'total_credit'],
      ],
      where: { workspace_id: workspaceId },
      include: [
        {
          model: Journal,
          attributes: [],
          required: true,
          where: journalWhere,
        },
        {
          model: Account,
          as: 'account',
          attributes: ['id', 'code', 'name', 'type', 'system_key'],
          required: true,
          paranoid: false,
        },
      ],
      group: ['JournalEntry.account_id', 'account.id'],
      order: [literal('`account`.`code` ASC')],
      raw: true,
      nest: true,
    });

    const revenue = [];
    const cogs = [];
    const operating_expenses = [];

    for (const r of rows) {
      const dr = round2(Number(r.total_debit));
      const cr = round2(Number(r.total_credit));
      const acc = r.account || {};
      // Only income/expense accounts appear on a P&L. Asset, liability
      // and equity activity is the balance sheet's job; we skip those
      // rows entirely (rather than zeroing them out) so the response
      // stays compact.
      if (acc.type !== 'income' && acc.type !== 'expense') continue;

      const balance = acc.type === 'income' ? round2(cr - dr) : round2(dr - cr);

      const projected = {
        account_id: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        system_key: acc.system_key,
        balance,
      };

      if (hide_zero && balance === 0) continue;

      if (acc.type === 'income') {
        revenue.push(projected);
      } else if (acc.system_key === 'cogs') {
        // COGS gets its own row group above the Gross-Profit line
        // even though it's classified as an expense in the chart.
        // Workspaces with a custom CoGS account (no system_key) will
        // be misrouted into operating_expenses — that's the trade-off
        // for using `system_key` as the identifier; raise a custom-
        // chart-of-accounts tool when we want per-account routing.
        cogs.push(projected);
      } else {
        operating_expenses.push(projected);
      }
    }

    const sum = (arr) => round2(arr.reduce((s, a) => s + a.balance, 0));
    const totals = {
      revenue: sum(revenue),
      cogs: sum(cogs),
      operating_expenses: sum(operating_expenses),
    };
    const gross_profit = round2(totals.revenue - totals.cogs);
    const net_profit = round2(gross_profit - totals.operating_expenses);

    return {
      data: {
        from: from || null,
        to: to || null,
        basis: query.basis,
        revenue,
        cogs,
        operating_expenses,
        totals,
        gross_profit,
        net_profit,
      },
    };
  },

  /**
   * GET /v1/reports/cash-flow
   *
   * Direct-method cash flow statement: walks every journal entry that
   * touched a cash account in the period and categorises the movement
   * by the journal's `source_type`.
   *
   * Cash accounts are identified by `system_key`:
   *   - `cash_at_bank`     (1100) — primary operating account
   *   - `stripe_clearing`  (1110) — pending Stripe payouts
   *
   * Each row of `journal_entries` on a cash account is one cash
   * movement:
   *   - DR on a cash account → cash IN (inflow)
   *   - CR on a cash account → cash OUT (outflow)
   *
   * Categories map from `source_type`:
   *   order            → Sales receipts
   *   invoice_payment  → Invoice payments received
   *   expense          → Expense payments
   *   payroll          → Wages paid
   *   refund           → Refunds issued
   *   manual           → Other (manual journals)
   *
   * Anything with no inflows/outflows in the period is omitted (the
   * accountant doesn't need "Refunds: $0" cluttering the report).
   */
  async cashFlow(workspaceId, query) {
    await ensureDefaultChart(workspaceId);

    const { from, to } = query;

    // Pull just the cash accounts for this workspace. We don't include
    // `accounts_receivable` because AR isn't cash — invoice payment
    // already debits `cash_at_bank` and the cash flow tracks that.
    const cashAccounts = await Account.findAll({
      where: {
        workspace_id: workspaceId,
        system_key: { [Op.in]: ['cash_at_bank', 'stripe_clearing'] },
      },
      attributes: ['id', 'code', 'name', 'system_key'],
      raw: true,
    });
    if (cashAccounts.length === 0) {
      // Workspace too new — chart-seeder should have created these
      // but bail gracefully just in case.
      return {
        data: {
          from: from || null,
          to: to || null,
          categories: [],
          totals: { inflows: 0, outflows: 0, net: 0 },
        },
      };
    }
    const cashAccountIds = cashAccounts.map((a) => a.id);

    const journalWhere = { workspace_id: workspaceId };
    const journalAnd = [];
    if (from) journalAnd.push({ date: { [Op.gte]: from } });
    if (to) journalAnd.push({ date: { [Op.lte]: to } });
    if (journalAnd.length) journalWhere[Op.and] = journalAnd;

    // Grouped query — one row per source_type, summing the cash side.
    // Joining via Journal lets us pull `source_type` AND apply the
    // date filter against `journals.date` in one shot.
    const rows = await JournalEntry.findAll({
      attributes: [
        [col('Journal.source_type'), 'source_type'],
        [fn('SUM', col('JournalEntry.debit')), 'total_in'],
        [fn('SUM', col('JournalEntry.credit')), 'total_out'],
        [fn('COUNT', col('JournalEntry.id')), 'entry_count'],
      ],
      where: {
        workspace_id: workspaceId,
        account_id: { [Op.in]: cashAccountIds },
      },
      include: [
        {
          model: Journal,
          attributes: [],
          required: true,
          where: journalWhere,
        },
      ],
      group: ['Journal.source_type'],
      raw: true,
    });

    // Map source_type → human label. Order matches a conventional
    // AU presentation (operating activities first).
    const CATEGORY_LABEL = {
      order: 'Sales receipts',
      invoice_payment: 'Invoice payments received',
      expense: 'Expense payments',
      payroll: 'Wages paid',
      refund: 'Refunds issued',
      inventory_adjustment: 'Inventory cash adjustments',
      bank_reconciliation: 'Bank reconciliation',
      manual: 'Other (manual journals)',
    };
    const CATEGORY_ORDER = [
      'order',
      'invoice_payment',
      'refund',
      'expense',
      'payroll',
      'inventory_adjustment',
      'bank_reconciliation',
      'manual',
    ];

    // Project + sort the rows by our canonical order.
    const indexByType = Object.fromEntries(CATEGORY_ORDER.map((t, i) => [t, i]));
    const categories = rows
      .map((r) => {
        const inflow = round2(Number(r.total_in));
        const outflow = round2(Number(r.total_out));
        return {
          source_type: r.source_type,
          label: CATEGORY_LABEL[r.source_type] || r.source_type,
          inflow,
          outflow,
          net: round2(inflow - outflow),
          entry_count: Number(r.entry_count) || 0,
        };
      })
      .sort((a, b) => {
        const ai = indexByType[a.source_type] ?? 99;
        const bi = indexByType[b.source_type] ?? 99;
        return ai - bi;
      });

    const totals = categories.reduce(
      (acc, c) => ({
        inflows: round2(acc.inflows + c.inflow),
        outflows: round2(acc.outflows + c.outflow),
        net: round2(acc.net + c.net),
      }),
      { inflows: 0, outflows: 0, net: 0 },
    );

    return {
      data: {
        from: from || null,
        to: to || null,
        cash_accounts: cashAccounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          system_key: a.system_key,
        })),
        categories,
        totals,
      },
    };
  },

  /**
   * GET /v1/reports/bas
   *
   * Australian Business Activity Statement summary. Only enabled when
   * `business_settings.is_gst_registered = true`; non-registered
   * workspaces don't lodge BAS at all, so the endpoint returns a 422
   * with a clear error rather than zeroing out the numbers.
   *
   * Labels (matching the BAS form):
   *
   *   G1   Total sales (GST-inclusive)        sales_income + shipping_income + GST collected on those
   *   1A   GST on sales (collected)           CR balance of gst_collected
   *   1B   GST on purchases (input credits)   DR balance of gst_paid
   *   W1   Total salary, wages, other         DR balance of wages_expense (gross)
   *   W2   PAYG withheld                      CR balance of payg_withholding_payable
   *   Net  GST owed (refundable)              1A − 1B   (positive = owe ATO, negative = refund)
   *   Net  PAYG owed                          W2
   *
   * We DON'T do the full reconciliation across G2 / G3 / G10 / G11 /
   * 5A / 5B etc. — the AU BAS workbook (Jira 7.x) handles that. This
   * endpoint is the snapshot the dashboard needs to render the BAS
   * tile and the user uses to cross-check their TB.
   */
  async bas(workspaceId, query) {
    const settings = await BusinessSettings.findOne({
      where: { workspace_id: workspaceId },
    });
    if (!settings?.is_gst_registered) {
      throw new ValidationError(
        'BAS is only available for GST-registered workspaces. Enable GST in Business Settings to use this report.',
      );
    }

    await ensureDefaultChart(workspaceId);

    const { from, to } = query;

    const journalWhere = { workspace_id: workspaceId };
    const journalAnd = [];
    if (from) journalAnd.push({ date: { [Op.gte]: from } });
    if (to) journalAnd.push({ date: { [Op.lte]: to } });
    if (journalAnd.length) journalWhere[Op.and] = journalAnd;

    // Pull the system accounts we need. `bas` only cares about a
    // handful of accounts so we look them up by system_key once.
    const SYSTEM_KEYS = [
      'gst_collected',
      'gst_paid',
      'sales_income',
      'shipping_income',
      'wages_expense',
      'payg_withholding_payable',
    ];
    const accounts = await Account.findAll({
      where: {
        workspace_id: workspaceId,
        system_key: { [Op.in]: SYSTEM_KEYS },
      },
      attributes: ['id', 'system_key'],
      raw: true,
    });
    const idsByKey = Object.fromEntries(accounts.map((a) => [a.system_key, a.id]));

    // Grouped sum by account_id — single query covers every label we
    // need. Filtered to journals in the period.
    const ids = Object.values(idsByKey);
    const sums =
      ids.length === 0
        ? []
        : await JournalEntry.findAll({
            attributes: [
              'account_id',
              [fn('SUM', col('JournalEntry.debit')), 'total_debit'],
              [fn('SUM', col('JournalEntry.credit')), 'total_credit'],
            ],
            where: {
              workspace_id: workspaceId,
              account_id: { [Op.in]: ids },
            },
            include: [
              {
                model: Journal,
                attributes: [],
                required: true,
                where: journalWhere,
              },
            ],
            group: ['JournalEntry.account_id'],
            raw: true,
          });

    // Map account_id → { dr, cr } for label lookups.
    const byAccountId = Object.fromEntries(
      sums.map((s) => [
        s.account_id,
        { dr: round2(Number(s.total_debit)), cr: round2(Number(s.total_credit)) },
      ]),
    );
    const balanceFor = (system_key, side) => {
      const id = idsByKey[system_key];
      if (!id) return 0;
      const s = byAccountId[id] || { dr: 0, cr: 0 };
      // For CR-natured accounts (GST collected, PAYG, income), report
      // `cr - dr` so a refund/adjustment that DR's the account
      // correctly reduces the label. For DR-natured (GST paid, wages
      // expense), report `dr - cr`.
      return side === 'cr' ? round2(s.cr - s.dr) : round2(s.dr - s.cr);
    };

    const gstCollected = balanceFor('gst_collected', 'cr');
    const gstPaid = balanceFor('gst_paid', 'dr');
    const wages = balanceFor('wages_expense', 'dr');
    const paygWithheld = balanceFor('payg_withholding_payable', 'cr');
    const salesExGst = balanceFor('sales_income', 'cr');
    const shippingExGst = balanceFor('shipping_income', 'cr');
    // G1 is GST-INCLUSIVE total sales — i.e. ex-GST sales + GST
    // collected on those sales. Our chart already separates the two,
    // so we recombine for the BAS label.
    const g1TotalSales = round2(salesExGst + shippingExGst + gstCollected);

    const netGst = round2(gstCollected - gstPaid);
    const totalOwed = round2(Math.max(0, netGst) + paygWithheld);
    const totalRefund = round2(Math.max(0, -netGst));

    return {
      data: {
        from: from || null,
        to: to || null,
        basis: query.basis,
        labels: {
          G1: { label: 'Total sales (GST-inclusive)', amount: g1TotalSales },
          '1A': { label: 'GST on sales', amount: gstCollected },
          '1B': { label: 'GST on purchases', amount: gstPaid },
          W1: { label: 'Total salary, wages and other payments', amount: wages },
          W2: { label: 'Amounts withheld from W1 (PAYG)', amount: paygWithheld },
        },
        // The settlement figures the bookkeeper actually wants to see.
        net_gst: netGst, // > 0 → owe to ATO; < 0 → refund due
        total_owed: totalOwed,
        total_refund: totalRefund,
      },
    };
  },
};
