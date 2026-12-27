import React, { useEffect, useState } from 'react';
import { LiftMateLogo } from './LiftMateLogo';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

const links = [
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#find-ride', label: 'Trips' },
  { href: '/#safety', label: 'Safety' },
  { href: '/terms', label: 'Terms' },
];

export function Wordmark() {
  return (
    <a href="/" className="flex shrink-0 items-center gap-2" aria-label="LiftMate home">
      <LiftMateLogo size={26} />
      <span className="font-heading text-[19px] font-bold tracking-[-0.02em] text-ink">LiftMate</span>
    </a>
  );
}

export const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-40 h-[65px] border-b border-line bg-canvas/80 backdrop-blur">
      <nav className="lm-container flex h-16 items-center">
        <Wordmark />

        <div className="ml-8 hidden h-16 items-stretch lg:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="flex items-center px-2.5 text-sm font-medium transition-colors duration-200 hover:text-brand"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-secondary lm-btn-sm">
            Drive with LiftMate
          </a>
          <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary lm-btn-sm">
            Book a lift
          </a>
        </div>

        <button
          type="button"
          className="ml-auto flex h-10 w-10 flex-col justify-center gap-[5px] rounded-md px-2 lg:hidden"
          onClick={() => setIsMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={isMenuOpen}
        >
          <span className="h-0.5 w-6 bg-[#737373]" />
          <span className="h-0.5 w-6 bg-[#737373]" />
        </button>
      </nav>

      {isMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between px-6">
            <Wordmark />
            <button
              type="button"
              className="h-10 w-10 text-3xl font-extralight text-[#777]"
              onClick={() => setIsMenuOpen(false)}
              aria-label="Close menu"
            >
              ×
            </button>
          </div>
          <div className="flex-1 overflow-auto p-4">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex w-full items-center rounded-md py-2 pl-2 pr-4 text-base font-medium leading-[23.5px] hover:bg-neutral-100"
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex gap-4 border-t border-neutral-100 p-4">
            <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-secondary h-8 w-1/2 text-sm">
              Drive with LiftMate
            </a>
            <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary h-8 w-1/2 text-sm">
              Book a lift
            </a>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
