function randomHex(bytes) {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}

function randomInt(min, max) {
  const range = max - min;
  const limit = Math.floor(0x100000000 / range) * range;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return min + (buffer[0] % range);
}

export function random8() {
  return randomHex(4);
}

function compactId(id) {
  return String(id || '').replace(/-/g, '').toLowerCase();
}

export function paymentReference(bookingId) {
  return `lm_pay_${compactId(bookingId)}_${random8()}`;
}

export function payoutReference(payoutId) {
  const reference = `lm_po_${compactId(payoutId)}_${random8()}`;
  if (!/^[a-z0-9_-]{16,50}$/.test(reference)) {
    throw new Error('Payout reference does not meet Paystack transfer rules');
  }
  return reference;
}

export function bookingCode() {
  return `LM-${randomInt(1000, 10000)}`;
}
