const CONFIG_KEY = 'twilio_content_sids';

const QR2 = {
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
};

const QR3 = {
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
};

export function createContentStore({ supabase, twilio }) {
  let cached = null;

  async function ensureContents() {
    if (cached) return cached;
    const { data } = await supabase.from('config').select('value').eq('key', CONFIG_KEY).maybeSingle();
    if (data?.value?.qr2 && data?.value?.qr3) {
      cached = data.value;
      return cached;
    }
    const qr2 = await twilio.createContent({ friendly_name: `liftmate_qr2_${Date.now()}`, ...QR2 });
    const qr3 = await twilio.createContent({ friendly_name: `liftmate_qr3_${Date.now()}`, ...QR3 });
    cached = { qr2: qr2.sid, qr3: qr3.sid };
    await supabase.from('config').upsert({
      key: CONFIG_KEY,
      value: cached,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'key' });
    return cached;
  }

  return { ensureContents };
}
