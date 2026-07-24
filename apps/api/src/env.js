import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Side-effect module — populates process.env BEFORE any other module reads it.
// Must be imported first from server.js: ES modules evaluate imports depth-first,
// so an inline dotenv.config in server.js runs AFTER config.js / sequelize have
// already initialized — too late.
//
// Staging and production receive their env via systemd's
// EnvironmentFile=/etc/elvera/<env>.env — process.env is already populated
// when Node starts, so dotenv is not used there.

const NODE_ENV = process.env.NODE_ENV || 'development';

if (NODE_ENV !== 'production' && NODE_ENV !== 'staging') {
  const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const envFile = resolve(apiRoot, '.env');
  const result = dotenv.config({ path: envFile });
  if (result.error) {
    console.warn(`[env] dotenv could not load ${envFile}: ${result.error.message}`);
  }
}
