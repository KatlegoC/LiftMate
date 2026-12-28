import React from 'react';
import { RouteMap, type DottedMapData, type MapLabel } from './ui/map';
import saMap from '../assets/sa-dotted-map.json';

const routes = [
  { from: 'Johannesburg', to: 'Durban', keys: ['johannesburg', 'durban'], distance: '~570 km', price: 'R380' },
  { from: 'Cape Town', to: 'Johannesburg', keys: ['capeTown', 'johannesburg'], distance: '~1,400 km', price: 'R480' },
  { from: 'Pretoria', to: 'Polokwane', keys: ['pretoria', 'polokwane'], distance: '~260 km', price: 'R220' },
  { from: 'Cape Town', to: 'George', keys: ['capeTown', 'george'], distance: '~430 km', price: 'R300' },
  { from: 'Bloemfontein', to: 'Johannesburg', keys: ['bloemfontein', 'johannesburg'], distance: '~400 km', price: 'R260' },
  { from: 'Durban', to: 'PMB', keys: ['durban', 'pietermaritzburg'], distance: '~80 km', price: 'R90' },
];

const MAP_ROUTES = routes.map(({ keys: [from, to] }) => ({ from, to }));

const MAP_LABELS: MapLabel[] = [
  { city: 'capeTown', text: 'Cape Town', side: 'bottom' },
  { city: 'george', text: 'George', side: 'bottom' },
  { city: 'bloemfontein', text: 'Bloemfontein', side: 'left' },
  { city: 'johannesburg', text: 'Johannesburg', side: 'left' },
  { city: 'pretoria', text: 'Pretoria', side: 'right' },
  { city: 'polokwane', text: 'Polokwane' },
  { city: 'pietermaritzburg', text: 'PMB', side: 'left' },
  { city: 'durban', text: 'Durban', side: 'right' },
];

export const PopularRoutes: React.FC = () => (
  <section id="routes" aria-labelledby="routes-heading" className="scroll-mt-[88px] border-t border-edge-soft py-24 min-[900px]:py-28">
    <div className="lm-container grid items-center gap-12 min-[900px]:grid-cols-[0.9fr_1.1fr]">
      <div>
        <p className="lm-kicker">Popular routes</p>
        <h2 id="routes-heading" className="lm-h2 mt-3">
          Where people are going
        </h2>
        <p className="mb-0 mt-4 text-[17px] leading-[1.6] text-muted">
          The busiest intercity corridors, with a typical fuel share per seat. Drivers set their own price within a
          fair cap.
        </p>
        <ul className="m-0 mt-8 flex list-none flex-col gap-2.5 p-0">
          {routes.map((route) => (
            <li key={route.from + route.to} className="lm-row flex items-center justify-between gap-4">
              <span>
                <span className="block text-[15px] font-medium">
                  {route.from} → {route.to}
                </span>
                <span className="block font-mono text-[12px] text-muted">{route.distance}</span>
              </span>
              <span className="text-right">
                <span className="block text-[11.5px] text-muted">typical</span>
                <span className="block font-mono text-[15px] font-semibold">{route.price}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-card border border-edge bg-[#141414] px-6 py-10 sm:px-12 sm:py-14">
        <p className="sr-only">Map of popular liftmate routes between South African cities.</p>
        <RouteMap
          data={saMap satisfies DottedMapData}
          routes={MAP_ROUTES}
          labels={MAP_LABELS}
          className="mx-auto w-full max-w-[520px]"
          labelClassName="max-sm:text-[10px]"
        />
      </div>
    </div>
  </section>
);

export default PopularRoutes;
