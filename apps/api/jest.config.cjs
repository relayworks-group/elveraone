/**
 * Jest config for the API.
 *
 * The package is "type": "module", so we run Jest with
 * --experimental-vm-modules (see the `test` script in package.json) and
 * skip Babel/TS transformations entirely.
 *
 * Requires a running MySQL (database `elvera_test`) and Redis. Use
 *   docker compose -f infra/docker-compose.yml up -d
 * to bring them up locally before `npm test -w apps/api`.
 */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/test/**/*.test.js'],
  transform: {},
  globalSetup: '<rootDir>/test/global-setup.js',
  globalTeardown: '<rootDir>/test/global-teardown.js',
  testTimeout: 30000,
  // Integration suites share one MySQL/Redis instance and truncate tables in
  // beforeEach (resetDb). Run test files serially so one file's reset cannot
  // wipe rows another file is mid-test on.
  maxWorkers: 1,
};
