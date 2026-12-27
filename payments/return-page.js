function returnPage({ waNumber, paid }) {
  const title = paid ? 'Payment received, go back to WhatsApp' : 'Return to WhatsApp';
  const detail = paid
    ? 'LiftMate confirms your seat after Paystack reports the payment. Open the chat to see the booking.'
    : 'If you completed payment, open the LiftMate chat. The seat is confirmed only after Paystack reports the payment.';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; background: #ecfdf5; color: #064e3b; margin: 0; }
    main { max-width: 28rem; margin: 12vh auto; background: white; padding: 2rem; border-radius: 1.25rem; box-shadow: 0 10px 30px rgba(6, 78, 59, 0.08); }
    a { display: inline-block; margin-top: 1.25rem; background: #059669; color: white; text-decoration: none; padding: 0.8rem 1.1rem; border-radius: 999px; font-weight: 600; }
  </style>
</head>
<body>
  <main>
    <p>liftmate</p>
    <h1>${title}</h1>
    <p>${detail}</p>
    <a href="https://wa.me/${waNumber}">Back to WhatsApp</a>
  </main>
</body>
</html>`;
}

module.exports = { returnPage };
