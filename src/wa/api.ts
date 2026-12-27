const API_BASE = (import.meta.env.VITE_WA_API_URL || '').replace(/\/$/, '');

export function waApi(path: string) {
  return `${API_BASE}${path}`;
}

export function getToken() {
  return new URLSearchParams(window.location.search).get('token') || '';
}

export async function fetchSession() {
  const token = getToken();
  const res = await fetch(waApi(`/api/wa/session?token=${encodeURIComponent(token)}`));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'This registration link has expired. Reply HI in WhatsApp for a new one.');
  return data as {
    phone: string;
    purpose: string;
    first_name?: string | null;
    default_seats?: number | null;
    today?: string;
  };
}

export async function postForm(path: string, body: Record<string, unknown>) {
  const res = await fetch(waApi(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: getToken(), ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not save');
  return data;
}
