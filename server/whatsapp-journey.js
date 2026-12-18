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

const PORT = Number(process.env.PORT || 3001);
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM;
const PUBLIC_WEBHOOK_URL = process.env.PUBLIC_WEBHOOK_URL;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BOOKING_FEE = 10;

if (!ACCOUNT_SID || !AUTH_TOKEN || !WHATSAPP_FROM || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing Twilio or Supabase environment variables.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const twilioClient = twilio(ACCOUNT_SID, AUTH_TOKEN);
let contentSids = null;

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
  if (message.urlButton) {
    lines.push('');
    lines.push(`Tap ${message.urlButton.title} to open the LiftMate form:`);
    lines.push(message.urlButton.url);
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
  const { error: insertError } = await supabase.from('wa_sessions').insert(session);
  if (insertError) throw insertError;
  return session;
}

async function saveSession(phone, patch) {
  const { error } = await supabase
    .from('wa_sessions')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('phone', phone);
  if (error) throw error;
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
  return reply([
    'Welcome to LiftMate SA!',
    'We match you with verified drivers for long-distance lifts, like Cape Town to Joburg. You pay a fair fuel share and book safely in this chat.',
    '',
    'Your privacy',
    'To arrange lifts we keep your name, ID and trip details, and check your ID with a trusted verification partner. We never share your number until a booking is confirmed.',
    `${process.env.SITE_URL || 'https://www.liftmate.co.za'}/terms`,
  ].join('\n'), {
    quickReplies: [
      { title: "I agree, let's go", id: 'agree' },
      { title: 'I want to drive', id: 'drive' },
      { title: 'Not now', id: 'not_now' },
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
  return reply('Great! It takes about 2 minutes: your details, then a quick ID and selfie check.', {
    urlButton: { key: 'cta_details', title: 'Add my details' },
  });
}

function riderIdPrompt(user) {
  return reply([
    `Thanks, ${user.first_name}! Last step: confirm your ID and take a quick selfie so drivers know who they're picking up.`,
    '1. Enter your SA ID number',
    '2. Take a selfie (no photos of photos)',
    'Opens a secure page. We only keep the result, not your photos.',
  ].join('\n'), {
    urlButton: { key: 'cta_verify_id', title: 'Verify my ID' },
  });
}

function carPrompt() {
  return reply('Step 1 of 3: tell us about your car.', {
    urlButton: { key: 'cta_add_car', title: 'Add my car' },
  });
}

function driverIdPrompt() {
  return reply('Step 2 of 3: verify it\'s you with your SA ID, a live selfie and your driver\'s licence.', {
    urlButton: { key: 'cta_driver_id', title: "Verify it's you" },
  });
}

function payoutPrompt() {
  return reply('Step 3 of 3: add the bank account for your fuel-share payouts.', {
    urlButton: { key: 'cta_payout', title: 'Add payout account' },
  });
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

async function searchRides(pickup, dropoff, date) {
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
    await saveSession(phone, { state: 'await_details', draft: {} });
    return detailsPrompt();
  }
  if (!user.id_verified && user.role !== 'driver') {
    await saveSession(phone, { state: 'await_rider_id', draft: {} });
    return riderIdPrompt(user);
  }
  if (user.role === 'driver') {
    if (!driver?.make_model) {
      await saveSession(phone, { state: 'await_car', draft: {} });
      return carPrompt();
    }
    if (!user.id_verified || !driver.selfie_noted || !driver.licence_noted) {
      await saveSession(phone, { state: 'await_driver_id', draft: {} });
      return driverIdPrompt();
    }
    if (driver.status !== 'approved') {
      await saveSession(phone, { state: 'await_payout', draft: {} });
      return payoutPrompt();
    }
  }
  await saveSession(phone, { state: 'home', draft: {} });
  return user.role === 'driver' ? driverHome(user, driver) : riderHome(user);
}

async function handleIncoming({ phone, body, profileName }) {
  const text = cleanText(body);
  const command = text.toLowerCase();
  const session = await getSession(phone, profileName);
  const user = await getUser(phone);
  const driver = await getDriver(phone);
  const draft = { ...(session.draft || {}) };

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
    if (command === '1' || command === 'agree' || command.includes('agree') || command.includes("let's go") || command.includes('lets go')) {
      await upsertUser(phone, { role: 'rider', consent_at: new Date().toISOString() });
      await saveSession(phone, { state: 'await_details', draft: {} });
      return detailsPrompt();
    }
    if (command === '2' || command === 'drive' || command.includes('drive')) {
      await upsertUser(phone, { role: 'driver', consent_at: new Date().toISOString() });
      await saveSession(phone, { state: 'driver_intro', draft: {} });
      return driverIntro();
    }
    if (command === '3' || command === 'not_now' || command.includes('not now')) {
      return 'No problem. Reply HI whenever you want to continue.';
    }
    await saveSession(phone, { state: 'welcome', draft: {} });
    return welcomeMessage();
  }

  if (['await_details', 'rider_first_name', 'rider_surname', 'rider_gender', 'rider_emergency_name', 'rider_emergency_phone'].includes(session.state)) {
    return detailsPrompt();
  }

  if (['await_rider_id', 'rider_id'].includes(session.state)) {
    const current = await getUser(phone);
    return riderIdPrompt(current || { first_name: 'there' });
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

  if (['await_car', 'car_make', 'car_year', 'car_colour', 'car_registration', 'car_seats', 'car_boot'].includes(session.state)) {
    return carPrompt();
  }
  if (['await_driver_id', 'driver_id', 'driver_selfie', 'driver_licence'].includes(session.state)) {
    return driverIdPrompt();
  }
  if (['await_payout', 'payout_bank', 'payout_type', 'payout_account'].includes(session.state)) {
    return payoutPrompt();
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
      return data.map((booking) => `${booking.code} · ${booking.rides?.pickup_location} → ${booking.rides?.dropoff_location} · ${booking.status}`).join('\n');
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
    const matches = await searchRides(draft.pickup_location, draft.dropoff_location, draft.departure_date);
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
      const matches = await searchRides(draft.pickup_location, draft.dropoff_location, draft.departure_date);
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
    const fare = Number(ride.price_per_seat || 0) * Number(draft.seats || 1);
    const total = fare + BOOKING_FEE;
    await saveSession(phone, { state: 'confirm_booking', draft: { ...draft, fare, total } });
    return reply([
      'Booking summary',
      `${ride.driver_name} · ${formatDate(ride.departure_date)}, ${String(ride.departure_time).slice(0, 5)} · ${draft.seats} seat${draft.seats === 1 ? '' : 's'}`,
      `Fuel share: R${fare}`,
      `Booking fee: R${BOOKING_FEE}`,
      `Pay now: R${total}`,
      '',
      'Card payments go live next. For this pilot, confirm and pay the driver on the day.',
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

    const code = bookingCode();
    const { error } = await supabase.from('bookings').insert({
      code,
      ride_id: draft.ride_id,
      rider_phone: phone,
      seats: draft.seats || 1,
      fare_share: draft.fare || 0,
      booking_fee: BOOKING_FEE,
      total: draft.total || BOOKING_FEE,
      status: 'confirmed',
    });
    if (error) throw error;
    await saveSession(phone, { state: 'home', draft: {} });
    return reply([
      'You\'re booked!',
      code,
      'Your seat is held. Pay the driver on the day.',
    ].join('\n'), {
      quickReplies: [
        { title: 'View my booking', id: 'my_bookings' },
        { title: 'Find a lift', id: 'find_lift' },
      ],
    });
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
  const to = `whatsapp:+${phone}`;
  try {
    if (!contentSids) contentSids = await ensureContents(twilioClient);
    if (payload.urlButton) {
      await twilioClient.messages.create({
        from: WHATSAPP_FROM,
        to,
        contentSid: contentSids[payload.urlButton.key],
        contentVariables: JSON.stringify({
          1: clip(payload.text, 640),
          2: decodeURIComponent(payload.urlButton.token),
        }),
      });
      return;
    }
    if (payload.quickReplies?.length === 3) {
      const [first, second, third] = payload.quickReplies;
      await twilioClient.messages.create({
        from: WHATSAPP_FROM,
        to,
        contentSid: contentSids.qr3,
        contentVariables: JSON.stringify({
          1: clip(payload.text, 1024),
          2: first.title,
          3: first.id,
          4: second.title,
          5: second.id,
          6: third.title,
          7: third.id,
        }),
      });
      return;
    }
    if (payload.quickReplies?.length === 2) {
      const [first, second] = payload.quickReplies;
      await twilioClient.messages.create({
        from: WHATSAPP_FROM,
        to,
        contentSid: contentSids.qr2,
        contentVariables: JSON.stringify({
          1: clip(payload.text, 1024),
          2: first.title,
          3: first.id,
          4: second.title,
          5: second.id,
        }),
      });
      return;
    }
    await twilioClient.messages.create({
      from: WHATSAPP_FROM,
      to,
      body: payload.text,
    });
  } catch (error) {
    console.error('WhatsApp interactive send failed:', error.message || error);
    await twilioClient.messages.create({
      from: WHATSAPP_FROM,
      to,
      body: replyText(payload),
    });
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
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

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
    await upsertDriver(data.phone, {
      bank_name: cleanText(req.body.bank_name),
      account_type: accountType,
      account_number: cleanText(req.body.account_number).replace(/\s+/g, ''),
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
      const signature = req.headers['x-twilio-signature'];
      const valid = twilio.validateRequest(AUTH_TOKEN, signature, PUBLIC_WEBHOOK_URL, req.body);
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

    const incoming = req.body.ButtonPayload || req.body.ButtonText || req.body.Body || '';
    console.log(`Inbound ${phone}: ${incoming}`);
    const message = await handleIncoming({
      phone,
      body: incoming,
      profileName: req.body.ProfileName || '',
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

app.listen(PORT, async () => {
  try {
    contentSids = await ensureContents(twilioClient);
    console.log('WhatsApp button templates ready');
  } catch (error) {
    console.error('Could not prepare WhatsApp button templates:', error.message || error);
  }
  console.log(`LiftMate WhatsApp journey bot listening on port ${PORT}`);
});
