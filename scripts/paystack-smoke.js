require('dotenv').config();

const { PaystackProvider } = require('../payments/paystack');
const { assertPaystackKeyMode } = require('../payments/config');

async function main() {
  assertPaystackKeyMode();
  const provider = new PaystackProvider();
  const banks = await provider.listBanks();
  console.log(`banks: ${banks.length}`);

  const reference = `lm_pay_smoke_${Date.now()}`;
  const checkout = await provider.initialize({
    email: 'smoke@riders.liftmate.co.za',
    amountCents: 1000,
    reference,
    callbackUrl: process.env.PAYSTACK_CALLBACK_URL,
    metadata: { smoke: true },
  });
  console.log(`pay R10: ${checkout.checkoutUrl}`);
  console.log(`reference: ${reference}`);
  console.log('Pay with a Paystack test card, then rerun with SMOKE_REFERENCE and SMOKE_RECIPIENT to refund and transfer.');

  if (process.env.SMOKE_REFERENCE) {
    const verified = await provider.verify(process.env.SMOKE_REFERENCE);
    console.log(`verified: ${verified.status} ${verified.amountCents}`);
    if (verified.status === 'success') {
      const refund = await provider.refund({
        reference: process.env.SMOKE_REFERENCE,
        amountCents: 500,
        reason: 'smoke partial refund',
      });
      console.log(`refund: ${refund.status || refund.id}`);
    }
  }

  if (process.env.SMOKE_RECIPIENT) {
    const transfer = await provider.transfer({
      amountCents: 500,
      recipient: process.env.SMOKE_RECIPIENT,
      reference: `lm_po_smoke_${Date.now().toString().slice(-8)}xx`,
      reason: 'liftmate smoke transfer',
    });
    console.log(`transfer: ${transfer.status} ${transfer.transfer_code}`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
