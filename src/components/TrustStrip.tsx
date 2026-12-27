import React from 'react';
import { MessageCircle, ShieldCheck, User, Wallet } from 'lucide-react';

const items = [
  { icon: ShieldCheck, title: 'ID and licence checked', text: 'Before anyone can drive' },
  { icon: Wallet, title: 'Paid at pickup', text: "Drivers get fuel money when you're in the car" },
  { icon: User, title: 'Emergency contact', text: 'On file for every trip' },
  { icon: MessageCircle, title: 'Book in WhatsApp', text: 'No app, no new password' },
];

export const TrustStrip: React.FC = () => (
  <section id="safety" aria-label="Safety" className="scroll-mt-[68px] border-y border-edge-soft bg-band">
    <div className="lm-container">
      <ul className="m-0 grid list-none grid-cols-1 divide-y divide-edge-soft p-0 sm:grid-cols-2 sm:divide-y-0 min-[900px]:grid-cols-4 min-[900px]:divide-x">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3 py-6 sm:pr-6 min-[900px]:px-6 min-[900px]:py-7 min-[900px]:first:pl-0">
            <Icon size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <span>
              <span className="block text-[15px] font-semibold">{title}</span>
              <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default TrustStrip;
