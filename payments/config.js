function assertPaystackKeyMode(env = process.env) {
  const key = env.PAYSTACK_SECRET_KEY || '';
  if (!key) return;
  const production = env.NODE_ENV === 'production';
  if (production && key.startsWith('sk_test_')) {
    throw new Error('Refusing to boot: production cannot use a Paystack test secret key.');
  }
  if (!production && key.startsWith('sk_live_')) {
    throw new Error('Refusing to boot: non-production cannot use a Paystack live secret key.');
  }
}

function paystackSettings(env = process.env) {
  const webhookPath = env.PAYSTACK_WEBHOOK_PATH || '/api/webhooks/paystack';
  return {
    secretKey: env.PAYSTACK_SECRET_KEY || '',
    publicKey: env.PAYSTACK_PUBLIC_KEY || '',
    baseUrl: (env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, ''),
    callbackUrl: env.PAYSTACK_CALLBACK_URL || '',
    webhookPath,
    webhookSecret: env.PAYSTACK_WEBHOOK_SECRET || '',
    waNumber: env.LIFTMATE_WA_NUMBER || '27792591271',
    webhookIps: (env.PAYSTACK_WEBHOOK_IPS || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

module.exports = { assertPaystackKeyMode, paystackSettings };
