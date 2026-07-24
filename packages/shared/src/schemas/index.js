export {
  RegisterSchema,
  LoginSchema,
  VerifyEmailSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  UpdateProfileSchema,
  ChangePasswordSchema,
  NotificationPreferencesSchema,
} from './auth.js';
export {
  CreateWorkspaceSchema,
  InviteMemberSchema,
  ChangeRoleSchema,
  AcceptInviteSchema,
  UpdateBusinessSettingsSchema,
  UpdateWorkspaceSchema,
} from './workspace.js';
export {
  ProductCreateSchema,
  ProductUpdateSchema,
  ProductQuerySchema,
  VariationCreateSchema,
  VariationUpdateSchema,
  VariationTypeSchema,
} from './product.js';
export {
  PresignUploadSchema,
  UploadPurposeSchema,
  ALLOWED_IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
} from './upload.js';
export { InventoryQuerySchema } from './inventory.js';
export { CategoryCreateSchema, CategoryUpdateSchema, CategoryQuerySchema } from './category.js';
export { ProductCopySchema } from './ai.js';
export {
  DiscountCodeCreateSchema,
  DiscountCodeUpdateSchema,
  DiscountCodeQuerySchema,
  DiscountTypeEnum,
  AppliesToEnum,
  CombineModeEnum,
  TriggerEnum,
  PerCustomerRuleEnum,
  isProductEligibleForDiscount,
  applyDiscountToLines,
  isCustomerEligibleForDiscount,
  canCombineDiscounts,
  isCustomerWithinPerCustomerLimit,
} from './discount-code.js';
export { UpdateStoreSettingsSchema } from './store-settings.js';
export {
  CustomerCreateSchema,
  CustomerUpdateSchema,
  CustomerQuerySchema,
  InteractionCreateSchema,
  InteractionQuerySchema,
  InteractionTypeSchema,
  InteractionTypeEnum,
} from './customer.js';
export {
  SegmentCreateSchema,
  SegmentUpdateSchema,
  SegmentQuerySchema,
  SegmentMembersSchema,
  SegmentCriteriaSchema,
  SegmentKindSchema,
  SegmentKindEnum,
  evaluateSegmentCriteria,
} from './customer-segment.js';
export {
  CampaignCreateSchema,
  CampaignUpdateSchema,
  CampaignQuerySchema,
  CampaignSendSchema,
  CampaignSendsQuerySchema,
  ChannelSchema,
  ChannelEnum,
  CampaignStatusSchema,
  CampaignStatusEnum,
  renderTemplate,
} from './campaign.js';
export {
  BlockSchema,
  BlockInputSchema,
  BlockTypeEnum,
  BLOCK_TYPES,
  BLOCK_DATA_SCHEMAS,
  PageTypeEnum,
  CreateStorePageSchema,
  UpdateStorePageSchema,
  StorePageQuerySchema,
  AppendBlockSchema,
  UpdateBlockSchema,
  ReorderBlocksSchema,
  VersionStatusEnum,
  CreateStorePageVersionSchema,
  UpdateStorePageVersionSchema,
} from './store-page.js';

// ─── Accounting & EPIC 8 (POS, Expenses, Purchase Orders) ───
export {
  AccountCreateSchema,
  AccountUpdateSchema,
  AccountQuerySchema,
  AccountTypeSchema,
  AccountTypeEnum,
  SeedDefaultAccountsSchema,
} from './account.js';
export { ManualJournalCreateSchema, JournalQuerySchema } from './journal.js';
export {
  ExpenseCreateSchema,
  ExpenseUpdateSchema,
  ExpenseQuerySchema,
  GstStatusSchema,
  GstStatusEnum,
} from './expense.js';
export {
  PurchaseOrderCreateSchema,
  PurchaseOrderUpdateSchema,
  ReceivePurchaseOrderSchema,
  PurchaseOrderQuerySchema,
} from './purchase-order.js';
export { OrderQuerySchema, OrderUpdateSchema, OrderStatusEnum, OrderChannelEnum } from './order.js';
export { InvoiceQuerySchema, InvoiceStatusEnum } from './invoice.js';
export { PosSaleSchema, PosPaymentMethodEnum } from './pos.js';

// ─── EPIC 9 · Payroll ───
export {
  StaffCreateSchema,
  StaffUpdateSchema,
  StaffQuerySchema,
  PayrunCreateSchema,
  PayrunUpdateSchema,
  PayrunProcessSchema,
  PayrunMarkPaidSchema,
  PayrunQuerySchema,
  SuperContributionCreateSchema,
  SuperContributionQuerySchema,
  SuperMarkPaidSchema,
  EmploymentTypeSchema,
  EmploymentTypeEnum,
  PayBasisSchema,
  PayBasisEnum,
  TaxScaleSchema,
  TaxScaleEnum,
  PayFrequencySchema,
  PayFrequencyEnum,
  PayrunStatusEnum,
  SuperStatusEnum,
} from './payroll.js';
