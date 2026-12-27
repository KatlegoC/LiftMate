import { getServices } from '../_shared/services.js';
import { functionsBaseUrl } from '../_shared/config.js';
import { verifyTwilioSignature, inboundMessageId, twiml } from '../_shared/twilio.js';
import { normalizePhone, replyText } from '../_shared/journey.js';

function xml(body: string, status = 200) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/xml' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const { env, supabase, journey } = getServices();
  const params = Object.fromEntries(new URLSearchParams(await req.text()));

  try {
    const webhookUrl = env.TWILIO_WEBHOOK_URL || `${functionsBaseUrl(env)}/whatsapp`;
    const valid = await verifyTwilioSignature({
      authToken: env.TWILIO_AUTH_TOKEN,
      signature: req.headers.get('x-twilio-signature'),
      url: webhookUrl,
      params,
    });
    if (!valid) return new Response('Invalid Twilio signature', { status: 403 });

    const phone = normalizePhone(params.From);
    if (!phone) return xml(twiml());

    const messageId = inboundMessageId(params);
    if (await journey.alreadyProcessed(messageId)) return xml(twiml());

    const incoming = params.ButtonPayload || params.ButtonText || params.Body || '';
    const media = [];
    const mediaCount = Number(params.NumMedia || 0);
    for (let index = 0; index < mediaCount; index += 1) {
      media.push({
        url: params[`MediaUrl${index}`],
        contentType: params[`MediaContentType${index}`],
      });
    }
    console.log(`Inbound ${phone}: ${incoming || (media.length ? '[photo]' : '')}`);
    await journey.recordMessage({
      direction: 'inbound',
      waMessageId: messageId,
      phone,
      type: media.length ? 'image' : 'text',
      payload: { body: incoming, button: params.ButtonPayload || null },
      status: 'received',
    });
    await supabase.from('lift_users').update({ last_inbound_at: new Date().toISOString() }).eq('phone', phone);

    const message = await journey.handleIncoming({
      phone,
      body: incoming,
      profileName: params.ProfileName || '',
      media,
    });

    try {
      await journey.sendWhatsApp(phone, message);
      return xml(twiml());
    } catch (sendError) {
      console.error('Falling back to TwiML reply:', (sendError as Error).message || sendError);
    }
    return xml(twiml(replyText(message)));
  } catch (error) {
    console.error('Webhook error:', (error as Error).message || error);
    return xml(twiml('Something went wrong. Reply HI to try again.'));
  }
});
