import React from 'react';
import { Plus } from 'lucide-react';
import { rand, usePricing } from '../lib/pricing';
import { whatsappLink } from '../lib/whatsapp';

export const Faq: React.FC = () => {
  const pricing = usePricing();
  const hours = pricing.rider_cancel_full_refund_hours;

  const items = [
    {
      q: 'Do I need to download an app?',
      a: 'No. Everything happens in WhatsApp: search, booking, payment links, check-in and help. A few steps, like your ID check, payment and trip details, open a secure page.',
    },
    {
      q: 'How are drivers checked?',
      a: "Every driver verifies their SA ID with a selfie, their driver's licence and their car's licence disc before they can post a trip. Riders verify their ID too.",
    },
    {
      q: 'What if I need to cancel?',
      a: `Cancel ${hours} hours or more before departure and you get your fuel share back (the ${rand(pricing.booking_fee_cents)} booking fee isn't refunded). Closer to the time, or if you don't show up, ${rand(pricing.no_show_driver_amount_cents)} goes to the driver and the rest of your fuel share comes back to you. If the driver cancels, you get everything back.`,
    },
    {
      q: 'When does the driver get paid?',
      a: 'When you check in at pickup. Until then, your money is held by liftmate.',
    },
    {
      q: 'Is this a taxi service?',
      a: 'No. liftmate is a cost-sharing lift club. Drivers are people already making the trip, sharing fuel costs with riders.',
    },
  ];

  return (
    <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-[68px] border-t border-edge-soft py-24 min-[900px]:py-28">
      <div className="lm-container grid gap-10 min-[900px]:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="lm-kicker">FAQ</p>
          <h2 id="faq-heading" className="lm-h2 mt-3">
            Questions, answered
          </h2>
          <p className="mb-0 mt-4 text-[15px] text-muted">
            Still unsure? Send{' '}
            <a href={whatsappLink('help')} className="text-ink underline decoration-edge-strong underline-offset-4 hover:decoration-brand">
              “help”
            </a>{' '}
            to liftmate on WhatsApp.
          </p>
        </div>

        <div className="border-t border-edge">
          {items.map((item, index) => (
            <details key={item.q} open={index === 0} className="group border-b border-edge">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-brand transition-transform duration-200 group-open:rotate-45"
                />
              </summary>
              <p className="m-0 pb-5 pr-8 text-[15px] leading-[1.65] text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Faq;
