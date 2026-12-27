import { FormEvent, useState } from 'react';
import { waApi } from '../wa/api';

type Row = Record<string, unknown>;

type MoneyData = {
  balance: { zar_cents: number; float_alert: boolean };
  payments: Row[];
  refunds: Row[];
  payouts: Row[];
  accounts: Row[];
};

function Table({ title, rows, cols }: { title: string; rows: Row[]; cols: string[] }) {
  return (
    <section className="mt-8">
      <h2 className="m-0 font-heading text-lg font-semibold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full border-collapse rounded-[10.7px] bg-surface text-sm">
          <thead>
            <tr>
              {cols.map((col) => (
                <th key={col} className="border-b border-line p-2 text-left font-mono text-xs font-normal uppercase tracking-[1px] text-muted">{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={String(row.id ?? index)}>
                {cols.map((col) => (
                  <td key={col} className="border-b border-line p-2">{String(row[col] ?? '')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AdminMoneyPage() {
  const [data, setData] = useState<MoneyData | null>(null);
  const [error, setError] = useState('');

  const load = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = String(new FormData(event.currentTarget).get('token') || '');
    setError('');
    const res = await fetch(waApi('/api/admin/money'), { headers: { Authorization: `Bearer ${token}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setData(null);
      setError(body.error || 'Could not load');
      return;
    }
    setData(body);
  };

  return (
    <div className="mx-auto min-h-screen max-w-site bg-canvas p-8 text-ink">
      <h1 className="m-0 font-heading text-3xl font-semibold">LiftMate money</h1>
      <p className="m-0 mt-2 text-sm text-muted">Enter the admin token to load balances, payments, refunds, and payouts.</p>
      <form onSubmit={load} className="mt-3 flex gap-2">
        <input name="token" type="password" placeholder="Admin token" className="lm-input h-[38px] max-w-xs text-sm" />
        <button type="submit" className="lm-btn lm-btn-primary">Load</button>
      </form>
      {error ? <p className="mt-3 text-red-400">{error}</p> : null}
      {data ? (
        <>
          <pre className="mt-4 rounded-[10.7px] border border-line bg-surface p-4 font-mono text-sm">{JSON.stringify(data.balance, null, 2)}</pre>
          <Table title="Payments" rows={data.payments} cols={['reference', 'amount_cents', 'status', 'channel', 'card_last4']} />
          <Table title="Refunds" rows={data.refunds} cols={['id', 'amount_cents', 'status', 'reason']} />
          <Table title="Payouts" rows={data.payouts} cols={['reference', 'amount_cents', 'status', 'reason', 'failure_reason']} />
          <Table title="Payout accounts" rows={data.accounts} cols={['driver_phone', 'bank_name', 'last4', 'validated', 'recipient_code', 'review_status']} />
        </>
      ) : null}
    </div>
  );
}
