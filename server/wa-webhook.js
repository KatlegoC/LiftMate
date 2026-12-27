const crypto = require('crypto');
const twilio = require('twilio');

function verifyTwilioSignature({ authToken, signature, url, body }) {
  if (!authToken || !signature || !url) return false;
  return twilio.validateRequest(authToken, signature, url, body);
}

function verifyMetaSignature({ appSecret, signature, rawBody }) {
  if (!appSecret || !signature || !rawBody) return false;
  const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function inboundMessageId(body) {
  return body.MessageSid || body.SmsMessageSid || body.id || null;
}

module.exports = { verifyTwilioSignature, verifyMetaSignature, inboundMessageId };
