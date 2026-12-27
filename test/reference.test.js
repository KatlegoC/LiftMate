const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { paymentReference, payoutReference } = require('../payments/references');

describe('references', () => {
  it('builds a payment reference from the booking id', () => {
    const reference = paymentReference('123e4567-e89b-12d3-a456-426614174000');
    assert.match(reference, /^lm_pay_123e4567e89b12d3a456426614174000_[0-9a-f]{8}$/);
  });

  it('builds a Paystack-safe payout reference', () => {
    const reference = payoutReference('123e4567-e89b-12d3-a456-426614174000');
    assert.match(reference, /^[a-z0-9_-]{16,50}$/);
    assert.match(reference, /^lm_po_/);
  });
});
