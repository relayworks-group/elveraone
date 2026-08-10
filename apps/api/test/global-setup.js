/**
 * Runs once before the whole Jest run. Sets the test-only env so the API
 * connects to the `elvera_test` database and a separate JWT secret. We do
 * this in code rather than a .env.test file so contributors don't need to
 * remember to copy a template.
 */
export default async function globalSetup() {
  process.env.NODE_ENV = 'test';
  process.env.DB_NAME = process.env.DB_NAME || 'elvera_test';
  process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret';
  process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
  process.env.COOKIE_SECRET = process.env.COOKIE_SECRET || 'test-cookie-secret';
  process.env.MASTER_ENCRYPTION_KEY = process.env.MASTER_ENCRYPTION_KEY || 'test-master-key';
  // Lets the Twilio inbound-webhook signature tests run with a known token.
  process.env.TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || 'test-twilio-token';
  // Bank feeds: the configured path is the default so tests exercise it. The
  // integration resolves to its in-memory fake under NODE_ENV=test regardless,
  // so this never reaches the network. Plaid stays off — that is the shipped
  // default, and the flag-disabled branch deserves to be the tested one.
  process.env.BASIQ_API_KEY = process.env.BASIQ_API_KEY || 'test-basiq-key';
  process.env.PLAID_ENABLED = process.env.PLAID_ENABLED || 'false';
  // Keep the periodic sweep out of the test run.
  process.env.BANK_SYNC_CRON = 'off';
}
