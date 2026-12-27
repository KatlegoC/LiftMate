import React from 'react';
import { Wordmark } from './Header';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

const assurances = [
  ['ID-checked', 'drivers'],
  ['Paystack', 'card payments'],
  ['Emergency contact', 'on every trip'],
];

const columns: { title: string; links: [string, string][] }[] = [
  {
    title: 'Riders',
    links: [
      ['Book a lift', BOOK_WHATSAPP_URL],
      ['How it works', '/#how-it-works'],
      ['Trips leaving soon', '/#find-ride'],
      ['Safety', '/#safety'],
    ],
  },
  {
    title: 'Drivers',
    links: [
      ['Drive with LiftMate', DRIVE_WHATSAPP_URL],
      ['Post a trip', DRIVE_WHATSAPP_URL],
      ['Getting paid', '/#how-it-works'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['Terms of use', '/terms'],
      ['support@liftmate.co.za', 'mailto:support@liftmate.co.za'],
    ],
  },
];

function Tick() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden="true">
      <path d="m4 12 5 5L20 6" />
    </svg>
  );
}

export const Footer: React.FC = () => {
  return (
    <footer className="bg-canvas">
      <div className="relative after:block after:h-px after:bg-gradient-to-r after:from-transparent after:via-[#2e2e2e] after:to-transparent">
        <div className="lm-container grid grid-cols-2 gap-8 py-6 text-sm leading-5 md:flex md:items-center md:justify-center md:gap-16 md:py-10 xl:gap-28">
          <p className="m-0 flex flex-col gap-2 md:flex-row md:whitespace-nowrap">
            Your safety comes first.
            <a href="/#safety" className="text-brand hover:underline">
              More on safety
            </a>
          </p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 md:flex-row md:gap-8">
            {assurances.map(([strong, rest]) => (
              <li key={strong} className="flex items-center gap-2 whitespace-nowrap">
                <Tick />
                {strong} <span className="text-muted max-md:hidden">{rest}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lm-container py-16 md:py-24">
        <div className="xl:grid xl:grid-cols-7 xl:gap-4">
          <div className="flex flex-col gap-8 xl:col-span-2">
            <Wordmark />
            <div className="flex max-w-[400px] flex-col gap-2">
              <p className="m-0 text-sm leading-5 text-muted">Lift sharing between South African cities, booked on WhatsApp.</p>
              <a
                href={BOOK_WHATSAPP_URL}
                className="w-fit rounded-[7px] bg-brand-solid px-2.5 py-1 text-xs font-medium leading-4 text-white shadow-[0_0_0_1px_#0001,0_1px_2px_#0001] hover:bg-brand-solid-hover"
              >
                Chat to LiftMate
              </a>
            </div>
          </div>
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 xl:col-span-5 xl:mt-0 xl:grid-cols-5">
            {columns.map((column) => (
              <div key={column.title}>
                <h6 className="m-0 font-heading text-[15px] font-semibold leading-[22.5px]">{column.title}</h6>
                <ul className="m-0 mt-4 list-none space-y-2 p-0">
                  {column.links.map(([label, href]) => (
                    <li key={label} className="text-sm leading-5 text-muted">
                      <a href={href} className="transition-colors hover:text-ink">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-32 flex flex-col gap-2 border-t border-[#2e2e2e] pt-8 text-xs leading-4 text-muted md:flex-row md:justify-between">
          <small className="text-xs">
            © {new Date().getFullYear()} LiftMate. LiftMate is operated by KT Technologies (Pty) Ltd, registration number 2026/836352/07.
          </small>
          <small className="text-xs">Johannesburg, South Africa</small>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
