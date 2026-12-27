const DEFAULT_NUMBER = '27792591271';

export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER || DEFAULT_NUMBER).replace(/\D/g, '');

export function whatsappLink(prefilled: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(prefilled)}`;
}

export const BOOK_WHATSAPP_URL = whatsappLink('Hi, I need a lift');
export const DRIVE_WHATSAPP_URL = whatsappLink('I want to drive');
