import React from 'react';
import { LiftMateLogo } from './LiftMateLogo';

export type PhoneOption = {
  name: string;
  time: string;
  detail: string;
  price: string;
};

export type PhoneMessage =
  | { from: 'rider'; text: React.ReactNode }
  | { from: 'bot'; text: React.ReactNode }
  | { from: 'bot'; card: { title: string; subtitle: string; options: PhoneOption[]; action: string } };

export const BOOKING_CHAT: PhoneMessage[] = [
  { from: 'rider', text: 'CPT to JHB Saturday, 1 seat' },
  {
    from: 'bot',
    card: {
      title: '3 verified drivers · Sat 19 Dec',
      subtitle: 'Cape Town → Johannesburg',
      options: [
        { name: 'Sipho M.', time: '05:00', detail: 'Toyota Corolla · 3 seats', price: 'R450' },
        { name: 'Lerato K.', time: '06:30', detail: 'VW Polo · Women only', price: 'R480' },
        { name: 'Johan V.', time: '08:00', detail: 'Ford Ranger · 2 seats', price: 'R420' },
      ],
      action: 'Choose a driver',
    },
  },
  {
    from: 'rider',
    text: (
      <>
        Lerato K. · <span className="font-mono">06:30</span> · R480
      </>
    ),
  },
  {
    from: 'bot',
    text: (
      <>
        <strong className="font-semibold">You're booked!</strong>
        <br />
        Seat code <span className="font-mono font-semibold">LM-4827</span>. Pickup pin arrives 12 hours before you
        leave.
      </>
    ),
  },
];

function Bubble({ message }: { message: PhoneMessage }) {
  if (message.from === 'rider') {
    return (
      <div className="ml-auto max-w-[82%] rounded-lg rounded-tr-sm bg-wa-out px-2.5 py-1.5 text-[12.5px] leading-[1.4] text-wa-text">
        {message.text}
      </div>
    );
  }

  if ('card' in message) {
    const { card } = message;
    return (
      <div className="max-w-[88%] overflow-hidden rounded-lg rounded-tl-sm bg-wa-in text-wa-text">
        <div className="px-2.5 pb-1.5 pt-2">
          <p className="m-0 text-[12.5px] font-semibold leading-[1.35]">{card.title}</p>
          <p className="m-0 text-[11.5px] leading-[1.35] text-wa-meta">{card.subtitle}</p>
        </div>
        {card.options.map((option) => (
          <div key={option.name} className="mx-2.5 flex items-start justify-between gap-3 border-t border-white/[0.07] py-1.5">
            <div className="min-w-0">
              <p className="m-0 text-[12px] font-semibold leading-[1.4]">
                {option.name} · <span className="font-mono">{option.time}</span>
              </p>
              <p className="m-0 truncate text-[11px] leading-[1.35] text-wa-meta">{option.detail}</p>
            </div>
            <span className="font-mono text-[12px] font-semibold leading-[1.4]">{option.price}</span>
          </div>
        ))}
        <div className="border-t border-white/[0.07] py-2 text-center text-[12px] font-medium text-wa-link">{card.action}</div>
      </div>
    );
  }

  return (
    <div className="max-w-[88%] rounded-lg rounded-tl-sm bg-wa-in px-2.5 py-1.5 text-[12.5px] leading-[1.4] text-wa-text">
      {message.text}
    </div>
  );
}

export function WhatsAppPhone({
  messages = BOOKING_CHAT,
  description = 'Example WhatsApp chat: a rider books a seat with a verified driver.',
}: {
  messages?: PhoneMessage[];
  description?: string;
}) {
  return (
    <>
      <p className="sr-only">{description}</p>
      <div
        aria-hidden="true"
        className="relative h-[610px] w-[300px] max-w-full shrink-0 rounded-[44px] border border-[#333] bg-[#0a0a0a] p-[9px] shadow-[0_30px_80px_rgba(0,0,0,0.6),0_0_0_6px_#1a1a1a]"
      >
        <div className="flex h-full flex-col overflow-hidden rounded-[34px] bg-wa-bg">
          <div className="flex h-[58px] shrink-0 items-center gap-2.5 bg-wa-bar px-4 pt-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121212]">
              <LiftMateLogo size={22} />
            </span>
            <span className="leading-tight">
              <span className="block text-[13px] font-semibold text-wa-text">liftmate</span>
              <span className="block text-[11px] text-wa-meta">Business account</span>
            </span>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-hidden px-3 py-3">
            {messages.map((message, index) => (
              <Bubble key={index} message={message} />
            ))}
          </div>

          <div className="flex h-[52px] shrink-0 items-center gap-2 bg-wa-bar px-2.5">
            <span className="flex h-9 flex-1 items-center rounded-full bg-[#2a3942] px-3.5 text-[12.5px] text-wa-meta">Message</span>
            <span className="h-9 w-9 rounded-full bg-wa-send" />
          </div>
        </div>
      </div>
    </>
  );
}

export default WhatsAppPhone;
