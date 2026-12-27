import { getServices, json } from '../_shared/services.js';
import { readToken } from '../_shared/tokens.js';
import { safeEqual } from '../_shared/crypto.js';
import { saDateISO } from '../_shared/time.js';
import {
  cleanText,
  normalizePhone,
  isSaId,
  parseTime,
  reply,
  riderHome,
  riderIdPrompt,
  driverHome,
} from '../_shared/journey.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

type Body = Record<string, unknown>;
type Services = ReturnType<typeof getServices>;

function respond(data: unknown, status = 200) {
  return json(data, status, CORS);
}

function routePath(url: URL) {
  return url.pathname.replace(/^\/functions\/v1/, '').replace(/^\/site-api/, '') || '/';
}

async function requireToken(env: Record<string, string>, token: unknown, purpose?: string) {
  const data = await readToken(env, token);
  if (!data || (purpose && data.purpose !== purpose)) return null;
  return data;
}

function adminAuthorized(env: Record<string, string>, req: Request, url: URL) {
  const token = env.ADMIN_TOKEN;
  if (!token) return false;
  const header = req.headers.get('authorization') || '';
  const query = url.searchParams.get('token') || '';
  return safeEqual(header, `Bearer ${token}`) || safeEqual(query, token);
}

async function sendQuietly(services: Services, phone: string, message: unknown) {
  try {
    await services.journey.sendWhatsApp(phone, message);
  } catch (error) {
    console.error(error);
  }
}

async function riderDetails(services: Services, body: Body) {
  const { env, journey } = services;
  const data = await requireToken(env, body.token, 'rider_details');
  if (!data) return respond({ error: 'This registration link has expired. Reply HI in WhatsApp for a new one.' }, 400);
  const firstName = cleanText(body.first_name);
  const surname = cleanText(body.surname);
  const gender = cleanText(body.gender);
  const emergencyName = cleanText(body.emergency_name);
  const emergencyPhone = normalizePhone(body.emergency_phone) || cleanText(body.emergency_phone);
  if (!firstName || !surname || !['female', 'male', 'prefer_not_to_say'].includes(gender) || !emergencyName || !emergencyPhone) {
    return respond({ error: 'Please complete every field.' }, 400);
  }
  const user = await journey.upsertUser(data.phone, {
    first_name: firstName,
    surname,
    gender,
    emergency_name: emergencyName,
    emergency_phone: emergencyPhone,
  });
  const next = user.role === 'driver'
    ? await journey.nextSignupPrompt(data.phone)
    : riderIdPrompt(user);
  if (user.role !== 'driver') await journey.saveSession(data.phone, { state: 'await_rider_id', draft: {} });
  await sendQuietly(services, data.phone, next);
  return respond({ ok: true });
}

async function verifyId(services: Services, body: Body) {
  const { env, journey } = services;
  const role = body.role === 'driver' ? 'driver' : 'rider';
  const data = await requireToken(env, body.token, role === 'driver' ? 'driver_id' : 'rider_id');
  if (!data) return respond({ error: 'This verification link has expired. Reply HI in WhatsApp for a new one.' }, 400);
  if (!isSaId(body.id_number)) return respond({ error: 'Please enter a 13-digit SA ID number.' }, 400);
  await journey.upsertUser(data.phone, {
    id_number: cleanText(body.id_number),
    id_verified: true,
    ...(role === 'driver' ? { role: 'driver' } : {}),
  });
  if (role === 'driver') {
    await journey.upsertDriver(data.phone, { selfie_noted: true, licence_noted: true });
    const next = await journey.nextSignupPrompt(data.phone);
    await sendQuietly(services, data.phone, next);
  } else {
    const user = await journey.getUser(data.phone);
    await journey.saveSession(data.phone, { state: 'home', draft: {} });
    const home = riderHome(user);
    await sendQuietly(services, data.phone, reply([
      'You\'re verified!',
      'Drivers will see a Verified rider badge on your bookings.',
      '',
      home.text,
    ].join('\n'), { quickReplies: home.quickReplies }));
  }
  return respond({ ok: true });
}

async function driverCar(services: Services, body: Body) {
  const { env, journey } = services;
  const data = await requireToken(env, body.token, 'driver_car');
  if (!data) return respond({ error: 'This car form link has expired. Reply HI in WhatsApp for a new one.' }, 400);
  const year = Number(body.year);
  const seats = Number(body.seats);
  const boot = cleanText(body.boot_space);
  if (!cleanText(body.make_model) || !year || year < 1990 || year > 2027 || !cleanText(body.colour) || !cleanText(body.registration) || !Number.isInteger(seats) || seats < 1 || seats > 8 || !['small', 'medium', 'large'].includes(boot)) {
    return respond({ error: 'Please complete every car field.' }, 400);
  }
  await journey.upsertUser(data.phone, { role: 'driver' });
  await journey.upsertDriver(data.phone, {
    make_model: cleanText(body.make_model),
    year,
    colour: cleanText(body.colour),
    registration: cleanText(body.registration).toUpperCase(),
    seats,
    boot_space: boot,
    status: 'draft',
  });
  const next = await journey.nextSignupPrompt(data.phone);
  await sendQuietly(services, data.phone, next);
  return respond({ ok: true });
}

async function driverPayout(services: Services, body: Body) {
  const { env, journey, payouts } = services;
  const data = await requireToken(env, body.token, 'driver_payout');
  if (!data) return respond({ error: 'This payout link has expired. Reply HI in WhatsApp for a new one.' }, 400);
  const accountType = cleanText(body.account_type);
  if (!cleanText(body.bank_name) || !['savings', 'cheque'].includes(accountType) || !cleanText(body.account_number)) {
    return respond({ error: 'Please complete every payout field.' }, 400);
  }
  const userBefore = await journey.getUser(data.phone);
  if (payouts) {
    await payouts.setupAccount({
      driverPhone: data.phone,
      bankName: cleanText(body.bank_name),
      accountType,
      accountNumber: cleanText(body.account_number).replace(/\s+/g, ''),
      accountName: `${userBefore?.first_name || ''} ${userBefore?.surname || ''}`.trim(),
      idNumber: userBefore?.id_number,
    });
  }
  await journey.upsertDriver(data.phone, {
    bank_name: cleanText(body.bank_name),
    account_type: accountType,
    account_number: null,
    status: 'approved',
  });
  const user = await journey.getUser(data.phone);
  const driver = await journey.getDriver(data.phone);
  await journey.saveSession(data.phone, { state: 'home', draft: {} });
  const home = driverHome(user, driver);
  await sendQuietly(services, data.phone, reply([
    `Thanks, ${user.first_name}. You're approved to drive.`,
    'ID and selfie: matched',
    `Car: ${driver.make_model}`,
    'Payout account: confirmed',
    '',
    home.text,
  ].join('\n'), { quickReplies: home.quickReplies }));
  return respond({ ok: true });
}

async function postTrip(services: Services, body: Body) {
  const { env, journey } = services;
  const data = await requireToken(env, body.token, 'post_trip');
  if (!data) return respond({ error: 'This trip link has expired. Reply HI in WhatsApp for a new one.' }, 400);
  const user = await journey.getUser(data.phone);
  const driver = await journey.getDriver(data.phone);
  if (user?.role !== 'driver' || driver?.status !== 'approved') {
    return respond({ error: 'Only approved drivers can post trips. Reply HI in WhatsApp to finish sign-up.' }, 403);
  }

  const pickup = cleanText(body.pickup_location);
  const dropoff = cleanText(body.dropoff_location);
  const date = cleanText(body.departure_date);
  const time = parseTime(body.departure_time);
  const seats = Number(body.seats);
  const price = Number(body.price_per_seat);
  if (pickup.length < 2 || dropoff.length < 2) return respond({ error: 'Please enter where the trip starts and ends.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < saDateISO()) return respond({ error: 'Please choose today or a future date.' }, 400);
  if (!time) return respond({ error: 'Please enter a departure time like 06:30.' }, 400);
  if (!Number.isInteger(seats) || seats < 1 || seats > 8) return respond({ error: 'Seats must be between 1 and 8.' }, 400);
  if (!Number.isFinite(price) || price < 1 || price > 5000) return respond({ error: 'Fuel share per seat must be between R1 and R5000.' }, 400);

  const message = await journey.postTrip(data.phone, {
    pickup_location: pickup,
    pickup_area: cleanText(body.pickup_area),
    dropoff_location: dropoff,
    dropoff_area: cleanText(body.dropoff_area),
    departure_date: date,
    departure_time: time,
    seats,
    price_per_seat: Math.round(price * 100) / 100,
    comments: cleanText(body.comments).slice(0, 500),
  });
  await sendQuietly(services, data.phone, message);
  return respond({ ok: true });
}

async function payStatus(services: Services, url: URL) {
  const { provider, settings } = services;
  const reference = url.searchParams.get('reference') || url.searchParams.get('trxref');
  let paid = false;
  if (reference && provider) {
    try {
      const verified = await provider.verify(reference);
      paid = verified.status === 'success';
    } catch (error) {
      console.error(JSON.stringify({ job: 'pay_return_verify', error: (error as Error).message }));
    }
  }
  return respond({ paid, waNumber: settings.waNumber });
}

const PUBLIC_PRICING_KEYS: Record<string, number> = {
  booking_fee_cents: 3000,
  no_show_driver_amount_cents: 10000,
  rider_cancel_full_refund_hours: 24,
  seat_hold_minutes: 15,
};

async function publicPricing(services: Services) {
  const { data } = await services.supabase.from('config').select('key, value').in('key', Object.keys(PUBLIC_PRICING_KEYS));
  const pricing = { ...PUBLIC_PRICING_KEYS };
  for (const row of data || []) {
    const value = Number(row.value);
    if (Number.isFinite(value)) pricing[row.key] = value;
  }
  return json(pricing, 200, { ...CORS, 'Cache-Control': 'public, max-age=300' });
}

async function adminMoney(services: Services) {
  const { supabase, provider } = services;
  if (!provider) return respond({ error: 'Paystack is not configured' }, 503);
  const [payments, refundRows, payoutRows, accounts, balance] = await Promise.all([
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('refunds').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('payouts').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('payout_accounts').select('driver_phone, bank_name, last4, validated, recipient_code, review_status, active').order('created_at', { ascending: false }).limit(50),
    provider.getBalance(),
  ]);
  return respond({
    balance: { zar_cents: balance, float_alert: balance < 200000 },
    payments: payments.data || [],
    refunds: refundRows.data || [],
    payouts: payoutRows.data || [],
    accounts: accounts.data || [],
  });
}

async function adminRetryPayout(services: Services, id: string, body: Body) {
  if (!services.payouts) return respond({ error: 'Paystack is not configured' }, 503);
  if (!body.reason) return respond({ error: 'Reason required' }, 400);
  const result = await services.payouts.retryPayout(id, 'admin', body.reason);
  return respond(result);
}

async function adminRefund(services: Services, id: string, body: Body) {
  const { supabase, refunds } = services;
  if (!refunds) return respond({ error: 'Paystack is not configured' }, 503);
  if (!body.reason) return respond({ error: 'Reason required' }, 400);
  const { data: payment } = await supabase.from('payments').select('*').eq('id', id).maybeSingle();
  if (!payment) return respond({ error: 'Payment not found' }, 404);
  const amountCents = body.amount_cents == null ? payment.amount_cents : Number(body.amount_cents);
  const result = await refunds.refundPayment({ payment, amountCents, reason: body.reason });
  await supabase.from('admin_audit_log').insert({
    actor: 'admin',
    action: 'refund',
    reason: body.reason,
    payload: { payment_id: payment.id, amount_cents: amountCents },
  });
  return respond(result);
}

const FORM_ERRORS: Record<string, string> = {
  '/api/wa/rider-details': 'Could not save details',
  '/api/wa/verify-id': 'Could not verify ID',
  '/api/wa/driver-car': 'Could not save car',
  '/api/wa/driver-payout': 'Could not save payout details',
  '/api/wa/post-trip': 'Could not post the trip',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const url = new URL(req.url);
  const path = routePath(url);
  const services = getServices();

  if (req.method === 'GET' && path === '/health') {
    return respond({ ok: true, service: 'liftmate-site-api' });
  }

  if (req.method === 'GET' && path === '/api/wa/session') {
    try {
      const data = await requireToken(services.env, url.searchParams.get('token'));
      if (!data) return respond({ error: 'This registration link has expired. Reply HI in WhatsApp for a new one.' }, 400);
      const user = await services.journey.getUser(data.phone);
      const driver = data.purpose === 'post_trip' ? await services.journey.getDriver(data.phone) : null;
      return respond({
        phone: data.phone,
        purpose: data.purpose,
        first_name: user?.first_name || null,
        default_seats: driver?.seats || null,
        today: saDateISO(),
      });
    } catch (error) {
      return respond({ error: (error as Error).message }, 500);
    }
  }

  if (req.method === 'GET' && path === '/api/pay/status') {
    return payStatus(services, url);
  }

  if (req.method === 'GET' && path === '/api/pay/pricing') {
    return publicPricing(services);
  }

  if (path.startsWith('/api/admin/')) {
    if (!adminAuthorized(services.env, req, url)) return respond({ error: 'Unauthorized' }, 401);
    try {
      if (req.method === 'GET' && path === '/api/admin/money') return await adminMoney(services);
      const retry = path.match(/^\/api\/admin\/payouts\/([^/]+)\/retry$/);
      if (req.method === 'POST' && retry) return await adminRetryPayout(services, retry[1], await req.json().catch(() => ({})));
      const refund = path.match(/^\/api\/admin\/payments\/([^/]+)\/refund$/);
      if (req.method === 'POST' && refund) return await adminRefund(services, refund[1], await req.json().catch(() => ({})));
    } catch (error) {
      console.error(error);
      return respond({ error: (error as Error).message }, 500);
    }
    return respond({ error: 'Not found' }, 404);
  }

  if (req.method === 'POST' && FORM_ERRORS[path]) {
    const body = await req.json().catch(() => ({}));
    try {
      if (path === '/api/wa/rider-details') return await riderDetails(services, body);
      if (path === '/api/wa/verify-id') return await verifyId(services, body);
      if (path === '/api/wa/driver-car') return await driverCar(services, body);
      if (path === '/api/wa/post-trip') return await postTrip(services, body);
      return await driverPayout(services, body);
    } catch (error) {
      console.error(error);
      return respond({ error: FORM_ERRORS[path] }, 500);
    }
  }

  return respond({ error: 'Not found' }, 404);
});
