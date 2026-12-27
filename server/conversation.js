const TIMEOUT_MINUTES = 30;

function sessionExpiry(from = new Date()) {
  return new Date(from.getTime() + TIMEOUT_MINUTES * 60 * 1000).toISOString();
}

function isExpired(session) {
  if (!session?.expires_at) return false;
  return new Date(session.expires_at).getTime() < Date.now();
}

function buttonId(body) {
  return String(body || '').trim();
}

module.exports = { TIMEOUT_MINUTES, sessionExpiry, isExpired, buttonId };
