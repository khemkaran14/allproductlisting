'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) process.loadEnvFile(envPath);

const env = process.env;
const isProd = env.NODE_ENV === 'production';

let sessionSecret = env.SESSION_SECRET;
if (!sessionSecret) {
  sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[config] SESSION_SECRET not set: admin logins will reset on every restart.');
}

let adminPassword = env.ADMIN_PASSWORD || '';
if (!adminPassword && !isProd) {
  adminPassword = 'admin123';
  console.warn('[config] ADMIN_PASSWORD not set: using "admin123" (development only).');
}
if (!adminPassword) console.warn('[config] ADMIN_PASSWORD not set: admin panel is disabled.');

const currency = (env.CURRENCY || 'INR').toUpperCase();

module.exports = {
  isProd,
  port: Number(env.PORT) || 3000,
  baseUrl: (env.BASE_URL || '').replace(/\/$/, ''),
  dataDir: env.DATA_DIR || path.join(__dirname, '..', 'data'),

  storeName: env.STORE_NAME || 'The Digital Shelf',
  ownerName: env.STORE_OWNER || 'Khemkaran Singh',
  tagline: env.STORE_TAGLINE || 'Books, guides & printables — pay once, download instantly.',
  supportEmail: env.SUPPORT_EMAIL || '',
  supportPhone: env.SUPPORT_PHONE || '',
  businessAddress: env.BUSINESS_ADDRESS || '',
  legalName: env.LEGAL_NAME || env.STORE_OWNER || 'Khemkaran Singh',

  currency,
  locale: env.LOCALE || 'en-IN',
  maxDownloads: Number(env.MAX_DOWNLOADS) || 10,

  adminPassword,
  sessionSecret,
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd,

  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  // Simulated checkout for local testing. Never enabled in production.
  allowDemoPayments: !isProd && env.ALLOW_DEMO_PAYMENTS === 'true',

  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || env.SMTP_USER || '',
  },
};
module.exports.razorpay.enabled = Boolean(module.exports.razorpay.keyId && module.exports.razorpay.keySecret);
