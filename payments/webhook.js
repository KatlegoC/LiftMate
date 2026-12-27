const { paystackSettings } = require('./config');

const HANDLED_EVENTS = new Set([
  'charge.success',
  'charge.failed',
  'transfer.success',
  'transfer.failed',
  'transfer.reversed',
  'refund.pending',
  'refund.processing',
  'refund.processed',
  'refund.failed',
  'charge.dispute.create',
  'charge.dispute.remind',
  'charge.dispute.resolve',
]);

function dedupeKey(event) {
  const data = event?.data || {};
  return `${event.event}:${data.reference || data.transfer_code || data.id || 'unknown'}`;
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || '';
}

function createWebhookApp({ supabase, provider, processEvent }) {
  const queue = [];
  let running = false;

  async function drain() {
    if (running) return;
    running = true;
    while (queue.length) {
      const job = queue.shift();
      try {
        await processEvent(job.event);
        await supabase.from('webhook_events').update({
          processed_at: new Date().toISOString(),
          error: null,
        }).eq('id', job.id);
      } catch (error) {
        await supabase.from('webhook_events').update({
          error: error.message || String(error),
        }).eq('id', job.id);
        console.error(JSON.stringify({ job: 'paystack_webhook', error: error.message }));
      }
    }
    running = false;
  }

  async function handle(req, res) {
    const settings = paystackSettings();
    if (settings.webhookIps.length) {
      const ip = clientIp(req).replace('::ffff:', '');
      if (!settings.webhookIps.includes(ip)) {
        console.error(JSON.stringify({ alert: 'paystack_ip_rejected', ip }));
        res.sendStatus(401);
        return;
      }
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
    if (!provider.verifyWebhook(rawBody, req.headers)) {
      console.error(JSON.stringify({ alert: 'paystack_signature_mismatch' }));
      res.sendStatus(401);
      return;
    }

    let event;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      res.sendStatus(400);
      return;
    }

    const key = dedupeKey(event);
    const { data: existing } = await supabase.from('webhook_events').select('id').eq('dedupe_key', key).maybeSingle();
    if (existing) {
      res.sendStatus(200);
      return;
    }

    const { data: stored, error } = await supabase.from('webhook_events').insert({
      provider: 'paystack',
      event: event.event || 'unknown',
      dedupe_key: key,
      payload: event,
    }).select('id').single();

    if (error) {
      if (error.code === '23505') {
        res.sendStatus(200);
        return;
      }
      res.sendStatus(500);
      return;
    }

    res.sendStatus(200);
    if (HANDLED_EVENTS.has(event.event) || event.event) {
      queue.push({ id: stored.id, event });
      setImmediate(drain);
    }
  }

  return { handle, drain };
}

module.exports = { createWebhookApp, dedupeKey, HANDLED_EVENTS };
