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
      className="group flex flex-col overflow-hidden rounded-[10.7px] border border-line bg-surface transition-shadow hover:shadow-[0_4px_6px_-1px_#0000000d,0_2px_4px_-2px_#0000000d]"
    >
      <div className="flex flex-1 flex-col gap-2.5 px-6 py-5">
        <span className="flex h-5 w-5 items-center justify-center text-brand">
          <MapPin size={18} />
        </span>
        <h4 className="m-0 font-heading text-sm font-medium leading-5">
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
      <div className="flex items-center justify-between border-t border-line px-6 py-3 text-sm">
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

function EmptyState() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {[0, 1].map((index) => (
        <div key={index} className="flex flex-col overflow-hidden rounded-[10.7px] border border-line bg-surface">
          <div className="flex flex-col gap-2.5 px-6 py-5">
            <MapPin size={18} className="text-brand" />
            <h4 className="m-0 font-heading text-sm font-medium leading-5">
              {index === 0 ? 'No trips listed for the next few days' : 'Driving somewhere soon?'}
            </h4>
            <p className="m-0 text-sm leading-5 text-muted">
              {index === 0
                ? "Tell LiftMate where you're going on WhatsApp and we'll show you drivers as they post."
                : 'Post your trip on WhatsApp and riders on your route can book your empty seats.'}
            </p>
          </div>
          <div className="flex flex-1 items-end justify-center overflow-hidden px-6 pt-4">
            <div className="-mb-[10%] w-full overflow-hidden rounded-t-[10.7px] border border-b-0 border-white/10 shadow-[0_10px_15px_-3px_#0000001a,0_4px_6px_-4px_#0000001a]">
              <div className="flex items-center gap-1.5 border-b border-line bg-surface px-3 py-2.5">
                {[0, 1, 2].map((dot) => (
                  <i key={dot} className="h-2.5 w-2.5 rounded-full bg-white/20" />
                ))}
              </div>
              <div className="grid h-[180px] grid-cols-3 gap-2 bg-canvas p-3">
                {Array.from({ length: 6 }, (_, cell) => (
                  <div key={cell} className={`rounded-[5.3px] ${cell % 3 === index ? 'bg-brand-soft' : 'bg-white/[0.05]'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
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

  return (
    <section id="find-ride" aria-label="Trips" className="scroll-mt-16 border-b border-line">
      <div className="mx-auto flex max-w-site flex-col gap-10 px-6 py-24 md:gap-16 md:px-12 lg:px-24">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <h3 className="lm-section-title m-0">
            Trips leaving soon
            <br />
            <strong>from drivers on your route</strong>
          </h3>
          <a href={BOOK_WHATSAPP_URL} className="text-sm leading-5 text-subtle underline hover:text-ink">
            Ask for a route on WhatsApp
          </a>
        </div>

        <div className="flex flex-col gap-6">
          {rides.length > 0 && (
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <label className="relative block md:w-80">
                <span className="sr-only">Search trips</span>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  placeholder="Search a town or area"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="lm-input h-[38px] pl-9 text-sm"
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
          )}

          {isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-[200px] animate-pulse rounded-[10.7px] border border-line bg-surface" />
              ))}
            </div>
          ) : rides.length === 0 ? (
            <EmptyState />
          ) : filtered.length === 0 ? (
            <p className="m-0 rounded-[10.7px] border border-line bg-surface px-6 py-10 text-center text-sm text-muted">
              No trips match “{searchQuery}”. Try another town, or ask LiftMate on WhatsApp.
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
