import React from 'react';
import { rand, usePricing } from '../lib/pricing';

const EXAMPLE_FUEL_CENTS = 192000;
const EXAMPLE_PEOPLE = 4;

export const FuelShare: React.FC = () => {
  const { booking_fee_cents: fee } = usePricing();
  const perSeat = Math.round(EXAMPLE_FUEL_CENTS / EXAMPLE_PEOPLE);

  const lines = [
    ['Fuel for the trip', rand(EXAMPLE_FUEL_CENTS)],
    [`Split between driver + ${EXAMPLE_PEOPLE - 1} riders`, `÷ ${EXAMPLE_PEOPLE}`],
    ['Fuel share per seat', rand(perSeat)],
    ['liftmate booking fee', rand(fee)],
  ];

  return (
    <section aria-labelledby="fuel-heading" className="pb-24 min-[900px]:pb-28">
      <div className="lm-container">
        <div className="lm-card grid items-center gap-10 p-7 min-[900px]:grid-cols-2 min-[900px]:p-14 min-[900px]:pr-7">
          <div>
            <p className="lm-kicker">How the fuel share works</p>
            <h2 id="fuel-heading" className="m-0 mt-3 text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] min-[900px]:text-[36px]">
              A fair split, not a fare
            </h2>
            <p className="mb-0 mt-4 text-[15px] leading-[1.65] text-muted">
              liftmate is a cost-sharing lift club, not a taxi service. Drivers can only ask for a fair share of their
              fuel. We add a small booking fee to run the service and protect your payment.
            </p>
          </div>

          <div className="rounded-xl border border-edge bg-raised p-5">
            <p className="m-0 font-mono text-[11.5px] uppercase tracking-[0.06em] text-dim">
              Example · Cape Town → Johannesburg
            </p>
            <dl className="m-0 mt-3">
              {lines.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 border-b border-edge py-2.5 text-[14px]">
                  <dt>{label}</dt>
                  <dd className="m-0 font-mono">{value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 pt-3.5">
                <dt className="text-[15.5px] font-semibold">You pay</dt>
                <dd className="m-0 font-mono text-[16px] font-semibold text-brand">{rand(perSeat + fee)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FuelShare;
