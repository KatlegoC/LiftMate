const crypto = require('crypto');

function random8() {
  return crypto.randomBytes(4).toString('hex');
}

function compactId(id) {
  return String(id || '').replace(/-/g, '').toLowerCase();
}

function paymentReference(bookingId) {
  return `lm_pay_${compactId(bookingId)}_${random8()}`;
}

function payoutReference(payoutId) {
  const reference = `lm_po_${compactId(payoutId)}_${random8()}`;
  if (!/^[a-z0-9_-]{16,50}$/.test(reference)) {
    throw new Error('Payout reference does not meet Paystack transfer rules');
  }
  return reference;
}

function bookingCode() {
  return `LM-${crypto.randomInt(1000, 10000)}`;
}

module.exports = { paymentReference, payoutReference, bookingCode, random8 };
