const http = require('http');
const crypto = require('crypto');

function createFakePaystack({ secret = 'sk_test_fake' } = {}) {
  const transactions = new Map();
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    const body = raw ? JSON.parse(raw) : {};
    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (req.url === '/transaction/initialize' && req.method === 'POST') {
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

    if (req.url.startsWith('/transaction/verify/')) {
      const reference = decodeURIComponent(req.url.split('/').pop());
      const tx = transactions.get(reference);
      if (!tx) return send(404, { status: false, message: 'not found' });
      return send(200, { status: true, data: { ...tx, status: tx.status === 'pending' ? 'success' : tx.status, id: 1, fees: 0 } });
    }

    if (req.url === '/refund' && req.method === 'POST') {
      if (body.transaction === 'insufficient') return send(400, { status: false, message: 'Insufficient balance' });
      return send(200, { status: true, data: { id: 99, status: 'pending', transaction: body.transaction } });
    }

    if (req.url === '/balance') {
      return send(200, { status: true, data: [{ currency: 'ZAR', balance: 500000 }] });
    }

    if (req.url === '/transfer' && req.method === 'POST') {
      if (body.reference === 'otp') return send(200, { status: true, data: { status: 'otp', transfer_code: 'TRF_otp' } });
      return send(200, { status: true, data: { status: 'pending', transfer_code: 'TRF_test', reference: body.reference } });
    }

    if (req.url.startsWith('/bank')) {
      return send(200, { status: true, data: [{ name: 'Capitec Bank', code: '470010' }] });
    }

    send(404, { status: false, message: 'unhandled' });
  });

  return {
    secret,
    transactions,
    sign(payload) {
      const rawBody = Buffer.from(JSON.stringify(payload));
      return {
        rawBody,
        signature: crypto.createHmac('sha512', secret).update(rawBody).digest('hex'),
      };
    },
    listen() {
      return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve(server.address().port));
      });
    },
    close() {
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

module.exports = { createFakePaystack };
