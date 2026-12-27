const { calculateCancellation } = require('./cancellation');
const { centsFromRand } = require('./money');

function createEventProcessor({ supabase, bookingPayments, refunds, payouts, notify, alertAdmin }) {
  async function notifyPaid(result) {
    if (!result.confirmed || result.already || !result.booking?.rider_phone) return;
    const last4 = result.verified?.last4 ? ` · Card ending ${result.verified.last4}` : '';
    await notify(result.booking.rider_phone, [
      `Payment received${last4}`,
      'You\'re booked!',
      result.booking.code,
      'Pickup pin and registration arrive 12 hours before departure.',
    ].join('\n'));

    const { data: ride } = await supabase.from('rides').select('phone_number, pickup_location, dropoff_location').eq('id', result.booking.ride_id).maybeSingle();
    const driverPhone = String(ride?.phone_number || '').replace(/\D/g, '');
    if (driverPhone) {
      await notify(driverPhone, `A rider booked ${result.booking.seats} seat(s) on ${ride.pickup_location} → ${ride.dropoff_location}. Seat code ${result.booking.code}.`);
    }
  }

  async function handleDispute(event) {
    const reference = event.data?.transaction?.reference || event.data?.reference;
    const { data: payment } = reference
      ? await supabase.from('payments').select('*, bookings(*)').eq('reference', reference).maybeSingle()
      : { data: null };
    const booking = Array.isArray(payment?.bookings) ? payment.bookings[0] : payment?.bookings;
    await supabase.from('incidents').insert({
      booking_id: booking?.id || payment?.booking_id || null,
      reporter_phone: booking?.rider_phone || null,
      type: 'charge_dispute',
      severity: 'p1',
      status: 'open',
      notes: JSON.stringify({
        event: event.event,
        reference,
        seat_code: booking?.code || null,
        payload: event.data,
      }),
    });
    if (alertAdmin) await alertAdmin(`P1 charge dispute on ${reference || 'unknown payment'}. Respond within about 48 hours.`);
  }

  async function processEvent(event) {
    if (event.event === 'charge.success' || event.event === 'charge.failed') {
      const result = await bookingPayments.confirmFromWebhook(event);
      if (result.confirmed) await notifyPaid(result);
      if (result.reason === 'seat_gone' && result.booking?.rider_phone) {
        await notify(result.booking.rider_phone, 'Your payment arrived after the seat was taken. A full refund has been started.');
      }
      return result;
    }
    if (String(event.event || '').startsWith('refund.')) {
      return refunds.handleRefundEvent(event);
    }
    if (String(event.event || '').startsWith('transfer.')) {
      return payouts.handleTransferEvent(event);
    }
    if (String(event.event || '').startsWith('charge.dispute.')) {
      await handleDispute(event);
      return { handled: true };
    }
    return { handled: false };
  }

  async function cancelPaidBooking({ booking, ride, actor }) {
    const breakdown = calculateCancellation({
      fareCents: centsFromRand(booking.fare_share),
      feeCents: centsFromRand(booking.booking_fee),
      departAt: `${ride.departure_date}T${String(ride.departure_time || '00:00').slice(0, 8)}`,
    }, new Date(), actor, {
      noShowDriverAmountCents: 10000,
      fullRefundHours: 24,
    });

    const { data: payment } = await supabase.from('payments').select('*').eq('booking_id', booking.id).eq('status', 'success').maybeSingle();
    if (payment && breakdown.refundCents > 0) {
      await refunds.refundPayment({
        payment,
        amountCents: breakdown.refundCents,
        reason: `${actor} cancellation`,
      });
    }
    if (breakdown.driverPayoutCents > 0) {
      const driverPhone = String(ride.phone_number || '').replace(/\D/g, '');
      await payouts.queuePayout({
        booking,
        driverPhone,
        amountCents: breakdown.driverPayoutCents,
        reason: 'no_show_fee',
      });
      await payouts.processQueuedPayouts();
    }

    await supabase.from('rides').update({
      seats_available: Number(ride.seats_available || 0) + Number(booking.seats || 1),
    }).eq('id', ride.id);
    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', booking.id);
    return breakdown;
  }

  return { processEvent, cancelPaidBooking, notifyPaid };
}

module.exports = { createEventProcessor };
