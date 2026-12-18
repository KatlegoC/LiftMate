const crypto = require('crypto');

function formBaseUrl() {
  if (process.env.FORM_BASE_URL) return process.env.FORM_BASE_URL.replace(/\/$/, '');
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.PUBLIC_WEBHOOK_URL) return process.env.PUBLIC_WEBHOOK_URL.replace(/\/whatsapp\/?$/, '');
  return `http://127.0.0.1:${process.env.PORT || 3001}`;
}

function tokenSecret() {
  return process.env.FORM_TOKEN_SECRET || process.env.TWILIO_AUTH_TOKEN || 'liftmate-form-secret';
}

function signToken(phone, purpose) {
  const payload = Buffer.from(JSON.stringify({
    phone,
    purpose,
    exp: Date.now() + 2 * 60 * 60 * 1000,
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', tokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function readToken(token) {
  if (!token || !String(token).includes('.')) return null;
  const [payload, sig] = String(token).split('.');
  const expected = crypto.createHmac('sha256', tokenSecret()).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!data.phone || !data.purpose || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function formUrl(path, phone, purpose) {
  return `${formBaseUrl()}${path}?token=${encodeURIComponent(signToken(phone, purpose))}`;
}

function pageShell(title, step, body) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${title} · LiftMate</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f3f4f6; color: #111827; }
    header { background: #fff; padding: 14px 16px; border-bottom: 1px solid #e5e7eb; display: grid; grid-template-columns: 32px 1fr auto; align-items: center; }
    header strong { text-align: center; font-size: 16px; }
    header span { color: #6b7280; font-size: 13px; }
    header button { border: 0; background: transparent; font-size: 22px; color: #6b7280; }
    main { padding: 16px; max-width: 480px; margin: 0 auto 72px; }
    label { display: block; font-size: 13px; font-weight: 600; margin: 14px 0 6px; }
    input, select { width: 100%; border: 1px solid #d1d5db; border-radius: 10px; padding: 12px; font-size: 16px; background: #fff; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .choice { display: flex; gap: 8px; flex-wrap: wrap; }
    .choice label { margin: 0; font-weight: 500; background: #fff; border: 1px solid #d1d5db; border-radius: 999px; padding: 8px 12px; }
    .help { color: #6b7280; font-size: 13px; margin-top: 6px; }
    .from { color: #059669; font-size: 12px; font-weight: 600; }
    button.primary { width: 100%; margin-top: 22px; background: #059669; color: #fff; border: 0; border-radius: 999px; padding: 14px; font-size: 16px; font-weight: 700; }
    .ok { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 16px; }
    .err { color: #b91c1c; margin-top: 12px; }
    footer { text-align: center; color: #6b7280; font-size: 12px; padding: 16px; }
    .step { border: 1px solid #e5e7eb; background: #fff; border-radius: 12px; padding: 12px; margin-top: 10px; }
    .oval { height: 220px; border-radius: 16px; background: #111827; display: flex; align-items: center; justify-content: center; color: #fff; margin: 16px 0; }
    .oval div { width: 140px; height: 180px; border: 3px solid #fff; border-radius: 50%; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 16px; font-size: 12px; text-align: center; }
  </style>
</head>
<body>
  <header>
    <button type="button" onclick="window.close()">×</button>
    <strong>${title}</strong>
    <span>${step}</span>
  </header>
  <main>${body}</main>
  <footer>Managed by LiftMate SA. <a href="/terms">Learn more</a></footer>
</body>
</html>`;
}

function riderDetailsPage(token, phone) {
  return pageShell('Your details', '1 of 2', `
    <form id="form">
      <label>WhatsApp number</label>
      <input value="+${phone}" disabled />
      <p class="from">✓ From WhatsApp</p>
      <div class="row">
        <div><label>First name</label><input name="first_name" required /></div>
        <div><label>Surname</label><input name="surname" required /></div>
      </div>
      <label>Gender</label>
      <div class="choice">
        <label><input type="radio" name="gender" value="female" required /> Female</label>
        <label><input type="radio" name="gender" value="male" /> Male</label>
        <label><input type="radio" name="gender" value="prefer_not_to_say" /> Prefer not to say</label>
      </div>
      <p class="help">Only used so we show women-only trips to women riders.</p>
      <label>Emergency contact name</label>
      <input name="emergency_name" placeholder="e.g. Mom, Lindiwe" required />
      <label>Emergency mobile number</label>
      <input name="emergency_phone" placeholder="+27" required />
      <p class="help">We'll share your live trip details with them if you ask, or if something goes wrong.</p>
      <button class="primary" type="submit">Continue</button>
      <p class="err" id="err"></p>
    </form>
    <script>
      const form = document.getElementById('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await fetch('/api/wa/rider-details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: '${token}', ...data })
        });
        const out = await res.json();
        if (!res.ok) { document.getElementById('err').textContent = out.error || 'Could not save details'; return; }
        document.querySelector('main').innerHTML = '<div class="ok"><strong>Details saved.</strong><p>Return to WhatsApp and reply HI to verify your ID.</p></div>';
      });
    </script>
  `);
}

function verifyIdPage(token, role) {
  const driver = role === 'driver';
  return pageShell(driver ? "Verify it's you" : 'Verify my ID', driver ? '2 of 3' : '2 of 2', `
    <form id="form">
      ${driver ? '<p class="help">DRIVER SIGN-UP · STEP 2 OF 3</p>' : ''}
      <label>SA ID number</label>
      <input name="id_number" inputmode="numeric" maxlength="13" required />
      ${driver ? '<div class="oval"><div>Fit your face in the oval · good light</div></div>' : ''}
      <label>Selfie</label>
      <input name="selfie" type="file" accept="image/*" capture="user" required />
      <p class="help">${driver ? "We'll compare your selfie with your Home Affairs photo and check it's a live person, not a photo." : 'Take a selfie. No photos of photos. We only keep the result, not your photos.'}</p>
      ${driver ? '<label>Driver licence photo</label><input name="licence" type="file" accept="image/*" capture="environment" required />' : ''}
      <button class="primary" type="submit">${driver ? 'Take selfie' : 'Continue'}</button>
      <p class="err" id="err"></p>
    </form>
    <script>
      const form = document.getElementById('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await fetch('/api/wa/verify-id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: '${token}', id_number: data.id_number, role: '${role}' })
        });
        const out = await res.json();
        if (!res.ok) { document.getElementById('err').textContent = out.error || 'Could not verify'; return; }
        document.querySelector('main').innerHTML = '<div class="ok"><strong>You\\'re verified.</strong><p>Return to WhatsApp and reply HI to continue.</p></div>';
      });
    </script>
  `);
}

function driverCarPage(token) {
  return pageShell('Your car', '1 of 3', `
    <form id="form">
      <label>Make and model</label>
      <input name="make_model" placeholder="Volkswagen Polo Vivo" required />
      <div class="row">
        <div><label>Year</label><input name="year" inputmode="numeric" required /></div>
        <div><label>Colour</label><input name="colour" required /></div>
      </div>
      <label>Registration number</label>
      <input name="registration" placeholder="e.g. CA 123-456" required />
      <p class="help">Only shown to riders after they've paid.</p>
      <label>Seats you usually offer</label>
      <input name="seats" type="number" min="1" max="8" value="3" required />
      <p class="help">You can change this per trip.</p>
      <label>Boot space per rider</label>
      <div class="choice">
        <label><input type="radio" name="boot_space" value="small" required /> Small bag</label>
        <label><input type="radio" name="boot_space" value="medium" /> Medium</label>
        <label><input type="radio" name="boot_space" value="large" /> Large</label>
      </div>
      <label>Photo of your licence disc</label>
      <input name="disc" type="file" accept="image/*" capture="environment" required />
      <p class="help">We check that the disc matches your registration and hasn't expired.</p>
      <button class="primary" type="submit">Continue</button>
      <p class="err" id="err"></p>
    </form>
    <script>
      const form = document.getElementById('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await fetch('/api/wa/driver-car', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: '${token}', ...data })
        });
        const out = await res.json();
        if (!res.ok) { document.getElementById('err').textContent = out.error || 'Could not save car'; return; }
        document.querySelector('main').innerHTML = '<div class="ok"><strong>Car saved.</strong><p>Return to WhatsApp and reply HI to verify your ID, selfie and licence.</p></div>';
      });
    </script>
  `);
}

function payoutPage(token) {
  return pageShell('Payout account', '3 of 3', `
    <form id="form">
      <label>Bank</label>
      <input name="bank_name" required />
      <label>Account type</label>
      <div class="choice">
        <label><input type="radio" name="account_type" value="savings" required /> Savings</label>
        <label><input type="radio" name="account_type" value="cheque" /> Cheque / current</label>
      </div>
      <label>Account number</label>
      <input name="account_number" required />
      <button class="primary" type="submit">Submit for review</button>
      <p class="err" id="err"></p>
    </form>
    <script>
      const form = document.getElementById('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await fetch('/api/wa/driver-payout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: '${token}', ...data })
        });
        const out = await res.json();
        if (!res.ok) { document.getElementById('err').textContent = out.error || 'Could not save payout details'; return; }
        document.querySelector('main').innerHTML = '<div class="ok"><strong>Payout account saved.</strong><p>Return to WhatsApp and reply HI. You are approved to drive.</p></div>';
      });
    </script>
  `);
}

module.exports = {
  formBaseUrl,
  signToken,
  readToken,
  formUrl,
  riderDetailsPage,
  verifyIdPage,
  driverCarPage,
  payoutPage,
};
