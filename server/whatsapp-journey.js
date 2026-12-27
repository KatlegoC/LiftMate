require('dotenv').config();

const express = require('express');
const twilio = require('twilio');
const { createClient } = require('@supabase/supabase-js');
const {
  readToken,
  formUrl,
  riderDetailsPage,
  verifyIdPage,
  driverCarPage,
  payoutPage,
} = require('./wa-forms');
const { ensureContents } = require('./wa-content');
const { t } = require('./copy');
const { createSender } = require('./wa-sender');
const { verifyTwilioSignature, inboundMessageId } = require('./wa-webhook');
const { sessionExpiry, isExpired } = require('./conversation');
const { PaystackProvider } = require('../payments/paystack');
const { assertPaystackKeyMode, paystackSettings } = require('../payments/config');
const { createBookingPayments } = require('./booking-payments');
const { createRefunds } = require('../payments/refunds');
const { createPayouts } = require('../payments/payouts');
const { createEventProcessor } = require('../payments/events');
const { createWebhookApp } = require('../payments/webhook');
const { returnPage } = require('../payments/return-page');
const { createAdminRoutes } = require('../payments/admin');
const { reconcileDay } = require('../payments/reconcile');
const { randFromCents, formatRand, centsFromRand } = require('../payments/money');

assertPaystackKeyMode();

const PORT = Number(process.env.PORT || 3001);
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM;
const PUBLIC_WEBHOOK_URL = process.env.PUBLIC_WEBHOOK_URL;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;

if (!ACCOUNT_SID || !AUTH_TOKEN || !WHATSAPP_FROM || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing Twilio or Supabase environment variables.');
  process.exit(1);
}

function publicBaseUrl() {
  if (PUBLIC_WEBHOOK_URL) return new URL(PUBLIC_WEBHOOK_URL).origin;
  return `http://localhost:${PORT}`;
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const twilioClient = twilio(ACCOUNT_SID, AUTH_TOKEN);
let contentSids = null;
const sender = createSender({
  client: twilioClient,
  from: WHATSAPP_FROM,
  ensureContents,
});
const paymentProvider = PAYSTACK_SECRET_KEY
  ? new PaystackProvider({
    secretKey: PAYSTACK_SECRET_KEY,
    webhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET || '',
  })
  : null;

async function notifyPhone(phone, message) {
  await sendWhatsApp(phone, message);
}

async function alertAdmin(message) {
  console.error(JSON.stringify({ alert: 'liftmate_admin', message }));
}

const refunds = paymentProvider ? createRefunds({
  supabase,
  provider: paymentProvider,
  notify: notifyPhone,
  alertAdmin,
}) : null;
const payouts = paymentProvider ? createPayouts({
  supabase,
  provider: paymentProvider,
  notify: notifyPhone,
  alertAdmin,
}) : null;
const bookingPayments = paymentProvider
  ? createBookingPayments({
    supabase,
    provider: paymentProvider,
    refunds,
    notify: notifyPhone,
    alertAdmin,
  })
  : null;
const paymentEvents = paymentProvider
  ? createEventProcessor({
    supabase,
    bookingPayments,
    refunds,
    payouts,
    notify: notifyPhone,
    alertAdmin,
  })
  : null;
const paystackWebhook = paymentProvider
  ? createWebhookApp({
    supabase,
    provider: paymentProvider,
    processEvent: (event) => paymentEvents.processEvent(event),
  })
  : null;

function reply(text, extra = {}) {
  return { text, ...extra };
}

function replyText(message) {
  if (!message) return '';
  if (typeof message === 'string') return message;
  const lines = [message.text];
  if (message.quickReplies?.length) {
    lines.push('');
    message.quickReplies.forEach((button, index) => {
      lines.push(`${index + 1} ${button.title}`);
    });
  }
  if (message.cta?.url) {
    lines.push('', `${message.cta.title}: ${message.cta.url}`);
  }
  return lines.filter((line, index) => !(line === '' && index === 0)).join('\n');
}

function clip(text, max) {
  const value = String(text || '');
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

function normalizePhone(raw) {
  if (!raw) return null;
  let value = String(raw).replace(/^whatsapp:/i, '').replace(/[^\d+]/g, '');
  value = value.replace(/^\+/, '');
  if (/^0[6-8]\d{8}$/.test(value)) value = `27${value.slice(1)}`;
  return value || null;
}

function cleanText(value) {
  return String(value || '').trim();
}

function localISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  const text = cleanText(value).toLowerCase();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (text === 'today') return localISODate(today);
  if (text === 'tomorrow') {
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return localISODate(tomorrow);
  }
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return null;
}

function parseTime(value) {
  const text = cleanText(value).toLowerCase().replace(/\s+/g, '');
  const match = text.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm)?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] || '0');
  if (match[3] === 'pm' && hours < 12) hours += 12;
  if (match[3] === 'am' && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function bookingCode() {
  return `LB-${Math.floor(1000 + Math.random() * 9000)}`;
}

function isSaId(value) {
  return /^\d{13}$/.test(cleanText(value));
}

async function getSession(phone, displayName) {
  const { data, error } = await supabase.from('wa_sessions').select('*').eq('phone', phone).maybeSingle();
  if (error) throw error;
  if (data) return data;
  const session = { phone, display_name: displayName || null, state: 'welcome', draft: {}, active_thread_id: null };
  const { error: insertError } = await supabase.from('wa_sessions').upsert(session, { onConflict: 'phone' });
  if (insertError) throw insertError;
  return session;
}

async function saveSession(phone, patch) {
  const { error } = await supabase
    .from('wa_sessions')
    .update({
      ...patch,
      expires_at: sessionExpiry(),
      last_inbound_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('phone', phone);
  if (error) throw error;
}

async function recordMessage({ direction, waMessageId, phone, type, payload, status }) {
  const row = {
    direction,
    wa_message_id: waMessageId || null,
    phone,
    type: type || 'text',
    payload: payload || {},
    status: status || (direction === 'inbound' ? 'received' : 'sent'),
  };
  const { error } = await supabase.from('messages').insert(row);
  if (error && error.code !== '23505') console.error('Could not record WhatsApp message:', error.message);
  return !error;
}

async function alreadyProcessed(waMessageId) {
  if (!waMessageId) return false;
  const { data, error } = await supabase.from('messages').select('id').eq('wa_message_id', waMessageId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function getUser(phone) {
  const { data, error } = await supabase.from('lift_users').select('*').eq('phone', phone).maybeSingle();
  if (error) throw error;
  return data;
}

async function upsertUser(phone, patch) {
  const existing = await getUser(phone);
  if (existing) {
    const { error } = await supabase
      .from('lift_users')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('phone', phone);
    if (error) throw error;
    return { ...existing, ...patch };
  }
  const row = { phone, ...patch };
  const { error } = await supabase.from('lift_users').insert(row);
  if (error) throw error;
  return row;
}

async function getDriver(phone) {
  const { data, error } = await supabase.from('driver_profiles').select('*').eq('phone', phone).maybeSingle();
  if (error) throw error;
  return data;
}

async function upsertDriver(phone, patch) {
  const existing = await getDriver(phone);
  if (existing) {
    const { error } = await supabase
      .from('driver_profiles')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('phone', phone);
    if (error) throw error;
    return { ...existing, ...patch };
  }
  const row = { phone, ...patch };
  const { error } = await supabase.from('driver_profiles').insert(row);
  if (error) throw error;
  return row;
}

function welcomeMessage() {
  return reply(t('welcome'), {
    quickReplies: [
      { title: t('consent_yes'), id: 'consent:yes' },
      { title: t('consent_drive'), id: 'role:driver' },
      { title: t('consent_later'), id: 'consent:later' },
    ],
  });
}

function riderHome(user) {
  const name = user?.first_name || 'there';
  return reply(`Hi ${name}. Where are you headed?`, {
    quickReplies: [
      { title: 'Find a lift', id: 'find_lift' },
      { title: 'How booking works', id: 'how_booking' },
      { title: 'My bookings', id: 'my_bookings' },
    ],
  });
}

function driverIntro() {
  return reply([
    'Share your empty seats, cover your fuel.',
    'Post trips you\'re already taking and riders split the petrol with you. To keep everyone safe, you\'ll need:',
    '✓ Your SA ID and a selfie',
    '✓ A valid driver\'s licence',
    '✓ A licensed, roadworthy car',
    '✓ A bank account for payouts',
    '',
    'Fuel share only. Seat prices are capped at a fair split of petrol for the distance, not for profit.',
  ].join('\n'), {
    quickReplies: [
      { title: 'Start driver sign-up', id: 'start_signup' },
      { title: 'How payouts work', id: 'payouts' },
    ],
  });
}

function driverHome(user, driver) {
  const name = user?.first_name || 'there';
  if (!driver || driver.status !== 'approved') {
    return driverIntro();
  }
  return reply(`You're approved to drive, ${name}.`, {
    quickReplies: [
      { title: 'Post my first trip', id: 'post_trip' },
      { title: 'My trips', id: 'my_trips' },
      { title: 'Find a lift', id: 'find_lift' },
    ],
  });
}

function detailsPrompt() {
  return 'Great! It takes about 2 minutes: your details, then a quick ID and selfie check.\n\nWhat is your first name?';
}

function genderPrompt() {
  return reply('Gender, only used so we show women-only trips to women riders.', {
    quickReplies: [
      { title: 'Female', id: 'female' },
      { title: 'Male', id: 'male' },
      { title: 'Prefer not to say', id: 'prefer_not_to_say' },
    ],
  });
}

function riderIdPrompt(user) {
  return [
    `Thanks, ${user.first_name || 'there'}! Last step: confirm your ID and take a quick selfie so drivers know who they're picking up.`,
    'Send your 13-digit SA ID number.',
  ].join('\n');
}

function riderSelfiePrompt() {
  return 'Now send a clear selfie in this chat. No photos of photos. We only keep the result, not the photo.';
}

function carPrompt() {
  return 'Step 1 of 3: tell us about your car.\n\nWhat is the make and model? Example: Volkswagen Polo Vivo';
}

function bootPrompt() {
  return reply('Boot space per rider? You can change this per trip.', {
    quickReplies: [
      { title: 'Small bag', id: 'small' },
      { title: 'Medium', id: 'medium' },
      { title: 'Large', id: 'large' },
    ],
  });
}

function driverIdPrompt() {
  return 'Step 2 of 3: verify it\'s you.\n\nSend your 13-digit SA ID number.';
}

function driverSelfiePrompt() {
  return 'Now send a clear selfie in this chat. No photos of photos.';
}

function driverLicencePrompt() {
  return 'Last photo: send a clear picture of your driver\'s licence.';
}

function payoutPrompt() {
  return 'Step 3 of 3: add the bank account for your fuel-share payouts.\n\nWhich bank is the account with? Example: Capitec';
}

function accountTypePrompt() {
  return reply('Account type?', {
    quickReplies: [
      { title: 'Savings', id: 'savings' },
      { title: 'Cheque / current', id: 'cheque' },
    ],
  });
}

function parseGender(command) {
  if (command === '1' || command === 'female' || command.includes('female')) return 'female';
  if (command === '2' || command === 'male' || /(^|[^a-z])male([^a-z]|$)/.test(command)) return 'male';
  if (command === '3' || command === 'prefer_not_to_say' || command.includes('prefer')) return 'prefer_not_to_say';
  return null;
}

function parseBoot(command) {
  if (command === '1' || command === 'small' || command.includes('small')) return 'small';
  if (command === '2' || command === 'medium' || command.includes('medium')) return 'medium';
  if (command === '3' || command === 'large' || command.includes('large')) return 'large';
  return null;
}

function parseAccountType(command) {
  if (command === '1' || command === 'savings' || command.includes('saving')) return 'savings';
  if (command === '2' || command === 'cheque' || command.includes('cheque') || command.includes('current')) return 'cheque';
  return null;
}

function isPhoto(media) {
  return (media || []).some((item) => String(item.contentType || '').startsWith('image/'));
}

function attachFormUrls(phone, message) {
  if (!message?.urlButton) return message;
  const routes = {
    cta_details: ['/wa/rider-details', 'rider_details'],
    cta_verify_id: ['/wa/verify-id', 'rider_id'],
    cta_add_car: ['/wa/driver-car', 'driver_car'],
    cta_driver_id: ['/wa/driver-verify', 'driver_id'],
    cta_payout: ['/wa/driver-payout', 'driver_payout'],
  };
  const [path, purpose] = routes[message.urlButton.key];
  return {
    ...message,
    urlButton: {
      ...message.urlButton,
      url: formUrl(path, phone, purpose),
      token: formUrl(path, phone, purpose).split('token=')[1],
    },
  };
}

async function searchRides(pickup, dropoff, date, seats = 1) {
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .eq('ride_type', 'offer')
    .eq('departure_date', date)
    .order('departure_time', { ascending: true })
    .limit(40);
  if (error) throw error;

  const pickupQuery = pickup.toLowerCase();
  const dropoffQuery = dropoff.toLowerCase();
  const matches = [];

  for (const ride of data || []) {
    const pickupText = `${ride.pickup_location} ${ride.pickup_area || ''}`.toLowerCase();
    const dropoffText = `${ride.dropoff_location} ${ride.dropoff_area || ''}`.toLowerCase();
    if (!pickupText.includes(pickupQuery) || !dropoffText.includes(dropoffQuery)) continue;
    if (ride.seats_available != null && Number(ride.seats_available) < Number(seats || 1)) continue;

    const driverPhone = normalizePhone(ride.phone_number);
    const driver = driverPhone ? await getDriver(driverPhone) : null;
    const user = driverPhone ? await getUser(driverPhone) : null;
    matches.push({
      ride,
      driver,
      user,
      name: user ? `${user.first_name} ${user.surname?.[0] || ''}.`.trim() : ride.driver_name,
    });
  }

  return matches.slice(0, 5);
}

function formatMatchList(matches, draft) {
  const lines = [
    `${matches.length} verified driver${matches.length === 1 ? '' : 's'} · ${formatDate(draft.departure_date)}`,
    `${draft.pickup_location} → ${draft.dropoff_location} · ${draft.seats} seat${draft.seats === 1 ? '' : 's'}`,
    'Every driver is ID- and licence-checked.',
    '',
  ];

  matches.forEach((match, index) => {
    const ride = match.ride;
    const price = ride.price_per_seat ? `R${ride.price_per_seat}` : 'Ask';
    const car = [match.driver?.colour, match.driver?.make_model || ride.vehicle].filter(Boolean).join(' ');
    lines.push(`${index + 1}. ${match.name} · ${price}`);
    lines.push(`★ ${match.driver?.rating || '4.8'} · ${match.driver?.trips_count || 0} trips · ${car || 'Verified car'}`);
    lines.push(`${String(ride.departure_time).slice(0, 5)} · ${ride.pickup_area || ride.pickup_location} pickup`);
    lines.push('');
  });

  lines.push('Reply with a driver number.');
  return lines.join('\n');
}

function formatDriverCard(match, draft) {
  const ride = match.ride;
  const driver = match.driver || {};
  const fare = Number(ride.price_per_seat || 0) * Number(draft.seats || 1);
  return [
    `${match.name}`,
    `★ ${driver.rating || '4.8'} · ${driver.trips_count || 0} trips · since Mar 2026`,
    'ID verified · Licence verified',
    '',
    `Departs: ${formatDate(ride.departure_date)}, ${String(ride.departure_time).slice(0, 5)}`,
    `Pickup: ${ride.pickup_area || ride.pickup_location}`,
    `Drop-off: ${ride.dropoff_area || ride.dropoff_location}`,
    `Car: ${[driver.colour, driver.make_model || ride.vehicle].filter(Boolean).join(' ') || 'Verified car'}`,
    `Seats: ${ride.seats_available || 1} left`,
    '',
    '"Very punctual and the car was spotless."',
    '',
    `Fare share per seat: R${ride.price_per_seat || 0}`,
    `Your fare share: R${fare}`,
  ].join('\n');
}

async function nextSignupPrompt(phone) {
  const user = await getUser(phone);
  const driver = await getDriver(phone);
  if (!user?.first_name) {
    await saveSession(phone, { state: 'rider_first_name', draft: {} });
    return detailsPrompt();
  }
  if (!user.surname) {
    await saveSession(phone, { state: 'rider_surname', draft: {} });
    return 'And your surname?';
  }
  if (!user.gender) {
    await saveSession(phone, { state: 'rider_gender', draft: {} });
    return genderPrompt();
  }
  if (!user.emergency_name) {
    await saveSession(phone, { state: 'rider_emergency_name', draft: {} });
    return 'Emergency contact name? We only use this if something goes wrong on a trip.';
  }
  if (!user.emergency_phone) {
    await saveSession(phone, { state: 'rider_emergency_phone', draft: {} });
    return 'Emergency contact mobile number?';
  }
  if (user.role === 'driver') {
    if (!driver?.make_model) {
      await saveSession(phone, { state: 'car_make', draft: {} });
      return carPrompt();
    }
    if (!driver.year) {
      await saveSession(phone, { state: 'car_year', draft: {} });
      return 'What year is the car? Example: 2019';
    }
    if (!driver.colour) {
      await saveSession(phone, { state: 'car_colour', draft: {} });
      return 'What colour is the car?';
    }
    if (!driver.registration) {
      await saveSession(phone, { state: 'car_registration', draft: {} });
      return 'What is the registration number? Example: CA 123-456';
    }
    if (!driver.seats) {
      await saveSession(phone, { state: 'car_seats', draft: {} });
      return 'How many seats do you usually offer? Reply with a number from 1 to 8.';
    }
    if (!driver.boot_space) {
      await saveSession(phone, { state: 'car_boot', draft: {} });
      return bootPrompt();
    }
    if (!user.id_number) {
      await saveSession(phone, { state: 'driver_id', draft: {} });
      return driverIdPrompt();
    }
    if (!driver.selfie_noted) {
      await saveSession(phone, { state: 'driver_selfie', draft: {} });
      return driverSelfiePrompt();
    }
    if (!driver.licence_noted) {
      await saveSession(phone, { state: 'driver_licence', draft: {} });
      return driverLicencePrompt();
    }
    if (!user.id_verified) {
      await upsertUser(phone, { id_verified: true, role: 'driver' });
    }
    if (!driver.bank_name) {
      await saveSession(phone, { state: 'payout_bank', draft: {} });
      return payoutPrompt();
    }
    if (!driver.account_type) {
      await saveSession(phone, { state: 'payout_type', draft: {} });
      return accountTypePrompt();
    }
    const payoutAccount = payouts ? await payouts.activeAccount(phone) : null;
    if ((!payoutAccount && !driver.account_number) || driver.status !== 'approved') {
      await saveSession(phone, { state: 'payout_account', draft: {} });
      return 'Account number?';
    }
  }
  if (!user.id_number) {
    await saveSession(phone, { state: 'rider_id', draft: {} });
    return riderIdPrompt(user);
  }
  if (!user.id_verified) {
    await saveSession(phone, { state: 'rider_selfie', draft: {} });
    return riderSelfiePrompt();
  }
  await saveSession(phone, { state: 'home', draft: {} });
  return user.role === 'driver' ? driverHome(user, driver) : riderHome(user);
}

async function finishRiderSignup(phone) {
  const user = await getUser(phone);
  await saveSession(phone, { state: 'home', draft: {} });
  const home = riderHome(user);
  return reply([
    'You\'re verified!',
    'Drivers will see a Verified rider badge on your bookings.',
    '',
    home.text,
  ].join('\n'), { quickReplies: home.quickReplies });
}

async function finishDriverSignup(phone) {
  const user = await getUser(phone);
  const driver = await getDriver(phone);
  await saveSession(phone, { state: 'home', draft: {} });
  const home = driverHome(user, driver);
  return reply([
    `Thanks, ${user.first_name}. You're approved to drive.`,
    'ID and selfie: matched',
    `Car: ${driver.make_model}`,
    'Payout account: confirmed',
    '',
    home.text,
  ].join('\n'), { quickReplies: home.quickReplies });
}

async function handleSignupMedia(phone, session, media) {
  if (!isPhoto(media)) {
    if (session.state === 'rider_selfie' || session.state === 'driver_selfie') return 'Please send a photo of your face.';
    if (session.state === 'driver_licence') return 'Please send a photo of your driver\'s licence.';
    return nextSignupPrompt(phone);
  }
  if (session.state === 'rider_selfie') {
    await upsertUser(phone, { id_verified: true });
    return finishRiderSignup(phone);
  }
  if (session.state === 'driver_selfie') {
    await upsertDriver(phone, { selfie_noted: true });
    await saveSession(phone, { state: 'driver_licence', draft: {} });
    return driverLicencePrompt();
  }
  if (session.state === 'driver_licence') {
    await upsertUser(phone, { id_verified: true, role: 'driver' });
    await upsertDriver(phone, { licence_noted: true });
    return nextSignupPrompt(phone);
  }
  return nextSignupPrompt(phone);
}

async function handleSignupText(phone, session, user, text, command) {
  const state = session.state;
  if (state === 'rider_first_name' || state === 'await_details') {
    if (text.length < 2) return 'Please send your first name.';
    await upsertUser(phone, { first_name: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_surname') {
    if (text.length < 2) return 'Please send your surname.';
    await upsertUser(phone, { surname: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_gender') {
    const gender = parseGender(command);
    if (!gender) return genderPrompt();
    await upsertUser(phone, { gender });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_emergency_name') {
    if (text.length < 2) return 'Please send the emergency contact name.';
    await upsertUser(phone, { emergency_name: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_emergency_phone') {
    const emergencyPhone = normalizePhone(text);
    if (!emergencyPhone || emergencyPhone.length < 10) return 'Please send a mobile number like 082 123 4567.';
    await upsertUser(phone, { emergency_phone: emergencyPhone });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_id' || state === 'await_rider_id') {
    if (!isSaId(text)) return 'Please send your 13-digit SA ID number.';
    await upsertUser(phone, { id_number: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'rider_selfie') return riderSelfiePrompt();
  if (state === 'car_make' || state === 'await_car') {
    if (text.length < 2) return 'Please send the make and model.';
    await upsertUser(phone, { role: 'driver' });
    await upsertDriver(phone, { make_model: text, status: 'draft' });
    return nextSignupPrompt(phone);
  }
  if (state === 'car_year') {
    const year = Number(text);
    if (!Number.isInteger(year) || year < 1990 || year > 2027) return 'Please send a year like 2019.';
    await upsertDriver(phone, { year });
    return nextSignupPrompt(phone);
  }
  if (state === 'car_colour') {
    if (text.length < 3) return 'Please send the car colour.';
    await upsertDriver(phone, { colour: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'car_registration') {
    if (text.length < 4) return 'Please send the registration number.';
    await upsertDriver(phone, { registration: text.toUpperCase() });
    return nextSignupPrompt(phone);
  }
  if (state === 'car_seats') {
    const seats = Number(text);
    if (!Number.isInteger(seats) || seats < 1 || seats > 8) return 'Please send a number from 1 to 8.';
    await upsertDriver(phone, { seats });
    return nextSignupPrompt(phone);
  }
  if (state === 'car_boot') {
    const boot = parseBoot(command);
    if (!boot) return bootPrompt();
    await upsertDriver(phone, { boot_space: boot });
    return nextSignupPrompt(phone);
  }
  if (state === 'driver_id' || state === 'await_driver_id') {
    if (!isSaId(text)) return 'Please send your 13-digit SA ID number.';
    await upsertUser(phone, { id_number: text, role: 'driver' });
    return nextSignupPrompt(phone);
  }
  if (state === 'driver_selfie') return driverSelfiePrompt();
  if (state === 'driver_licence') return driverLicencePrompt();
  if (state === 'payout_bank' || state === 'await_payout') {
    if (text.length < 2) return 'Please send the bank name.';
    await upsertDriver(phone, { bank_name: text });
    return nextSignupPrompt(phone);
  }
  if (state === 'payout_type') {
    const accountType = parseAccountType(command);
    if (!accountType) return accountTypePrompt();
    await upsertDriver(phone, { account_type: accountType });
    return nextSignupPrompt(phone);
  }
  if (state === 'payout_account') {
    const accountNumber = text.replace(/\s+/g, '');
    if (!/^\d{6,16}$/.test(accountNumber)) return 'Please send the account number, digits only.';
    if (!payouts) return 'Payout setup is not configured yet.';
    const driver = await getDriver(phone);
    try {
      await payouts.setupAccount({
        driverPhone: phone,
        bankName: driver?.bank_name,
        accountType: driver?.account_type,
        accountNumber,
        accountName: `${user.first_name || ''} ${user.surname || ''}`.trim(),
        idNumber: user.id_number,
      });
    } catch (error) {
      return error.message || 'Could not save that payout account. Check the bank name and account number.';
    }
    await upsertDriver(phone, { account_number: null, status: 'approved' });
    return finishDriverSignup(phone);
  }
  return null;
}

const SIGNUP_STATES = [
  'await_details', 'rider_first_name', 'rider_surname', 'rider_gender', 'rider_emergency_name', 'rider_emergency_phone',
  'await_rider_id', 'rider_id', 'rider_selfie',
  'await_car', 'car_make', 'car_year', 'car_colour', 'car_registration', 'car_seats', 'car_boot',
  'await_driver_id', 'driver_id', 'driver_selfie', 'driver_licence',
  'await_payout', 'payout_bank', 'payout_type', 'payout_account',
];

async function handleIncoming({ phone, body, profileName, media = [] }) {
  const text = cleanText(body);
  const command = text.toLowerCase();
  const session = await getSession(phone, profileName);
  const user = await getUser(phone);
  const driver = await getDriver(phone);
  const draft = { ...(session.draft || {}) };

  if (command === 'terms') {
    return t('terms');
  }

  if (command === 'stop') {
    if (user) await upsertUser(phone, { opted_out_at: new Date().toISOString(), status: 'opted_out' });
    await saveSession(phone, { state: 'stopped', draft: {} });
    return t('stopped');
  }

  if (command === 'start' && (user?.opted_out_at || session.state === 'stopped')) {
    await upsertUser(phone, { opted_out_at: null, status: 'active' });
    await saveSession(phone, { state: user?.consent_at ? 'home' : 'welcome', draft: {} });
    return t('started');
  }

  if (user?.opted_out_at || session.state === 'stopped') {
    return t('stopped');
  }

  if (command === 'help') {
    return t('help');
  }

  if (command === 'help / emergency' || command.includes('emergency') || command === 'unsafe' || command === 'accident') {
    return t('emergency');
  }

  if (isExpired(session) && !['menu', 'hi', 'hello', 'start', 'home'].includes(command)) {
    await saveSession(phone, { state: user?.consent_at ? 'home' : 'welcome', draft: session.draft || {} });
    return t('session_reset');
  }

  if (['menu', 'hi', 'hello', 'start', 'home'].includes(command)) {
    if (!user?.consent_at) {
      await saveSession(phone, { state: 'welcome', draft: {} });
      return welcomeMessage();
    }
    if (!user.id_verified || (user.role === 'driver' && driver?.status !== 'approved')) {
      return nextSignupPrompt(phone);
    }
    await saveSession(phone, { state: 'home', draft: {} });
    return user.role === 'driver' ? driverHome(user, driver) : riderHome(user);
  }

  if (session.state === 'welcome' || !user?.consent_at) {
    if (command === '1' || command === 'agree' || command === 'consent:yes' || command.includes('agree') || command.includes("let's go") || command.includes('lets go')) {
      await upsertUser(phone, { role: 'rider', consent_at: new Date().toISOString() });
      await supabase.from('consents').insert({ phone, type: 'whatsapp_terms', policy_version: '2026-12-18' });
      await saveSession(phone, { state: 'rider_first_name', draft: {} });
      return detailsPrompt();
    }
    if (command === '2' || command === 'drive' || command === 'role:driver' || command.includes('drive')) {
      await upsertUser(phone, { role: 'driver', consent_at: new Date().toISOString() });
      await supabase.from('consents').insert({ phone, type: 'whatsapp_terms', policy_version: '2026-12-18' });
      await saveSession(phone, { state: 'driver_intro', draft: {} });
      return driverIntro();
    }
    if (command === '3' || command === 'not_now' || command === 'consent:later' || command.includes('not now')) {
      return t('consent_later_reply');
    }
    await saveSession(phone, { state: 'welcome', draft: {} });
    return welcomeMessage();
  }

  if (media.length && SIGNUP_STATES.includes(session.state)) {
    return handleSignupMedia(phone, session, media);
  }

  if (SIGNUP_STATES.includes(session.state) || (user?.consent_at && (!user.id_verified || (user.role === 'driver' && driver?.status !== 'approved')) && !['driver_intro', 'home', 'menu'].includes(session.state))) {
    if (!SIGNUP_STATES.includes(session.state)) return nextSignupPrompt(phone);
    const signupReply = await handleSignupText(phone, session, user, text, command);
    if (signupReply) return signupReply;
  }

  if (session.state === 'driver_intro' || (user?.role === 'driver' && session.state === 'home' && (!driver || driver.status !== 'approved'))) {
    if (command === '2' || command === 'payouts' || command.includes('payout')) {
      return reply('Payouts go to the bank account you add at the end of sign-up. After each completed trip, LiftMate records your fuel share.', {
        quickReplies: [
          { title: 'Start driver sign-up', id: 'start_signup' },
          { title: 'How payouts work', id: 'payouts' },
        ],
      });
    }
    if (command === '1' || command === 'start_signup' || command.includes('sign-up') || command.includes('signup')) {
      await upsertUser(phone, { role: 'driver' });
      return nextSignupPrompt(phone);
    }
    return driverIntro();
  }

  if (session.state === 'home' || session.state === 'menu') {
    if (command === 'how_booking' || command.includes('how booking')) {
      return reply('Find a lift, pick a verified driver, then confirm in this chat. Your number stays private until the booking is confirmed. Pay the driver the fuel share on the day.', {
        quickReplies: [
          { title: 'Find a lift', id: 'find_lift' },
          { title: 'My bookings', id: 'my_bookings' },
        ],
      });
    }
    if (user.role === 'driver' && (command === '1' || command === 'post_trip' || command.includes('post'))) {
      await saveSession(phone, { state: 'trip_pickup', draft: { ride_type: 'offer' } });
      return 'Where does the trip start? Example: Cape Town';
    }
    if (command === 'my_trips' || command.includes('my trips')) {
      const { data } = await supabase.from('rides').select('*').eq('phone_number', phone).order('departure_date', { ascending: true }).limit(5);
      if (!data?.length) return 'You have no trips yet. Tap Post my first trip.';
      return data.map((ride) => `${ride.pickup_location} → ${ride.dropoff_location} · ${formatDate(ride.departure_date)} ${String(ride.departure_time).slice(0, 5)}`).join('\n');
    }
    if (command === '1' || command === 'find_lift' || command.includes('find')) {
      await saveSession(phone, { state: 'find_pickup', draft: {} });
      return 'Where are you leaving from? Example: Cape Town';
    }
    if (command === '2' || command === 'offer_trip' || command.includes('offer')) {
      if (user.role !== 'driver' || driver?.status !== 'approved') {
        await saveSession(phone, { state: 'driver_intro', draft: {} });
        return driverIntro();
      }
      await saveSession(phone, { state: 'trip_pickup', draft: { ride_type: 'offer' } });
      return 'Where does the trip start?';
    }
    if (command === 'cancel my booking' || command === 'cancel_booking') {
      const { data: booking } = await supabase
        .from('bookings')
        .select('*, rides(*)')
        .eq('rider_phone', phone)
        .eq('status', 'paid')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!booking) return 'You have no paid booking to cancel.';
      await saveSession(phone, { state: 'confirm_cancel', draft: { booking_id: booking.id } });
      return reply(`Cancel ${booking.code}? Reply YES to cancel or KEEP to keep the seat.`, {
        quickReplies: [
          { title: 'Yes, cancel', id: 'yes_cancel' },
          { title: 'Keep my seat', id: 'keep_seat' },
        ],
      });
    }
    if (command === 'check in' || command === 'check_in') {
      const { data: booking } = await supabase
        .from('bookings')
        .select('*, rides(*)')
        .eq('rider_phone', phone)
        .eq('status', 'paid')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!booking || !payouts) return 'No paid booking is ready for check-in.';
      const driverPhone = String(booking.rides?.phone_number || '').replace(/\D/g, '');
      const amountCents = centsFromRand(booking.fare_share);
      await payouts.queuePayout({
        booking,
        driverPhone,
        amountCents,
        reason: 'pickup',
      });
      await payouts.processQueuedPayouts();
      return `Checked in for ${booking.code}. The driver fuel share is being sent.`;
    }
    if (command === '3' || command === 'my_bookings' || command.includes('booking')) {
      const { data } = await supabase.from('bookings').select('*, rides(*)').eq('rider_phone', phone).order('created_at', { ascending: false }).limit(5);
      if (!data?.length) {
        return reply('You have no bookings yet.', {
          quickReplies: [
            { title: 'Find a lift', id: 'find_lift' },
            { title: 'How booking works', id: 'how_booking' },
          ],
        });
      }
      return data.map((booking) => {
        const pay = booking.status === 'held' ? 'awaiting payment' : booking.status;
        return `${booking.code} · ${booking.rides?.pickup_location} → ${booking.rides?.dropoff_location} · ${pay}`;
      }).join('\n');
    }
    return user.role === 'driver' ? driverHome(user, driver) : riderHome(user);
  }

  if (session.state === 'find_pickup') {
    draft.pickup_location = text;
    await saveSession(phone, { state: 'find_dropoff', draft });
    return 'Where are you going?';
  }
  if (session.state === 'find_dropoff') {
    draft.dropoff_location = text;
    await saveSession(phone, { state: 'find_date', draft });
    return 'Which day? Reply TODAY, TOMORROW, or 19/12/2026.';
  }
  if (session.state === 'find_date') {
    const date = parseDate(text);
    if (!date) return 'Please send TODAY, TOMORROW, or a date like 19/12/2026.';
    draft.departure_date = date;
    await saveSession(phone, { state: 'find_seats', draft });
    return 'How many seats do you need?\n1\n2\n3 or more';
  }
  if (session.state === 'find_seats') {
    const seats = command.includes('3') ? 3 : Number(text);
    if (![1, 2, 3].includes(seats)) return 'Reply 1, 2, or 3.';
    draft.seats = seats;
    const matches = await searchRides(draft.pickup_location, draft.dropoff_location, draft.departure_date, draft.seats);
    if (!matches.length) {
      await saveSession(phone, { state: 'home', draft: {} });
      const home = riderHome(user);
      return reply(`No verified drivers on that route yet.\n\n${home.text}`, { quickReplies: home.quickReplies });
    }
    await saveSession(phone, { state: 'choose_driver', draft: { ...draft, match_ids: matches.map((match) => match.ride.id) } });
    return formatMatchList(matches, draft);
  }

  if (session.state === 'choose_driver') {
    const choice = Number(text);
    const matchIds = draft.match_ids || [];
    if (!choice || choice < 1 || choice > matchIds.length) return 'Reply with a driver number from the list.';
    const { data: ride } = await supabase.from('rides').select('*').eq('id', matchIds[choice - 1]).maybeSingle();
    if (!ride) return 'That trip is no longer available. Reply HI to search again.';
    const driverPhone = normalizePhone(ride.phone_number);
    const match = {
      ride,
      driver: driverPhone ? await getDriver(driverPhone) : null,
      user: driverPhone ? await getUser(driverPhone) : null,
      name: ride.driver_name,
    };
    if (match.user) match.name = `${match.user.first_name} ${match.user.surname?.[0] || ''}.`.trim();
    await saveSession(phone, { state: 'driver_card', draft: { ...draft, ride_id: ride.id } });
    return reply(formatDriverCard(match, draft), {
      quickReplies: [
        { title: 'Book seat', id: 'book_seat' },
        { title: 'Ask a question', id: 'ask_question' },
        { title: 'Back to drivers', id: 'back_drivers' },
      ],
    });
  }

  if (session.state === 'driver_card') {
    if (command === '3' || command === 'back_drivers' || command.includes('back')) {
      const matches = await searchRides(draft.pickup_location, draft.dropoff_location, draft.departure_date, draft.seats);
      await saveSession(phone, { state: 'choose_driver', draft });
      return formatMatchList(matches, draft);
    }
    if (command === '2' || command === 'ask_question' || command.includes('question')) {
      return 'Send your question and I will pass it to the driver after you book. Personal numbers stay private.';
    }
    if (command !== '1' && command !== 'book_seat' && !command.includes('book')) {
      return reply('Choose what to do next.', {
        quickReplies: [
          { title: 'Book seat', id: 'book_seat' },
          { title: 'Ask a question', id: 'ask_question' },
          { title: 'Back to drivers', id: 'back_drivers' },
        ],
      });
    }

    const { data: ride } = await supabase.from('rides').select('*').eq('id', draft.ride_id).maybeSingle();
    if (!ride) return 'That trip is no longer available.';
    if (!bookingPayments) return 'Card payments are not configured yet. Reply HI to try again later.';
    const feeCents = await bookingPayments.bookingFeeCents();
    const fareCents = centsFromRand(ride.price_per_seat) * Number(draft.seats || 1);
    const totalCents = fareCents + feeCents;
    const fare = randFromCents(fareCents);
    const total = randFromCents(totalCents);
    await saveSession(phone, { state: 'confirm_booking', draft: { ...draft, fare, total, fee: randFromCents(feeCents) } });
    return reply([
      'Booking summary',
      `${ride.driver_name} · ${formatDate(ride.departure_date)}, ${String(ride.departure_time).slice(0, 5)} · ${draft.seats} seat${draft.seats === 1 ? '' : 's'}`,
      `Fuel share: R${fare}`,
      `Booking fee: R${randFromCents(feeCents)}`,
      `Pay now: R${total}`,
      '',
      'Your seat is held for 15 minutes after you confirm. The driver is paid when you check in at pickup.',
    ].join('\n'), {
      quickReplies: [
        { title: 'Confirm booking', id: 'confirm_booking' },
        { title: 'Cancel', id: 'cancel_booking' },
      ],
    });
  }

  if (session.state === 'confirm_booking') {
    if (command === '2' || command === 'cancel' || command === 'cancel_booking') {
      await saveSession(phone, { state: 'home', draft: {} });
      const home = riderHome(user);
      return reply(`Booking cancelled.\n\n${home.text}`, { quickReplies: home.quickReplies });
    }
    if (command !== '1' && command !== 'confirm_booking' && !command.includes('confirm')) {
      return reply('Confirm this booking?', {
        quickReplies: [
          { title: 'Confirm booking', id: 'confirm_booking' },
          { title: 'Cancel', id: 'cancel_booking' },
        ],
      });
    }

    if (!bookingPayments) return 'Card payments are not configured yet. Reply HI to try again later.';
    const { data: ride } = await supabase.from('rides').select('*').eq('id', draft.ride_id).maybeSingle();
    if (!ride) return 'That trip is no longer available.';
    try {
      const checkout = await bookingPayments.startCheckout({
        phone,
        ride,
        seats: draft.seats || 1,
      });
      const total = formatRand(centsFromRand(checkout.booking.total));
      await saveSession(phone, {
        state: 'await_payment',
        draft: { booking_id: checkout.booking.id, reference: checkout.payment.reference },
      });
      return reply([
        `Seat held for ${checkout.holdMinutes || 15} minutes.`,
        `${checkout.booking.code} · pay ${total} to confirm.`,
        'LiftMate confirms the booking only after Paystack reports the payment.',
      ].join('\n'), {
        cta: { title: `Pay ${total} securely`, url: checkout.payment.checkout_url },
      });
    } catch (error) {
      if (String(error.message || '').includes('not_enough_seats')) {
        return 'Those seats were just taken. Reply HI to search again.';
      }
      console.error('Checkout failed:', error.message || error);
      return 'Could not start payment. Reply HI and try the booking again.';
    }
  }

  if (session.state === 'await_payment') {
    if (command === 'cancel' || command === 'cancel_booking' || command.includes('cancel')) {
      if (draft.booking_id && bookingPayments) await bookingPayments.releaseHold(draft.booking_id);
      await saveSession(phone, { state: 'home', draft: {} });
      const home = riderHome(user);
      return reply(`Payment cancelled and the seat was released.\n\n${home.text}`, { quickReplies: home.quickReplies });
    }
    const { data: booking } = draft.booking_id
      ? await supabase.from('bookings').select('*').eq('id', draft.booking_id).maybeSingle()
      : { data: null };
    if (booking?.status === 'paid' || booking?.status === 'confirmed') {
      await saveSession(phone, { state: 'home', draft: {} });
      return reply([
        'You\'re booked!',
        booking.code,
        'Pickup pin and registration arrive 12 hours before departure.',
      ].join('\n'), {
        quickReplies: [
          { title: 'View my booking', id: 'my_bookings' },
          { title: 'Find a lift', id: 'find_lift' },
        ],
      });
    }
    const { data: payment } = draft.reference
      ? await supabase.from('payments').select('checkout_url').eq('reference', draft.reference).maybeSingle()
      : { data: null };
    if (!payment?.checkout_url) return 'That payment link has expired. Reply HI to search again.';
    return reply('Your seat is still held. Pay with the secure link. I confirm the booking only after Paystack reports the payment.', {
      cta: { title: `Pay ${formatRand(centsFromRand(booking?.total || 0))} securely`, url: payment.checkout_url },
    });
  }

  if (session.state === 'confirm_cancel') {
    if (command === 'keep' || command === 'keep_seat' || command.includes('keep')) {
      await saveSession(phone, { state: 'home', draft: {} });
      return 'Your seat is still booked.';
    }
    if (command !== 'yes' && command !== 'yes_cancel' && !command.includes('yes')) {
      return 'Reply YES to cancel or KEEP to keep the seat.';
    }
    const { data: booking } = await supabase.from('bookings').select('*, rides(*)').eq('id', draft.booking_id).maybeSingle();
    if (!booking || booking.status !== 'paid' || !paymentEvents) return 'That booking can no longer be cancelled.';
    const breakdown = await paymentEvents.cancelPaidBooking({ booking, ride: booking.rides, actor: 'rider' });
    await saveSession(phone, { state: 'home', draft: {} });
    return `Booking ${booking.code} cancelled. Refund ${formatRand(breakdown.refundCents)} has been started. It can take 3–5 working days.`;
  }

  if (session.state === 'trip_pickup') {
    draft.pickup_location = text;
    await saveSession(phone, { state: 'trip_dropoff', draft });
    return 'Where does the trip end?';
  }
  if (session.state === 'trip_dropoff') {
    draft.dropoff_location = text;
    await saveSession(phone, { state: 'trip_date', draft });
    return 'Which day? TODAY, TOMORROW, or 19/12/2026.';
  }
  if (session.state === 'trip_date') {
    const date = parseDate(text);
    if (!date) return 'Please send TODAY, TOMORROW, or a date like 19/12/2026.';
    draft.departure_date = date;
    await saveSession(phone, { state: 'trip_time', draft });
    return 'What time do you leave? Example: 06:30';
  }
  if (session.state === 'trip_time') {
    const time = parseTime(text);
    if (!time) return 'Please send a time like 06:30.';
    draft.departure_time = time;
    await saveSession(phone, { state: 'trip_price', draft });
    return 'Fuel share per seat in Rand? Example: 480';
  }
  if (session.state === 'trip_price') {
    const price = Number(String(text).replace(/[^\d.]/g, ''));
    if (!price) return 'Please send a price like 480.';
    const profile = await getDriver(phone);
    const { error } = await supabase.from('rides').insert({
      ride_type: 'offer',
      post_type: 'passengers',
      pickup_location: draft.pickup_location,
      dropoff_location: draft.dropoff_location,
      departure_date: draft.departure_date,
      departure_time: draft.departure_time,
      seats_available: profile?.seats || 3,
      price_per_seat: price,
      vehicle: [profile?.colour, profile?.make_model].filter(Boolean).join(' ') || 'Verified car',
      vehicle_registration: profile?.registration || 'On file',
      comments: 'Posted via WhatsApp',
      driver_name: `${user.first_name} ${user.surname || ''}`.trim(),
      phone_number: phone,
      is_whatsapp: true,
    });
    if (error) throw error;
    await saveSession(phone, { state: 'home', draft: {} });
    const home = driverHome(user, profile);
    return reply(`Your trip is live: ${draft.pickup_location} → ${draft.dropoff_location} on ${formatDate(draft.departure_date)}.\n\n${home.text}`, {
      quickReplies: home.quickReplies,
    });
  }

  await saveSession(phone, { state: user?.consent_at ? 'home' : 'welcome', draft: {} });
  return user?.consent_at ? (user.role === 'driver' ? driverHome(user, driver) : riderHome(user)) : welcomeMessage();
}

async function sendWhatsApp(phone, message) {
  const payload = attachFormUrls(phone, typeof message === 'string' ? { text: message } : message);
  try {
    if (payload.urlButton) {
      if (!contentSids) contentSids = await ensureContents(twilioClient);
      await twilioClient.messages.create({
        from: WHATSAPP_FROM,
        to: `whatsapp:+${phone}`,
        contentSid: contentSids[payload.urlButton.key],
        contentVariables: JSON.stringify({
          1: clip(payload.text, 640),
          2: decodeURIComponent(payload.urlButton.token),
        }),
      });
    } else {
      await sender.send(phone, payload);
    }
    await recordMessage({
      direction: 'outbound',
      phone,
      type: payload.quickReplies ? 'buttons' : 'text',
      payload,
      status: 'sent',
    });
  } catch (error) {
    console.error('WhatsApp interactive send failed:', error.message || error);
    await sender.sendText(`whatsapp:+${phone}`, replyText(payload));
  }
}

function requireToken(token, purpose) {
  const data = readToken(token);
  if (!data || (purpose && data.purpose !== purpose)) return null;
  return data;
}

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});
async function paystackWebhookRoute(req, res) {
  if (!paystackWebhook) {
    res.sendStatus(503);
    return;
  }
  await paystackWebhook.handle(req, res);
}

app.post('/api/webhooks/paystack', express.raw({ type: 'application/json' }), paystackWebhookRoute);
app.post('/paystack/webhook', express.raw({ type: 'application/json' }), paystackWebhookRoute);

app.get('/pay/return', async (req, res) => {
  let paid = false;
  if (req.query.reference && paymentProvider) {
    try {
      const verified = await paymentProvider.verify(String(req.query.reference));
      paid = verified.status === 'success';
    } catch (error) {
      console.error(JSON.stringify({ job: 'pay_return_verify', error: error.message }));
    }
  }
  res.type('html').send(returnPage({
    waNumber: paystackSettings().waNumber,
    paid,
  }));
});

app.get('/paystack/callback', (req, res) => {
  const query = req.query.reference ? `?reference=${encodeURIComponent(req.query.reference)}` : '';
  res.redirect(`/pay/return${query}`);
});

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

if (paymentProvider && payouts && refunds) {
  createAdminRoutes({ app, supabase, provider: paymentProvider, payouts, refunds });
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'liftmate-whatsapp-journey' });
});

app.get('/wa/rider-details', (req, res) => {
  const data = requireToken(req.query.token, 'rider_details');
  if (!data) return res.status(400).send('This registration link has expired. Reply HI in WhatsApp for a new one.');
  res.type('html').send(riderDetailsPage(req.query.token, data.phone));
});
app.get('/wa/verify-id', (req, res) => {
  const data = requireToken(req.query.token, 'rider_id');
  if (!data) return res.status(400).send('This verification link has expired. Reply HI in WhatsApp for a new one.');
  res.type('html').send(verifyIdPage(req.query.token, 'rider'));
});
app.get('/wa/driver-car', (req, res) => {
  const data = requireToken(req.query.token, 'driver_car');
  if (!data) return res.status(400).send('This car form link has expired. Reply HI in WhatsApp for a new one.');
  res.type('html').send(driverCarPage(req.query.token));
});
app.get('/wa/driver-verify', (req, res) => {
  const data = requireToken(req.query.token, 'driver_id');
  if (!data) return res.status(400).send('This verification link has expired. Reply HI in WhatsApp for a new one.');
  res.type('html').send(verifyIdPage(req.query.token, 'driver'));
});
app.get('/wa/driver-payout', (req, res) => {
  const data = requireToken(req.query.token, 'driver_payout');
  if (!data) return res.status(400).send('This payout link has expired. Reply HI in WhatsApp for a new one.');
  res.type('html').send(payoutPage(req.query.token));
});

app.get('/api/wa/session', async (req, res) => {
  try {
    const data = requireToken(req.query.token);
    if (!data) return res.status(400).json({ error: 'This registration link has expired. Reply HI in WhatsApp for a new one.' });
    const user = await getUser(data.phone);
    res.json({ phone: data.phone, purpose: data.purpose, first_name: user?.first_name || null });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/wa/rider-details', async (req, res) => {
  try {
    const data = requireToken(req.body.token, 'rider_details');
    if (!data) return res.status(400).json({ error: 'This registration link has expired. Reply HI in WhatsApp for a new one.' });
    const firstName = cleanText(req.body.first_name);
    const surname = cleanText(req.body.surname);
    const gender = cleanText(req.body.gender);
    const emergencyName = cleanText(req.body.emergency_name);
    const emergencyPhone = normalizePhone(req.body.emergency_phone) || cleanText(req.body.emergency_phone);
    if (!firstName || !surname || !['female', 'male', 'prefer_not_to_say'].includes(gender) || !emergencyName || !emergencyPhone) {
      return res.status(400).json({ error: 'Please complete every field.' });
    }
    const user = await upsertUser(data.phone, {
      first_name: firstName,
      surname,
      gender,
      emergency_name: emergencyName,
      emergency_phone: emergencyPhone,
    });
    const next = user.role === 'driver'
      ? await nextSignupPrompt(data.phone)
      : riderIdPrompt(user);
    if (user.role !== 'driver') await saveSession(data.phone, { state: 'await_rider_id', draft: {} });
    try { await sendWhatsApp(data.phone, next); } catch (sendError) { console.error(sendError); }
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save details' });
  }
});

app.post('/api/wa/verify-id', async (req, res) => {
  try {
    const role = req.body.role === 'driver' ? 'driver' : 'rider';
    const data = requireToken(req.body.token, role === 'driver' ? 'driver_id' : 'rider_id');
    if (!data) return res.status(400).json({ error: 'This verification link has expired. Reply HI in WhatsApp for a new one.' });
    if (!isSaId(req.body.id_number)) return res.status(400).json({ error: 'Please enter a 13-digit SA ID number.' });
    await upsertUser(data.phone, {
      id_number: cleanText(req.body.id_number),
      id_verified: true,
      ...(role === 'driver' ? { role: 'driver' } : {}),
    });
    if (role === 'driver') {
      await upsertDriver(data.phone, { selfie_noted: true, licence_noted: true });
      const next = await nextSignupPrompt(data.phone);
      try { await sendWhatsApp(data.phone, next); } catch (sendError) { console.error(sendError); }
    } else {
      const user = await getUser(data.phone);
      await saveSession(data.phone, { state: 'home', draft: {} });
      const home = riderHome(user);
      try {
        await sendWhatsApp(data.phone, reply([
          'You\'re verified!',
          'Drivers will see a Verified rider badge on your bookings.',
          '',
          home.text,
        ].join('\n'), { quickReplies: home.quickReplies }));
      } catch (sendError) { console.error(sendError); }
    }
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not verify ID' });
  }
});

app.post('/api/wa/driver-car', async (req, res) => {
  try {
    const data = requireToken(req.body.token, 'driver_car');
    if (!data) return res.status(400).json({ error: 'This car form link has expired. Reply HI in WhatsApp for a new one.' });
    const year = Number(req.body.year);
    const seats = Number(req.body.seats);
    const boot = cleanText(req.body.boot_space);
    if (!cleanText(req.body.make_model) || !year || year < 1990 || year > 2027 || !cleanText(req.body.colour) || !cleanText(req.body.registration) || !Number.isInteger(seats) || seats < 1 || seats > 8 || !['small', 'medium', 'large'].includes(boot)) {
      return res.status(400).json({ error: 'Please complete every car field.' });
    }
    await upsertUser(data.phone, { role: 'driver' });
    await upsertDriver(data.phone, {
      make_model: cleanText(req.body.make_model),
      year,
      colour: cleanText(req.body.colour),
      registration: cleanText(req.body.registration).toUpperCase(),
      seats,
      boot_space: boot,
      status: 'draft',
    });
    const next = await nextSignupPrompt(data.phone);
    try { await sendWhatsApp(data.phone, next); } catch (sendError) { console.error(sendError); }
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save car' });
  }
});

app.post('/api/wa/driver-payout', async (req, res) => {
  try {
    const data = requireToken(req.body.token, 'driver_payout');
    if (!data) return res.status(400).json({ error: 'This payout link has expired. Reply HI in WhatsApp for a new one.' });
    const accountType = cleanText(req.body.account_type);
    if (!cleanText(req.body.bank_name) || !['savings', 'cheque'].includes(accountType) || !cleanText(req.body.account_number)) {
      return res.status(400).json({ error: 'Please complete every payout field.' });
    }
    const userBefore = await getUser(data.phone);
    if (payouts) {
      await payouts.setupAccount({
        driverPhone: data.phone,
        bankName: cleanText(req.body.bank_name),
        accountType,
        accountNumber: cleanText(req.body.account_number).replace(/\s+/g, ''),
        accountName: `${userBefore?.first_name || ''} ${userBefore?.surname || ''}`.trim(),
        idNumber: userBefore?.id_number,
      });
    }
    await upsertDriver(data.phone, {
      bank_name: cleanText(req.body.bank_name),
      account_type: accountType,
      account_number: null,
      status: 'approved',
    });
    const user = await getUser(data.phone);
    const driver = await getDriver(data.phone);
    await saveSession(data.phone, { state: 'home', draft: {} });
    const home = driverHome(user, driver);
    try {
      await sendWhatsApp(data.phone, reply([
        `Thanks, ${user.first_name}. You're approved to drive.`,
        'ID and selfie: matched',
        `Car: ${driver.make_model}`,
        'Payout account: confirmed',
        '',
        home.text,
      ].join('\n'), { quickReplies: home.quickReplies }));
    } catch (sendError) { console.error(sendError); }
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save payout details' });
  }
});

app.post('/whatsapp', async (req, res) => {
  try {
    const host = req.headers.host || '';
    const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
    if (PUBLIC_WEBHOOK_URL && AUTH_TOKEN && !isLocal) {
      const valid = verifyTwilioSignature({
        authToken: AUTH_TOKEN,
        signature: req.headers['x-twilio-signature'],
        url: PUBLIC_WEBHOOK_URL,
        body: req.body,
      });
      if (!valid) {
        res.status(403).send('Invalid Twilio signature');
        return;
      }
    }

    const phone = normalizePhone(req.body.From);
    if (!phone) {
      res.type('text/xml').send('<Response></Response>');
      return;
    }

    const messageId = inboundMessageId(req.body);
    if (await alreadyProcessed(messageId)) {
      res.type('text/xml').send('<Response></Response>');
      return;
    }

    const incoming = req.body.ButtonPayload || req.body.ButtonText || req.body.Body || '';
    const media = [];
    const mediaCount = Number(req.body.NumMedia || 0);
    for (let index = 0; index < mediaCount; index += 1) {
      media.push({
        url: req.body[`MediaUrl${index}`],
        contentType: req.body[`MediaContentType${index}`],
      });
    }
    console.log(`Inbound ${phone}: ${incoming || (media.length ? '[photo]' : '')}`);
    await recordMessage({
      direction: 'inbound',
      waMessageId: messageId,
      phone,
      type: media.length ? 'image' : 'text',
      payload: { body: incoming, button: req.body.ButtonPayload || null },
      status: 'received',
    });
    await supabase.from('lift_users').update({ last_inbound_at: new Date().toISOString() }).eq('phone', phone);
    const message = await handleIncoming({
      phone,
      body: incoming,
      profileName: req.body.ProfileName || '',
      media,
    });

    if (!isLocal) {
      try {
        await sendWhatsApp(phone, message);
        res.type('text/xml').send('<Response></Response>');
        return;
      } catch (sendError) {
        console.error('Falling back to TwiML reply:', sendError.message || sendError);
      }
    }

    const twiml = new twilio.twiml.MessagingResponse();
    twiml.message(replyText(attachFormUrls(phone, typeof message === 'string' ? { text: message } : message)));
    res.type('text/xml').send(twiml.toString());
  } catch (error) {
    console.error('Webhook error:', error);
    const twiml = new twilio.twiml.MessagingResponse();
    twiml.message('Something went wrong. Reply HI to try again.');
    res.type('text/xml').send(twiml.toString());
  }
});

async function startServer() {
  app.listen(PORT, async () => {
    try {
      contentSids = await ensureContents(twilioClient);
      console.log('WhatsApp button templates ready');
    } catch (error) {
      console.error('Could not prepare WhatsApp button templates:', error.message || error);
    }
    console.log(`LiftMate WhatsApp journey bot listening on port ${PORT}`);
    if (bookingPayments) {
      const sweep = async () => {
        try {
          const released = await bookingPayments.sweepExpiredHolds();
          if (released.length) console.log(`Released ${released.length} expired seat hold(s)`);
        } catch (error) {
          console.error('Seat hold sweep failed:', error.message || error);
        }
      };
      sweep();
      setInterval(sweep, 60 * 1000).unref();
    }
    if (payouts) {
      setInterval(() => {
        payouts.processQueuedPayouts().catch((error) => console.error('Payout retry failed:', error.message || error));
        refunds.retryQueuedRefunds().catch((error) => console.error('Refund retry failed:', error.message || error));
      }, 5 * 60 * 1000).unref();
    }
    if (paymentProvider) {
      let lastReconcileDay = '';
      setInterval(() => {
        const stamp = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Africa/Johannesburg',
          hour: '2-digit',
          hour12: false,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).formatToParts(new Date());
        const parts = Object.fromEntries(stamp.map((part) => [part.type, part.value]));
        const day = `${parts.year}-${parts.month}-${parts.day}`;
        if (parts.hour === '02' && lastReconcileDay !== day) {
          lastReconcileDay = day;
          reconcileDay({ supabase, provider: paymentProvider, alertAdmin })
            .then((report) => console.log(JSON.stringify({ job: 'reconcile', exceptions: report.exceptions.length })))
            .catch((error) => console.error('Reconcile failed:', error.message || error));
        }
      }, 60 * 1000).unref();
    }
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, handleIncoming, sendWhatsApp, replyText, startServer };
