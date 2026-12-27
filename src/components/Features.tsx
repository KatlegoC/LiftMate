import React from 'react';
import { AlertTriangle, Car, Check, MapPin, Minus, Plus, Route, ShieldCheck, Wallet } from 'lucide-react';
import { DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

function CardTitle({ icon: Icon, children }: { icon: typeof Route; children: React.ReactNode }) {
  return (
    <h3 className="m-0 flex items-center gap-2.5 text-[20px] font-semibold tracking-[-0.01em]">
      <Icon size={19} className="shrink-0 text-brand" aria-hidden="true" />
      {children}
    </h3>
  );
}

function CardText({ children }: { children: React.ReactNode }) {
  return <p className="mb-0 mt-2 text-[15px] leading-[1.6] text-muted">{children}</p>;
}

const sampleRoutes = [
  { from: 'Joburg', to: 'Durban', when: 'Fri 06:00', price: 'R380' },
  { from: 'Pretoria', to: 'Polokwane', when: 'Sat 07:30', price: 'R220' },
  { from: 'Cape Town', to: 'George', when: 'Sat 08:15', price: 'R300' },
  { from: 'Bloem', to: 'Joburg', when: 'Sun 14:00', price: 'R260' },
];

function FindALift() {
  return (
    <article className="lm-card grid gap-6 p-7 min-[900px]:col-span-2 md:grid-cols-2">
      <div className="flex flex-col">
        <CardTitle icon={Route}>Find a lift</CardTitle>
        <CardText>Tell us where you're going and choose from drivers already heading that way.</CardText>
        <ul className="m-0 mt-6 flex list-none flex-col gap-3 p-0 text-[15px] md:mt-auto">
          {['Intercity routes across SA', 'Fuel share per seat, no surge', 'Book in a few messages'].map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <Check size={15} className="shrink-0 text-brand" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label="Example trips">
        {sampleRoutes.map((route) => (
          <li key={route.from + route.to} className="lm-row flex items-center gap-3">
            <MapPin size={16} className="shrink-0 text-dim" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-medium">
                {route.from} → {route.to}
              </span>
              <span className="block font-mono text-[12px] text-muted">{route.when}</span>
            </span>
            <span className="font-mono text-[15px] font-semibold">{route.price}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function PostATrip() {
  const field = 'rounded-btn border border-edge bg-raised px-3 py-2.5 text-[13.5px] text-muted';
  return (
    <article id="drivers" className="lm-card flex scroll-mt-24 flex-col p-7">
      <CardTitle icon={Car}>Post a trip</CardTitle>
      <CardText>Offer your empty seats on a trip you're already taking.</CardText>
      <div className="mt-5 flex flex-col gap-2" aria-hidden="true">
        <div className={field}>From · Johannesburg</div>
        <div className={field}>To · Durban</div>
        <div className={`${field} text-ink`}>
          Fri 2 Jan · <span className="font-mono">06:00</span>
        </div>
        <div className={`${field} flex items-center justify-between py-1.5`}>
          Seats
          <span className="flex items-center gap-2 text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded border border-edge-strong">
              <Minus size={12} />
            </span>
            <span className="w-3 text-center font-mono">3</span>
            <span className="flex h-6 w-6 items-center justify-center rounded border border-edge-strong">
              <Plus size={12} />
            </span>
          </span>
        </div>
      </div>
      <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-primary mt-3 w-full">
        Post trip on WhatsApp
      </a>
    </article>
  );
}

function IdChecked() {
  const checks = [
    ['SA ID + selfie', 'Matched'],
    ["Driver's licence", 'Valid'],
    ['Car + licence disc', 'Checked'],
    ['Payout account', 'Confirmed'],
  ];
  return (
    <article className="lm-card flex flex-col p-7">
      <CardTitle icon={ShieldCheck}>ID-checked drivers</CardTitle>
      <CardText>Drivers verify their ID, licence and car before they can post a trip.</CardText>
      <ul className="m-0 mt-5 flex list-none flex-col gap-3 rounded-row border border-edge bg-raised p-4 text-[13.5px]">
        {checks.map(([label, status]) => (
          <li key={label} className="flex items-center justify-between gap-3">
            {label}
            <span className="flex items-center gap-1.5 text-brand">
              <Check size={13} aria-hidden="true" />
              {status}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function PaidAtPickup() {
  const riders = [
    ['Naledi P.', 'Checked in · R480', true],
    ['Thabo M.', 'Checked in · R480', true],
    ['Sizwe D.', 'Not yet', false],
  ] as const;
  return (
    <article className="lm-card flex flex-col p-7">
      <CardTitle icon={Wallet}>Paid at pickup</CardTitle>
      <CardText>
        Your money is held safely. The driver is paid when you check in, so they can fill up before you leave.
      </CardText>
      <div className="mt-5 rounded-row border border-edge bg-raised p-4 text-[13.5px]">
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {riders.map(([name, status, done]) => (
            <li key={name} className="flex items-center justify-between gap-3">
              {name}
              <span className={done ? 'text-brand' : 'text-muted'}>{status}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-edge pt-3 font-semibold">
          Sent to driver
          <span className="font-mono">R960</span>
        </div>
      </div>
    </article>
  );
}

function HelpInOneMessage() {
  const rows = [
    ['Police', '10111'],
    ['Emergency from any mobile', '112'],
    ['liftmate support', 'In the chat'],
  ];
  return (
    <article className="lm-card flex flex-col p-7">
      <CardTitle icon={AlertTriangle}>Help in one message</CardTitle>
      <CardText>
        Send “emergency” in the chat at any time and liftmate replies straight away with the numbers to call.
      </CardText>
      <ul className="m-0 mt-5 flex list-none flex-col gap-2 p-0">
        {rows.map(([label, value]) => (
          <li key={label} className="lm-row flex items-center justify-between gap-3 text-[14px]">
            {label}
            <span className={value.startsWith('In') ? 'text-muted' : 'font-mono font-semibold'}>{value}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export const Features: React.FC = () => (
  <section id="how" aria-labelledby="how-heading" className="scroll-mt-[68px] pt-24 min-[900px]:pt-28">
    <div className="lm-container">
      <div className="max-w-[560px]">
        <p className="lm-kicker">Everything in one chat</p>
        <h2 id="how-heading" className="lm-h2 mt-3">
          Lift groups, without the guesswork
        </h2>
        <p className="mb-0 mt-4 text-[17px] leading-[1.6] text-muted">
          Everything people already do in Facebook lift groups, with verified people, protected payments and clear
          rules.
        </p>
      </div>

      <div className="mt-12 grid gap-4 min-[900px]:grid-cols-3">
        <FindALift />
        <PostATrip />
        <IdChecked />
        <PaidAtPickup />
        <HelpInOneMessage />
      </div>
    </div>
  </section>
);

export default Features;
