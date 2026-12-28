import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BOOK_WHATSAPP_URL, DRIVE_WHATSAPP_URL } from '../lib/whatsapp';

const links = [
  { href: '/#how', label: 'How it works' },
  { href: '/#routes', label: 'Routes' },
  { href: '/#safety', label: 'Safety' },
  { href: '/#drivers', label: 'For drivers' },
  { href: '/#faq', label: 'FAQ' },
];

export function Wordmark({ className = 'h-[22px]' }: { className?: string }) {
  return (
    <a href="/" className="flex shrink-0 items-center py-2" aria-label="liftmate home">
      <img src="/brand/liftmate-logo.svg" alt="liftmate" width={137} height={22} className={`${className} w-auto`} />
    </a>
  );
}

export const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setIsMenuOpen(false);
    const onResize = () => window.innerWidth >= 900 && setIsMenuOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-40 -mb-[72px] h-[72px] pt-3">
      <div className="lm-container relative">
        <nav
          aria-label="Main"
          className="flex h-[60px] items-center gap-6 rounded-[18px] border border-edge bg-surface/80 pl-5 pr-2 shadow-float backdrop-blur-md"
        >
          <Wordmark />

          <div className="mx-auto hidden items-center gap-1 min-[900px]:flex">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-sm text-subtle transition-colors hover:bg-white/5 hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="ml-auto hidden items-center gap-2 min-[900px]:ml-0 min-[900px]:flex">
            <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-sm rounded-[10px]">
              Drive with liftmate
            </a>
            <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary lm-btn-sm rounded-[10px]">
              Book a lift
            </a>
          </div>

          <button
            type="button"
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-canvas transition-colors hover:bg-white min-[900px]:hidden"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
          >
            {isMenuOpen ? <X size={20} strokeWidth={2.2} /> : <Menu size={20} strokeWidth={2.2} />}
          </button>
        </nav>

        {isMenuOpen && (
          <div
            id="mobile-menu"
            className="absolute inset-x-6 top-full mt-2 rounded-[18px] border border-edge bg-surface/95 p-2 shadow-float backdrop-blur-md min-[900px]:hidden"
          >
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex min-h-[48px] items-center rounded-xl px-3 text-base font-medium hover:bg-white/5"
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-edge p-1 pt-3">
              <a href={DRIVE_WHATSAPP_URL} className="lm-btn rounded-[10px]">
                Drive with liftmate
              </a>
              <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary rounded-[10px]">
                Book a lift
              </a>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
