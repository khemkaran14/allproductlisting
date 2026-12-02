'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const config = require('../lib/config');
const db = require('../lib/db');
const payments = require('../lib/payments');
const { markPaid } = require('../lib/orders');
const { absoluteUrl } = require('../lib/helpers');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sortProducts(list, sort) {
  const s = [...list];
  switch (sort) {
    case 'price-asc': return s.sort((a, b) => a.price - b.price);
    case 'price-desc': return s.sort((a, b) => b.price - a.price);
    case 'newest': return s.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    default: return s.sort((a, b) =>
      (b.status === 'published') - (a.status === 'published') ||
      (b.featured === true) - (a.featured === true) ||
      (b.sales || 0) - (a.sales || 0) ||
      b.createdAt.localeCompare(a.createdAt));
  }
}

function publicProduct(p) {
  return {
    id: p.id, slug: p.slug, title: p.title, category: p.category, price: p.price,
    comparePrice: p.comparePrice, cover: p.cover, coverColor: p.coverColor, format: p.format,
    purchasable: db.products.isPurchasable(p),
  };
}

router.get('/', (req, res) => {
  const category = String(req.query.category || '');
  const q = String(req.query.q || '').trim().slice(0, 100);
  const sort = String(req.query.sort || 'featured');
  let list = db.products.visible();
  const categories = db.products.categories();
  const activeCat = categories.find(c => c.slug === category);
  if (activeCat) list = list.filter(p => p.category === activeCat.name);
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter(p => [p.title, p.subtitle, p.category, p.description].join(' ').toLowerCase().includes(needle));
  }
  res.render('home', {
    title: activeCat ? activeCat.name : '',
    description: config.tagline,
    products: sortProducts(list, sort), categories, category: activeCat ? activeCat.slug : '', q, sort,
    total: db.products.visible().length,
    isPurchasable: db.products.isPurchasable,
  });
});

router.get('/product/:slug', (req, res, next) => {
  const p = db.products.bySlug(req.params.slug);
  if (!p || (!['published', 'coming_soon'].includes(p.status) && !res.locals.isAdmin)) return next();
  const related = sortProducts(db.products.visible().filter(x => x.category === p.category && x.id !== p.id), 'featured').slice(0, 4);
  res.render('product', {
    title: p.title, description: p.subtitle || p.description.slice(0, 160),
    p, related, purchasable: db.products.isPurchasable(p), isPurchasable: db.products.isPurchasable,
  });
});

router.get('/cart', (req, res) => {
  res.render('cart', { title: 'Your cart', noindex: true, razorpay: config.razorpay.enabled, demo: config.allowDemoPayments });
});

router.post('/api/cart', (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.slice(0, 50).map(String) : [];
  res.json({ items: ids.map(db.products.get).filter(Boolean).map(publicProduct) });
});

router.post('/api/checkout', async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 100);
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 200);
  const ids = [...new Set(Array.isArray(req.body.items) ? req.body.items.map(String) : [])].slice(0, 50);

  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address — your download link is tied to it.' });
  if (!ids.length) return res.status(400).json({ error: 'Your cart is empty.' });

  const products = ids.map(db.products.get);
  const bad = products.find(p => !db.products.isPurchasable(p));
  if (bad !== undefined) return res.status(400).json({ error: `"${bad ? bad.title : 'An item'}" is not available right now. Please remove it from your cart.` });

  const amount = Math.round(products.reduce((s, p) => s + Number(p.price), 0) * 100) / 100;
  const order = db.orders.create({
    name, email, amount, currency: config.currency,
    items: products.map(p => ({ productId: p.id, title: p.title, price: p.price })),
  });
  const orderUrl = absoluteUrl(req, `/order/${order.token}`);

  if (amount === 0) {
    await markPaid(order, { method: 'free', orderUrl });
    return res.json({ redirect: `/order/${order.token}` });
  }

  if (config.razorpay.enabled) {
    try {
      const rzOrder = await payments.createRazorpayOrder({
        amount, currency: config.currency, receipt: order.id, notes: { orderId: order.id },
      });
      db.orders.update(order.id, { razorpayOrderId: rzOrder.id });
      return res.json({
        orderId: order.id,
        razorpay: {
          key: config.razorpay.keyId, order_id: rzOrder.id, amount: rzOrder.amount, currency: rzOrder.currency,
          name: config.storeName, description: products.map(p => p.title).join(', ').slice(0, 250),
          prefill: { name, email },
        },
      });
    } catch (err) {
      console.error('[checkout]', err.message);
      db.orders.update(order.id, { status: 'failed', error: 'gateway' });
      return res.status(502).json({ error: 'Could not start the payment. Please try again in a minute.' });
    }
  }

  if (config.allowDemoPayments) return res.json({ redirect: `/checkout/demo/${order.token}` });
  db.orders.update(order.id, { status: 'failed', error: 'payments-not-configured' });
  return res.status(503).json({ error: 'Online payments are not set up yet. Please contact the store owner.' });
});

router.post('/api/checkout/verify', async (req, res) => {
  const { orderId, razorpay_order_id: rzOrderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = req.body || {};
  const order = db.orders.get(String(orderId || ''));
  if (!order || !order.razorpayOrderId || order.razorpayOrderId !== rzOrderId) return res.status(400).json({ error: 'Order not found.' });
  if (!payments.verifyPaymentSignature(rzOrderId, paymentId, sig)) return res.status(400).json({ error: 'Payment could not be verified. If money was deducted, contact us with your order ID ' + order.id + '.' });
  await markPaid(order, { paymentId, method: 'razorpay', orderUrl: absoluteUrl(req, `/order/${order.token}`) });
  res.json({ redirect: `/order/${order.token}` });
});

// Razorpay webhook (Dashboard → Settings → Webhooks, events: payment.captured, order.paid).
// Unlocks the order even if the buyer closed the browser before returning.
router.post('/api/razorpay/webhook', async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
  if (!payments.verifyWebhookSignature(raw, req.headers['x-razorpay-signature'])) return res.status(400).send('bad signature');
  let event;
  try { event = JSON.parse(raw.toString('utf8')); } catch { return res.status(400).send('bad json'); }
  const payment = event.payload?.payment?.entity;
  const rzOrderId = payment?.order_id || event.payload?.order?.entity?.id;
  if (['payment.captured', 'order.paid'].includes(event.event) && rzOrderId) {
    const order = db.orders.find(o => o.razorpayOrderId === rzOrderId);
    if (order && payment && payments.toMinor(order.amount) === payment.amount) {
      await markPaid(order, { paymentId: payment.id, method: 'razorpay', orderUrl: absoluteUrl(req, `/order/${order.token}`) });
    }
  }
  res.json({ ok: true });
});

// Local testing only (ALLOW_DEMO_PAYMENTS=true, never in production).
router.get('/checkout/demo/:token', (req, res, next) => {
  const order = db.orders.byToken(req.params.token);
  if (!config.allowDemoPayments || !order) return next();
  res.render('demo-pay', { title: 'Test payment', order, noindex: true });
});
router.post('/checkout/demo/:token', async (req, res, next) => {
  const order = db.orders.byToken(req.params.token);
  if (!config.allowDemoPayments || !order) return next();
  await markPaid(order, { paymentId: 'demo_' + Date.now(), method: 'demo', orderUrl: absoluteUrl(req, `/order/${order.token}`) });
  res.redirect(`/order/${order.token}`);
});

router.get('/order/:token', (req, res, next) => {
  const order = db.orders.byToken(req.params.token);
  if (!order) return next();
  const items = order.items.map(i => {
    const p = db.products.get(i.productId);
    return { ...i, product: p, available: Boolean(p && p.file), used: order.downloads[i.productId] || 0 };
  });
  res.render('order', { title: `Order ${order.id}`, order, items, noindex: true, maxDownloads: config.maxDownloads });
});

router.get('/download/:token/:productId', (req, res, next) => {
  const order = db.orders.byToken(req.params.token);
  if (!order || order.status !== 'paid') return res.status(403).render('message', { title: 'Locked', heading: 'This download is locked', body: 'The file unlocks once payment is confirmed.', noindex: true });
  const item = order.items.find(i => i.productId === req.params.productId);
  const p = item && db.products.get(item.productId);
  if (!p || !p.file) return res.status(404).render('message', { title: 'Not available', heading: 'File not available', body: 'This file is not available right now. Please contact us with your order ID ' + order.id + '.', noindex: true });
  const used = order.downloads[p.id] || 0;
  if (used >= config.maxDownloads) return res.status(429).render('message', { title: 'Limit reached', heading: 'Download limit reached', body: `You have downloaded this file ${used} times. Contact us with order ID ${order.id} if you need it again.`, noindex: true });
  const filePath = path.join(db.paths.privateUploads, path.basename(p.file.stored));
  if (!fs.existsSync(filePath)) return next();
  order.downloads[p.id] = used + 1;
  db.save();
  const ext = path.extname(p.file.stored);
  res.download(filePath, db.slugify(p.title) + ext);
});

router.get('/orders', (req, res) => {
  res.render('orders-lookup', { title: 'Find my order', noindex: true, error: '', values: {} });
});
router.post('/orders', (req, res) => {
  const id = String(req.body.orderId || '').trim().toUpperCase();
  const email = String(req.body.email || '').trim().toLowerCase();
  const order = db.orders.find(o => o.id === id && o.email === email);
  if (!order) return res.status(404).render('orders-lookup', { title: 'Find my order', noindex: true, error: 'No order matches that ID and email.', values: { orderId: id, email } });
  res.redirect(`/order/${order.token}`);
});

const POLICIES = {
  'contact': 'Contact us',
  'terms': 'Terms & Conditions',
  'privacy': 'Privacy Policy',
  'refund-policy': 'Refund & Cancellation Policy',
  'shipping-policy': 'Shipping & Delivery Policy',
};
for (const [slug, heading] of Object.entries(POLICIES)) {
  router.get('/' + slug, (req, res) => res.render('policy', { title: heading, heading, page: slug }));
}

module.exports = router;
