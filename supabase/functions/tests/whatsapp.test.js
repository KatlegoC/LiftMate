import { assert, assertEquals } from 'jsr:@std/assert@1';
import { twilioSignature, verifyTwilioSignature, twiml } from '../_shared/twilio.js';
import { signToken, readToken, formUrl } from '../_shared/tokens.js';
import { parseDate, parseTime, normalizePhone, replyText, isSaId } from '../_shared/journey.js';
import { saDateISO, saDateTime, formatDate } from '../_shared/time.js';
import { validateButtons, clip } from '../_shared/wa-limits.js';

const WEBHOOK_URL = 'https://elsrprjtwofegfhrfycr.supabase.co/functions/v1/whatsapp';
const PARAMS = { From: 'whatsapp:+27820000999', Body: 'hi', MessageSid: 'SM123', NumMedia: '0', ProfileName: 'Test' };

Deno.test('twilio signature matches the official twilio library', async () => {
  // Expected value produced by twilio.getExpectedTwilioSignature in Node.
  assertEquals(await twilioSignature('test_auth_token', WEBHOOK_URL, PARAMS), 'tYeOtO+3DQI/E17b25gtXfgdjr8=');
});

Deno.test('twilio signature check rejects tampering', async () => {
  const signature = await twilioSignature('test_auth_token', WEBHOOK_URL, PARAMS);
  assert(await verifyTwilioSignature({ authToken: 'test_auth_token', signature, url: WEBHOOK_URL, params: PARAMS }));
  assertEquals(await verifyTwilioSignature({ authToken: 'test_auth_token', signature, url: WEBHOOK_URL, params: { ...PARAMS, Body: 'stop' } }), false);
  assertEquals(await verifyTwilioSignature({ authToken: 'test_auth_token', signature: null, url: WEBHOOK_URL, params: PARAMS }), false);
});

Deno.test('twiml escapes message text', () => {
  assertEquals(twiml(), '<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
  assert(twiml('A & B <c>').includes('<Message>A &amp; B &lt;c&gt;</Message>'));
});

Deno.test('form tokens are compatible with tokens issued by the Node server', async () => {
  const env = { FORM_TOKEN_SECRET: 'form-secret' };
  const nodeToken = 'eyJwaG9uZSI6IjI3ODIwMDAwOTk5IiwicHVycG9zZSI6InJpZGVyX2RldGFpbHMiLCJleHAiOjQxMDI0NDQ4MDAwMDB9.-AWR8iAC3NX2hgynxatqn_rU22_qCc14BYLcLL6EPmw';
  const data = await readToken(env, nodeToken);
  assertEquals(data?.phone, '27820000999');
  assertEquals(data?.purpose, 'rider_details');
  assertEquals(await readToken({ FORM_TOKEN_SECRET: 'other' }, nodeToken), null);
});

Deno.test('form tokens round-trip and expire', async () => {
  const env = { FORM_TOKEN_SECRET: 'form-secret' };
  const token = await signToken(env, '27820000999', 'driver_car', 1000);
  assertEquals((await readToken(env, token, 2000))?.purpose, 'driver_car');
  assertEquals(await readToken(env, token, 1000 + 3 * 60 * 60 * 1000), null);
  assertEquals(await readToken(env, `${token}x`, 2000), null);
});

Deno.test('post-trip form link carries a signed post_trip token', async () => {
  const env = { FORM_TOKEN_SECRET: 'form-secret' };
  const url = new URL(await formUrl(env, '/wa/post-trip', '27820000999', 'post_trip'));
  assertEquals(`${url.origin}${url.pathname}`, 'https://www.liftmate.co.za/wa/post-trip');
  const data = await readToken(env, url.searchParams.get('token'));
  assertEquals(data?.purpose, 'post_trip');
  assertEquals(data?.phone, '27820000999');
});

Deno.test('today and tomorrow use the SA date', () => {
  const lateUtc = new Date('2026-12-27T23:30:00Z');
  assertEquals(saDateISO(lateUtc), '2026-12-28');
  assertEquals(parseDate('today', lateUtc), '2026-12-28');
  assertEquals(parseDate('Tomorrow', lateUtc), '2026-12-29');
  assertEquals(parseDate('31/12/2026'), '2026-12-31');
  assertEquals(parseDate('2027-01-02'), '2027-01-02');
  assertEquals(parseDate('next week'), null);
});

Deno.test('times and dates format for SA', () => {
  assertEquals(parseTime('6:30'), '06:30');
  assertEquals(parseTime('6pm'), '18:00');
  assertEquals(parseTime('12am'), '00:00');
  assertEquals(parseTime('25:00'), null);
  assertEquals(saDateTime('2026-12-20', '06:30:00'), '2026-12-20T06:30:00+02:00');
  assertEquals(saDateTime('2026-12-20', '06:30'), '2026-12-20T06:30:00+02:00');
  assertEquals(formatDate('2026-12-20'), 'Sun, 20 Dec');
});

Deno.test('phone numbers normalise to 27 format', () => {
  assertEquals(normalizePhone('whatsapp:+27820000999'), '27820000999');
  assertEquals(normalizePhone('082 000 0999'), '27820000999');
  assertEquals(normalizePhone(''), null);
  assert(isSaId('9001015009087'));
  assertEquals(isSaId('123'), false);
});

Deno.test('replyText renders buttons and pay links as plain text', () => {
  assertEquals(replyText('plain'), 'plain');
  assertEquals(
    replyText({ text: 'Pick one', quickReplies: [{ title: 'A', id: 'a' }, { title: 'B', id: 'b' }] }),
    'Pick one\n\n1 A\n2 B',
  );
  assertEquals(
    replyText({ text: 'Pay', cta: { title: 'Pay R510.00', url: 'https://checkout.paystack.com/x' } }),
    'Pay\n\nPay R510.00: https://checkout.paystack.com/x',
  );
});

Deno.test('WhatsApp limits clip long button titles', () => {
  const buttons = validateButtons([
    { id: 'a', title: 'This title is far too long' },
    { id: 'b', title: 'B' },
    { id: 'c', title: 'C' },
    { id: 'd', title: 'D' },
  ]);
  assertEquals(buttons.length, 3);
  assertEquals(buttons[0].title.length, 20);
  assertEquals(clip('abc', 5, 'x'), 'abc');
});
