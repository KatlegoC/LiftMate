import { hmac, toBase64Url, fromBase64Url, safeEqual } from './crypto.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function tokenSecret(env) {
  return env.FORM_TOKEN_SECRET || env.TWILIO_AUTH_TOKEN || 'liftmate-form-secret';
}

export function siteUrl(env) {
  return (env.SITE_URL || 'https://www.liftmate.co.za').replace(/\/$/, '');
}

export async function formUrl(env, path, phone, purpose) {
  return `${siteUrl(env)}${path}?token=${encodeURIComponent(await signToken(env, phone, purpose))}`;
}

export async function signToken(env, phone, purpose, now = Date.now()) {
  const payload = toBase64Url(encoder.encode(JSON.stringify({
    phone,
    purpose,
    exp: now + 2 * 60 * 60 * 1000,
  })));
  const sig = toBase64Url(await hmac('SHA-256', tokenSecret(env), payload));
  return `${payload}.${sig}`;
}

export async function readToken(env, token, now = Date.now()) {
  if (!token || !String(token).includes('.')) return null;
  const [payload, sig] = String(token).split('.');
  const expected = toBase64Url(await hmac('SHA-256', tokenSecret(env), payload));
  if (!safeEqual(sig || '', expected)) return null;
  try {
    const data = JSON.parse(decoder.decode(fromBase64Url(payload)));
    if (!data.phone || !data.purpose || data.exp < now) return null;
    return data;
  } catch {
    return null;
  }
}
