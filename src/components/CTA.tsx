import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

function Qr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: 160, color: { dark: '#111111', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [value]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-[12px] border border-line bg-surface p-2 shadow-[0_1px_3px_#0000000a]">
        {src ? <img src={src} alt={`${label} QR code`} className="h-24 w-24" /> : <div className="h-24 w-24" />}
      </div>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

export const CTA: React.FC = () => {
  return (
    <section id="whatsapp" aria-labelledby="cta-heading" className="relative overflow-hidden border-t border-line py-32">
      <div className="relative flex flex-col items-center gap-6 px-6 text-center">
        <h2
          id="cta-heading"
          className="m-0 mb-4 font-heading text-[25.6px] font-semibold leading-[1.2] sm:text-[28.8px] md:text-[32px] lg:text-[34px]"
        >
          <span className="text-muted">Going somewhere soon?</span>
          <span className="max-sm:block"> Book it on WhatsApp</span>
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <a className="lm-btn lm-btn-primary" href={BOOK_WHATSAPP_URL}>
            Book a lift
          </a>
          <a className="lm-btn lm-btn-secondary" href={DRIVE_WHATSAPP_URL}>
            Drive with LiftMate
          </a>
        </div>
        <div className="mt-8 hidden gap-8 md:flex">
          <Qr value={BOOK_WHATSAPP_URL} label="Scan to book a lift" />
          <Qr value={DRIVE_WHATSAPP_URL} label="Scan to drive" />
        </div>
      </div>
    </section>
  );
};

export default CTA;
