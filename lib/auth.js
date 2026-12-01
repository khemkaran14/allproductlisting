'use strict';
const crypto = require('crypto');
const config = require('./config');
const { safeEqual } = require('./payments');

const COOKIE = 'adm';
const MAX_AGE = 7 * 24 * 3600 * 1000;

const sign = v => crypto.createHmac('sha256', config.sessionSecret).update(v).digest('base64url');
const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function isAdmin(req) {
  const raw = parseCookies(req)[COOKIE];
  if (!raw || !config.adminPassword) return false;
  const [exp, sig] = raw.split('.');
  return Boolean(exp && sig && safeEqual(sign(exp), sig) && Number(exp) > Date.now());
}

function checkPassword(pw) {
  return Boolean(config.adminPassword) && safeEqual(sha(pw), sha(config.adminPassword));
}

const cookieOpts = { httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/' };
function login(res) {
  const exp = String(Date.now() + MAX_AGE);
  res.cookie(COOKIE, `${exp}.${sign(exp)}`, { ...cookieOpts, maxAge: MAX_AGE });
}
function logout(res) { res.clearCookie(COOKIE, cookieOpts); }

function requireAdmin(req, res, next) {
  if (isAdmin(req)) return next();
  res.redirect('/admin/login?next=' + encodeURIComponent(req.originalUrl));
}

// Reject cross-site form posts (defence in depth on top of SameSite=Strict).
function sameOrigin(req, res, next) {
  if (req.method !== 'POST') return next();
  const origin = req.headers.origin || req.headers.referer;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return res.status(403).send('Cross-site request blocked.');
    } catch { return res.status(403).send('Bad origin.'); }
  }
  next();
}

// Simple in-memory brute-force protection for the login form.
const attempts = new Map();
function loginLimiter(req, res, next) {
  const key = req.ip;
  const a = attempts.get(key);
  if (a && a.lockedUntil > Date.now()) {
    return res.status(429).render('admin/login', { title: 'Admin login', error: 'Too many attempts. Try again in 15 minutes.', next: '' });
  }
  next();
}
function recordFailure(ip) {
  const a = attempts.get(ip) || { count: 0, lockedUntil: 0 };
  a.count += 1;
  if (a.count >= 5) { a.lockedUntil = Date.now() + 15 * 60 * 1000; a.count = 0; }
  attempts.set(ip, a);
}
const clearFailures = ip => attempts.delete(ip);

module.exports = { isAdmin, checkPassword, login, logout, requireAdmin, sameOrigin, loginLimiter, recordFailure, clearFailures };
