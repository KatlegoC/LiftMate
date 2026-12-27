function authorized(req) {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return false;
  const header = req.headers.authorization || '';
  const query = req.query.token;
  return header === `Bearer ${token}` || query === token;
}

function adminPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>liftmate money</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 2rem; color: #064e3b; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0 2rem; }
    th, td { border-bottom: 1px solid #d1fae5; text-align: left; padding: 0.4rem; font-size: 14px; }
    input, button { padding: 0.4rem 0.6rem; }
  </style>
</head>
<body>
  <h1>liftmate money</h1>
  <p>Enter the admin token to load balances, payments, refunds, and payouts.</p>
  <input id="token" placeholder="Admin token">
  <button onclick="load()">Load</button>
  <pre id="balance"></pre>
  <h2>Payments</h2>
  <div id="payments"></div>
  <h2>Refunds</h2>
  <div id="refunds"></div>
  <h2>Payouts</h2>
  <div id="payouts"></div>
  <h2>Payout accounts</h2>
  <div id="accounts"></div>
  <script>
    async function load() {
      const token = document.getElementById('token').value;
      const res = await fetch('/api/admin/money?token=' + encodeURIComponent(token));
      const data = await res.json();
      document.getElementById('balance').textContent = JSON.stringify(data.balance, null, 2);
      const table = (rows, cols) => '<table><tr>' + cols.map(c => '<th>' + c + '</th>').join('') + '</tr>' +
        (rows || []).map(row => '<tr>' + cols.map(c => '<td>' + (row[c] ?? '') + '</td>').join('') + '</tr>').join('') + '</table>';
      document.getElementById('payments').innerHTML = table(data.payments, ['reference','amount_cents','status','channel','card_last4']);
      document.getElementById('refunds').innerHTML = table(data.refunds, ['id','amount_cents','status','reason']);
      document.getElementById('payouts').innerHTML = table(data.payouts, ['reference','amount_cents','status','reason','failure_reason']);
      document.getElementById('accounts').innerHTML = table(data.accounts, ['driver_phone','bank_name','last4','validated','recipient_code','review_status']);
    }
  </script>
</body>
</html>`;
}

function createAdminRoutes({ app, supabase, provider, payouts, refunds }) {
  app.get('/admin/money', (_req, res) => {
    res.type('html').send(adminPage());
  });

  app.get('/api/admin/money', async (req, res) => {
    if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
    const [payments, refundRows, payoutRows, accounts, balance] = await Promise.all([
      supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('refunds').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('payouts').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('payout_accounts').select('driver_phone, bank_name, last4, validated, recipient_code, review_status, active').order('created_at', { ascending: false }).limit(50),
      provider.getBalance(),
    ]);
    res.json({
      balance: { zar_cents: balance, float_alert: balance < 200000 },
      payments: payments.data || [],
      refunds: refundRows.data || [],
      payouts: payoutRows.data || [],
      accounts: accounts.data || [],
    });
  });

  app.post('/api/admin/payouts/:id/retry', async (req, res) => {
    if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
    if (!req.body?.reason) return res.status(400).json({ error: 'Reason required' });
    const result = await payouts.retryPayout(req.params.id, 'admin', req.body.reason);
    res.json(result);
  });

  app.post('/api/admin/payments/:id/refund', async (req, res) => {
    if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
    if (!req.body?.reason) return res.status(400).json({ error: 'Reason required' });
    const { data: payment } = await supabase.from('payments').select('*').eq('id', req.params.id).maybeSingle();
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    const amountCents = req.body.amount_cents == null ? payment.amount_cents : Number(req.body.amount_cents);
    const result = await refunds.refundPayment({ payment, amountCents, reason: req.body.reason });
    await supabase.from('admin_audit_log').insert({
      actor: 'admin',
      action: 'refund',
      reason: req.body.reason,
      payload: { payment_id: payment.id, amount_cents: amountCents },
    });
    res.json(result);
  });
}

module.exports = { createAdminRoutes, authorized };
