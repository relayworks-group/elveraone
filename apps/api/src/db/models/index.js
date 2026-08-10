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
import { Order } from './Order.js';
import { OrderItem } from './OrderItem.js';
import { StripeEvent } from './StripeEvent.js';
import { Account } from './Account.js';
import { Journal } from './Journal.js';
import { JournalEntry } from './JournalEntry.js';
import { Customer } from './Customer.js';
import { CustomerInteraction } from './CustomerInteraction.js';
import { CustomerSegment } from './CustomerSegment.js';
import { CustomerSegmentMember } from './CustomerSegmentMember.js';
import { Invoice } from './Invoice.js';
import { InvoiceItem } from './InvoiceItem.js';
import { InvoiceEvent } from './InvoiceEvent.js';
import { InvoicePayment } from './InvoicePayment.js';
import { MediaAsset } from './MediaAsset.js';
import { SavedSection } from './SavedSection.js';
import { StaffMember } from './StaffMember.js';
import { Payrun } from './Payrun.js';
import { PayrunItem } from './PayrunItem.js';
import { SuperContribution } from './SuperContribution.js';
import { Expense } from './Expense.js';
import { PurchaseOrder } from './PurchaseOrder.js';
import { PurchaseOrderItem } from './PurchaseOrderItem.js';
import { Campaign } from './Campaign.js';
import { CampaignSend } from './CampaignSend.js';
import { AiUsage } from './AiUsage.js';
import { BankAccount } from './BankAccount.js';
import { BasiqConnection } from './BasiqConnection.js';
import { PlaidConnection } from './PlaidConnection.js';
import { ImportedTransaction } from './ImportedTransaction.js';
import { ReconciliationRule } from './ReconciliationRule.js';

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
StorePage.hasMany(StorePageVersion, { foreignKey: 'page_id', as: 'versions' });
StorePageVersion.belongsTo(StorePage, { foreignKey: 'page_id' });
StorePage.belongsTo(StorePageVersion, { foreignKey: 'live_version_id', as: 'liveVersion' });
Workspace.hasMany(StorePageVersion, { foreignKey: 'workspace_id' });
StorePageVersion.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> SavedSection (reusable storefront sections)
Workspace.hasMany(SavedSection, { foreignKey: 'workspace_id', as: 'savedSections' });
SavedSection.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> Order
Workspace.hasMany(Order, { foreignKey: 'workspace_id', as: 'orders' });
Order.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Order <-> OrderItem (1:N). Items are cascade-deleted with the order.
Order.hasMany(OrderItem, { foreignKey: 'order_id', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'order_id' });
Workspace.hasMany(OrderItem, { foreignKey: 'workspace_id' });
OrderItem.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Order -> DiscountCode (FK nullable so a deleted code doesn't break
Order.belongsTo(DiscountCode, { foreignKey: 'discount_code_id', as: 'discountCode' });

// OrderItem -> Product (FK nullable for the same reason).
OrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

// Workspace <-> Account (chart of accounts).
Workspace.hasMany(Account, { foreignKey: 'workspace_id', as: 'accounts' });
Account.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Workspace <-> Journal (header) <-> JournalEntry (lines).
Workspace.hasMany(Journal, { foreignKey: 'workspace_id', as: 'journals' });
Journal.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Journal.hasMany(JournalEntry, { foreignKey: 'journal_id', as: 'entries' });
JournalEntry.belongsTo(Journal, { foreignKey: 'journal_id' });
Workspace.hasMany(JournalEntry, { foreignKey: 'workspace_id' });
JournalEntry.belongsTo(Workspace, { foreignKey: 'workspace_id' });
JournalEntry.belongsTo(Account, { foreignKey: 'account_id', as: 'account' });
Account.hasMany(JournalEntry, { foreignKey: 'account_id', as: 'entries' });

// Workspace <-> Customer (1:N). Customers link to orders loosely by
Workspace.hasMany(Customer, { foreignKey: 'workspace_id', as: 'customers' });
Customer.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Customer <-> CustomerInteraction (1:N). Cascade-deletes with the
Customer.hasMany(CustomerInteraction, { foreignKey: 'customer_id', as: 'interactions' });
CustomerInteraction.belongsTo(Customer, { foreignKey: 'customer_id' });
Workspace.hasMany(CustomerInteraction, { foreignKey: 'workspace_id' });
CustomerInteraction.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Customer segments + membership (static segments only — criteria
Workspace.hasMany(CustomerSegment, { foreignKey: 'workspace_id', as: 'customerSegments' });
CustomerSegment.belongsTo(Workspace, { foreignKey: 'workspace_id' });

CustomerSegment.belongsToMany(Customer, {
  through: CustomerSegmentMember,
  foreignKey: 'segment_id',
  otherKey: 'customer_id',
  as: 'members',
});
Customer.belongsToMany(CustomerSegment, {
  through: CustomerSegmentMember,
  foreignKey: 'customer_id',
  otherKey: 'segment_id',
  as: 'segments',
});
CustomerSegment.hasMany(CustomerSegmentMember, { foreignKey: 'segment_id', as: 'memberRows' });
CustomerSegmentMember.belongsTo(CustomerSegment, { foreignKey: 'segment_id' });
CustomerSegmentMember.belongsTo(Customer, { foreignKey: 'customer_id' });
// Workspace <-> Invoice + InvoiceItem. Items cascade-delete with the
Workspace.hasMany(Invoice, { foreignKey: 'workspace_id' });
Invoice.belongsTo(Workspace, { foreignKey: 'workspace_id' });
// A POS sale raises one invoice per order (Jira 8.1). Nullable — storefront
// and manual invoices have no originating order.
Order.hasOne(Invoice, { foreignKey: 'order_id', as: 'invoice' });
Invoice.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });

// Expenses (Jira 8.3) — workspace-scoped, optionally categorised to an
// expense account and funded from a bank/payable account.
Workspace.hasMany(Expense, { foreignKey: 'workspace_id', as: 'expenses' });
Expense.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Expense.belongsTo(Account, { foreignKey: 'account_id', as: 'account' });
Expense.belongsTo(Account, { foreignKey: 'paid_from_account_id', as: 'paidFrom' });

// Purchase orders (Jira 8.4 / 8.5). Items cascade-delete with the PO; each
// line optionally references a product (existing or newly introduced).
Workspace.hasMany(PurchaseOrder, { foreignKey: 'workspace_id', as: 'purchaseOrders' });
PurchaseOrder.belongsTo(Workspace, { foreignKey: 'workspace_id' });
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: 'purchase_order_id', as: 'items' });
PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: 'purchase_order_id' });
PurchaseOrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Workspace.hasMany(PurchaseOrderItem, { foreignKey: 'workspace_id' });
PurchaseOrderItem.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Invoice.hasMany(InvoiceItem, { foreignKey: 'invoice_id', as: 'items' });
InvoiceItem.belongsTo(Invoice, { foreignKey: 'invoice_id' });
Workspace.hasMany(InvoiceItem, { foreignKey: 'workspace_id' });
InvoiceItem.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Invoice <-> InvoiceEvent (1:N). Events cascade with the invoice
Invoice.hasMany(InvoiceEvent, { foreignKey: 'invoice_id', as: 'events' });
InvoiceEvent.belongsTo(Invoice, { foreignKey: 'invoice_id' });
Workspace.hasMany(InvoiceEvent, { foreignKey: 'workspace_id' });
InvoiceEvent.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Invoice <-> InvoicePayment (1:N) — Jira 5.3. A payment links to the
Invoice.hasMany(InvoicePayment, { foreignKey: 'invoice_id', as: 'payments' });
InvoicePayment.belongsTo(Invoice, { foreignKey: 'invoice_id' });
Workspace.hasMany(InvoicePayment, { foreignKey: 'workspace_id' });
InvoicePayment.belongsTo(Workspace, { foreignKey: 'workspace_id' });
InvoicePayment.belongsTo(Account, { foreignKey: 'bank_account_id', as: 'bankAccount' });
InvoicePayment.belongsTo(Journal, { foreignKey: 'journal_id', as: 'journal' });

// Workspace <-> Campaign (1:N). A campaign optionally targets a segment
// (SET NULL if the segment is deleted so the campaign history survives).
Workspace.hasMany(Campaign, { foreignKey: 'workspace_id', as: 'campaigns' });
Campaign.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Campaign.belongsTo(CustomerSegment, { foreignKey: 'segment_id', as: 'segment' });

// Campaign <-> CampaignSend (1:N). Sends cascade-delete with the campaign.
Campaign.hasMany(CampaignSend, { foreignKey: 'campaign_id', as: 'sends' });
CampaignSend.belongsTo(Campaign, { foreignKey: 'campaign_id' });
Workspace.hasMany(CampaignSend, { foreignKey: 'workspace_id' });
CampaignSend.belongsTo(Workspace, { foreignKey: 'workspace_id' });
CampaignSend.belongsTo(Customer, { foreignKey: 'customer_id', as: 'customer' });

// Staff members (Jira 9.1) — workspace-scoped, with column-encrypted PII.
Workspace.hasMany(StaffMember, { foreignKey: 'workspace_id', as: 'staff' });
StaffMember.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Pay runs (Jira 9.2). Items cascade with the run; each line links to a staff
// member (SET NULL so a deleted staff member keeps the historical line).
Workspace.hasMany(Payrun, { foreignKey: 'workspace_id', as: 'payruns' });
Payrun.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Payrun.hasMany(PayrunItem, { foreignKey: 'payrun_id', as: 'items' });
PayrunItem.belongsTo(Payrun, { foreignKey: 'payrun_id' });
PayrunItem.belongsTo(StaffMember, { foreignKey: 'staff_id', as: 'staff' });
Workspace.hasMany(PayrunItem, { foreignKey: 'workspace_id' });
PayrunItem.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Super contributions (Jira 9.5) — per-fund obligation to remit accrued super.
Workspace.hasMany(SuperContribution, { foreignKey: 'workspace_id', as: 'superContributions' });
SuperContribution.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Bank feeds (Jira 6.1). A bank account is the merchant-facing feed; its
// chart_account_id is the asset account reconciliation posts the bank leg into.
Workspace.hasMany(BankAccount, { foreignKey: 'workspace_id', as: 'bankAccounts' });
BankAccount.belongsTo(Workspace, { foreignKey: 'workspace_id' });
BankAccount.belongsTo(Account, { foreignKey: 'chart_account_id', as: 'chartAccount' });
Account.hasMany(BankAccount, { foreignKey: 'chart_account_id', as: 'bankFeeds' });

// Provider connections (Jira 6.3 / 6.4 / 6.6). These are the polymorphic
// parents of bank_accounts.connection_id — no association, since one column
// cannot reference two tables; `provider` disambiguates at the service layer.
Workspace.hasMany(BasiqConnection, { foreignKey: 'workspace_id', as: 'basiqConnections' });
BasiqConnection.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Workspace.hasMany(PlaidConnection, { foreignKey: 'workspace_id', as: 'plaidConnections' });
PlaidConnection.belongsTo(Workspace, { foreignKey: 'workspace_id' });

// Imported transactions (Jira 6.5 / 6.7) — raw feed rows, cascading with their
// bank account. suggestedAccount/suggestedRule carry the rules-engine hint;
// matchedJournal is the GL row a completed match produced (or, for an already
// correctly funded expense, that expense's own journal).
Workspace.hasMany(ImportedTransaction, { foreignKey: 'workspace_id', as: 'importedTransactions' });
ImportedTransaction.belongsTo(Workspace, { foreignKey: 'workspace_id' });
BankAccount.hasMany(ImportedTransaction, { foreignKey: 'bank_account_id', as: 'transactions' });
ImportedTransaction.belongsTo(BankAccount, { foreignKey: 'bank_account_id', as: 'bankAccount' });
ImportedTransaction.belongsTo(Account, {
  foreignKey: 'suggested_account_id',
  as: 'suggestedAccount',
});
ImportedTransaction.belongsTo(Journal, { foreignKey: 'matched_journal_id', as: 'matchedJournal' });
ImportedTransaction.belongsTo(ReconciliationRule, {
  foreignKey: 'suggested_rule_id',
  as: 'suggestedRule',
});

// Reconciliation rules (Jira 6.9). bank_account_id null = applies to all feeds.
Workspace.hasMany(ReconciliationRule, {
  foreignKey: 'workspace_id',
  as: 'reconciliationRules',
});
ReconciliationRule.belongsTo(Workspace, { foreignKey: 'workspace_id' });
ReconciliationRule.belongsTo(BankAccount, { foreignKey: 'bank_account_id', as: 'bankAccount' });
ReconciliationRule.belongsTo(Account, { foreignKey: 'action_account_id', as: 'actionAccount' });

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
  Order,
  OrderItem,
  StripeEvent,
  Account,
  Journal,
  JournalEntry,
  Customer,
  CustomerInteraction,
  CustomerSegment,
  CustomerSegmentMember,
  Invoice,
  InvoiceItem,
  InvoiceEvent,
  InvoicePayment,
  MediaAsset,
  SavedSection,
  StaffMember,
  Payrun,
  PayrunItem,
  SuperContribution,
  Expense,
  PurchaseOrder,
  PurchaseOrderItem,
  Campaign,
  CampaignSend,
  AiUsage,
  BankAccount,
  BasiqConnection,
  PlaidConnection,
  ImportedTransaction,
  ReconciliationRule,
};

export { db };
