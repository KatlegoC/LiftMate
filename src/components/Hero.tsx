import React from 'react';
import { ArrowRight, Check, MessageCircle, Route, ShieldCheck } from 'lucide-react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';
import { usePricing } from '../lib/pricing';
import { WhatsAppPhone } from './WhatsAppPhone';

function FloatingCard({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute z-10 hidden items-center gap-3 rounded-xl border border-edge bg-surface/95 px-3.5 py-3 shadow-float backdrop-blur min-[900px]:flex ${className}`}
    >
      {children}
    </div>
  );
}

export const Hero: React.FC = () => {
  const { rider_cancel_full_refund_hours: refundHours } = usePricing();
  const checks = ['Fuel share, no surge', 'Driver paid at pickup', `Refund if you cancel ${refundHours}h+ ahead`];

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, #1e1e1e 1px, transparent 1px), linear-gradient(to bottom, #1e1e1e 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 70% 70% at 70% 40%, #000 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 70% 40%, #000 30%, transparent 75%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-56 h-[640px] w-[640px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(62,207,142,0.18), transparent 65%)' }}
      />

      <div className="lm-container relative grid items-center gap-14 pb-20 pt-14 min-[900px]:grid-cols-[1.05fr_0.95fr] min-[900px]:gap-12 min-[900px]:pb-24 min-[900px]:pt-[88px]">
        <div>
          <p className="m-0 inline-flex items-center gap-2 rounded-full border border-edge bg-surface/80 px-3 py-1.5 text-[13px] text-muted">
            <MessageCircle size={14} className="text-brand" aria-hidden="true" />
            Runs on WhatsApp · No app to download
          </p>

          <h1 className="mb-0 mt-6 text-[48px] font-semibold leading-[1.02] tracking-[-0.035em] min-[900px]:text-[76px]">
            Share the ride.
            <br />
            <span className="text-brand">Split the fuel.</span>
          </h1>

          <p className="mb-0 mt-6 max-w-[520px] text-[17px] leading-[1.6] text-muted min-[900px]:text-[19px]">
            Find a lift between South African cities, or fill the empty seats on a trip you're already taking.
            ID-checked drivers, secure payment and an emergency contact on every trip, all in WhatsApp.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary lm-btn-lg max-[400px]:w-full">
              <MessageCircle size={17} aria-hidden="true" />
              Book a lift on WhatsApp
            </a>
            <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-lg max-[400px]:w-full">
              Drive with liftmate
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>

          <ul className="m-0 mt-7 flex list-none flex-col gap-3 p-0 text-[13px] text-muted sm:flex-row sm:flex-wrap sm:gap-x-5">
            {checks.map((check) => (
              <li key={check} className="flex items-center gap-2">
                <Check size={15} className="shrink-0 text-brand" aria-hidden="true" />
                {check}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex justify-center min-[900px]:justify-end min-[900px]:pr-8">
          <FloatingCard className="left-0 top-[120px]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <ShieldCheck size={17} />
            </span>
            <span className="leading-tight">
              <span className="block text-[13px] font-semibold">Lerato K. is verified</span>
              <span className="block text-[12px] text-muted">ID · Licence · Car</span>
            </span>
          </FloatingCard>

          <FloatingCard className="left-10 top-[290px]">
            <span>
              <span className="block text-[12px] text-muted">Fuel money sent</span>
              <span className="mt-0.5 block font-mono text-[22px] font-semibold text-brand">R480</span>
              <span className="block font-mono text-[11.5px] text-muted">at pickup · 06:29</span>
            </span>
          </FloatingCard>

          <FloatingCard className="-left-2.5 bottom-[120px]">
            <Route size={16} className="text-brand" />
            <span className="text-[13px] font-medium">Cape Town → Joburg</span>
            <span className="font-mono text-[12px] text-muted">Sat 06:30</span>
          </FloatingCard>

          <WhatsAppPhone />
        </div>
      </div>
    </section>
  );
};

export default Hero;
