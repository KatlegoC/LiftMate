import { getServices, runInBackground } from '../_shared/services.js';
import { verifyPaystackSignature } from '../_shared/paystack.js';

function dedupeKey(event: { event?: string; data?: Record<string, unknown> }) {
  const data = event?.data || {};
  return `${event.event}:${data.reference || data.transfer_code || data.id || 'unknown'}`;
}

function clientIp(req: Request) {
  return String(req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const { supabase, settings, paymentEvents } = getServices();
  if (!settings.secretKey || !paymentEvents) return new Response(null, { status: 503 });

  if (settings.webhookIps.length) {
    const ip = clientIp(req).replace('::ffff:', '');
    if (!settings.webhookIps.includes(ip)) {
      console.error(JSON.stringify({ alert: 'paystack_ip_rejected', ip }));
      return new Response(null, { status: 401 });
    }
  }

  const rawBody = new Uint8Array(await req.arrayBuffer());
  if (!(await verifyPaystackSignature(rawBody, req.headers.get('x-paystack-signature'), settings.secretKey))) {
    console.error(JSON.stringify({ alert: 'paystack_signature_mismatch' }));
    return new Response(null, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return new Response(null, { status: 400 });
  }

  const key = dedupeKey(event);
  const { data: existing } = await supabase.from('webhook_events').select('id').eq('dedupe_key', key).maybeSingle();
  if (existing) return new Response(null, { status: 200 });

  const { data: stored, error } = await supabase.from('webhook_events').insert({
    provider: 'paystack',
    event: event.event || 'unknown',
    dedupe_key: key,
    payload: event,
  }).select('id').single();
  if (error) {
    return new Response(null, { status: error.code === '23505' ? 200 : 500 });
  }

  if (event.event) {
    runInBackground((async () => {
      try {
        await paymentEvents.processEvent(event);
        await supabase.from('webhook_events').update({
          processed_at: new Date().toISOString(),
          error: null,
        }).eq('id', stored.id);
      } catch (processError) {
        const message = (processError as Error).message || String(processError);
        await supabase.from('webhook_events').update({ error: message }).eq('id', stored.id);
        console.error(JSON.stringify({ job: 'paystack_webhook', error: message }));
      }
    })());
  }

  return new Response(null, { status: 200 });
});
