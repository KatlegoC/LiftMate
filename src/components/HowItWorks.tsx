import React from 'react';
import { rand, usePricing } from '../lib/pricing';

type Step = { title: string; text: string };

function StepsCard({ kicker, title, steps }: { kicker: string; title: string; steps: Step[] }) {
  return (
    <article className="lm-card p-7">
      <p className="lm-kicker">{kicker}</p>
      <h3 className="m-0 mt-3 border-b border-edge pb-4 text-[22px] font-semibold leading-[1.35] tracking-[-0.015em]">{title}</h3>
      <ol className="m-0 list-none p-0">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-5 border-b border-edge py-4 last:border-b-0 last:pb-0">
            <span className="pt-0.5 font-mono text-[13px] text-brand">{String(index + 1).padStart(2, '0')}</span>
            <span>
              <span className="block text-[15px] font-semibold">{step.title}</span>
              <span className="mt-1 block text-[14px] leading-[1.55] text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </article>
  );
}

export const HowItWorks: React.FC = () => {
  const pricing = usePricing();

  const riderSteps: Step[] = [
    { title: 'Say hi on WhatsApp', text: 'Tell us your route and date, like “CPT to JHB Saturday”.' },
    { title: 'Pick a verified driver', text: 'See times, the fuel share and the car, then choose.' },
    {
      title: 'Pay securely',
      text: `Secure payment link in the chat. Your seat is held for ${pricing.seat_hold_minutes} minutes.`,
    },
    { title: "Check in when you're in the car", text: "That releases the driver's fuel money." },
  ];

  const driverSteps: Step[] = [
    { title: 'Get verified once', text: 'ID, selfie, licence and car, on a secure page.' },
    { title: 'Post your trip', text: 'Route, date, seats and your fuel share per seat, in one short form.' },
    {
      title: 'Riders book and pay upfront',
      text: `No chasing EFTs. Late cancellations and no-shows still send you ${rand(pricing.no_show_driver_amount_cents)}.`,
    },
    { title: 'Get paid at pickup', text: "Each rider's fuel share is sent as they check in." },
  ];

  return (
    <section aria-label="How it works" className="pb-24 pt-12 min-[900px]:pb-28">
      <div className="lm-container grid gap-4 min-[900px]:grid-cols-2">
        <StepsCard kicker="For riders" title="Book a seat in 4 messages" steps={riderSteps} />
        <StepsCard kicker="For drivers" title="Cover your fuel on trips you already take" steps={driverSteps} />
      </div>
    </section>
  );
};

export default HowItWorks;
