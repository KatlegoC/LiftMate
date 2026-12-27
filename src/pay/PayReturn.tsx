import { useEffect, useState } from 'react';
import { waApi } from '../wa/api';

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
    <div className="min-h-screen bg-emerald-50 text-emerald-950 px-4">
      <main className="max-w-md mx-auto pt-[12vh]">
        <div className="bg-white rounded-3xl p-8 shadow-lg shadow-emerald-900/5">
          <p className="text-sm">liftmate</p>
          {status ? (
            <>
              <h1 className="text-2xl font-bold mt-2">{title}</h1>
              <p className="mt-3 text-gray-700">{detail}</p>
              <a
                className="inline-block mt-5 bg-emerald-600 text-white rounded-full px-5 py-3 font-semibold"
                href={`https://wa.me/${status.waNumber}`}
              >
                Back to WhatsApp
              </a>
            </>
          ) : (
            <p className="mt-3 text-gray-700">Checking your payment…</p>
          )}
        </div>
      </main>
    </div>
  );
}
