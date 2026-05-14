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
  masterEncryptionKey: process.env.MASTER_ENCRYPTION_KEY || '',

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
  },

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
  },

  email: {
    provider: process.env.EMAIL_PROVIDER || 'smtp',
    apiKey: process.env.EMAIL_API_KEY || '',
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
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    senderId: process.env.TWILIO_SENDER_ID || '',
  },

  llm: {
    provider: process.env.LLM_PROVIDER || 'anthropic',
    apiKey: process.env.LLM_API_KEY || '',
  },

  sentry: {
    dsn: process.env.SENTRY_DSN || '',
  },
};

export { config };
