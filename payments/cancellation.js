const { assertCents } = require('./money');

const HOUR_MS = 60 * 60 * 1000;

function calculateCancellation(booking, now, actor, config = {}) {
  const fareCents = assertCents(booking.fareCents, 'fareCents');
  const feeCents = assertCents(booking.feeCents, 'feeCents');
  const noShowCents = assertCents(config.noShowDriverAmountCents ?? 10000, 'noShowDriverAmountCents');
  const fullRefundHours = config.fullRefundHours ?? 24;
  const departAt = new Date(booking.departAt).getTime();
  const hoursUntil = (departAt - new Date(now).getTime()) / HOUR_MS;
  const paidCents = fareCents + feeCents;

  if (actor === 'driver' || actor === 'driver_no_show') {
    return {
      refundCents: paidCents,
      driverPayoutCents: 0,
      liftmateKeepsCents: 0,
      driverStrike: true,
    };
  }

  if (actor === 'rider' && hoursUntil >= fullRefundHours) {
    return {
      refundCents: fareCents,
      driverPayoutCents: 0,
      liftmateKeepsCents: feeCents,
      driverStrike: false,
    };
  }

  if (actor === 'rider' || actor === 'rider_no_show') {
    const driverPayoutCents = Math.min(noShowCents, fareCents);
    return {
      refundCents: fareCents - driverPayoutCents,
      driverPayoutCents,
      liftmateKeepsCents: feeCents,
      driverStrike: false,
    };
  }

  throw new Error(`Unknown cancellation actor: ${actor}`);
}

module.exports = { calculateCancellation };
