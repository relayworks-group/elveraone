import { sequelize } from '../connection.js';
import { User } from './User.js';
import { Workspace } from './Workspace.js';
import { WorkspaceMember } from './WorkspaceMember.js';
import { BusinessSettings } from './BusinessSettings.js';

// User <-> Workspace (through WorkspaceMember)
User.belongsToMany(Workspace, { through: WorkspaceMember, foreignKey: 'user_id', otherKey: 'workspace_id', as: 'workspaces' });
Workspace.belongsToMany(User, { through: WorkspaceMember, foreignKey: 'workspace_id', otherKey: 'user_id', as: 'members' });

User.hasMany(WorkspaceMember, { foreignKey: 'user_id', as: 'memberships' });
WorkspaceMember.belongsTo(User, { foreignKey: 'user_id' });
WorkspaceMember.belongsTo(Workspace, { foreignKey: 'workspace_id' });
Workspace.hasMany(WorkspaceMember, { foreignKey: 'workspace_id' });

// Workspace <-> BusinessSettings (1:1)
Workspace.hasOne(BusinessSettings, { foreignKey: 'workspace_id', as: 'businessSettings' });
BusinessSettings.belongsTo(Workspace, { foreignKey: 'workspace_id' });

const db = {
  sequelize,
  User,
  Workspace,
  WorkspaceMember,
  BusinessSettings,
};

export { db };
