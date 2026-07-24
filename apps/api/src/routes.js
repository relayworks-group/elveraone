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
import { publicRoutes } from './modules/public/public.routes.js';
import { customerRoutes } from './modules/crm/customer.routes.js';
import { segmentRoutes } from './modules/crm/segment.routes.js';
import { campaignRoutes } from './modules/campaign/campaign.routes.js';
import { accountRoutes } from './modules/account/account.routes.js';
import { journalRoutes } from './modules/journal/journal.routes.js';
import { orderRoutes } from './modules/order/order.routes.js';
import { invoiceRoutes } from './modules/invoice/invoice.routes.js';
import { expenseRoutes } from './modules/expense/expense.routes.js';
import { purchaseOrderRoutes } from './modules/purchase-order/purchase-order.routes.js';
import { posRoutes } from './modules/pos/pos.routes.js';
import { payrollRoutes } from './modules/payroll/payroll.routes.js';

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
// CRM & Marketing (EPIC 7)
router.use('/customers', customerRoutes);
router.use('/customer-segments', segmentRoutes);
router.use('/campaigns', campaignRoutes);
// Accounting foundation + POS, Expenses, Purchase Orders (EPIC 8)
router.use('/accounts', accountRoutes);
router.use('/journals', journalRoutes);
router.use('/orders', orderRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/expenses', expenseRoutes);
router.use('/purchase-orders', purchaseOrderRoutes);
router.use('/pos', posRoutes);
// Payroll (EPIC 9)
router.use('/payroll', payrollRoutes);
// router.use('/banking', bankRoutes);
// router.use('/billing', billingRoutes);

// Temporary root route to verify the API is running
router.get('/', (_req, res) => {
  res.json({ message: 'Elvera API v1' });
});

export { router };
