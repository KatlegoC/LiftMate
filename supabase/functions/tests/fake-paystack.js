export function createFakePaystack({ secret = 'sk_test_fake' } = {}) {
  const transactions = new Map();
  const requests = [];

  const send = (status, payload) => new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

  async function fakeFetch(input, init = {}) {
    const url = new URL(String(input));
    const path = `${url.pathname}${url.search}`;
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : {};
    requests.push({ path, method, body, headers: init.headers || {} });

    if (path === '/transaction/initialize' && method === 'POST') {
      transactions.set(body.reference, {
        reference: body.reference,
        amount: body.amount,
        currency: 'ZAR',
        status: 'pending',
      });
      return send(200, {
        status: true,
        data: {
          reference: body.reference,
          authorization_url: `https://checkout.paystack.test/${body.reference}`,
          access_code: `access_${body.reference}`,
        },
      });
    }

    if (path.startsWith('/transaction/verify/')) {
      const reference = decodeURIComponent(path.split('/').pop());
      const tx = transactions.get(reference);
      if (!tx) return send(404, { status: false, message: 'not found' });
      return send(200, { status: true, data: { ...tx, status: tx.status === 'pending' ? 'success' : tx.status, id: 1, fees: 0 } });
    }

    if (path === '/refund' && method === 'POST') {
      if (body.transaction === 'insufficient') return send(400, { status: false, message: 'Insufficient balance' });
      return send(200, { status: true, data: { id: 99, status: 'pending', transaction: body.transaction } });
    }

    if (path === '/balance') {
      return send(200, { status: true, data: [{ currency: 'ZAR', balance: 500000 }] });
    }

    if (path === '/transfer' && method === 'POST') {
      if (body.reference === 'otp') return send(200, { status: true, data: { status: 'otp', transfer_code: 'TRF_otp' } });
      return send(200, { status: true, data: { status: 'pending', transfer_code: 'TRF_test', reference: body.reference } });
    }

    if (path.startsWith('/bank')) {
      return send(200, { status: true, data: [{ name: 'Capitec Bank', code: '470010' }] });
    }

    return send(404, { status: false, message: 'unhandled' });
  }

  return { secret, transactions, requests, fetch: fakeFetch };
}
