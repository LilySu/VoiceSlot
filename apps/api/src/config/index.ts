/**
 * Configuration Management
 *
 * Centralized configuration for the entire application.
 * Loads from environment variables with validation.
 */

import { z } from 'zod';

// Configuration schema
const configSchema = z.object({
  server: z.object({
    env: z.enum(['development', 'production', 'test']).default('development'),
    port: z.number().default(3001),
    apiUrl: z.string().url(),
    corsOrigin: z.string().or(z.array(z.string())).default('*'),
  }),
  database: z.object({
    url: z.string().url(),
  }),
  redis: z.object({
    url: z.string().url(),
  }),
  jwt: z.object({
    secret: z.string().min(32),
    refreshSecret: z.string().min(32),
    expiresIn: z.string().default('15m'),
    refreshExpiresIn: z.string().default('7d'),
  }),
  twilio: z.object({
    accountSid: z.string(),
    authToken: z.string(),
    phoneNumber: z.string(),
    webhookBaseUrl: z.string().url(),
  }),
  openai: z.object({
    apiKey: z.string(),
    orgId: z.string().optional(),
  }),
  anthropic: z.object({
    apiKey: z.string().optional(),
  }),
  google: z.object({
    clientId: z.string(),
    clientSecret: z.string(),
    redirectUri: z.string().url(),
  }),
  microsoft: z.object({
    clientId: z.string(),
    clientSecret: z.string(),
    redirectUri: z.string().url(),
  }),
  aws: z.object({
    region: z.string(),
    accessKeyId: z.string(),
    secretAccessKey: z.string(),
    s3Bucket: z.string(),
  }),
  sendgrid: z.object({
    apiKey: z.string(),
    fromEmail: z.string().email(),
  }),
  sentry: z.object({
    dsn: z.string().url().optional(),
  }),
  logging: z.object({
    level: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  }),
  rateLimit: z.object({
    windowMs: z.number().default(900000), // 15 minutes
    maxRequests: z.number().default(100),
  }),
});

type Config = z.infer<typeof configSchema>;

/**
 * Load and validate configuration from environment variables
 */
function loadConfig(): Config {
  const rawConfig = {
    server: {
      env: process.env.NODE_ENV || 'development',
      port: parseInt(process.env.PORT || '3001', 10),
      apiUrl: process.env.API_URL || 'http://localhost:3001',
      corsOrigin: process.env.CORS_ORIGIN || '*',
    },
    database: {
      url: process.env.DATABASE_URL || '',
    },
    redis: {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    },
    jwt: {
      secret: process.env.JWT_SECRET || '',
      refreshSecret: process.env.JWT_REFRESH_SECRET || '',
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || '',
      authToken: process.env.TWILIO_AUTH_TOKEN || '',
      phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
      webhookBaseUrl: process.env.TWILIO_WEBHOOK_BASE_URL || '',
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      orgId: process.env.OPENAI_ORG_ID,
    },
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY,
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_REDIRECT_URI || '',
    },
    microsoft: {
      clientId: process.env.MICROSOFT_CLIENT_ID || '',
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET || '',
      redirectUri: process.env.MICROSOFT_REDIRECT_URI || '',
    },
    aws: {
      region: process.env.AWS_REGION || 'us-east-1',
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      s3Bucket: process.env.AWS_S3_BUCKET || '',
    },
    sendgrid: {
      apiKey: process.env.SENDGRID_API_KEY || '',
      fromEmail: process.env.FROM_EMAIL || '',
    },
    sentry: {
      dsn: process.env.SENTRY_DSN,
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
    },
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
      maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    },
  };

  // Validate configuration
  try {
    return configSchema.parse(rawConfig);
  } catch (error) {
    console.error('Configuration validation failed:');
    console.error(error);
    process.exit(1);
  }
}

export const config = loadConfig();
