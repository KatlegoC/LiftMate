import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

function Qr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: 180, color: { dark: '#0F2E1D', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [value]);

  return (
    <div className="flex flex-col items-center gap-2">
      {src ? <img src={src} alt={`${label} QR code`} className="h-36 w-36 rounded-lg border border-emerald-100 bg-white p-2" /> : <div className="h-36 w-36 rounded-lg bg-emerald-50" />}
      <span className="text-sm text-gray-600">{label}</span>
    </div>
  );
}

export function WhatsAppEntry() {
  return (
    <section id="whatsapp" className="bg-white py-16">
      <div className="container mx-auto px-4">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold text-gray-900 md:text-4xl">Book or drive on WhatsApp</h2>
          <p className="mt-3 text-lg text-gray-600">
            Message liftmate to find a lift or offer seats on a trip you are already taking.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <a
              href={BOOK_WHATSAPP_URL}
              className="rounded-lg bg-emerald-600 px-8 py-4 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              Book a lift on WhatsApp
            </a>
            <a
              href={DRIVE_WHATSAPP_URL}
              className="rounded-lg border-2 border-emerald-600 bg-white px-8 py-4 text-lg font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              Drive with liftmate
            </a>
          </div>
          <div className="mt-10 flex flex-col items-center justify-center gap-8 sm:flex-row">
            <Qr value={BOOK_WHATSAPP_URL} label="Scan to book a lift" />
            <Qr value={DRIVE_WHATSAPP_URL} label="Scan to drive" />
          </div>
        </div>
      </div>
    </section>
  );
}
