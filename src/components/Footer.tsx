import React from 'react';
import { Wordmark } from './Header';

const columns: { title: string; links: [string, string][] }[] = [
  {
    title: 'Product',
    links: [
      ['How it works', '/#how'],
      ['Routes', '/#routes'],
      ['For drivers', '/#drivers'],
    ],
  },
  {
    title: 'Legal',
    links: [
      ['Terms', '/terms'],
      ['Privacy (POPIA)', '/terms#privacy'],
      ['Support', 'mailto:support@liftmate.co.za'],
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="border-t border-edge-soft">
    <div className="lm-container py-14">
      <div className="flex flex-col gap-10 md:flex-row md:justify-between">
        <div className="max-w-[340px]">
          <Wordmark />
          <p className="m-0 mt-3 text-[13px] leading-[1.6] text-muted">
            liftmate is a cost-sharing lift club, not a taxi or e-hailing service. Operated by KT Technologies (Pty) Ltd,
            registration number 2026/836352/07.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-16 gap-y-8">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="m-0 font-mono text-[11.5px] font-normal uppercase tracking-[0.08em] text-dim">{column.title}</h2>
              <ul className="m-0 mt-3 list-none p-0">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="flex min-h-[32px] items-center text-[14px] text-subtle transition-colors hover:text-ink">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-2 border-t border-edge-soft pt-6 text-[12.5px] text-muted sm:flex-row sm:justify-between">
        <span>© {new Date().getFullYear()} liftmate</span>
        <a href="mailto:support@liftmate.co.za" className="hover:text-ink">
          support@liftmate.co.za
        </a>
      </div>
    </div>
  </footer>
);

export default Footer;
