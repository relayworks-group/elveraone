import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Side-effect module — populates process.env BEFORE any other module
// reads it. Must be imported first from server.js: ES modules evaluate
// imports depth-first, so the importer's top-level code (and any inline
// dotenv.config call there) runs AFTER all imported modules have already
// initialized — too late for config.js / sequelize / etc.

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(
  apiRoot,
  {
    staging: '.env.staging',
    production: '.env.production',
    development: '.env',
  }[process.env.NODE_ENV] || '.env',
);

const result = dotenv.config({ path: envFile });
if (result.error) {
  console.warn(`[env] dotenv could not load ${envFile}: ${result.error.message}`);
}
