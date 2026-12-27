import { useEffect, useMemo, useState } from 'react';
import { Calendar, Car, Clock, MapPin, Search, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { BOOK_WHATSAPP_URL } from '../lib/whatsapp';

type Ride = {
  id: string;
  driver_name: string;
  pickup_location: string;
  pickup_area: string | null;
  dropoff_location: string;
  dropoff_area: string | null;
  departure_date: string;
  departure_time: string;
  seats_available: number | null;
  price_per_seat: number | null;
  vehicle: string | null;
  comments: string | null;
};

const PUBLIC_COLUMNS =
  'id, driver_name, pickup_location, pickup_area, dropoff_location, dropoff_area, departure_date, departure_time, seats_available, price_per_seat, vehicle, comments, ride_type, post_type';

function todayInSouthAfrica() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' });
}

function town(value: string) {
  return value.split(',')[0].trim();
}

function RideCard({ ride }: { ride: Ride }) {
  return (
    <a
      href={BOOK_WHATSAPP_URL}
      className="group flex flex-col overflow-hidden rounded-card border border-edge bg-surface transition-colors hover:border-edge-strong"
    >
      <div className="flex flex-1 flex-col gap-2.5 px-6 py-5">
        <span className="flex h-5 w-5 items-center justify-center text-brand">
          <MapPin size={18} />
        </span>
        <h4 className="m-0 text-[15px] font-medium leading-5">
          {town(ride.pickup_location)} <span className="text-muted">→</span> {town(ride.dropoff_location)}
        </h4>
        <div className="grid gap-1 text-sm leading-5 text-muted">
          <span className="flex items-center gap-2">
            <Calendar size={14} /> {formatDate(ride.departure_date)}
            <Clock size={14} className="ml-2" /> {ride.departure_time.slice(0, 5)}
          </span>
          {ride.vehicle && (
            <span className="flex items-center gap-2">
              <Car size={14} /> {ride.vehicle} · {ride.driver_name.split(' ')[0]}
            </span>
          )}
          {ride.seats_available ? (
            <span className="flex items-center gap-2">
              <Users size={14} /> {ride.seats_available} {ride.seats_available === 1 ? 'seat' : 'seats'} left
            </span>
          ) : null}
        </div>
        {ride.comments && <p className="m-0 line-clamp-2 text-sm leading-5 text-muted">{ride.comments}</p>}
      </div>
      <div className="flex items-center justify-between border-t border-edge px-6 py-3 text-sm">
        {ride.price_per_seat ? (
          <span className="font-medium">
            R{Number(ride.price_per_seat).toFixed(0)} <span className="font-book text-muted">per seat</span>
          </span>
        ) : (
          <span className="text-muted">Fuel share on WhatsApp</span>
        )}
        <span className="font-medium text-brand transition-transform group-hover:translate-x-0.5">Book →</span>
      </div>
    </a>
  );
}

export const AvailableRides: React.FC = () => {
  const [rides, setRides] = useState<Ride[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('rides')
      .select(PUBLIC_COLUMNS)
      .gte('departure_date', todayInSouthAfrica())
      .order('departure_date', { ascending: true })
      .order('departure_time', { ascending: true })
      .then(({ data, error }) => {
        if (error) console.error('Error fetching rides:', error);
        const rows = (data ?? []) as (Ride & { ride_type: string | null; post_type: string | null })[];
        setRides(rows.filter((ride) => ride.ride_type !== 'request' && ride.post_type !== 'parcel'));
        setIsLoading(false);
      });
  }, []);

  const cities = useMemo(() => {
    const counts: Record<string, number> = {};
    rides.forEach((ride) => {
      for (const name of [town(ride.pickup_location), town(ride.dropoff_location)]) counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [rides]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return rides;
    return rides.filter((ride) =>
      [ride.pickup_location, ride.pickup_area, ride.dropoff_location, ride.dropoff_area, ride.vehicle]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [rides, searchQuery]);

  if (isLoading || rides.length === 0) return null;

  return (
    <section id="find-ride" aria-labelledby="trips-heading" className="scroll-mt-[68px] border-t border-edge-soft py-24 min-[900px]:py-28">
      <div className="lm-container flex flex-col gap-10">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="lm-kicker">Leaving soon</p>
            <h2 id="trips-heading" className="lm-h2 mt-3">
              Trips posted on liftmate
            </h2>
          </div>
          <a href={BOOK_WHATSAPP_URL} className="flex min-h-[44px] items-center text-sm text-subtle underline underline-offset-4 hover:text-ink">
            Ask for a route on WhatsApp
          </a>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="relative block md:w-80">
              <span className="sr-only">Search trips</span>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                placeholder="Search a town or area"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="lm-input h-11 pl-9 text-sm"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {cities.map(([city, count]) => (
                <button
                  key={city}
                  type="button"
                  aria-pressed={searchQuery === city}
                  onClick={() => setSearchQuery(searchQuery === city ? '' : city)}
                  className="lm-pill md:px-4 md:py-1.5"
                >
                  {city} <span className="ml-1 text-muted">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="m-0 rounded-card border border-edge bg-surface px-6 py-10 text-center text-sm text-muted">
              No trips match “{searchQuery}”. Try another town, or ask liftmate on WhatsApp.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {filtered.map((ride) => (
                <RideCard key={ride.id} ride={ride} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default AvailableRides;
