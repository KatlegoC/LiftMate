require('dotenv').config();

const express = require('express');
const twilio = require('twilio');
const { createClient } = require('@supabase/supabase-js');

const PORT = Number(process.env.PORT || 3001);
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM;
const PUBLIC_WEBHOOK_URL = process.env.PUBLIC_WEBHOOK_URL;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!ACCOUNT_SID || !AUTH_TOKEN || !WHATSAPP_FROM || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing Twilio or Supabase environment variables.');
  process.exit(1);
}

const twilioClient = twilio(ACCOUNT_SID, AUTH_TOKEN);
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const MENU = [
  'Welcome to LiftMate.',
  'Share rides and parcels across South Africa. Numbers stay private.',
  '',
  'Reply with a number:',
  '1 Post a ride',
  '2 Find a ride',
  '3 Request a ride',
  '4 My posts',
  '5 Help',
].join('\n');

function normalizePhone(raw) {
  if (!raw) return null;
  let value = String(raw).replace(/^whatsapp:/i, '').replace(/[^\d+]/g, '');
  value = value.replace(/^\+/, '');
  if (/^0[6-8]\d{8}$/.test(value)) value = `27${value.slice(1)}`;
  return value || null;
}

function toWhatsAppAddress(phone) {
  return `whatsapp:+${normalizePhone(phone)}`;
}

function cleanText(value) {
  return String(value || '').trim();
}

function isSkip(value) {
  return ['skip', 'none', 'no', '-'].includes(cleanText(value).toLowerCase());
}

function parseDate(value) {
  const text = cleanText(value).toLowerCase();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (text === 'today') return today.toISOString().slice(0, 10);
  if (text === 'tomorrow') {
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  }

  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const dmy = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${month}-${day}`;
  }

  return null;
}

function parseTime(value) {
  const text = cleanText(value).toLowerCase().replace(/\s+/g, '');
  const match = text.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm)?$/);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2] || '0');
  const suffix = match[3];

  if (suffix === 'pm' && hours < 12) hours += 12;
  if (suffix === 'am' && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatRide(ride, index) {
  const route = `${ride.pickup_location}${ride.pickup_area ? ` (${ride.pickup_area})` : ''} → ${ride.dropoff_location}${ride.dropoff_area ? ` (${ride.dropoff_area})` : ''}`;
  const kind = ride.ride_type === 'request' ? 'Request' : 'Offer';
  const type = ride.post_type === 'parcel' ? 'Parcel' : 'Passengers';
  const seats = ride.seats_available ? ` · ${ride.seats_available} seats` : '';
  const price = ride.price_per_seat ? ` · R${ride.price_per_seat}/seat` : '';
  const prefix = index ? `${index}. ` : '';
  return `${prefix}${kind} · ${type}\n${route}\n${ride.departure_date} at ${String(ride.departure_time).slice(0, 5)}${seats}${price}\nPosted by ${ride.driver_name}`;
}

async function sendWhatsApp(toPhone, body) {
  try {
    await twilioClient.messages.create({
      from: WHATSAPP_FROM,
      to: toWhatsAppAddress(toPhone),
      body,
    });
    return true;
  } catch (error) {
    console.error('Failed to send WhatsApp message:', error.message);
    return false;
  }
}

async function getSession(phone, displayName) {
  const { data, error } = await supabase
    .from('wa_sessions')
    .select('*')
    .eq('phone', phone)
    .maybeSingle();

  if (error) throw error;
  if (data) {
    if (displayName && displayName !== data.display_name) {
      await supabase.from('wa_sessions').update({ display_name: displayName, updated_at: new Date().toISOString() }).eq('phone', phone);
      data.display_name = displayName;
    }
    return data;
  }

  const session = {
    phone,
    display_name: displayName || null,
    state: 'menu',
    draft: {},
    active_thread_id: null,
  };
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

async function resetToMenu(phone, extraMessage) {
  await saveSession(phone, { state: 'menu', draft: {}, active_thread_id: null });
  return extraMessage ? `${extraMessage}\n\n${MENU}` : MENU;
}

async function getActiveThread(session) {
  if (!session.active_thread_id) return null;
  const { data, error } = await supabase
    .from('ride_threads')
    .select('*')
    .eq('id', session.active_thread_id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function getPendingThreadForPoster(phone) {
  const { data, error } = await supabase
    .from('ride_threads')
    .select('*')
    .eq('poster_phone', phone)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function searchRides(pickup, dropoff) {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .gte('departure_date', today)
    .order('departure_date', { ascending: true })
    .limit(50);
  if (error) throw error;

  const pickupQuery = pickup.toLowerCase();
  const dropoffQuery = dropoff.toLowerCase();
  return (data || []).filter((ride) => {
    const pickupText = `${ride.pickup_location} ${ride.pickup_area || ''}`.toLowerCase();
    const dropoffText = `${ride.dropoff_location} ${ride.dropoff_area || ''}`.toLowerCase();
    return pickupText.includes(pickupQuery) && dropoffText.includes(dropoffQuery);
  }).slice(0, 5);
}

async function listMyRides(phone) {
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .eq('phone_number', phone)
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) throw error;

  if (data && data.length) return data;

  const { data: fallback, error: fallbackError } = await supabase
    .from('rides')
    .select('*')
    .ilike('phone_number', `%${phone.slice(-9)}`)
    .order('created_at', { ascending: false })
    .limit(5);
  if (fallbackError) throw fallbackError;
  return fallback || [];
}

function nextPostPrompt(draft) {
  if (!draft.post_type) {
    return { state: 'post_type', message: 'What are you posting?\n1 Passengers\n2 Parcel' };
  }
  if (!draft.pickup_location) {
    return { state: 'pickup_location', message: 'Where are you leaving from? Example: Johannesburg' };
  }
  if (draft.pickup_area === undefined) {
    return { state: 'pickup_area', message: 'Pickup area or suburb? Reply SKIP if you want to leave it out.' };
  }
  if (!draft.dropoff_location) {
    return { state: 'dropoff_location', message: 'Where are you going? Example: Durban' };
  }
  if (draft.dropoff_area === undefined) {
    return { state: 'dropoff_area', message: 'Dropoff area or suburb? Reply SKIP if you want to leave it out.' };
  }
  if (!draft.departure_date) {
    return { state: 'departure_date', message: 'What date? Use TODAY, TOMORROW, or 20/12/2026.' };
  }
  if (!draft.departure_time) {
    return { state: 'departure_time', message: 'What time? Example: 07:30 or 7:30am' };
  }
  if (draft.post_type === 'passengers' && !draft.seats_available) {
    return {
      state: 'seats_available',
      message: draft.ride_type === 'request' ? 'How many seats do you need?' : 'How many seats are available?',
    };
  }
  if (draft.ride_type === 'offer' && draft.post_type === 'passengers' && draft.price_per_seat === undefined) {
    return { state: 'price_per_seat', message: 'Price per seat in Rand? Reply SKIP if you prefer to discuss it later.' };
  }
  if (draft.ride_type === 'offer' && !draft.vehicle) {
    return { state: 'vehicle', message: 'What vehicle are you using? Example: Toyota Corolla' };
  }
  if (draft.ride_type === 'offer' && !draft.vehicle_registration) {
    return { state: 'vehicle_registration', message: 'What is the vehicle registration?' };
  }
  if (!draft.driver_name) {
    return { state: 'driver_name', message: 'What name should we show on this post?' };
  }
  return {
    state: 'confirm_post',
    message: [
      'Please confirm this post:',
      formatRide({
        ...draft,
        departure_time: draft.departure_time,
      }),
      '',
      'Reply YES to publish, or NO to cancel.',
    ].join('\n'),
  };
}

async function publishRide(phone, draft) {
  const payload = {
    ride_type: draft.ride_type,
    post_type: draft.post_type,
    pickup_location: draft.pickup_location,
    pickup_area: draft.pickup_area || null,
    dropoff_location: draft.dropoff_location,
    dropoff_area: draft.dropoff_area || null,
    departure_date: draft.departure_date,
    departure_time: draft.departure_time,
    seats_available: draft.seats_available || null,
    price_per_seat: draft.price_per_seat || null,
    vehicle: draft.vehicle || 'Not specified',
    vehicle_registration: draft.vehicle_registration || 'Not specified',
    comments: 'Posted via WhatsApp',
    driver_name: draft.driver_name,
    phone_number: phone,
    is_whatsapp: true,
  };

  const { error } = await supabase.from('rides').insert(payload);
  if (error) throw error;
}

async function startRelay(thread) {
  await supabase.from('ride_threads').update({ status: 'active', updated_at: new Date().toISOString() }).eq('id', thread.id);
  await saveSession(thread.seeker_phone, { state: 'relay', draft: {}, active_thread_id: thread.id });
  await saveSession(thread.poster_phone, { state: 'relay', draft: {}, active_thread_id: thread.id });
}

async function closeRelay(thread, reason) {
  await supabase.from('ride_threads').update({ status: 'closed', updated_at: new Date().toISOString() }).eq('id', thread.id);
  await saveSession(thread.seeker_phone, { state: 'menu', draft: {}, active_thread_id: null });
  await saveSession(thread.poster_phone, { state: 'menu', draft: {}, active_thread_id: null });
  await sendWhatsApp(thread.seeker_phone, `${reason}\n\n${MENU}`);
  await sendWhatsApp(thread.poster_phone, `${reason}\n\n${MENU}`);
}

async function handleIncoming({ phone, body, profileName }) {
  const text = cleanText(body);
  const command = text.toLowerCase();
  const session = await getSession(phone, profileName);

  if (['menu', 'hi', 'hello', 'start', '0'].includes(command)) {
    return resetToMenu(phone);
  }
  if (command === 'help' || (command === '5' && session.state === 'menu')) {
    return [
      'LiftMate on WhatsApp',
      'Post a ride, find a ride, or request a ride.',
      'If someone wants to connect, I will ask the poster first.',
      'After both people agree, chat here. I will not share personal numbers.',
      'Reply END to leave a chat, or MENU to start again.',
    ].join('\n');
  }

  const pending = await getPendingThreadForPoster(phone);
  if (pending && ['yes', 'y', 'no', 'n'].includes(command)) {
    const { data: ride } = await supabase.from('rides').select('*').eq('id', pending.ride_id).maybeSingle();
    if (command === 'yes' || command === 'y') {
      await startRelay(pending);
      const intro = ride ? `You are now connected through LiftMate.\n${formatRide(ride)}\nReply here to chat. Reply END to stop.` : 'You are now connected through LiftMate. Reply END to stop.';
      await sendWhatsApp(pending.seeker_phone, intro);
      return intro;
    }

    await supabase.from('ride_threads').update({ status: 'declined', updated_at: new Date().toISOString() }).eq('id', pending.id);
    await sendWhatsApp(pending.seeker_phone, 'The poster declined this connection. Reply MENU to look for another ride.');
    return 'Connection declined.';
  }

  const activeThread = await getActiveThread(session);
  if (activeThread && activeThread.status === 'active') {
    if (command === 'end') {
      await closeRelay(activeThread, 'This LiftMate chat has ended.');
      return null;
    }
    const otherPhone = activeThread.seeker_phone === phone ? activeThread.poster_phone : activeThread.seeker_phone;
    const relayed = await sendWhatsApp(otherPhone, `LiftMate chat:\n${text}`);
    return relayed ? 'Delivered.' : 'I could not deliver that message. Ask the other person to reply to LiftMate, then try again.';
  }

  if (session.state === 'menu') {
    if (command === '1' || command === 'post' || command === 'post a ride') {
      await saveSession(phone, { state: 'post_type', draft: { ride_type: 'offer' } });
      return 'What are you posting?\n1 Passengers\n2 Parcel';
    }
    if (command === '2' || command === 'find' || command === 'find a ride') {
      await saveSession(phone, { state: 'find_pickup', draft: {} });
      return 'Where are you leaving from?';
    }
    if (command === '3' || command === 'request' || command === 'request a ride') {
      await saveSession(phone, { state: 'post_type', draft: { ride_type: 'request' } });
      return 'What do you need?\n1 Passengers\n2 Parcel';
    }
    if (command === '4' || command === 'my posts') {
      const rides = await listMyRides(phone);
      if (!rides.length) return 'You have no posts yet. Reply 1 to post a ride.';
      return `${rides.map((ride, index) => formatRide(ride, index + 1)).join('\n\n')}\n\nReply MENU when you are done.`;
    }
    return MENU;
  }

  if (session.state === 'find_pickup') {
    await saveSession(phone, { state: 'find_dropoff', draft: { pickup_location: text } });
    return 'Where are you going?';
  }

  if (session.state === 'find_dropoff') {
    const rides = await searchRides(session.draft.pickup_location, text);
    if (!rides.length) {
      return resetToMenu(phone, 'No matching rides found for that route.');
    }
    await saveSession(phone, {
      state: 'find_results',
      draft: { ...session.draft, dropoff_location: text, match_ids: rides.map((ride) => ride.id) },
    });
    return `${rides.map((ride, index) => formatRide(ride, index + 1)).join('\n\n')}\n\nReply with a number to connect through LiftMate, or MENU to cancel.`;
  }

  if (session.state === 'find_results') {
    const choice = Number(text);
    const matchIds = session.draft.match_ids || [];
    if (!choice || choice < 1 || choice > matchIds.length) {
      return 'Reply with one of the ride numbers, or MENU to cancel.';
    }

    const rideId = matchIds[choice - 1];
    const { data: ride, error } = await supabase.from('rides').select('*').eq('id', rideId).maybeSingle();
    if (error) throw error;
    if (!ride) return resetToMenu(phone, 'That ride is no longer available.');

    const posterPhone = normalizePhone(ride.phone_number);
    if (!posterPhone) return resetToMenu(phone, 'That post cannot be connected right now.');
    if (posterPhone === phone) return 'That is your own post. Reply MENU to continue.';

    const { data: thread, error: threadError } = await supabase
      .from('ride_threads')
      .insert({
        ride_id: ride.id,
        seeker_phone: phone,
        poster_phone: posterPhone,
        status: 'pending',
      })
      .select('*')
      .single();
    if (threadError) throw threadError;

    const notified = await sendWhatsApp(
      posterPhone,
      [
        'Someone wants to connect about your LiftMate post.',
        formatRide(ride),
        '',
        'Reply YES to chat through LiftMate, or NO to decline.',
        'Personal numbers stay private.',
      ].join('\n')
    );

    await saveSession(phone, { state: 'menu', draft: {} });
    if (!notified) {
      await supabase.from('ride_threads').update({ status: 'closed', updated_at: new Date().toISOString() }).eq('id', thread.id);
      return 'I could not reach the poster on WhatsApp yet. They need to message LiftMate first. Reply MENU to keep looking.';
    }
    return 'Request sent. I will connect you here if the poster accepts. Your number stays private.';
  }

  const draft = { ...(session.draft || {}) };

  if (session.state === 'post_type') {
    if (text === '1' || command === 'passengers') draft.post_type = 'passengers';
    else if (text === '2' || command === 'parcel') draft.post_type = 'parcel';
    else return 'Reply 1 for Passengers or 2 for Parcel.';
  } else if (session.state === 'pickup_location') {
    draft.pickup_location = text;
  } else if (session.state === 'pickup_area') {
    draft.pickup_area = isSkip(text) ? '' : text;
  } else if (session.state === 'dropoff_location') {
    draft.dropoff_location = text;
  } else if (session.state === 'dropoff_area') {
    draft.dropoff_area = isSkip(text) ? '' : text;
  } else if (session.state === 'departure_date') {
    const date = parseDate(text);
    if (!date) return 'Please send a date like TODAY, TOMORROW, or 20/12/2026.';
    draft.departure_date = date;
  } else if (session.state === 'departure_time') {
    const time = parseTime(text);
    if (!time) return 'Please send a time like 07:30 or 7:30am.';
    draft.departure_time = time;
  } else if (session.state === 'seats_available') {
    const seats = Number(text);
    if (!Number.isInteger(seats) || seats < 1 || seats > 15) return 'Please send a seat number between 1 and 15.';
    draft.seats_available = seats;
  } else if (session.state === 'price_per_seat') {
    if (isSkip(text)) draft.price_per_seat = '';
    else {
      const price = Number(text.replace(/[^\d.]/g, ''));
      if (!price || price < 0) return 'Please send a price like 250, or SKIP.';
      draft.price_per_seat = price;
    }
  } else if (session.state === 'vehicle') {
    draft.vehicle = text;
  } else if (session.state === 'vehicle_registration') {
    draft.vehicle_registration = text.toUpperCase();
  } else if (session.state === 'driver_name') {
    draft.driver_name = text;
  } else if (session.state === 'confirm_post') {
    if (command === 'yes' || command === 'y') {
      await publishRide(phone, draft);
      return resetToMenu(phone, 'Your post is live on LiftMate.');
    }
    if (command === 'no' || command === 'n') {
      return resetToMenu(phone, 'Post cancelled.');
    }
    return 'Reply YES to publish, or NO to cancel.';
  } else {
    return resetToMenu(phone);
  }

  if (!draft.driver_name && profileName && session.state === 'vehicle_registration') {
    // keep asking for the display name on the next step
  }

  const next = nextPostPrompt(draft);
  if (next.state === 'driver_name' && profileName && !draft.driver_name) {
    next.message = `What name should we show on this post? Reply with a name, or send ${profileName}.`;
  }
  await saveSession(phone, { state: next.state, draft });
  return next.message;
}

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'liftmate-whatsapp' });
});

app.post('/whatsapp', async (req, res) => {
  try {
    if (PUBLIC_WEBHOOK_URL && AUTH_TOKEN) {
      const signature = req.headers['x-twilio-signature'];
      const valid = twilio.validateRequest(AUTH_TOKEN, signature, PUBLIC_WEBHOOK_URL, req.body);
      if (!valid) {
        res.status(403).send('Invalid Twilio signature');
        return;
      }
    }

    const phone = normalizePhone(req.body.From);
    const body = req.body.Body || '';
    const profileName = req.body.ProfileName || '';

    if (!phone) {
      res.type('text/xml').send('<Response></Response>');
      return;
    }

    const reply = await handleIncoming({ phone, body, profileName });
    if (!reply) {
      res.type('text/xml').send('<Response></Response>');
      return;
    }

    const twiml = new twilio.twiml.MessagingResponse();
    twiml.message(reply);
    res.type('text/xml').send(twiml.toString());
  } catch (error) {
    console.error('Webhook error:', error);
    const twiml = new twilio.twiml.MessagingResponse();
    twiml.message('Something went wrong. Reply MENU to try again.');
    res.type('text/xml').send(twiml.toString());
  }
});

app.listen(PORT, () => {
  console.log(`LiftMate WhatsApp bot listening on port ${PORT}`);
});
