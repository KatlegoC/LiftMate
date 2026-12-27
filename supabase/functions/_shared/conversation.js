export const TIMEOUT_MINUTES = 30;

export function sessionExpiry(from = new Date()) {
  return new Date(from.getTime() + TIMEOUT_MINUTES * 60 * 1000).toISOString();
}

export function isExpired(session) {
  if (!session?.expires_at) return false;
  return new Date(session.expires_at).getTime() < Date.now();
}

export function buttonId(body) {
  return String(body || '').trim();
}
