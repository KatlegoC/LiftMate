import { addDaysISO, saDateISO, saMidnight } from './time.js';

export function yesterdayRange(now = new Date()) {
  const today = saDateISO(now);
  const start = saMidnight(addDaysISO(today, -1));
  const end = saMidnight(today);
  return { from: start.toISOString(), to: end.toISOString() };
}

export async function reconcileDay({ supabase, provider, alertAdmin, now = new Date() }) {
  const { from, to } = yesterdayRange(now);
  const [transactions, transfers, balance] = await Promise.all([
    provider.listTransactions(from, to),
    provider.listTransfers(from, to),
    provider.getBalance(),
  ]);

  const exceptions = [];
  let collected = 0;
  let paidOut = 0;

  for (const tx of transactions || []) {
    if (tx.status !== 'success') continue;
    collected += Number(tx.amount || 0);
    const { data: payment } = await supabase.from('payments').select('*').eq('reference', tx.reference).maybeSingle();
    if (!payment || payment.amount_cents !== Number(tx.amount)) {
      exceptions.push({ type: 'transaction', reference: tx.reference, amount: tx.amount });
    }
  }

  for (const transfer of transfers || []) {
    if (transfer.status !== 'success') continue;
    paidOut += Number(transfer.amount || 0);
    const { data: payout } = await supabase.from('payouts').select('*').eq('reference', transfer.reference).maybeSingle();
    if (!payout || payout.amount_cents !== Number(transfer.amount)) {
      exceptions.push({ type: 'transfer', reference: transfer.reference, amount: transfer.amount });
    }
  }

  const { data: refunds } = await supabase.from('refunds').select('amount_cents, status').eq('status', 'processed');
  const refunded = (refunds || []).reduce((sum, row) => sum + row.amount_cents, 0);
  const { data: payments } = await supabase.from('payments').select('fee_cents, amount_cents, status').eq('status', 'success');
  const paystackFees = (payments || []).reduce((sum, row) => sum + Number(row.fee_cents || 0), 0);

  const report = {
    from,
    to,
    collected,
    refunded,
    paidOut,
    liftmateFees: 0,
    paystackFees,
    balance,
    exceptions,
  };

  if (exceptions.length && alertAdmin) {
    await alertAdmin(`Reconciliation found ${exceptions.length} exception(s).`);
  }
  return report;
}
