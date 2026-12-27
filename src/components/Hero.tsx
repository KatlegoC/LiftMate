import React from 'react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

export const Hero: React.FC = () => {
  return (
    <section aria-label="LiftMate">
      <div className="mx-auto flex max-w-site flex-col gap-6 px-6 pb-8 pt-12 md:pb-16 md:pt-40 lg:gap-8 lg:px-24">
        <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-2">
          <h1 className="font-heading text-[34px] font-medium leading-[1.111] tracking-[-0.01em] sm:text-[46px] sm:leading-[46px]">
            <span className="block">Share the ride</span>
            <span className="block text-brand">Split the fuel</span>
          </h1>
          <p className="text-balance text-base leading-6 text-muted">
            Find a lift between South African cities, or fill the empty seats on a trip you're already taking.
            ID-checked drivers, secure card payment and an emergency contact on every trip, all on WhatsApp.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary">
            Book a lift on WhatsApp
          </a>
          <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-secondary">
            Drive with LiftMate
          </a>
        </div>
      </div>
    </section>
  );
};

export default Hero;
