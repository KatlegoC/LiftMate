import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle } from 'lucide-react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

function ChatQr({ value }: { value: string }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    QRCode.toDataURL(value, { margin: 2, width: 336, color: { dark: '#121212', light: '#EDEDED' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [value]);

  return (
    <a href={value} className="flex flex-col items-center gap-3 rounded-2xl" aria-label="Scan to chat with liftmate on WhatsApp">
      <span className="block h-[168px] w-[168px] overflow-hidden rounded-2xl bg-[#ededed]">
        {src && <img src={src} alt="" width={168} height={168} className="h-full w-full" />}
      </span>
      <span className="text-[13px] text-muted">Scan to chat</span>
    </a>
  );
}

export const CTA: React.FC = () => (
  <section id="book" aria-labelledby="cta-heading" className="scroll-mt-[68px] pb-24 min-[900px]:pb-28">
    <div className="lm-container">
      <div className="relative overflow-hidden rounded-[20px] border border-edge bg-surface p-7 min-[900px]:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-56 -left-40 h-[480px] w-[480px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(62,207,142,0.16), transparent 65%)' }}
        />
        <div className="relative flex flex-col gap-10 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
          <div>
            <h2 id="cta-heading" className="m-0 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] min-[900px]:text-[48px]">
              Your next trip is
              <br />
              one message away.
            </h2>
            <p className="mb-0 mt-4 text-[16px] text-muted">Say hi to liftmate on WhatsApp and we'll take it from there.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary max-[400px]:w-full">
                <MessageCircle size={16} aria-hidden="true" />
                Book a lift on WhatsApp
              </a>
              <a href={DRIVE_WHATSAPP_URL} className="lm-btn max-[400px]:w-full">
                Drive with liftmate
              </a>
            </div>
          </div>
          <div className="hidden sm:block min-[900px]:pr-6">
            <ChatQr value={BOOK_WHATSAPP_URL} />
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default CTA;
