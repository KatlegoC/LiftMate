// Keep in sync with copy/en.json.
const COPY = {
  welcome: "Welcome to liftmate!\nWe match you with verified drivers for long-distance lifts, like Cape Town to Johannesburg. You pay a fair fuel share and book safely in this chat.\n\nYour privacy\nTo arrange lifts we keep your name, ID and trip details, and check your ID with a trusted verification partner. We never share your number until a booking is confirmed.\nReply TERMS to read the liftmate terms in this chat.",
  consent_yes: "I agree, let's go",
  consent_drive: 'I want to drive',
  consent_later: 'Not now',
  consent_later_reply: 'No problem. Reply HI whenever you want to continue.',
  help: 'liftmate help\nReply HI for the menu.\nReply MY BOOKINGS to see your trips.\nReply STOP to opt out of messages.\nReply HELP / EMERGENCY if you need safety help.',
  unknown: 'I did not catch that. Reply HI for the menu, or HELP for options.',
  stopped: 'You are opted out. Reply START if you want liftmate messages again.',
  started: 'Welcome back. Reply HI to continue.',
  terms: 'liftmate terms\nLiftmate matches riders with verified drivers for long-distance lifts. Seat prices are a fair fuel share, not a taxi fare.\nWe keep your name, ID and trip details to arrange lifts, and we never share your number until a booking is confirmed.\nReply HI to continue in this chat.',
  emergency: 'Are you in danger right now? If yes, call for help first: Police 10111, Emergency from any mobile 112.\nReply HI when you are safe and we will continue.',
  session_reset: 'This chat timed out. Reply HI to continue from the menu.',
};

export function t(key, vars = {}) {
  const template = COPY[key];
  if (!template) {
    console.warn(`Missing copy key: ${key}`);
    return key;
  }
  return template.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? `{${name}}` : String(vars[name])));
}

export function loadCopy() {
  return COPY;
}
