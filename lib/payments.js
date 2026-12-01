'use strict';
const crypto = require('crypto');
const config = require('./config');

const rz = config.razorpay;

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const toMinor = amount => Math.round(Number(amount) * 100);

async function createRazorpayOrder({ amount, currency, receipt, notes }) {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${rz.keyId}:${rz.keySecret}`).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: toMinor(amount), currency, receipt, notes }),
  });
  if (!res.ok) throw new Error(`Razorpay order failed (${res.status}): ${await res.text()}`);
  return res.json();
}

// Signature sent back by Razorpay Checkout after a successful payment.
function verifyPaymentSignature(razorpayOrderId, paymentId, signature) {
  const expected = crypto.createHmac('sha256', rz.keySecret).update(`${razorpayOrderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature || '');
}

function verifyWebhookSignature(rawBody, signature) {
  if (!rz.webhookSecret) return false;
  const expected = crypto.createHmac('sha256', rz.webhookSecret).update(rawBody).digest('hex');
  return safeEqual(expected, signature || '');
}

module.exports = { createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature, toMinor, safeEqual };
