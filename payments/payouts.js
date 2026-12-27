const { payoutReference } = require('./references');
const { formatRand } = require('./money');

function createPayouts({ supabase, provider, notify, alertAdmin }) {
  async function readConfigNumber(key, fallback) {
    const { data } = await supabase.from('config').select('value').eq('key', key).maybeSingle();
    const value = Number(data?.value);
    return Number.isFinite(value) ? value : fallback;
  }

  async function activeAccount(driverPhone) {
    const { data } = await supabase
      .from('payout_accounts')
      .select('*')
      .eq('driver_phone', driverPhone)
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  }

  async function setupAccount({ driverPhone, bankName, accountType, accountNumber, accountName, idNumber }) {
    const banks = await provider.listBanks();
    const query = String(bankName || '').toLowerCase();
    const bank = banks.find((item) => item.name.toLowerCase() === query)
      || banks.find((item) => item.name.toLowerCase().includes(query) || query.includes(item.name.toLowerCase()));
    if (!bank) {
      const names = banks.slice(0, 8).map((item) => item.name).join(', ');
      const error = new Error(`Bank not found. Try one of: ${names}`);
      error.code = 'bank_not_found';
      throw error;
    }

    let validated = false;
    let validationRef = null;
    let reviewStatus = 'pending';
    const verificationBanks = await provider.listVerificationBanks();
    const canValidate = (verificationBanks || []).some((item) => item.code === bank.code);
    if (canValidate && idNumber && accountName) {
      try {
        const result = await provider.validateAccount({
          bankCode: bank.code,
          accountNumber,
          accountName,
          documentNumber: idNumber,
        });
        validated = Boolean(result.verified);
        validationRef = result.verificationMessage || null;
        reviewStatus = validated ? 'approved' : 'review';
      } catch (error) {
        reviewStatus = 'review';
        validationRef = error.message;
      }
    } else {
      reviewStatus = 'review';
    }

    const recipient = await provider.createRecipient({
      name: accountName || bank.name,
      accountNumber,
      bankCode: bank.code,
      metadata: { driver_id: driverPhone },
    });

    await supabase.from('payout_accounts').update({ active: false }).eq('driver_phone', driverPhone).eq('active', true);
    const last4 = String(accountNumber).slice(-4);
    const { data: account, error } = await supabase.from('payout_accounts').insert({
      driver_phone: driverPhone,
      bank: bank.name,
      bank_name: bank.name,
      bank_code: bank.code,
      account_type: accountType,
      last4,
      validated,
      verified: validated,
      validation_ref: validationRef,
      recipient_code: recipient.recipient_code,
      provider_recipient_code: recipient.recipient_code,
      active: true,
      review_status: reviewStatus,
      changed_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw error;

    if (notify) {
      await notify(driverPhone, `Your payout account was changed to ****${last4}. Not you? Reply HELP`);
    }
    return account;
  }

  async function queuePayout({ booking, driverPhone, amountCents, reason }) {
    const { data: existing } = await supabase
      .from('payouts')
      .select('*')
      .eq('booking_id', booking.id)
      .eq('reason', reason)
      .maybeSingle();
    if (existing) return existing;

    const { data: payout, error } = await supabase.from('payouts').insert({
      driver_phone: driverPhone,
      booking_id: booking.id,
      amount_cents: amountCents,
      reason,
      status: 'queued',
    }).select('*').single();
    if (error) {
      if (error.code === '23505') {
        const { data } = await supabase.from('payouts').select('*').eq('booking_id', booking.id).eq('reason', reason).maybeSingle();
        return data;
      }
      throw error;
    }

    const reference = payoutReference(payout.id);
    await supabase.from('payouts').update({ reference }).eq('id', payout.id);
    return { ...payout, reference };
  }

  async function sendQueuedPayout(payout) {
    const holdHours = await readConfigNumber('payout_change_hold_hours', 24);
    const account = await activeAccount(payout.driver_phone);
    if (!account?.recipient_code) {
      await supabase.from('payouts').update({ status: 'failed', failure_reason: 'missing_recipient' }).eq('id', payout.id);
      if (alertAdmin) await alertAdmin(`Payout ${payout.id} has no recipient`);
      return { sent: false, reason: 'missing_recipient' };
    }
    if (account.review_status === 'review' || account.review_status === 'pending') {
      return { sent: false, reason: 'account_review' };
    }
    const changedAt = new Date(account.changed_at || account.created_at).getTime();
    if (Date.now() - changedAt < holdHours * 60 * 60 * 1000) {
      return { sent: false, reason: 'account_change_hold' };
    }

    const buffer = await readConfigNumber('float_buffer_cents', 200000);
    const balance = await provider.getBalance();
    if (balance < payout.amount_cents + buffer) {
      if (notify) await notify(payout.driver_phone, 'Your fuel money is processing.');
      if (alertAdmin) await alertAdmin(`Float too low for payout ${payout.reference || payout.id}`);
      return { sent: false, reason: 'float_low' };
    }

    try {
      const transfer = await provider.transfer({
        amountCents: payout.amount_cents,
        recipient: account.recipient_code,
        reference: payout.reference,
        reason: `liftmate fuel share ${payout.booking_id}`,
      });
      if (transfer.status === 'otp' || transfer.needs_otp) {
        console.error(JSON.stringify({ alert: 'paystack_otp_required', reference: payout.reference }));
        if (alertAdmin) await alertAdmin('Paystack transfer asked for OTP. Disable OTP for transfers.');
        await supabase.from('payouts').update({
          status: 'failed',
          failure_reason: 'otp_required',
          raw: transfer,
        }).eq('id', payout.id);
        return { sent: false, reason: 'otp_required' };
      }
      await supabase.from('payouts').update({
        status: 'pending',
        transfer_code: transfer.transfer_code,
        provider_transfer_code: transfer.transfer_code,
        raw: transfer,
      }).eq('id', payout.id);
      return { sent: true, transfer };
    } catch (error) {
      await supabase.from('payouts').update({
        status: 'failed',
        failure_reason: error.message,
      }).eq('id', payout.id);
      if (alertAdmin) await alertAdmin(`Transfer failed for ${payout.reference}: ${error.message}`);
      return { sent: false, reason: error.message };
    }
  }

  async function processQueuedPayouts() {
    const { data } = await supabase.from('payouts').select('*').eq('status', 'queued');
    const results = [];
    for (const payout of data || []) {
      results.push(await sendQueuedPayout(payout));
    }
    return results;
  }

  async function handleTransferEvent(event) {
    const reference = event.data?.reference;
    const transferCode = event.data?.transfer_code;
    let query = supabase.from('payouts').select('*');
    if (reference) query = query.eq('reference', reference);
    else if (transferCode) query = query.eq('transfer_code', transferCode);
    else return { handled: false };
    const { data: payout } = await query.maybeSingle();
    if (!payout) return { handled: false };

    if (event.event === 'transfer.success') {
      await supabase.from('payouts').update({ status: 'success', raw: event }).eq('id', payout.id);
      await supabase.from('ledger_entries').insert({
        booking_id: payout.booking_id,
        type: 'driver_payout',
        amount_cents: payout.amount_cents,
        direction: 'out',
        ref: payout.reference,
      });
      if (notify) await notify(payout.driver_phone, `Fuel money sent ${formatRand(payout.amount_cents)}`);
    } else if (event.event === 'transfer.failed') {
      await supabase.from('payouts').update({
        status: 'failed',
        failure_reason: event.data?.reason || event.data?.gateway_response || 'transfer_failed',
        raw: event,
      }).eq('id', payout.id);
      if (alertAdmin) await alertAdmin(`Transfer failed for ${payout.reference}`);
      if (notify) await notify(payout.driver_phone, 'Your fuel money is being checked and will be retried.');
    } else if (event.event === 'transfer.reversed') {
      await supabase.from('payouts').update({ status: 'reversed', raw: event }).eq('id', payout.id);
      if (alertAdmin) await alertAdmin(`Transfer reversed for ${payout.reference}`);
      if (notify) await notify(payout.driver_phone, 'Your fuel money transfer was reversed. Please check your bank details or reply HELP.');
    }
    return { handled: true };
  }

  async function retryPayout(payoutId, actor, reason) {
    const { data: payout } = await supabase.from('payouts').select('*').eq('id', payoutId).maybeSingle();
    if (!payout) throw new Error('Payout not found');
    const reference = payoutReference(payout.id);
    await supabase.from('payouts').update({ status: 'queued', reference, failure_reason: null }).eq('id', payout.id);
    await supabase.from('admin_audit_log').insert({
      actor,
      action: 'retry_payout',
      reason,
      payload: { payout_id: payoutId, reference },
    });
    return sendQueuedPayout({ ...payout, status: 'queued', reference });
  }

  return {
    setupAccount,
    queuePayout,
    sendQueuedPayout,
    processQueuedPayouts,
    handleTransferEvent,
    retryPayout,
    activeAccount,
  };
}

module.exports = { createPayouts };
