import { Router } from 'express';
import {
  BasiqConnectInitSchema,
  BasiqConnectFinaliseSchema,
  PlaidConnectInitSchema,
  PlaidConnectFinaliseSchema,
  BankSyncRequestSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { bankingController } from './banking.controller.js';

const bankingRoutes = Router();

// Auth + workspace context + RBAC handled globally by the authorize middleware.
// Everything except the overview is admin-tier — these endpoints create and
// destroy bank consent (see middleware/permissions.js).

bankingRoutes.get('/', bankingController.overview);
bankingRoutes.get('/connections', bankingController.listConnections);

bankingRoutes.post(
  '/basiq/connect-init',
  validate({ body: BasiqConnectInitSchema }),
  bankingController.basiqConnectInit,
);
bankingRoutes.post(
  '/basiq/connect-finalise',
  validate({ body: BasiqConnectFinaliseSchema }),
  bankingController.basiqConnectFinalise,
);

bankingRoutes.post(
  '/plaid/connect-init',
  validate({ body: PlaidConnectInitSchema }),
  bankingController.plaidConnectInit,
);
bankingRoutes.post(
  '/plaid/connect-finalise',
  validate({ body: PlaidConnectFinaliseSchema }),
  bankingController.plaidConnectFinalise,
);

bankingRoutes.post('/sync', validate({ body: BankSyncRequestSchema }), bankingController.sync);
bankingRoutes.delete('/connections/:id', bankingController.disconnect);

export { bankingRoutes };
