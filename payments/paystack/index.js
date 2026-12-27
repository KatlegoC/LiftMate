const crypto = require('crypto');
const { paystackSettings } = require('../config');

function hexEqual(left, right) {
  if (!/^[0-9a-f]{128}$/i.test(left || '') || !/^[0-9a-f]{128}$/i.test(right || '')) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

function verifyPaystackSignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || !secret) return false;
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  return hexEqual(expected, signature);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class PaystackProvider {
  constructor(options = {}) {
    const settings = { ...paystackSettings(), ...options };
    this.name = 'paystack';
    this.secretKey = settings.secretKey;
    this.baseUrl = settings.baseUrl;
    this.webhookSecret = settings.webhookSecret || '';
    this.fetchImpl = options.fetchImpl || fetch;
    this.banksCache = { at: 0, banks: [] };
  }

  async request(path, { method = 'GET', body, reference } = {}) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${this.secretKey}`,
            'Content-Type': 'application/json',
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({}));
        console.log(JSON.stringify({
          provider: 'paystack',
          method,
          path,
          reference: reference || body?.reference || body?.transaction || null,
          status: response.status,
        }));
        if (response.status >= 500) {
          lastError = new Error(payload.message || `Paystack ${response.status}`);
          lastError.status = response.status;
          lastError.payload = payload;
          await sleep(250 * (2 ** attempt));
          continue;
        }
        if (!response.ok || payload.status === false) {
          const error = new Error(payload.message || `Paystack request failed (${response.status})`);
          error.status = response.status;
          error.payload = payload;
          throw error;
        }
        return payload.data;
      } catch (error) {
        if (error.status && error.status < 500) throw error;
        lastError = error;
        if (attempt < 2) await sleep(250 * (2 ** attempt));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  async initialize(input) {
    const data = await this.request('/transaction/initialize', {
      method: 'POST',
      reference: input.reference,
      body: {
        email: input.email,
        amount: input.amountCents,
        currency: 'ZAR',
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      },
    });
    return {
      reference: data.reference,
      checkoutUrl: data.authorization_url,
      accessCode: data.access_code,
    };
  }

  async verify(reference) {
    const data = await this.request(`/transaction/verify/${encodeURIComponent(reference)}`, { reference });
    return {
      reference: data.reference,
      status: data.status,
      amountCents: data.amount,
      currency: data.currency,
      channel: data.channel,
      last4: data.authorization?.last4 || null,
      feesCents: data.fees ?? null,
      transactionId: data.id ? String(data.id) : null,
      paidAt: data.paid_at || data.paidAt || null,
      raw: data,
    };
  }

  async refund({ reference, amountCents, reason }) {
    const body = { transaction: reference, merchant_note: reason };
    if (amountCents != null) body.amount = amountCents;
    return this.request('/refund', { method: 'POST', body, reference });
  }

  async listBanks() {
    if (Date.now() - this.banksCache.at < 24 * 60 * 60 * 1000 && this.banksCache.banks.length) {
      return this.banksCache.banks;
    }
    const banks = await this.request('/bank?country=south%20africa&currency=ZAR');
    this.banksCache = { at: Date.now(), banks: banks || [] };
    return this.banksCache.banks;
  }

  async listVerificationBanks() {
    return this.request('/bank?currency=ZAR&enabled_for_verification=true');
  }

  async validateAccount(input) {
    return this.request('/bank/validate', {
      method: 'POST',
      body: {
        bank_code: input.bankCode,
        country_code: 'ZA',
        account_number: input.accountNumber,
        account_name: input.accountName,
        account_type: 'personal',
        document_type: 'identityNumber',
        document_number: input.documentNumber,
      },
    });
  }

  async createRecipient(input) {
    return this.request('/transferrecipient', {
      method: 'POST',
      body: {
        type: 'basa',
        name: input.name,
        account_number: input.accountNumber,
        bank_code: input.bankCode,
        currency: 'ZAR',
        metadata: input.metadata || {},
      },
    });
  }

  async getBalance() {
    const balances = await this.request('/balance');
    const zar = (balances || []).find((item) => item.currency === 'ZAR');
    return zar ? Number(zar.balance) : 0;
  }

  async transfer(input) {
    return this.request('/transfer', {
      method: 'POST',
      reference: input.reference,
      body: {
        source: 'balance',
        amount: input.amountCents,
        currency: 'ZAR',
        recipient: input.recipient,
        reference: input.reference,
        reason: input.reason,
      },
    });
  }

  async listTransactions(from, to) {
    return this.request(`/transaction?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&perPage=100`);
  }

  async listTransfers(from, to) {
    return this.request(`/transfer?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&perPage=100`);
  }

  verifyWebhook(rawBody, headers = {}) {
    return verifyPaystackSignature(rawBody, headers['x-paystack-signature'], this.secretKey);
  }
}

module.exports = { PaystackProvider, verifyPaystackSignature };
