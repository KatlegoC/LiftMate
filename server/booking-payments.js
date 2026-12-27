const { centsFromRand, randFromCents, formatRand } = require('../payments/money');
const { paymentReference, bookingCode } = require('../payments/references');
const { paystackSettings } = require('../payments/config');

function createBookingPayments({ supabase, provider, refunds, notify, alertAdmin }) {
  async function readConfigNumber(key, fallback) {
    const { data } = await supabase.from('config').select('value').eq('key', key).maybeSingle();
    const value = Number(data?.value);
    return Number.isFinite(value) ? value : fallback;
  }

  async function bookingFeeCents() {
    return readConfigNumber('booking_fee_cents', 3000);
  }

  async function holdMinutes() {
    return readConfigNumber('seat_hold_minutes', 15);
  }

  function callbackUrl() {
    const settings = paystackSettings();
    if (settings.callbackUrl) return settings.callbackUrl;
    return 'http://localhost:3001/pay/return';
  }

  async function riderEmail(phone) {
    const { data: user } = await supabase.from('lift_users').select('email, public_id').eq('phone', phone).maybeSingle();
    if (user?.email) return user.email;
    const domain = process.env.RIDERS_EMAIL_DOMAIN || 'riders.liftmate.co.za';
    return `r${user?.public_id || phone}@${domain}`;
  }

  async function findOpenHold(phone, rideId) {
    const { data } = await supabase
      .from('bookings')
      .select('*, payments(*)')
      .eq('rider_phone', phone)
      .eq('ride_id', rideId)
      .eq('status', 'held')
      .gt('hold_expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  }

  async function startCheckout({ phone, ride, seats }) {
    const open = await findOpenHold(phone, ride.id);
    if (open?.payment_reference) {
      const payment = Array.isArray(open.payments) ? open.payments[0] : open.payments;
      if (payment?.checkout_url) {
        return {
          booking: open,
          payment,
          reused: true,
          feeCents: centsFromRand(open.booking_fee),
          holdMinutes: await holdMinutes(),
        };
      }
    }

    const feeCents = await bookingFeeCents();
    const minutes = await holdMinutes();
    const fareCents = centsFromRand(ride.price_per_seat) * Number(seats || 1);
    const totalCents = fareCents + feeCents;

    let booking = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { data, error } = await supabase.rpc('hold_ride_seats', {
        p_code: bookingCode(),
        p_ride_id: ride.id,
        p_rider_phone: phone,
        p_seats: seats || 1,
        p_fare_share: randFromCents(fareCents),
        p_booking_fee: randFromCents(feeCents),
        p_total: randFromCents(totalCents),
        p_reference: `lm_tmp_${Date.now()}_${attempt}`,
        p_hold_minutes: minutes,
      });
      if (!error) {
        booking = Array.isArray(data) ? data[0] : data;
        break;
      }
      if (!String(error.message || '').includes('bookings_code_key') && error.code !== '23505') {
        throw error;
      }
    }
    if (!booking) throw new Error('Could not create a booking code.');

    const reference = paymentReference(booking.id);
    await supabase.from('bookings').update({ payment_reference: reference }).eq('id', booking.id);
    booking.payment_reference = reference;

    try {
      const checkout = await provider.initialize({
        email: await riderEmail(phone),
        amountCents: totalCents,
        reference,
        callbackUrl: callbackUrl(),
        metadata: {
          booking_id: booking.id,
          trip_id: ride.id,
          wa_id: phone,
          custom_fields: [
            {
              display_name: 'Trip',
              variable_name: 'trip',
              value: `${ride.pickup_location} → ${ride.dropoff_location}, ${ride.departure_date} ${String(ride.departure_time || '').slice(0, 5)}`,
            },
            {
              display_name: 'Seat code',
              variable_name: 'seat_code',
              value: booking.code,
            },
          ],
        },
      });

      const { data: payment, error: paymentError } = await supabase.from('payments').insert({
        booking_id: booking.id,
        provider: provider.name,
        reference,
        access_code: checkout.accessCode,
        amount_cents: totalCents,
        status: 'initialized',
        checkout_url: checkout.checkoutUrl,
      }).select('*').single();
      if (paymentError) throw paymentError;

      return {
        booking,
        payment,
        reused: false,
        feeCents,
        fareCents,
        totalCents,
        holdMinutes: minutes,
      };
    } catch (error) {
      await supabase.rpc('release_booking_hold', { p_booking_id: booking.id });
      throw error;
    }
  }

  async function releaseHold(bookingId) {
    const { data, error } = await supabase.rpc('release_booking_hold', { p_booking_id: bookingId });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  async function markPaidDetails(payment, verified) {
    await supabase.from('payments').update({
      status: 'success',
      channel: verified.channel,
      card_last4: verified.last4,
      fee_cents: verified.feesCents,
      paystack_transaction_id: verified.transactionId,
      paid_at: verified.paidAt || new Date().toISOString(),
      raw: verified.raw,
    }).eq('id', payment.id);
  }

  async function confirmVerifiedPayment(payment, verified) {
    if (verified.status !== 'success' || verified.currency !== 'ZAR' || verified.reference !== payment.reference) {
      return { confirmed: false, reason: 'not_successful' };
    }
    if (verified.amountCents !== payment.amount_cents) {
      return { confirmed: false, reason: 'amount_mismatch' };
    }

    const { data: result, error } = await supabase.rpc('confirm_booking_payment', {
      p_reference: payment.reference,
      p_amount_cents: verified.amountCents,
    });
    if (error) throw error;

    if (result?.ok) {
      await markPaidDetails(payment, verified);
      return { confirmed: true, already: Boolean(result.already), booking: result.booking, payment, verified };
    }

    if (result?.reason === 'hold_expired') {
      const { data: retake, error: retakeError } = await supabase.rpc('retake_booking_seat', {
        p_booking_id: payment.booking_id,
      });
      if (retakeError) throw retakeError;
      if (retake?.ok) {
        await markPaidDetails(payment, verified);
        return { confirmed: true, already: false, booking: retake.booking, payment, verified, retook: true };
      }
      await markPaidDetails(payment, verified);
      if (refunds) {
        await refunds.refundPayment({
          payment,
          amountCents: payment.amount_cents,
          reason: 'Seat no longer available after hold expiry',
        });
      }
      return { confirmed: false, reason: 'seat_gone', booking: result.booking, payment, verified };
    }

    return { confirmed: false, reason: result?.reason || 'confirm_failed', payment, verified };
  }

  async function confirmFromWebhook(event) {
    if (event?.event === 'charge.failed' && event.data?.reference) {
      const { data: payment } = await supabase.from('payments').select('*').eq('reference', event.data.reference).maybeSingle();
      if (payment?.status === 'initialized' && payment.booking_id) {
        await supabase.from('payments').update({ status: 'failed', raw: event }).eq('id', payment.id);
        await releaseHold(payment.booking_id);
      }
      return { handled: true, confirmed: false };
    }

    if (event?.event !== 'charge.success') return { handled: false };

    const reference = event.data?.reference;
    if (!reference) return { handled: false, reason: 'missing_reference' };

    const { data: payment } = await supabase.from('payments').select('*').eq('reference', reference).maybeSingle();
    if (!payment) return { handled: false, reason: 'payment_missing' };

    const verified = await provider.verify(reference);
    const result = await confirmVerifiedPayment(payment, verified);
    return { handled: true, ...result };
  }

  async function sweepExpiredHolds() {
    const { data: holds } = await supabase
      .from('bookings')
      .select('*')
      .eq('status', 'held')
      .lt('hold_expires_at', new Date().toISOString());

    const released = [];
    for (const booking of holds || []) {
      if (booking.payment_reference) {
        try {
          const verified = await provider.verify(booking.payment_reference);
          if (verified.status === 'success') {
            const { data: payment } = await supabase.from('payments').select('*').eq('reference', booking.payment_reference).maybeSingle();
            if (payment) {
              await confirmVerifiedPayment(payment, verified);
              continue;
            }
          }
        } catch (error) {
          console.error(JSON.stringify({ job: 'hold_sweep_verify', reference: booking.payment_reference, error: error.message }));
        }
      }

      const { data: expired, error } = await supabase.rpc('expire_unpaid_hold', { p_booking_id: booking.id });
      if (error) {
        console.error('Hold expiry failed:', error.message);
        continue;
      }
      const row = Array.isArray(expired) ? expired[0] : expired;
      if (row?.status === 'expired') {
        released.push(row);
        if (booking.payment_reference) {
          await supabase.from('payments').update({ status: 'abandoned' }).eq('reference', booking.payment_reference).eq('status', 'initialized');
        }
        if (notify) await notify(booking.rider_phone, 'Your seat hold expired. Reply HI to search again.');
      }
    }
    return released;
  }

  return {
    bookingFeeCents,
    holdMinutes,
    startCheckout,
    releaseHold,
    confirmFromWebhook,
    confirmVerifiedPayment,
    sweepExpiredHolds,
    findOpenHold,
    formatRand,
    randFromCents,
  };
}

module.exports = { createBookingPayments };
