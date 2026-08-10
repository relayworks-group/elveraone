import { Router } from 'express';
import { authRoutes } from './modules/auth/auth.routes.js';
import { workspaceRoutes } from './modules/workspace/workspace.routes.js';
import { productRoutes } from './modules/product/product.routes.js';
import { categoryRoutes } from './modules/category/category.routes.js';
import { discountCodeRoutes } from './modules/discount-code/discount-code.routes.js';
import { inventoryRoutes } from './modules/inventory/inventory.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { storefrontRoutes } from './modules/storefront/storefront.routes.js';
import { mediaRoutes } from './modules/media/media.routes.js';
import { publicRoutes } from './modules/public/public.routes.js';
import { orderRoutes } from './modules/order/order.routes.js';
import { accountRoutes } from './modules/account/account.routes.js';
import { customerRoutes } from './modules/customer/customer.routes.js';
import { customerSegmentRoutes } from './modules/customer/customer-segment.routes.js';
import { invoiceRoutes } from './modules/invoice/invoice.routes.js';
import { journalRoutes } from './modules/journal/journal.routes.js';
import { reportRoutes } from './modules/report/report.routes.js';
import { connectRoutes } from './modules/payments/connect.routes.js';
import { staffRoutes } from './modules/payroll/staff.routes.js';
import { payrunRoutes } from './modules/payroll/payrun.routes.js';
import { superContributionRoutes } from './modules/payroll/super-contribution.routes.js';
import { posRoutes } from './modules/pos/pos.routes.js';
import { expenseRoutes } from './modules/expense/expense.routes.js';
import { purchaseOrderRoutes } from './modules/purchase-order/purchase-order.routes.js';
import { campaignRoutes } from './modules/campaign/campaign.routes.js';
import { smsRoutes } from './modules/sms/sms.routes.js';
import { bankAccountRoutes } from './modules/bank-account/bank-account.routes.js';
import { bankingRoutes } from './modules/banking/banking.routes.js';
import { importedTransactionRoutes } from './modules/imported-transaction/imported-transaction.routes.js';
import { reconciliationRoutes } from './modules/reconciliation/reconciliation.routes.js';
import { reconciliationRuleRoutes } from './modules/reconciliation/reconciliation-rule.routes.js';

const router = Router();

// Public routes (no auth)
router.use('/auth', authRoutes);
router.use('/public', publicRoutes);

// Protected routes (auth + workspace middleware applied per-module)
router.use('/workspaces', workspaceRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/discount-codes', discountCodeRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/uploads', uploadRoutes);
// Ticket-spec path alias: same router, same controller, same RBAC table entry.
// Both `/v1/uploads/presign` and `/v1/files/presign` reach the same handler.
router.use('/files', uploadRoutes);
router.use('/ai', aiRoutes);
router.use('/storefront', storefrontRoutes);
router.use('/media', mediaRoutes);
router.use('/orders', orderRoutes);
router.use('/accounts', accountRoutes);
router.use('/customers', customerRoutes);
router.use('/customer-segments', customerSegmentRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/journals', journalRoutes);
router.use('/reports', reportRoutes);
router.use('/payments', connectRoutes);
router.use('/staff', staffRoutes);
router.use('/payruns', payrunRoutes);
router.use('/super-contributions', superContributionRoutes);
router.use('/pos', posRoutes);
router.use('/expenses', expenseRoutes);
router.use('/purchase-orders', purchaseOrderRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/sms', smsRoutes);
router.use('/bank-accounts', bankAccountRoutes);
router.use('/banking', bankingRoutes);
router.use('/imported-transactions', importedTransactionRoutes);
router.use('/reconciliation', reconciliationRoutes);
router.use('/reconciliation-rules', reconciliationRuleRoutes);
// router.use('/products', productRoutes);
// router.use('/orders', orderRoutes);
// router.use('/accounts', accountRoutes);
// router.use('/journals', journalRoutes);
// router.use('/banking', bankRoutes);
// router.use('/customers', crmRoutes);
// router.use('/expenses', expenseRoutes);
// router.use('/purchase-orders', purchaseOrderRoutes);
// router.use('/payroll', payrollRoutes);
// router.use('/billing', billingRoutes);
// router.use('/ai', aiRoutes);

// Temporary root route to verify the API is running
router.get('/', (_req, res) => {
  res.json({ message: 'Elvera API v1' });
});

export { router };
