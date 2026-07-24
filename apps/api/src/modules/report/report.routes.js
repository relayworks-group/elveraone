import { Router } from 'express';
import {
  TrialBalanceQuerySchema,
  BalanceSheetQuerySchema,
  ProfitAndLossQuerySchema,
  CashFlowQuerySchema,
  BasQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { reportController } from './report.controller.js';

const reportRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize
// middleware. See middleware/permissions.js — reports are viewer-tier
// except for the BAS workbook which requires admin.
reportRoutes.get(
  '/trial-balance',
  validate({ query: TrialBalanceQuerySchema }),
  reportController.trialBalance,
);
reportRoutes.get(
  '/balance-sheet',
  validate({ query: BalanceSheetQuerySchema }),
  reportController.balanceSheet,
);
reportRoutes.get(
  '/profit-and-loss',
  validate({ query: ProfitAndLossQuerySchema }),
  reportController.profitAndLoss,
);
reportRoutes.get('/cash-flow', validate({ query: CashFlowQuerySchema }), reportController.cashFlow);
reportRoutes.get('/bas', validate({ query: BasQuerySchema }), reportController.bas);

export { reportRoutes };
