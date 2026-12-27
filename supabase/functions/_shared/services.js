import { createClient } from 'npm:@supabase/supabase-js@2';
import { readEnv, assertPaystackKeyMode, paystackSettings } from './config.js';
import { PaystackProvider } from './paystack.js';
import { createRefunds } from './refunds.js';
import { createPayouts } from './payouts.js';
import { createBookingPayments } from './booking-payments.js';
import { createEventProcessor } from './events.js';
import { createTwilioClient } from './twilio.js';
import { createContentStore } from './wa-content.js';
import { createSender } from './wa-sender.js';
import { createJourney } from './journey.js';
import { formUrl } from './tokens.js';

let cached = null;

export function getServices() {
  if (cached) return cached;
  const env = readEnv();
  assertPaystackKeyMode(env);

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const twilio = createTwilioClient({
    accountSid: env.TWILIO_ACCOUNT_SID,
    authToken: env.TWILIO_AUTH_TOKEN,
  });
  const contents = createContentStore({ supabase, twilio });
  const sender = createSender({
    twilio,
    from: env.TWILIO_WHATSAPP_FROM,
    ensureContents: contents.ensureContents,
  });

  const settings = paystackSettings(env);
  const provider = settings.secretKey
    ? new PaystackProvider({ secretKey: settings.secretKey, baseUrl: settings.baseUrl })
    : null;

  let journey = null;
  const notify = (phone, message) => journey.sendWhatsApp(phone, message);
  const alertAdmin = async (message) => {
    console.error(JSON.stringify({ alert: 'liftmate_admin', message }));
  };

  const refunds = provider ? createRefunds({ supabase, provider, notify, alertAdmin }) : null;
  const payouts = provider ? createPayouts({ supabase, provider, notify, alertAdmin }) : null;
  const bookingPayments = provider
    ? createBookingPayments({ supabase, provider, refunds, notify, settings })
    : null;
  const paymentEvents = provider
    ? createEventProcessor({ supabase, bookingPayments, refunds, payouts, notify, alertAdmin })
    : null;

  journey = createJourney({
    supabase,
    sender,
    bookingPayments,
    payouts,
    paymentEvents,
    formLink: (path, phone, purpose) => formUrl(env, path, phone, purpose),
  });

  cached = {
    env,
    supabase,
    twilio,
    sender,
    settings,
    provider,
    refunds,
    payouts,
    bookingPayments,
    paymentEvents,
    journey,
    alertAdmin,
  };
  return cached;
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export function runInBackground(promise) {
  const task = Promise.resolve(promise).catch((error) => {
    console.error(JSON.stringify({ job: 'background', error: error?.message || String(error) }));
  });
  if (globalThis.EdgeRuntime?.waitUntil) globalThis.EdgeRuntime.waitUntil(task);
  return task;
}
