import { sequelize } from '../connection.js';

// Import models here as they are created:
// import { User } from './User.js';
// import { Workspace } from './Workspace.js';
// import { WorkspaceMember } from './WorkspaceMember.js';

const db = {
  sequelize,
  // User,
  // Workspace,
  // WorkspaceMember,
};

// Define associations here:
// User.belongsToMany(Workspace, { through: WorkspaceMember, foreignKey: 'user_id' });
// Workspace.belongsToMany(User, { through: WorkspaceMember, foreignKey: 'workspace_id' });

export { db };
