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
    document.body.style.overflow = isMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-edge-soft bg-canvas/85 backdrop-blur-md">
      <nav className="lm-container flex h-[68px] items-center gap-6" aria-label="Main">
        <Wordmark />

        <div className="mx-auto hidden items-center gap-1 min-[900px]:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm text-subtle transition-colors hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 min-[900px]:ml-0">
          <a href={DRIVE_WHATSAPP_URL} className="lm-btn lm-btn-sm hidden min-[900px]:inline-flex">
            Drive with liftmate
          </a>
          <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary lm-btn-sm">
            Book a lift
          </a>
          <button
            type="button"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-md text-muted hover:text-ink min-[900px]:hidden"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={isMenuOpen}
          >
            <Menu size={22} />
          </button>
        </div>
      </nav>

      {isMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-canvas min-[900px]:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="lm-container flex h-[68px] shrink-0 items-center justify-between border-b border-edge-soft">
            <Wordmark />
            <button
              type="button"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-md text-muted hover:text-ink"
              onClick={() => setIsMenuOpen(false)}
              aria-label="Close menu"
            >
              <X size={22} />
            </button>
          </div>
          <div className="lm-container flex-1 overflow-auto py-4">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex min-h-[48px] items-center border-b border-edge-soft text-base font-medium"
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="lm-container grid grid-cols-2 gap-3 border-t border-edge-soft py-4">
            <a href={DRIVE_WHATSAPP_URL} className="lm-btn">
              Drive with liftmate
            </a>
            <a href={BOOK_WHATSAPP_URL} className="lm-btn lm-btn-primary">
              Book a lift
            </a>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
