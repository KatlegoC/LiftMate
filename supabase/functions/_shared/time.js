// Edge Functions run in UTC. LiftMate dates and times are South African local time (UTC+2, no DST).
export const SA_OFFSET = '+02:00';
const SA_TIME_ZONE = 'Africa/Johannesburg';

export function saDateISO(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: SA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function addDaysISO(dateISO, days) {
  const date = new Date(`${dateISO}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function saMidnight(dateISO) {
  return new Date(`${dateISO}T00:00:00${SA_OFFSET}`);
}

export function saDateTime(dateISO, time) {
  const clock = String(time || '00:00').slice(0, 8);
  const full = clock.length === 5 ? `${clock}:00` : clock;
  return `${dateISO}T${full}${SA_OFFSET}`;
}

export function formatDate(dateISO) {
  return new Date(`${dateISO}T12:00:00Z`).toLocaleDateString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
