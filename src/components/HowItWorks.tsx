import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LiftMateLogo } from './LiftMateLogo';

type Bubble = { from: 'me' | 'bot'; text: string; button?: string; card?: [string, string] };

const demos: { id: string; label: string; steps: [string, string][]; chat: Bubble[] }[] = [
  {
    id: 'riders',
    label: 'Riders',
    steps: [
      ['Say hi on WhatsApp', 'Message LiftMate. There is no app to install.'],
      ['Add your details', 'Your name, an emergency contact and a quick ID check.'],
      ['Pick a driver', 'See drivers on your route with times, cars and fuel share per seat.'],
      ['Pay and check in', 'Pay by card to hold your seat, then check in at pickup.'],
    ],
    chat: [
      { from: 'me', text: 'Hi, I need a lift' },
      { from: 'bot', text: 'Where are you travelling from and to?' },
      { from: 'me', text: 'Johannesburg to Durban, Friday' },
      { from: 'bot', text: '3 drivers are going on Fri 4 Jan.', card: ['Thabo · Toyota Corolla', '06:00 · 3 seats · R380 per seat'], button: 'Book a seat' },
    ],
  },
  {
    id: 'drivers',
    label: 'Drivers',
    steps: [
      ['Say you want to drive', 'Message LiftMate and choose Drive.'],
      ['Get verified', 'Check your ID and licence, add your car and payout account.'],
      ['Post a trip', 'Route, date, time, seats and fuel share per seat on one form.'],
      ['Get paid', 'Your fuel share is paid out after riders check in.'],
    ],
    chat: [
      { from: 'me', text: 'I want to drive' },
      { from: 'bot', text: "You're approved to drive. Add your trip on the LiftMate form.", button: 'Post a trip' },
      { from: 'bot', text: 'Your trip is live: Johannesburg → Durban, Fri 06:00, 3 seats at R380.' },
      { from: 'bot', text: 'New booking: Lerato booked 1 seat.' },
    ],
  },
  {
    id: 'payments',
    label: 'Payments',
    steps: [
      ['Seat held', 'Your seat is held for 15 minutes while you pay.'],
      ['Pay by card', 'Pay securely through Paystack. LiftMate never sees your card.'],
      ['Booking confirmed', 'The seat is yours once Paystack confirms the payment.'],
      ['Driver paid at pickup', 'The driver is paid only after you check in.'],
    ],
    chat: [
      { from: 'bot', text: 'Your seat is held for 15 minutes. Pay R380 to confirm it.', button: 'Pay now' },
      { from: 'bot', text: "Payment received. You're booked on Fri 4 Jan at 06:00." },
      { from: 'me', text: 'CHECK IN' },
      { from: 'bot', text: 'Checked in. Enjoy the trip!' },
    ],
  },
];

function Chat({ chat }: { chat: Bubble[] }) {
  return (
    <div className="flex h-full flex-col bg-[#141414]">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <LiftMateLogo size={28} />
        <div>
          <p className="m-0 text-sm font-medium leading-4">LiftMate</p>
          <p className="m-0 text-[11px] leading-4 text-muted">Business account</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-hidden p-4 text-[13px] leading-[18px]">
        {chat.map((bubble, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.42, ease: [0.165, 0.84, 0.44, 1], delay: 0.15 + index * 0.45 }}
            className={`max-w-[85%] rounded-[12px] px-3 py-2 ${
              bubble.from === 'me'
                ? 'self-end rounded-br-sm bg-brand-soft text-ink'
                : 'self-start rounded-bl-sm border border-line bg-surface text-subtle'
            }`}
          >
            {bubble.text}
            {bubble.card && (
              <div className="mt-2 rounded-[8px] border border-line bg-canvas px-2.5 py-2">
                <p className="m-0 font-medium text-ink">{bubble.card[0]}</p>
                <p className="m-0 text-xs text-muted">{bubble.card[1]}</p>
              </div>
            )}
            {bubble.button && (
              <div className="mt-2 border-t border-line pt-2 text-center font-medium text-brand">{bubble.button}</div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export const HowItWorks: React.FC = () => {
  const [selected, setSelected] = useState(0);
  const demo = demos[selected];

  return (
    <section id="how-it-works" aria-label="How it works" className="scroll-mt-16 border-b border-line">
      <div className="mx-auto max-w-site overflow-hidden px-6 pb-4 pt-10 md:px-8 lg:px-24">
        <div className="flex flex-col gap-8 pt-12">
          <h3 className="lm-section-title m-0">
            <strong>Book a seat in a few messages</strong>
            <br className="max-sm:hidden" /> without leaving WhatsApp
          </h3>
          <div className="flex gap-2" role="tablist" aria-label="How LiftMate works">
            {demos.map((item, index) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className="lm-pill"
                aria-selected={selected === index}
                aria-controls="how-it-works-demo"
                id={`tab-${item.id}`}
                onClick={() => setSelected(index)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto mb-[-64px] mt-8 flex flex-col overflow-hidden rounded-[21px] border border-line bg-canvas p-2 shadow-[0_10px_15px_-3px_#0000001a,0_4px_6px_-4px_#0000001a]">
          <div className="flex items-center gap-1.5 px-2 pb-3 pt-1 lg:gap-2" aria-hidden="true">
            <i className="block h-2 w-2 rounded-full bg-line" />
            <i className="block h-2 w-2 rounded-full bg-line" />
            <i className="block h-2 w-2 rounded-full bg-line" />
          </div>
          <div
            id="how-it-works-demo"
            role="tabpanel"
            aria-labelledby={`tab-${demo.id}`}
            className="grid overflow-hidden rounded-[10.7px] border border-line bg-surface pb-16 md:aspect-[16/9] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:pb-0"
          >
            <AnimatePresence mode="wait">
              <motion.ol
                key={demo.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="m-0 flex list-none flex-col justify-center gap-6 p-6 md:p-10 lg:p-14"
              >
                {demo.steps.map(([title, body], index) => (
                  <li key={title} className="flex gap-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line font-mono text-xs text-muted">
                      {index + 1}
                    </span>
                    <div>
                      <p className="m-0 font-heading text-base font-semibold leading-6">{title}</p>
                      <p className="m-0 text-sm leading-5 text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </motion.ol>
            </AnimatePresence>
            <div className="h-[420px] border-line max-md:border-t md:h-auto md:border-l">
              <Chat key={demo.id} chat={demo.chat} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
