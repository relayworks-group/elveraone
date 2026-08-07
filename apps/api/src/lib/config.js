const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.API_PORT || '3000', 10),

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'elvera',
    password: process.env.DB_PASSWORD || 'elvera',
    database: process.env.DB_NAME || 'elvera_dev',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  },

  cookieSecret: process.env.COOKIE_SECRET || 'dev-cookie-secret',
  corsAllowlist: (process.env.CORS_ALLOWLIST || 'http://localhost:5173').split(','),
  // Column-level encryption (staff PII, bank tokens). Per-workspace keys are
  // derived via HKDF from this master. `*_PREVIOUS` enables zero-downtime
  // rotation: writes always use the current key, reads fall back to the
  // previous one until the backfill completes. See lib/crypto.js and
  // infra/runbooks/rotate-secrets.md.
  masterEncryptionKey: process.env.MASTER_ENCRYPTION_KEY || '',
  previousMasterEncryptionKey: process.env.MASTER_ENCRYPTION_KEY_PREVIOUS || '',

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    prices: {
      beginner: process.env.STRIPE_PRICE_BEGINNER || '',
      advanced: process.env.STRIPE_PRICE_ADVANCED || '',
      expert: process.env.STRIPE_PRICE_EXPERT || '',
    },
    platformFeeBps: Number(process.env.PLATFORM_FEE_BPS || 0),
    connectCountry: process.env.STRIPE_CONNECT_COUNTRY || 'AU',
  },

  storefrontBaseUrl: (process.env.STOREFRONT_BASE_URL || 'http://localhost:5173').replace(/\/$/, ''),

  appBaseUrl: (
    process.env.APP_BASE_URL ||
    process.env.CORS_ALLOWLIST?.split(',')[0] ||
    'http://localhost:5173'
  ).replace(/\/$/, ''),

  s3: {
    endpoint: process.env.S3_ENDPOINT || '',
    region: process.env.S3_REGION || 'ap-southeast-2',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  },

  basiq: {
    apiKey: process.env.BASIQ_API_KEY || '',
    apiUrl: process.env.BASIQ_API_URL || 'https://au-api.basiq.io',
    // Hosted Consent UI. Separate host from the API — the merchant is
    // redirected here with a CLIENT_ACCESS token to authorise their bank.
    consentUrl: process.env.BASIQ_CONSENT_URL || 'https://consent.basiq.io',
  },

  // Plaid (non-AU bank feeds) — off by default; the product is AU-first.
  plaid: {
    enabled: process.env.PLAID_ENABLED === 'true',
    clientId: process.env.PLAID_CLIENT_ID || '',
    secret: process.env.PLAID_SECRET || '',
    env: process.env.PLAID_ENV || 'sandbox',
    apiUrl: process.env.PLAID_API_URL || 'https://sandbox.plaid.com',
  },

  banking: {
    // First sync pulls this many days; later syncs re-read the last few days on
    // top of the watermark, because banks post settlement late and dedup by
    // external_id makes the overlap free.
    initialSyncDays: parseInt(process.env.BANK_INITIAL_SYNC_DAYS || '90', 10),
    incrementalOverlapDays: parseInt(process.env.BANK_SYNC_OVERLAP_DAYS || '3', 10),
    // Periodic sweep over active connections. 'off' disables it.
    syncCron: process.env.BANK_SYNC_CRON || '0 */6 * * *',
  },

  email: {
    // Provider is switchable by config alone: sendgrid | postmark | ses | smtp | noop.
    provider: process.env.EMAIL_PROVIDER || 'smtp',
    apiKey: process.env.EMAIL_API_KEY || '', // SendGrid API key
    fromAddress: process.env.EMAIL_FROM || 'noreply@elvera.com',
    fromName: process.env.EMAIL_FROM_NAME || 'Elvera',
    sandbox: process.env.SENDGRID_SANDBOX === 'true',
    smtp: {
      host: process.env.SMTP_HOST || 'localhost',
      port: parseInt(process.env.SMTP_PORT || '1025', 10),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
    postmark: {
      token: process.env.POSTMARK_SERVER_TOKEN || '',
      messageStream: process.env.POSTMARK_MESSAGE_STREAM || 'outbound',
    },
    ses: {
      region: process.env.SES_REGION || process.env.AWS_REGION || 'ap-southeast-2',
      // Empty → fall back to the AWS default credential chain (instance role etc.).
      accessKeyId: process.env.SES_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.SES_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY || '',
    },
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    senderId: process.env.TWILIO_SENDER_ID || '', // AU alphanumeric sender id or +61 number
    webhookUrl: process.env.TWILIO_WEBHOOK_URL || '',
  },

  llm: {
    provider: process.env.LLM_PROVIDER || 'anthropic',
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || '',
    // Per-workspace daily cap on total (prompt + completion) tokens. Keeps a
    // single workspace from running up the shared LLM bill. 0 disables it.
    dailyTokenBudget: parseInt(process.env.AI_DAILY_TOKEN_BUDGET || '100000', 10),
  },

  sentry: {
    dsn: process.env.SENTRY_DSN || '',
  },

  pdf: {
    chromePath: process.env.PUPPETEER_EXECUTABLE_PATH || process.env.CHROME_PATH || '',
    engine: process.env.INVOICE_PDF_ENGINE || 'chrome',
  },
};

export { config };
