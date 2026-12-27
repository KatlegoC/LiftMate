const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { verifyPaystackSignature } = require('../payments/paystack');

describe('paystack signature', () => {
  const secret = 'sk_test_example';
  const body = Buffer.from('{"event":"charge.success"}');
  const valid = crypto.createHmac('sha512', secret).update(body).digest('hex');

  it('accepts a valid signature', () => {
    assert.equal(verifyPaystackSignature(body, valid, secret), true);
  });

  it('rejects a tampered body', () => {
    assert.equal(verifyPaystackSignature(Buffer.from('{"event":"charge.failed"}'), valid, secret), false);
  });

  it('rejects a missing signature', () => {
    assert.equal(verifyPaystackSignature(body, undefined, secret), false);
  });
});
