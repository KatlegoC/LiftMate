const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PaystackProvider } = require('../payments/paystack');
const { createFakePaystack } = require('./fake-paystack');

describe('PaystackProvider with fake server', () => {
  const fake = createFakePaystack();
  let provider;

  before(async () => {
    const port = await fake.listen();
    provider = new PaystackProvider({
      secretKey: fake.secret,
      baseUrl: `http://127.0.0.1:${port}`,
    });
  });

  after(async () => {
    await fake.close();
  });

  it('initializes and verifies a payment', async () => {
    const checkout = await provider.initialize({
      email: 'r1@riders.liftmate.co.za',
      amountCents: 1000,
      reference: 'lm_pay_test_abcd1234',
      callbackUrl: 'http://localhost/pay/return',
      metadata: {},
    });
    assert.equal(checkout.accessCode, 'access_lm_pay_test_abcd1234');
    const verified = await provider.verify('lm_pay_test_abcd1234');
    assert.equal(verified.status, 'success');
    assert.equal(verified.amountCents, 1000);
    assert.equal(verified.currency, 'ZAR');
  });

  it('does not retry a 4xx refund failure', async () => {
    await assert.rejects(
      () => provider.refund({ reference: 'insufficient', amountCents: 500, reason: 'test' }),
      /Insufficient balance/,
    );
  });
});
