import { useEffect, useState } from 'react';
import { waApi } from '../wa/api';
import { LiftMateLogo } from '../components/LiftMateLogo';

const DEFAULT_WA_NUMBER = '27792591271';

export function PayReturnPage() {
  const [status, setStatus] = useState<{ paid: boolean; waNumber: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('reference') || params.get('trxref') || '';
    fetch(waApi(`/api/pay/status?reference=${encodeURIComponent(reference)}`))
      .then((res) => res.json())
      .then((data) => setStatus({ paid: Boolean(data.paid), waNumber: data.waNumber || DEFAULT_WA_NUMBER }))
      .catch(() => setStatus({ paid: false, waNumber: DEFAULT_WA_NUMBER }));
  }, []);

  const paid = status?.paid;
  const title = paid ? 'Payment received, go back to WhatsApp' : 'Return to WhatsApp';
  const detail = paid
    ? 'LiftMate confirms your seat after Paystack reports the payment. Open the chat to see the booking.'
    : 'If you completed payment, open the LiftMate chat. The seat is confirmed only after Paystack reports the payment.';

  return (
    <div className="flex min-h-screen flex-col bg-canvas px-4 text-ink">
      <main className="mx-auto w-full max-w-md flex-1 pt-[12vh]">
        <div className="lm-card">
          <div className="lm-card-panel p-8">
            <div className="flex items-center gap-2">
              <LiftMateLogo size={24} />
              <span className="font-heading text-base font-bold tracking-[-0.02em]">LiftMate</span>
            </div>
            {status ? (
              <>
                {paid ? (
                  <span className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-brand-light bg-brand-soft px-3 py-1 font-mono text-xs text-brand">
                    PAID
                  </span>
                ) : null}
                <h1 className="m-0 mt-4 font-heading text-2xl font-semibold leading-[1.2]">{title}</h1>
                <p className="m-0 mt-3 text-sm leading-6 text-muted">{detail}</p>
                <a className="lm-btn lm-btn-primary mt-6" href={`https://wa.me/${status.waNumber}`}>
                  Back to WhatsApp
                </a>
              </>
            ) : (
              <p className="m-0 mt-6 text-sm text-muted">Checking your payment…</p>
            )}
          </div>
        </div>
      </main>
      <p className="m-0 py-8 text-center text-xs text-muted">LiftMate is operated by KT Technologies (Pty) Ltd.</p>
    </div>
  );
}
