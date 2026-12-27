export function readEnv(source = Deno.env.toObject()) {
  return { ...source };
}

export function assertPaystackKeyMode(env) {
  const key = env.PAYSTACK_SECRET_KEY || '';
  if (!key) return;
  const production = env.LIFTMATE_ENV === 'production';
  if (production && key.startsWith('sk_test_')) {
    throw new Error('Refusing to start: production cannot use a Paystack test secret key.');
  }
  if (!production && key.startsWith('sk_live_')) {
    throw new Error('Refusing to start: non-production cannot use a Paystack live secret key.');
  }
}

export function paystackSettings(env) {
  return {
    secretKey: env.PAYSTACK_SECRET_KEY || '',
    baseUrl: (env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, ''),
    callbackUrl: env.PAYSTACK_CALLBACK_URL || '',
    waNumber: env.LIFTMATE_WA_NUMBER || '27792591271',
    ridersEmailDomain: env.RIDERS_EMAIL_DOMAIN || 'riders.liftmate.co.za',
    webhookIps: (env.PAYSTACK_WEBHOOK_IPS || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

export function functionsBaseUrl(env) {
  return `${String(env.SUPABASE_URL || '').replace(/\/$/, '')}/functions/v1`;
}
