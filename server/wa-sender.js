const { clip, validateButtons, validateList, LIMITS } = require('./wa-limits');

function createSender({ client, from, ensureContents }) {
  let contentSids = null;

  async function contents() {
    if (!contentSids) contentSids = await ensureContents(client);
    return contentSids;
  }

  async function sendText(to, body) {
    return client.messages.create({
      from,
      to,
      body: clip(body, LIMITS.text, 'text body'),
    });
  }

  async function sendButtons(to, body, buttons) {
    const sids = await contents();
    const safeButtons = validateButtons(buttons);
    const sid = safeButtons.length === 2 ? sids.qr2 : sids.qr3;
    const variables = { 1: clip(body, 1024, 'button body') };
    safeButtons.forEach((button, index) => {
      variables[index * 2 + 2] = button.title;
      variables[index * 2 + 3] = button.id;
    });
    return client.messages.create({
      from,
      to,
      contentSid: sid,
      contentVariables: JSON.stringify(variables),
    });
  }

  async function sendList(to, body, list) {
    const safe = validateList(list);
    const lines = [clip(body, LIMITS.text, 'list body'), ''];
    safe.rows.forEach((row, index) => {
      lines.push(`${index + 1}. ${row.title}${row.description ? ` — ${row.description}` : ''}`);
    });
    lines.push('', `Reply with a number from the list.`);
    return sendText(to, lines.join('\n'));
  }

  async function sendCta(to, body, cta) {
    const title = clip(cta.title, LIMITS.ctaTitle, 'CTA title');
    try {
      const content = await client.content.v1.contents.create({
        friendly_name: `liftmate_pay_${Date.now()}`,
        language: 'en',
        types: {
          'twilio/call-to-action': {
            body: clip(body, 1024, 'CTA body'),
            actions: [{ type: 'URL', title, url: cta.url }],
          },
        },
      });
      return client.messages.create({
        from,
        to,
        contentSid: content.sid,
      });
    } catch (error) {
      console.error('Pay CTA template failed, sending link:', error.message || error);
      return sendText(to, `${clip(body, 1000, 'CTA body')}\n\n${title}: ${cta.url}`);
    }
  }

  async function sendLocation(to, location) {
    return client.messages.create({
      from,
      to,
      body: [location.name, location.address].filter(Boolean).join('\n') || 'Pickup location',
      persistentAction: [`geo:${location.lat},${location.lng}|${location.name || 'Pickup'}`],
    });
  }

  async function sendTemplate(to, contentSid, variables = {}) {
    return client.messages.create({
      from,
      to,
      contentSid,
      contentVariables: JSON.stringify(variables),
    });
  }

  async function send(phone, message) {
    const to = `whatsapp:+${phone}`;
    const payload = typeof message === 'string' ? { text: message } : message;
    if (payload.templateSid) return sendTemplate(to, payload.templateSid, payload.templateVariables || {});
    if (payload.location) return sendLocation(to, payload.location);
    if (payload.list) return sendList(to, payload.text, payload.list);
    if (payload.cta) return sendCta(to, payload.text, payload.cta);
    if (payload.quickReplies?.length) return sendButtons(to, payload.text, payload.quickReplies);
    return sendText(to, payload.text);
  }

  return { send, sendText, sendButtons, sendList, sendCta, sendLocation, sendTemplate };
}

module.exports = { createSender };
