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
};

export { db };
