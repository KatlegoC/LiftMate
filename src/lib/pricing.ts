import { useEffect, useState } from 'react';
import { waApi } from '../wa/api';

export type Pricing = {
  booking_fee_cents: number;
  no_show_driver_amount_cents: number;
  rider_cancel_full_refund_hours: number;
  seat_hold_minutes: number;
};

// Same fallbacks the bot uses when a config row is missing.
export const DEFAULT_PRICING: Pricing = {
  booking_fee_cents: 3000,
  no_show_driver_amount_cents: 10000,
  rider_cancel_full_refund_hours: 24,
  seat_hold_minutes: 15,
};

let cached: Promise<Pricing> | null = null;

function loadPricing() {
  cached ??= fetch(waApi('/api/pay/pricing'))
    .then((res) => (res.ok ? res.json() : {}))
    .then((data: Partial<Record<keyof Pricing, unknown>>) => {
      const pricing = { ...DEFAULT_PRICING };
      for (const key of Object.keys(pricing) as (keyof Pricing)[]) {
        const value = Number(data?.[key]);
        if (Number.isFinite(value)) pricing[key] = value;
      }
      return pricing;
    })
    .catch(() => DEFAULT_PRICING);
  return cached;
}

export function usePricing() {
  const [pricing, setPricing] = useState(DEFAULT_PRICING);
  useEffect(() => {
    let active = true;
    loadPricing().then((value) => active && setPricing(value));
    return () => {
      active = false;
    };
  }, []);
  return pricing;
}

export function rand(cents: number) {
  return `R${Math.round(cents / 100).toLocaleString('en-ZA').replace(/\s/g, ',')}`;
}
