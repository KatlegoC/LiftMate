function insufficientBalance(error) {
  const message = String(error?.message || error?.payload?.message || '').toLowerCase();
  return message.includes('insufficient') || message.includes('balance');
}

function createRefunds({ supabase, provider, notify, alertAdmin }) {
  async function refundPayment({ payment, amountCents, reason }) {
    const { data: refund, error } = await supabase.rpc('record_refund', {
      p_payment_id: payment.id,
      p_amount_cents: amountCents,
      p_reason: reason,
    });
    if (error) throw error;
    const row = Array.isArray(refund) ? refund[0] : refund;

    try {
      const result = await provider.refund({
        reference: payment.reference,
        amountCents,
        reason,
      });
      await supabase.from('refunds').update({
        status: result.status === 'processed' ? 'processing' : 'pending',
        paystack_refund_id: result.id ? String(result.id) : null,
        raw: result,
      }).eq('id', row.id);
      return { refund: row, queued: false };
    } catch (refundError) {
      const queued = insufficientBalance(refundError);
      await supabase.from('refunds').update({
        status: queued ? 'queued_insufficient_balance' : 'failed',
        raw: { message: refundError.message },
      }).eq('id', row.id);
      if (queued && alertAdmin) await alertAdmin(`Refund queued: Paystack balance is too low for ${payment.reference}`);
      throw refundError;
    }
  }

  async function handleRefundEvent(event) {
    const refundId = event.data?.id ? String(event.data.id) : null;
    const reference = event.data?.transaction_reference || event.data?.transaction?.reference;
    let query = supabase.from('refunds').select('*, payments(*)');
    if (refundId) query = query.eq('paystack_refund_id', refundId);
    const { data: refunds } = await query.limit(1);
    let refund = refunds?.[0];
    if (!refund && reference) {
      const { data: payment } = await supabase.from('payments').select('id').eq('reference', reference).maybeSingle();
      if (payment) {
        const { data } = await supabase.from('refunds').select('*, payments(*)').eq('payment_id', payment.id).order('created_at', { ascending: false }).limit(1);
        refund = data?.[0];
      }
    }
    if (!refund) return { handled: false };

    const statusMap = {
      'refund.pending': 'pending',
      'refund.processing': 'processing',
      'refund.processed': 'processed',
      'refund.failed': 'failed',
    };
    const status = statusMap[event.event];
    if (!status) return { handled: false };

    await supabase.from('refunds').update({
      status,
      raw: event,
      paystack_refund_id: refundId || refund.paystack_refund_id,
    }).eq('id', refund.id);

    const payment = Array.isArray(refund.payments) ? refund.payments[0] : refund.payments;
    if (status === 'processed' && payment?.booking_id && notify) {
      const { data: booking } = await supabase.from('bookings').select('rider_phone, code').eq('id', payment.booking_id).maybeSingle();
      if (booking?.rider_phone) {
        await notify(booking.rider_phone, `Your refund for ${booking.code} has been processed. It can take 3–5 working days to show.`);
      }
    }
    if (status === 'failed' && alertAdmin) {
      await alertAdmin(`Refund failed for payment ${payment?.reference || refund.payment_id}`);
    }
    return { handled: true, status };
  }

  async function retryQueuedRefunds() {
    const { data } = await supabase.from('refunds').select('*, payments(*)').eq('status', 'queued_insufficient_balance');
    for (const refund of data || []) {
      const payment = Array.isArray(refund.payments) ? refund.payments[0] : refund.payments;
      if (!payment) continue;
      try {
        await provider.refund({
          reference: payment.reference,
          amountCents: refund.amount_cents,
          reason: refund.reason,
        });
        await supabase.from('refunds').update({ status: 'pending' }).eq('id', refund.id);
      } catch (error) {
        if (!insufficientBalance(error) && alertAdmin) {
          await alertAdmin(`Queued refund retry failed for ${payment.reference}`);
        }
      }
    }
  }

  return { refundPayment, handleRefundEvent, retryQueuedRefunds };
}

module.exports = { createRefunds, insufficientBalance };
