'use strict';
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const config = require('../lib/config');
const db = require('../lib/db');
const auth = require('../lib/auth');
const { markPaid } = require('../lib/orders');
const { absoluteUrl } = require('../lib/helpers');

const router = express.Router();
router.use(auth.sameOrigin);
router.use((req, res, next) => { res.locals.noindex = true; res.locals.adminPage = true; next(); });

/* ---------- uploads ---------- */
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const FILE_EXT = ['.pdf', '.zip', '.epub'];
const rules = {
  cover: { ext: IMAGE_EXT, label: 'Cover must be JPG, PNG, WebP or GIF' },
  images: { ext: IMAGE_EXT, label: 'Gallery images must be JPG, PNG, WebP or GIF' },
  preview: { ext: ['.pdf'], label: 'Free sample must be a PDF' },
  file: { ext: FILE_EXT, label: 'Product file must be PDF, ZIP or EPUB' },
};
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, file.fieldname === 'file' ? db.paths.privateUploads : db.paths.publicUploads),
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 500 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => {
    const r = rules[file.fieldname];
    if (!r) return cb(new Error('Unexpected file field'));
    if (!r.ext.includes(path.extname(file.originalname).toLowerCase())) return cb(new Error(r.label));
    cb(null, true);
  },
}).fields([{ name: 'cover', maxCount: 1 }, { name: 'images', maxCount: 8 }, { name: 'preview', maxCount: 1 }, { name: 'file', maxCount: 1 }]);

const withUpload = (req, res, next) => upload(req, res, err => {
  if (err) { req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 500 MB).' : err.message; cleanupUploads(req); }
  next();
});
function cleanupUploads(req) {
  for (const list of Object.values(req.files || {})) for (const f of list) fs.rm(f.path, { force: true }, () => {});
  req.files = {};
}
function removeStored(name, dir) {
  if (name) fs.rm(path.join(dir, path.basename(name)), { force: true }, () => {});
}

/* ---------- auth ---------- */
router.get('/login', (req, res) => {
  if (auth.isAdmin(req)) return res.redirect('/admin');
  res.render('admin/login', { title: 'Admin login', error: config.adminPassword ? '' : 'Admin is disabled: set ADMIN_PASSWORD on the server.', next: String(req.query.next || '') });
});
router.post('/login', auth.loginLimiter, (req, res) => {
  const next = String(req.body.next || '');
  if (!auth.checkPassword(String(req.body.password || ''))) {
    auth.recordFailure(req.ip);
    return res.status(401).render('admin/login', { title: 'Admin login', error: 'Wrong password.', next });
  }
  auth.clearFailures(req.ip);
  auth.login(res);
  res.redirect(next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin');
});
router.post('/logout', (req, res) => { auth.logout(res); res.redirect('/'); });

router.use(auth.requireAdmin);

/* ---------- dashboard ---------- */
router.get('/', (req, res) => {
  const orders = db.orders.all();
  const paid = orders.filter(o => o.status === 'paid');
  const products = db.products.all();
  res.render('admin/dashboard', {
    title: 'Dashboard',
    stats: {
      products: products.filter(p => p.status !== 'archived').length,
      live: products.filter(db.products.isPurchasable).length,
      orders: paid.length,
      revenue: paid.reduce((s, o) => s + o.amount, 0),
    },
    missingFiles: products.filter(p => p.status === 'published' && !p.file),
    recent: orders.slice(0, 8),
  });
});

/* ---------- products ---------- */
router.get('/products', (req, res) => {
  const status = String(req.query.status || '');
  let products = [...db.products.all()].sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title));
  if (status) products = products.filter(p => p.status === status);
  else products = products.filter(p => p.status !== 'archived');
  res.render('admin/products', { title: 'Products', products, status, isPurchasable: db.products.isPurchasable, flash: req.query.saved ? 'Saved.' : req.query.deleted ? 'Product removed.' : '' });
});

const STATUSES = ['published', 'draft', 'coming_soon', 'archived'];
function parseForm(body) {
  const errors = [];
  const num = v => (v === '' || v == null ? null : Number(v));
  const category = (body.category === '__new' ? body.newCategory : body.category || '').trim().slice(0, 60);
  const data = {
    title: String(body.title || '').trim().slice(0, 200),
    subtitle: String(body.subtitle || '').trim().slice(0, 300),
    slug: String(body.slug || '').trim(),
    category,
    description: String(body.description || '').trim().slice(0, 20000),
    highlights: String(body.highlights || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20),
    price: num(body.price),
    comparePrice: num(body.comparePrice),
    pages: num(body.pages),
    format: String(body.format || 'PDF eBook').trim().slice(0, 60),
    language: String(body.language || 'English').trim().slice(0, 40),
    status: STATUSES.includes(body.status) ? body.status : 'draft',
    featured: body.featured === 'on',
    coverColor: /^#[0-9a-f]{6}$/i.test(body.coverColor || '') ? body.coverColor : '#3b4cca',
  };
  if (!data.title) errors.push('Title is required.');
  if (!data.category) errors.push('Category is required.');
  if (data.price == null || !Number.isFinite(data.price) || data.price < 0) errors.push('Price must be 0 or more (0 = free download).');
  if (data.comparePrice != null && (!Number.isFinite(data.comparePrice) || data.comparePrice < 0)) errors.push('"Original price" must be a number.');
  if (data.pages != null && (!Number.isInteger(data.pages) || data.pages < 0)) errors.push('Pages must be a whole number.');
  if (data.comparePrice != null && data.comparePrice <= data.price) data.comparePrice = null;
  if (!data.slug) delete data.slug;
  return { data, errors };
}

function applyFiles(req, product, data) {
  const f = req.files || {};
  const body = req.body;
  if (f.cover) { if (product) removeStored(product.cover, db.paths.publicUploads); data.cover = f.cover[0].filename; }
  else if (body.removeCover === 'on' && product) { removeStored(product.cover, db.paths.publicUploads); data.cover = null; }

  let images = product ? [...(product.images || [])] : [];
  const removeImgs = [].concat(body.removeImages || []);
  for (const img of removeImgs) { if (images.includes(img)) { removeStored(img, db.paths.publicUploads); images = images.filter(i => i !== img); } }
  if (f.images) images.push(...f.images.map(x => x.filename));
  data.images = images.slice(0, 12);

  if (f.preview) { if (product) removeStored(product.preview, db.paths.publicUploads); data.preview = f.preview[0].filename; }
  else if (body.removePreview === 'on' && product) { removeStored(product.preview, db.paths.publicUploads); data.preview = null; }

  if (f.file) {
    if (product?.file) removeStored(product.file.stored, db.paths.privateUploads);
    data.file = { stored: f.file[0].filename, original: f.file[0].originalname.slice(0, 200), size: f.file[0].size, uploadedAt: new Date().toISOString() };
  }
}

function renderForm(res, product, values, errors, status = 200) {
  res.status(status).render('admin/product-form', {
    title: product ? `Edit: ${product.title}` : 'New product',
    product, v: values, errors, categories: db.products.allCategoryNames(),
  });
}

router.get('/products/new', (req, res) => renderForm(res, null, { status: 'draft', format: 'PDF eBook', language: 'English', coverColor: '#3b4cca', highlights: [] }, []));

router.post('/products', withUpload, (req, res) => {
  const { data, errors } = parseForm(req.body);
  if (req.uploadError) errors.push(req.uploadError);
  if (errors.length) { cleanupUploads(req); return renderForm(res, null, data, errors, 400); }
  applyFiles(req, null, data);
  const p = db.products.create(data);
  res.redirect(`/admin/products/${p.id}/edit?saved=1`);
});

router.get('/products/:id/edit', (req, res, next) => {
  const p = db.products.get(req.params.id);
  if (!p) return next();
  res.locals.flash = req.query.saved ? 'Saved. ' + (p.status === 'published' && !p.file ? 'Upload the product file so customers can buy it.' : '') : '';
  renderForm(res, p, p, []);
});

router.post('/products/:id', withUpload, (req, res, next) => {
  const p = db.products.get(req.params.id);
  if (!p) { cleanupUploads(req); return next(); }
  const { data, errors } = parseForm(req.body);
  if (req.uploadError) errors.push(req.uploadError);
  if (errors.length) { cleanupUploads(req); return renderForm(res, p, { ...p, ...data }, errors, 400); }
  applyFiles(req, p, data);
  db.products.update(p.id, data);
  res.redirect(`/admin/products/${p.id}/edit?saved=1`);
});

router.post('/products/:id/delete', (req, res, next) => {
  const p = db.products.get(req.params.id);
  if (!p) return next();
  if (db.orders.hasPaidOrderFor(p.id)) {
    // Keep the file so past buyers can still download it.
    db.products.update(p.id, { status: 'archived', featured: false });
  } else {
    removeStored(p.cover, db.paths.publicUploads);
    removeStored(p.preview, db.paths.publicUploads);
    for (const img of p.images || []) removeStored(img, db.paths.publicUploads);
    if (p.file) removeStored(p.file.stored, db.paths.privateUploads);
    db.products.remove(p.id);
  }
  res.redirect('/admin/products?deleted=1');
});

/* ---------- orders ---------- */
router.get('/orders', (req, res) => {
  const status = String(req.query.status || '');
  let orders = db.orders.all();
  if (status) orders = orders.filter(o => o.status === status);
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q) orders = orders.filter(o => o.id.toLowerCase().includes(q) || o.email.includes(q) || (o.name || '').toLowerCase().includes(q));
  res.render('admin/orders', { title: 'Orders', orders, status, q, baseUrl: absoluteUrl(req, '') });
});

// For payments received outside the site (UPI transfer, bank, cash).
router.post('/orders/:id/mark-paid', async (req, res, next) => {
  const o = db.orders.get(req.params.id);
  if (!o) return next();
  await markPaid(o, { paymentId: 'manual', method: 'manual', orderUrl: absoluteUrl(req, `/order/${o.token}`) });
  res.redirect('/admin/orders');
});

router.post('/orders/:id/reset-downloads', (req, res, next) => {
  const o = db.orders.get(req.params.id);
  if (!o) return next();
  db.orders.update(o.id, { downloads: {} });
  res.redirect('/admin/orders');
});

module.exports = router;
