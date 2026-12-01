'use strict';
const config = require('./config');
const { isAdmin } = require('./auth');
const { slugify } = require('./db');

const fmt = new Intl.NumberFormat(config.locale, { style: 'currency', currency: config.currency, maximumFractionDigits: 2, minimumFractionDigits: 0 });
const formatPrice = n => (Number(n) === 0 ? 'Free' : fmt.format(Number(n) || 0));

const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Plain text -> paragraphs. Escapes everything; no HTML from the admin form is trusted.
function richText(text) {
  return String(text || '').trim().split(/\n\s*\n/).filter(Boolean)
    .map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('\n');
}

function formatBytes(n) {
  if (!n) return '';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}

const formatDate = iso => iso ? new Date(iso).toLocaleString(config.locale, { dateStyle: 'medium', timeStyle: 'short' }) : '';

function absoluteUrl(req, p) {
  return (config.baseUrl || `${req.protocol}://${req.get('host')}`) + p;
}

function locals(req, res, next) {
  Object.assign(res.locals, {
    config, formatPrice, richText, slugify, formatBytes, formatDate,
    currentPath: req.path, isAdmin: isAdmin(req), year: new Date().getFullYear(),
    title: '', description: '', noindex: false, flash: '',
  });
  next();
}

module.exports = { formatPrice, escapeHtml, richText, formatBytes, formatDate, absoluteUrl, locals };
