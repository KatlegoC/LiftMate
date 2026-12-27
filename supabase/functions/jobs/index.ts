import { getServices, json } from '../_shared/services.js';
import { reconcileDay } from '../_shared/reconcile.js';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const { supabase, provider, bookingPayments, payouts, refunds, alertAdmin } = getServices();
  const candidate = req.headers.get('x-jobs-secret') || '';
  const { data: authorized, error: authError } = candidate
    ? await supabase.rpc('liftmate_jobs_secret_matches', { candidate })
    : { data: false, error: null };
  if (authError) console.error(JSON.stringify({ job: 'auth', error: authError.message }));
  if (!authorized) return json({ error: 'Unauthorized' }, 401);
  if (!provider) return json({ error: 'Paystack is not configured' }, 503);

  const job = new URL(req.url).searchParams.get('job');
  try {
    if (job === 'holds') {
      const released = await bookingPayments.sweepExpiredHolds();
      return json({ job, released: released.length });
    }
    if (job === 'payouts') {
      const results = await payouts.processQueuedPayouts();
      await refunds.retryQueuedRefunds();
      return json({ job, payouts: results.length });
    }
    if (job === 'reconcile') {
      const report = await reconcileDay({ supabase, provider, alertAdmin });
      console.log(JSON.stringify({ job: 'reconcile', exceptions: report.exceptions.length }));
      return json({ job, report });
    }
    return json({ error: 'Unknown job' }, 400);
  } catch (error) {
    const message = (error as Error).message || String(error);
    console.error(JSON.stringify({ job, error: message }));
    return json({ job, error: message }, 500);
  }
});
