'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = path.join(os.tmpdir(), 'shop-test-' + process.pid);
process.env.RAZORPAY_KEY_ID = 'rzp_test_x';
process.env.RAZORPAY_KEY_SECRET = 'secret123';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec';
const payments = require('../lib/payments');

test('verifies a genuine Razorpay checkout signature', () => {
  const sig = crypto.createHmac('sha256', 'secret123').update('order_1|pay_1').digest('hex');
  assert.ok(payments.verifyPaymentSignature('order_1', 'pay_1', sig));
  assert.ok(!payments.verifyPaymentSignature('order_1', 'pay_2', sig));
  assert.ok(!payments.verifyPaymentSignature('order_1', 'pay_1', ''));
});

test('verifies webhook signatures over the raw body', () => {
  const body = Buffer.from('{"event":"payment.captured"}');
  const sig = crypto.createHmac('sha256', 'whsec').update(body).digest('hex');
  assert.ok(payments.verifyWebhookSignature(body, sig));
  assert.ok(!payments.verifyWebhookSignature(Buffer.from('{}'), sig));
});

test('converts to minor units', () => {
  assert.strictEqual(payments.toMinor(249), 24900);
  assert.strictEqual(payments.toMinor(19.99), 1999);
});
