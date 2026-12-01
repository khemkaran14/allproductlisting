'use strict';
const config = require('./config');

let transport = null;
if (config.smtp.host) {
  const nodemailer = require('nodemailer');
  transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
}

async function sendOrderEmail(order, orderUrl) {
  if (!transport) return false;
  const list = order.items.map(i => `  • ${i.title}`).join('\n');
  try {
    await transport.sendMail({
      from: config.smtp.from,
      to: order.email,
      subject: `Your downloads from ${config.storeName} (${order.id})`,
      text: `Hi ${order.name || 'there'},\n\nThank you for your purchase! Your files are ready:\n\n${list}\n\nDownload them here (keep this link safe):\n${orderUrl}\n\nOrder ID: ${order.id}\n\n— ${config.ownerName}\n${config.storeName}`,
    });
    return true;
  } catch (err) {
    console.error('[mail] Failed to send order email:', err.message);
    return false;
  }
}

module.exports = { sendOrderEmail, enabled: Boolean(transport) };
