const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { calculateCancellation } = require('../payments/cancellation');

const booking = {
  fareCents: 48000,
  feeCents: 3000,
  departAt: '2026-12-20T06:30:00',
};

describe('calculateCancellation', () => {
  const cases = [
    {
      name: 'rider cancels at least 24h before',
      now: '2026-12-18T06:30:00',
      actor: 'rider',
      expected: { refundCents: 48000, driverPayoutCents: 0, liftmateKeepsCents: 3000 },
    },
    {
      name: 'rider cancels inside 24h',
      now: '2026-12-19T12:00:00',
      actor: 'rider',
      expected: { refundCents: 38000, driverPayoutCents: 10000, liftmateKeepsCents: 3000 },
    },
    {
      name: 'rider no-show',
      now: '2026-12-20T07:00:00',
      actor: 'rider_no_show',
      expected: { refundCents: 38000, driverPayoutCents: 10000, liftmateKeepsCents: 3000 },
    },
    {
      name: 'driver cancels',
      now: '2026-12-19T12:00:00',
      actor: 'driver',
      expected: { refundCents: 51000, driverPayoutCents: 0, liftmateKeepsCents: 0 },
    },
    {
      name: 'driver no-show',
      now: '2026-12-20T07:00:00',
      actor: 'driver_no_show',
      expected: { refundCents: 51000, driverPayoutCents: 0, liftmateKeepsCents: 0 },
    },
  ];

  for (const row of cases) {
    it(row.name, () => {
      const result = calculateCancellation(booking, row.now, row.actor);
      assert.equal(result.refundCents, row.expected.refundCents);
      assert.equal(result.driverPayoutCents, row.expected.driverPayoutCents);
      assert.equal(result.liftmateKeepsCents, row.expected.liftmateKeepsCents);
    });
  }
});
