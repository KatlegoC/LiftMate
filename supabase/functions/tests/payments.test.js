import { assert, assertEquals, assertMatch, assertRejects } from 'jsr:@std/assert@1';
import { centsFromRand, randFromCents, formatRand } from '../_shared/money.js';
import { paymentReference, payoutReference, bookingCode } from '../_shared/references.js';
import { calculateCancellation } from '../_shared/cancellation.js';
import { PaystackProvider, verifyPaystackSignature } from '../_shared/paystack.js';
import { hmac, toHex } from '../_shared/crypto.js';
import { yesterdayRange } from '../_shared/reconcile.js';
import { saDateTime } from '../_shared/time.js';
import { createFakePaystack } from './fake-paystack.js';

Deno.test('money converts rand strings to cents without floats', () => {
  assertEquals(centsFromRand('510'), 51000);
  assertEquals(centsFromRand('510.00'), 51000);
  assertEquals(centsFromRand('29.97'), 2997);
  assertEquals(randFromCents(51000), '510.00');
  assertEquals(formatRand(3000), 'R30.00');
});

Deno.test('payment reference is built from the booking id', () => {
  const reference = paymentReference('123e4567-e89b-12d3-a456-426614174000');
  assertMatch(reference, /^lm_pay_123e4567e89b12d3a456426614174000_[0-9a-f]{8}$/);
});

Deno.test('payout reference is Paystack-safe', () => {
  const reference = payoutReference('123e4567-e89b-12d3-a456-426614174000');
  assertMatch(reference, /^[a-z0-9_-]{16,50}$/);
  assertMatch(reference, /^lm_po_/);
});

Deno.test('booking code has four digits', () => {
  for (let index = 0; index < 50; index += 1) assertMatch(bookingCode(), /^LM-\d{4}$/);
});

const booking = {
  fareCents: 48000,
  feeCents: 3000,
  departAt: '2026-12-20T06:30:00+02:00',
};

const cancellationCases = [
  {
    name: 'rider cancels at least 24h before',
    now: '2026-12-18T06:30:00+02:00',
    actor: 'rider',
    expected: { refundCents: 48000, driverPayoutCents: 0, liftmateKeepsCents: 3000 },
  },
  {
    name: 'rider cancels inside 24h',
    now: '2026-12-19T12:00:00+02:00',
    actor: 'rider',
    expected: { refundCents: 38000, driverPayoutCents: 10000, liftmateKeepsCents: 3000 },
  },
  {
    name: 'rider no-show',
    now: '2026-12-20T07:00:00+02:00',
    actor: 'rider_no_show',
    expected: { refundCents: 38000, driverPayoutCents: 10000, liftmateKeepsCents: 3000 },
  },
  {
    name: 'driver cancels',
    now: '2026-12-19T12:00:00+02:00',
    actor: 'driver',
    expected: { refundCents: 51000, driverPayoutCents: 0, liftmateKeepsCents: 0 },
  },
  {
    name: 'driver no-show',
    now: '2026-12-20T07:00:00+02:00',
    actor: 'driver_no_show',
    expected: { refundCents: 51000, driverPayoutCents: 0, liftmateKeepsCents: 0 },
  },
];

for (const row of cancellationCases) {
  Deno.test(`calculateCancellation: ${row.name}`, () => {
    const result = calculateCancellation(booking, row.now, row.actor);
    assertEquals(result.refundCents, row.expected.refundCents);
    assertEquals(result.driverPayoutCents, row.expected.driverPayoutCents);
    assertEquals(result.liftmateKeepsCents, row.expected.liftmateKeepsCents);
  });
}

Deno.test('cancellation window uses SA time, not UTC', () => {
  const departAt = saDateTime('2026-12-20', '06:30:00');
  const outside = calculateCancellation({ ...booking, departAt }, '2026-12-19T04:00:00Z', 'rider');
  assertEquals(outside.driverPayoutCents, 0);
  const inside = calculateCancellation({ ...booking, departAt }, '2026-12-19T05:00:00Z', 'rider');
  assertEquals(inside.driverPayoutCents, 10000);
});

Deno.test('paystack signature accepts valid and rejects tampered or missing', async () => {
  const secret = 'sk_test_example';
  const body = new TextEncoder().encode('{"event":"charge.success"}');
  const valid = toHex(await hmac('SHA-512', secret, body));
  assert(await verifyPaystackSignature(body, valid, secret));
  assert(await verifyPaystackSignature(body, valid.toUpperCase(), secret));
  assertEquals(await verifyPaystackSignature(new TextEncoder().encode('{"event":"charge.failed"}'), valid, secret), false);
  assertEquals(await verifyPaystackSignature(body, undefined, secret), false);
  assertEquals(await verifyPaystackSignature(body, valid, ''), false);
});

Deno.test('PaystackProvider initializes and verifies a payment', async () => {
  const fake = createFakePaystack();
  const provider = new PaystackProvider({ secretKey: fake.secret, baseUrl: 'https://paystack.test', fetchImpl: fake.fetch });
  const checkout = await provider.initialize({
    email: 'r1@riders.liftmate.co.za',
    amountCents: 1000,
    reference: 'lm_pay_test_abcd1234',
    callbackUrl: 'https://www.liftmate.co.za/pay/return',
    metadata: {},
  });
  assertEquals(checkout.accessCode, 'access_lm_pay_test_abcd1234');
  const verified = await provider.verify('lm_pay_test_abcd1234');
  assertEquals(verified.status, 'success');
  assertEquals(verified.amountCents, 1000);
  assertEquals(verified.currency, 'ZAR');
  assertEquals(fake.requests[0].headers.Authorization, `Bearer ${fake.secret}`);
  assertEquals(fake.requests[0].headers['User-Agent'], 'LiftMate/1.0');
});

Deno.test('PaystackProvider does not retry a 4xx refund failure', async () => {
  const fake = createFakePaystack();
  const provider = new PaystackProvider({ secretKey: fake.secret, baseUrl: 'https://paystack.test', fetchImpl: fake.fetch });
  await assertRejects(
    () => provider.refund({ reference: 'insufficient', amountCents: 500, reason: 'test' }),
    Error,
    'Insufficient balance',
  );
  assertEquals(fake.requests.length, 1);
});

Deno.test('PaystackProvider reads the ZAR balance', async () => {
  const fake = createFakePaystack();
  const provider = new PaystackProvider({ secretKey: fake.secret, baseUrl: 'https://paystack.test', fetchImpl: fake.fetch });
  assertEquals(await provider.getBalance(), 500000);
});

Deno.test('reconcile covers the previous SA calendar day', () => {
  const range = yesterdayRange(new Date('2026-12-27T00:00:00Z'));
  assertEquals(range, { from: '2026-12-25T22:00:00.000Z', to: '2026-12-26T22:00:00.000Z' });
});
