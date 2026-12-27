export function assertCents(value, label = 'amount') {
  if (!Number.isInteger(value)) {
    throw new Error(`${label} must be an integer number of cents`);
  }
  return value;
}

export function centsFromRand(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const match = text.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) {
    const cents = Math.round(Number(text) * 100);
    if (!Number.isFinite(cents)) throw new Error('Invalid rand amount');
    return cents;
  }
  const sign = match[1] === '-' ? -1 : 1;
  const whole = Number(match[2]);
  const frac = (match[3] || '').padEnd(2, '0');
  return sign * (whole * 100 + Number(frac));
}

export function randFromCents(cents) {
  assertCents(cents);
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

export function formatRand(cents) {
  return `R${randFromCents(cents)}`;
}
