'use strict';
const path = require('path');
const express = require('express');
const config = require('./lib/config');
const db = require('./lib/db');
const { locals } = require('./lib/helpers');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
  });
  next();
});

// Webhook signature is computed over the raw body, so parse it before express.json().
app.use('/api/razorpay/webhook', express.raw({ type: '*/*', limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

app.use('/static', express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use('/uploads', express.static(db.paths.publicUploads, { maxAge: '7d', index: false }));
app.get('/healthz', (req, res) => res.send('ok'));

app.use(locals);
app.use(require('./routes/shop'));
app.use('/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).render('message', { title: 'Not found', heading: 'Page not found', body: "That page doesn't exist — it may have moved.", noindex: true }));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(500).render('message', { title: 'Error', heading: 'Something went wrong', body: 'Please try again in a moment.', noindex: true });
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`${config.storeName} running on http://localhost:${config.port}`);
    console.log(`Payments: ${config.razorpay.enabled ? 'Razorpay' : config.allowDemoPayments ? 'DEMO (test only)' : 'NOT CONFIGURED'}`);
  });
}

module.exports = app;
