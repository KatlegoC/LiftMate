import { hmac, toBase64, safeEqual } from './crypto.js';

export async function twilioSignature(authToken, url, params = {}) {
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + (params[key] ?? ''), url);
  return toBase64(await hmac('SHA-1', authToken, data));
}

export async function verifyTwilioSignature({ authToken, signature, url, params }) {
  if (!authToken || !signature || !url) return false;
  const expected = await twilioSignature(authToken, url, params);
  return safeEqual(expected, signature);
}

export function inboundMessageId(params) {
  return params.MessageSid || params.SmsMessageSid || params.id || null;
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function twiml(message) {
  if (!message) return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
}

export function createTwilioClient({ accountSid, authToken, fetchImpl }) {
  const doFetch = fetchImpl || ((...args) => fetch(...args));
  const auth = `Basic ${btoa(`${accountSid}:${authToken}`)}`;

  async function parse(response) {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.message || `Twilio request failed (${response.status})`);
      error.status = response.status;
      error.code = payload.code;
      throw error;
    }
    return payload;
  }

  async function createMessage({ from, to, body, contentSid, contentVariables, persistentAction }) {
    const form = new URLSearchParams();
    form.set('From', from);
    form.set('To', to);
    if (body != null) form.set('Body', body);
    if (contentSid) form.set('ContentSid', contentSid);
    if (contentVariables) form.set('ContentVariables', contentVariables);
    for (const action of persistentAction || []) form.append('PersistentAction', action);
    const response = await doFetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
    });
    return parse(response);
  }

  async function createContent(payload) {
    const response = await doFetch('https://content.twilio.com/v1/Content', {
      method: 'POST',
      headers: {
        Authorization: auth,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parse(response);
  }

  return { createMessage, createContent };
}
