'use strict';
const db = require('./db');
const mailer = require('./mailer');

// Idempotent: safe to call from the browser callback, the webhook and the admin panel.
async function markPaid(order, { paymentId, method, orderUrl }) {
  if (order.status === 'paid') return order;
  db.orders.update(order.id, { status: 'paid', paymentId: paymentId || null, paymentMethod: method, paidAt: new Date().toISOString() });
  for (const item of order.items) {
    const p = db.products.get(item.productId);
    if (p) db.products.update(p.id, { sales: (p.sales || 0) + 1 });
  }
  if (orderUrl && order.email) {
    const sent = await mailer.sendOrderEmail(order, orderUrl);
    if (sent) db.orders.update(order.id, { emailSent: true });
  }
  return order;
}

module.exports = { markPaid };
