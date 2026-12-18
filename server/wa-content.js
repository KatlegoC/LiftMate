const fs = require('fs');
const path = require('path');
const { formBaseUrl } = require('./wa-forms');

const CACHE_PATH = path.join(__dirname, '..', '.bin', 'twilio-contents.json');

function cacheKey() {
  return formBaseUrl();
}

function readCache() {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function writeCache(data) {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(data, null, 2));
}

async function createContent(client, payload) {
  return client.content.v1.contents.create(payload);
}

async function ensureContents(client) {
  const cached = readCache();
  if (cached?.base === cacheKey() && cached.sids?.qr2 && cached.sids?.cta_verify_id) {
    return cached.sids;
  }

  const base = formBaseUrl();
  const qr2 = await createContent(client, {
    friendly_name: `liftmate_qr2_${Date.now()}`,
    language: 'en',
    variables: { 1: 'Choose an option', 2: 'Find a lift', 3: 'find_lift', 4: 'How booking works', 5: 'how_booking' },
    types: {
      'twilio/text': { body: '{{1}}' },
      'twilio/quick-reply': {
        body: '{{1}}',
        actions: [
          { title: '{{2}}', id: '{{3}}' },
          { title: '{{4}}', id: '{{5}}' },
        ],
      },
    },
  });

  const qr3 = await createContent(client, {
    friendly_name: `liftmate_qr3_${Date.now()}`,
    language: 'en',
    variables: {
      1: 'Welcome to LiftMate',
      2: "I agree, let's go",
      3: 'agree',
      4: 'I want to drive',
      5: 'drive',
      6: 'Not now',
      7: 'not_now',
    },
    types: {
      'twilio/text': { body: '{{1}}' },
      'twilio/quick-reply': {
        body: '{{1}}',
        actions: [
          { title: '{{2}}', id: '{{3}}' },
          { title: '{{4}}', id: '{{5}}' },
          { title: '{{6}}', id: '{{7}}' },
        ],
      },
    },
  });

  const cta = async (name, title, route) => createContent(client, {
    friendly_name: `liftmate_${name}_${Date.now()}`,
    language: 'en',
    variables: { 1: 'Continue on the LiftMate form.', 2: 'sample-token' },
    types: {
      'twilio/text': { body: '{{1}}\n' + `${base}${route}?token={{2}}` },
      'twilio/call-to-action': {
        body: '{{1}}',
        actions: [
          { type: 'URL', title, url: `${base}${route}?token={{2}}` },
        ],
      },
    },
  });

  const sids = {
    qr2: qr2.sid,
    qr3: qr3.sid,
    cta_details: (await cta('cta_details', 'Add my details', '/wa/rider-details')).sid,
    cta_verify_id: (await cta('cta_verify_id', 'Verify my ID', '/wa/verify-id')).sid,
    cta_add_car: (await cta('cta_add_car', 'Add my car', '/wa/driver-car')).sid,
    cta_driver_id: (await cta('cta_driver_id', "Verify it's you", '/wa/driver-verify')).sid,
    cta_payout: (await cta('cta_payout', 'Add payout account', '/wa/driver-payout')).sid,
  };

  writeCache({ base, sids });
  return sids;
}

module.exports = { ensureContents };
