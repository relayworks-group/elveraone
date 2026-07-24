import { sequelize } from '../connection.js';
import { User } from './User.js';
import { Workspace } from './Workspace.js';
import { WorkspaceMember } from './WorkspaceMember.js';
import { BusinessSettings } from './BusinessSettings.js';
import { WorkspaceInvite } from './WorkspaceInvite.js';
import { Product } from './Product.js';
import { ProductVariation } from './ProductVariation.js';
import { Category } from './Category.js';
import { DiscountCode } from './DiscountCode.js';
import { StoreSettings } from './StoreSettings.js';
import { StorePage } from './StorePage.js';
import { StorePageVersion } from './StorePageVersion.js';
import { Customer } from './Customer.js';
import { CustomerInteraction } from './CustomerInteraction.js';
import { CustomerSegment } from './CustomerSegment.js';
import { CustomerSegmentMember } from './CustomerSegmentMember.js';
import { Campaign } from './Campaign.js';
import { CampaignSend } from './CampaignSend.js';
import { Account } from './Account.js';
import { JournalEntry } from './JournalEntry.js';
import { Transaction } from './Transaction.js';
import { Order } from './Order.js';
import { OrderItem } from './OrderItem.js';
import { Invoice } from './Invoice.js';
import { InvoiceItem } from './InvoiceItem.js';
import { Expense } from './Expense.js';
import { PurchaseOrder } from './PurchaseOrder.js';
import { PurchaseOrderItem } from './PurchaseOrderItem.js';
import { StaffMember } from './StaffMember.js';
import { Payrun } from './Payrun.js';
import { PayrunItem } from './PayrunItem.js';
import { SuperContribution } from './SuperContribution.js';

// User <-> Workspace (through WorkspaceMember)
User.belongsToMany(Workspace, {
  through: WorkspaceMember,
  foreignKey: 'user_id',
  otherKey: 'workspace_id',
  as: 'workspaces',
});
Workspace.belongsToMany(User, {
  through: WorkspaceMember,
  foreignKey: 'workspace_id',
  otherKey: 'user_id',
  as: 'members',
});

User.hasMany(WorkspaceMember, { foreignKey: 'user_id', as: 'memberships' });
WorkspaceMember.belongsTo(User, { foreignKey: 'user_id' });
WorkspaceMember.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Workspace.hasMany(WorkspaceMember, { foreignKey: 'workspace_id' });

// Workspace <-> BusinessSettings (1:1)
Workspace.hasOne(BusinessSettings, { foreignKey: 'workspace_id', as: 'businessSettings' });
BusinessSettings.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> WorkspaceInvite
Workspace.hasMany(WorkspaceInvite, { foreignKey: 'workspace_id', as: 'invites' });
WorkspaceInvite.belongsTo(Workspace, { foreignKey: 'workspace_id' });
WorkspaceInvite.belongsTo(User, { foreignKey: 'invited_by', as: 'inviter' });

// Workspace <-> Product
Workspace.hasMany(Product, { foreignKey: 'workspace_id', as: 'products' });
Product.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Product <-> ProductVariation (one-to-many)
Product.hasMany(ProductVariation, { foreignKey: 'product_id', as: 'variations' });
ProductVariation.belongsTo(Product, { foreignKey: 'product_id' });
// Workspace also tracks variations directly (denormalised workspace_id on
// the row) so workspace-scoped queries don't need a JOIN through products.
Workspace.hasMany(ProductVariation, { foreignKey: 'workspace_id' });
ProductVariation.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> Category
Workspace.hasMany(Category, { foreignKey: 'workspace_id', as: 'categories' });
Category.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Product <-> Category (many products per category; nullable)
Category.hasMany(Product, { foreignKey: 'category_id', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });

// Workspace <-> DiscountCode
Workspace.hasMany(DiscountCode, { foreignKey: 'workspace_id', as: 'discountCodes' });
DiscountCode.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> StoreSettings (1:1, auto-created on first GET)
Workspace.hasOne(StoreSettings, { foreignKey: 'workspace_id', as: 'storeSettings' });
StoreSettings.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> StorePage (1:N — singletons + per-category overrides + custom)
Workspace.hasMany(StorePage, { foreignKey: 'workspace_id', as: 'storePages' });
StorePage.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// StorePage <-> StorePageVersion (1:N). live_version_id on StorePage points
// at the version currently served; the publish flow swaps this atomically.
StorePage.hasMany(StorePageVersion, { foreignKey: 'page_id', as: 'versions' });
StorePageVersion.belongsTo(StorePage, { foreignKey: 'page_id' });
StorePage.belongsTo(StorePageVersion, { foreignKey: 'live_version_id', as: 'liveVersion' });
Workspace.hasMany(StorePageVersion, { foreignKey: 'workspace_id' });
StorePageVersion.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// ─── CRM & Marketing (EPIC 7) ───

// Workspace <-> Customer
Workspace.hasMany(Customer, { foreignKey: 'workspace_id', as: 'customers' });
Customer.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Customer <-> CustomerInteraction (one-to-many activity log)
Customer.hasMany(CustomerInteraction, { foreignKey: 'customer_id', as: 'interactions' });
CustomerInteraction.belongsTo(Customer, { foreignKey: 'customer_id' });
Workspace.hasMany(CustomerInteraction, { foreignKey: 'workspace_id' });
CustomerInteraction.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> CustomerSegment, and static membership through the join table
Workspace.hasMany(CustomerSegment, { foreignKey: 'workspace_id', as: 'customerSegments' });
CustomerSegment.belongsTo(Workspace, { foreignKey: 'workspace_id' });
CustomerSegment.hasMany(CustomerSegmentMember, { foreignKey: 'segment_id', as: 'members' });
CustomerSegmentMember.belongsTo(CustomerSegment, { foreignKey: 'segment_id' });
CustomerSegmentMember.belongsTo(Customer, { foreignKey: 'customer_id' });
Workspace.hasMany(CustomerSegmentMember, { foreignKey: 'workspace_id' });

// Workspace <-> Campaign, Campaign <-> segment target + per-send fan-out rows
Workspace.hasMany(Campaign, { foreignKey: 'workspace_id', as: 'campaigns' });
Campaign.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Campaign.belongsTo(CustomerSegment, { foreignKey: 'segment_id', as: 'segment' });
Campaign.hasMany(CampaignSend, { foreignKey: 'campaign_id', as: 'sends' });
CampaignSend.belongsTo(Campaign, { foreignKey: 'campaign_id' });
CampaignSend.belongsTo(Customer, { foreignKey: 'customer_id' });
Workspace.hasMany(CampaignSend, { foreignKey: 'workspace_id' });

// ─── Accounting, Sales & Purchasing (EPIC 8 + accounting foundation) ───

// Chart of accounts
Workspace.hasMany(Account, { foreignKey: 'workspace_id', as: 'accounts' });
Account.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Double-entry ledger: a journal entry (header) has many transactions (lines),
// each posting a debit/credit against an account.
Workspace.hasMany(JournalEntry, { foreignKey: 'workspace_id', as: 'journalEntries' });
JournalEntry.belongsTo(Workspace, { foreignKey: 'workspace_id' });
JournalEntry.hasMany(Transaction, { foreignKey: 'journal_entry_id', as: 'lines' });
Transaction.belongsTo(JournalEntry, { foreignKey: 'journal_entry_id' });
Transaction.belongsTo(Account, { foreignKey: 'account_id', as: 'account' });
Account.hasMany(Transaction, { foreignKey: 'account_id' });
Workspace.hasMany(Transaction, { foreignKey: 'workspace_id' });
Transaction.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Orders + line items
Workspace.hasMany(Order, { foreignKey: 'workspace_id', as: 'orders' });
Order.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Order.hasMany(OrderItem, { foreignKey: 'order_id', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'order_id' });
Order.belongsTo(Customer, { foreignKey: 'customer_id', as: 'customer' });
Workspace.hasMany(OrderItem, { foreignKey: 'workspace_id' });

// Invoices + line items
Workspace.hasMany(Invoice, { foreignKey: 'workspace_id', as: 'invoices' });
Invoice.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Invoice.hasMany(InvoiceItem, { foreignKey: 'invoice_id', as: 'items' });
InvoiceItem.belongsTo(Invoice, { foreignKey: 'invoice_id' });
Invoice.belongsTo(Customer, { foreignKey: 'customer_id', as: 'customer' });
Invoice.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });
Workspace.hasMany(InvoiceItem, { foreignKey: 'workspace_id' });

// Expenses
Workspace.hasMany(Expense, { foreignKey: 'workspace_id', as: 'expenses' });
Expense.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Expense.belongsTo(Account, { foreignKey: 'category_account_id', as: 'categoryAccount' });

// Purchase orders + line items
Workspace.hasMany(PurchaseOrder, { foreignKey: 'workspace_id', as: 'purchaseOrders' });
PurchaseOrder.belongsTo(Workspace, { foreignKey: 'workspace_id' });
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: 'purchase_order_id', as: 'items' });
PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: 'purchase_order_id' });
PurchaseOrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Workspace.hasMany(PurchaseOrderItem, { foreignKey: 'workspace_id' });

// ─── Payroll (EPIC 9) ───

// Staff members
Workspace.hasMany(StaffMember, { foreignKey: 'workspace_id', as: 'staffMembers' });
StaffMember.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Pay runs + line items (one line per staff member)
Workspace.hasMany(Payrun, { foreignKey: 'workspace_id', as: 'payruns' });
Payrun.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Payrun.hasMany(PayrunItem, { foreignKey: 'payrun_id', as: 'items' });
PayrunItem.belongsTo(Payrun, { foreignKey: 'payrun_id' });
PayrunItem.belongsTo(StaffMember, { foreignKey: 'staff_member_id', as: 'staffMember' });
Workspace.hasMany(PayrunItem, { foreignKey: 'workspace_id' });

// Superannuation contributions
Workspace.hasMany(SuperContribution, { foreignKey: 'workspace_id', as: 'superContributions' });
SuperContribution.belongsTo(Workspace, { foreignKey: 'workspace_id' });
SuperContribution.belongsTo(StaffMember, { foreignKey: 'staff_member_id', as: 'staffMember' });
SuperContribution.belongsTo(Payrun, { foreignKey: 'payrun_id', as: 'payrun' });

const db = {
  sequelize,
  User,
  Workspace,
  WorkspaceMember,
  BusinessSettings,
  WorkspaceInvite,
  Product,
  ProductVariation,
  Category,
  DiscountCode,
  StoreSettings,
  StorePage,
  StorePageVersion,
  Customer,
  CustomerInteraction,
  CustomerSegment,
  CustomerSegmentMember,
  Campaign,
  CampaignSend,
  Account,
  JournalEntry,
  Transaction,
  Order,
  OrderItem,
  Invoice,
  InvoiceItem,
  Expense,
  PurchaseOrder,
  PurchaseOrderItem,
  StaffMember,
  Payrun,
  PayrunItem,
  SuperContribution,
};

export { db };
