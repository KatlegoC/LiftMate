import React, { ReactNode } from 'react';
import { Car, CreditCard, BadgeCheck, MapPinned, MessageCircle, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

type Feature = {
  id: string;
  title: string;
  icon: ReactNode;
  description: ReactNode;
  href: string;
  className?: string;
  art: ReactNode;
};

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden="true">
      <path d="m4 12 5 5L20 6" />
    </svg>
  );
}

function Fade({ from = 'top' }: { from?: 'top' | 'bottom' }) {
  return (
    <div
      className={`absolute inset-0 ${from === 'top' ? 'bg-gradient-to-b' : 'bg-gradient-to-t'} from-white via-transparent to-transparent`}
    />
  );
}

const routes = [
  ['Joburg', 'Durban', 'R380', 'Fri 06:00'],
  ['Pretoria', 'Polokwane', 'R220', 'Sat 07:30'],
  ['Cape Town', 'George', 'R300', 'Sat 08:15'],
  ['Bloem', 'Joburg', 'R260', 'Sun 14:00'],
  ['Durban', 'PMB', 'R90', 'Mon 17:45'],
];

function RoutesArt() {
  return (
    <figure className="pointer-events-none absolute inset-y-0 right-0 m-0 w-[calc(100%-260px)] max-md:w-[48%]">
      <div className="absolute inset-x-4 top-8 flex flex-col gap-2 transition-transform duration-500 group-hover:-translate-y-2 lg:inset-x-6">
        {routes.map(([from, to, price, time], index) => (
          <div
            key={from + to}
            className={`flex items-center gap-2.5 rounded-[10px] border border-[#e5e5e5] bg-[#fdfdfd] px-3 py-2 text-xs text-[#6c6c6c] transition-colors ${
              index === 1 ? 'group-hover:border-brand-light group-hover:bg-brand-soft/60 group-hover:text-ink' : ''
            }`}
          >
            <MapPinned size={14} className="shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col leading-4">
              <span className="truncate">
                {from} <span className="text-[#aaa]">→</span> {to}
              </span>
              <span className="font-mono text-[10px] text-[#999]">{time}</span>
            </span>
            <span className="font-medium text-ink">{price}</span>
          </div>
        ))}
      </div>
      <Fade from="bottom" />
    </figure>
  );
}

function PostTripArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[230px] max-lg:bottom-[-24px]">
      <div className="absolute inset-x-6 top-4 space-y-2 text-[11px] text-[#6c6c6c]">
        {['From  ·  Johannesburg', 'To  ·  Durban', 'Fri 4 Jan  ·  06:00'].map((value) => (
          <div key={value} className="rounded-[8px] border border-[#e5e5e5] bg-[#fdfdfd] px-3 py-2">
            {value}
          </div>
        ))}
        <div className="flex items-center justify-between rounded-[8px] border border-[#e5e5e5] bg-[#fdfdfd] px-3 py-1.5">
          <span>Seats</span>
          <span className="flex items-center gap-2 font-mono text-ink">
            <span className="rounded border border-[#e5e5e5] px-1.5">−</span>3
            <span className="rounded border border-[#e5e5e5] px-1.5">+</span>
          </span>
        </div>
        <div className="rounded-[8px] bg-brand px-3 py-2 text-center font-medium text-white transition-transform duration-300 group-hover:scale-[1.02]">
          Post trip
        </div>
      </div>
      <Fade />
    </figure>
  );
}

function IdArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[210px]">
      <div className="absolute left-1/2 top-6 w-[190px] -translate-x-1/2 rounded-[14px] border border-[#e5e5e5] bg-[#fdfdfd] p-3 transition-transform duration-500 group-hover:-rotate-2">
        <div className="flex gap-3">
          <div className="flex h-14 w-12 items-center justify-center rounded-md border border-[#e5e5e5] bg-white text-[#bbb]">
            <UserCheck size={22} />
          </div>
          <div className="flex-1 space-y-1.5 pt-1">
            <div className="h-1.5 w-full rounded bg-[#ececec]" />
            <div className="h-1.5 w-3/4 rounded bg-[#ececec]" />
            <div className="h-1.5 w-1/2 rounded bg-[#ececec]" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#888]">
          <span className="font-mono">ID · LICENCE · CAR</span>
        </div>
        <span className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full border border-brand-light bg-brand-soft text-brand shadow-sm">
          <Check />
        </span>
      </div>
      <Fade />
    </figure>
  );
}

function PaymentArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[210px]">
      <div className="absolute left-1/2 top-4 w-[200px] -translate-x-1/2">
        <div className="rounded-[14px] border border-[#e5e5e5] bg-gradient-to-br from-white to-[#f6f6f6] p-3 transition-transform duration-500 group-hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <span className="h-5 w-7 rounded border border-[#e0e0e0] bg-[#f2f2f2]" />
            <CreditCard size={16} className="text-[#aaa]" />
          </div>
          <p className="mt-6 font-mono text-[11px] tracking-[2px] text-[#888]">•••• •••• •••• 4242</p>
        </div>
        <div className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-full border border-[#d4d4d4] bg-white px-3 py-1.5 text-xs text-[#666]">
          <span className="text-brand"><Check /></span>
          R380 paid via <em className="not-italic text-[#008844]">Paystack</em>
        </div>
      </div>
      <Fade />
    </figure>
  );
}

function ChatArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[220px]">
      <div className="absolute inset-x-6 top-4 flex flex-col gap-2 text-xs">
        <div className="max-w-[80%] self-end rounded-[12px] rounded-br-sm bg-brand-soft px-3 py-2 text-ink">Hi, I need a lift</div>
        <div className="max-w-[85%] rounded-[12px] rounded-bl-sm border border-[#e5e5e5] bg-white px-3 py-2 text-[#555]">
          Where are you travelling from?
        </div>
        <div className="max-w-[80%] self-end rounded-[12px] rounded-br-sm bg-brand-soft px-3 py-2 text-ink">Joburg to Durban</div>
        <div className="flex w-fit items-center gap-1 rounded-full border border-[#999] bg-white px-3 py-2">
          {[0, 200, 400].map((delay) => (
            <i
              key={delay}
              className="h-1.5 w-1.5 rounded-full bg-[#707070] group-hover:animate-lm-pulse"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      </div>
      <Fade />
    </figure>
  );
}

function CheckInArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[210px] overflow-hidden">
      <svg className="absolute inset-0 h-full w-full text-[#eee]" aria-hidden="true">
        <defs>
          <pattern id="lm-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0v24" fill="none" stroke="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#lm-grid)" />
      </svg>
      <div className="absolute left-1/2 top-12 -translate-x-1/2 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand-light bg-brand-soft px-4 py-2 font-mono text-xs text-brand transition-transform duration-300 group-hover:scale-105">
          <span className="h-2 w-2 rounded-full bg-brand-light group-hover:animate-lm-pulse" />
          CHECK IN
        </span>
        <p className="mt-3 text-[11px] text-[#888]">Driver paid after pickup</p>
      </div>
      <Fade />
    </figure>
  );
}

function EmergencyArt() {
  return (
    <figure className="pointer-events-none absolute inset-x-0 bottom-0 m-0 h-[210px]">
      <div className="absolute inset-x-6 top-6 space-y-2">
        <div className="flex items-center gap-3 rounded-[10px] border border-[#e5e5e5] bg-[#fdfdfd] px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e5e5] bg-white text-[#999]">
            <Phone size={14} />
          </span>
          <div className="flex-1 space-y-1.5">
            <div className="h-1.5 w-2/3 rounded bg-[#ececec]" />
            <div className="h-1.5 w-1/3 rounded bg-[#ececec]" />
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-[10px] border border-dashed border-[#d4d4d4] px-3 py-2 text-[11px] text-[#777] transition-colors group-hover:border-brand-light group-hover:text-brand">
          <ShieldCheck size={14} /> Trip details shared
        </div>
      </div>
      <Fade />
    </figure>
  );
}

const features: Feature[] = [
  {
    id: 'find',
    title: 'Find a lift',
    icon: <MapPinned size={16} />,
    description: (
      <>
        <strong>Tell us where you're going</strong> and choose from drivers already heading that way.
      </>
    ),
    href: BOOK_WHATSAPP_URL,
    className: 'sm:col-span-2',
    art: <RoutesArt />,
  },
  {
    id: 'post',
    title: 'Post a trip',
    icon: <Car size={16} />,
    description: (
      <>
        <strong>Offer your empty seats</strong> on a trip you're already taking.
      </>
    ),
    href: DRIVE_WHATSAPP_URL,
    art: <PostTripArt />,
  },
  {
    id: 'verified',
    title: 'ID-checked drivers',
    icon: <BadgeCheck size={16} />,
    description: (
      <>
        Drivers <strong>verify their ID, licence and car</strong> before they can post a trip.
      </>
    ),
    href: '#safety',
    art: <IdArt />,
  },
  {
    id: 'payment',
    title: 'Secure payment',
    icon: <CreditCard size={16} />,
    description: (
      <>
        Pay by card through <strong>Paystack</strong>. Your seat is held while you pay.
      </>
    ),
    href: '#how-it-works',
    art: <PaymentArt />,
  },
  {
    id: 'whatsapp',
    title: 'All on WhatsApp',
    icon: <MessageCircle size={16} />,
    description: (
      <>
        <strong>No app to download.</strong> Search, book and get trip updates in one chat.
      </>
    ),
    href: BOOK_WHATSAPP_URL,
    art: <ChatArt />,
  },
  {
    id: 'checkin',
    title: 'Check in at pickup',
    icon: <UserCheck size={16} />,
    description: (
      <>
        The driver <strong>is paid once you check in</strong>, so your money waits until the trip starts.
      </>
    ),
    href: '#how-it-works',
    art: <CheckInArt />,
  },
  {
    id: 'emergency',
    title: 'Emergency contact',
    icon: <ShieldCheck size={16} />,
    description: (
      <>
        <strong>Someone you trust</strong> is on file for every trip, and help is one message away.
      </>
    ),
    href: '#safety',
    art: <EmergencyArt />,
  },
];

export const Features: React.FC = () => {
  return (
    <section id="features" aria-label="Features" className="scroll-mt-20">
      <div className="mx-auto flex max-w-site flex-col gap-4 px-6 pb-16 sm:grid sm:grid-cols-2 md:px-16 md:pb-24 xl:grid-cols-4 xl:gap-3 xl:px-24 2xl:gap-6">
        {features.map((feature) => (
          <a key={feature.id} href={feature.href} className={`lm-card group h-auto min-h-[136px] sm:h-[400px] ${feature.className ?? ''}`}>
            <div className="lm-card-panel p-4 sm:px-4 sm:py-6">
              <div
                className={`relative flex h-full flex-col gap-2 sm:gap-4 ${
                  feature.id === 'find' ? 'sm:ml-2 sm:mt-2 sm:max-w-[250px]' : 'sm:ml-2 max-xl:sm:ml-0 max-xl:sm:items-center max-xl:sm:text-center'
                }`}
                style={{ zIndex: 2 }}
              >
                <h2 className="m-0 flex items-center gap-2 font-heading text-base font-semibold leading-6">
                  <span className="flex text-ink">{feature.icon}</span>
                  {feature.title}
                </h2>
                <p className="m-0 text-sm leading-5 text-[#6b6b6b] [&_strong]:font-book [&_strong]:text-ink">{feature.description}</p>
                {feature.id === 'find' && (
                  <ul className="mt-auto hidden gap-1 text-sm leading-5 md:grid">
                    {['Intercity routes across SA', 'Fuel share per seat, no surge', 'Book in a few messages'].map((item) => (
                      <li key={item} className="flex items-center gap-1">
                        <Check />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="hidden sm:block">{feature.art}</div>
            </div>
          </a>
        ))}
        <p className="col-span-full m-0 mt-2 max-w-[calc(100%-80px)] text-lg leading-[25px] tracking-[-0.16px] text-[#6b6b6b] sm:max-w-none sm:text-[22px] sm:leading-[29px]">
          <strong className="font-book text-ink">One chat for every trip.</strong> Find, book, pay and check in on WhatsApp.
        </p>
      </div>
    </section>
  );
};

export default Features;
