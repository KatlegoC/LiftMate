import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { fetchSession, postForm } from './api';

function Shell({ title, step, children }: { title: string; step: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <header className="bg-white border-b border-gray-200 px-4 py-3 grid grid-cols-[32px_1fr_auto] items-center">
        <button type="button" className="text-2xl text-gray-500" onClick={() => window.close()} aria-label="Close">×</button>
        <h1 className="text-center font-semibold">{title}</h1>
        <span className="text-sm text-gray-500">{step}</span>
      </header>
      <main className="max-w-md mx-auto px-4 py-4 pb-20">{children}</main>
      <p className="text-center text-xs text-gray-500 pb-6">
        Managed by LiftMate SA. <a className="underline" href="/terms">Learn more</a>
      </p>
    </div>
  );
}

function Field({ label, children, help }: { label: string; children: ReactNode; help?: string }) {
  return (
    <label className="block mt-4">
      <span className="block text-sm font-semibold mb-1.5">{label}</span>
      {children}
      {help ? <span className="block text-sm text-gray-500 mt-1.5 font-normal">{help}</span> : null}
    </label>
  );
}

const inputClass = 'w-full border border-gray-300 rounded-xl px-3 py-3 text-base bg-white';
const buttonClass = 'w-full mt-6 bg-emerald-600 text-white rounded-full py-3.5 font-bold';

function Done({ title, body }: { title: string; body: string }) {
  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-gray-700">{body}</p>
    </div>
  );
}

function useSession() {
  const [session, setSession] = useState<Awaited<ReturnType<typeof fetchSession>> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSession().then(setSession).catch((err: Error) => setError(err.message));
  }, []);

  return { session, error };
}

export function RiderDetailsPage() {
  const { session, error } = useSession();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await postForm('/api/wa/rider-details', data);
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save details');
    }
  };

  return (
    <Shell title="Your details" step="1 of 2">
      {error ? <p className="text-red-700">{error}</p> : null}
      {done ? <Done title="Details saved." body="Return to WhatsApp and reply HI to verify your ID." /> : null}
      {session && !done ? (
        <form onSubmit={onSubmit}>
          <Field label="WhatsApp number">
            <input className={inputClass} value={`+${session.phone}`} disabled />
          </Field>
          <p className="text-emerald-700 text-xs font-semibold mt-1">✓ From WhatsApp</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name"><input className={inputClass} name="first_name" required /></Field>
            <Field label="Surname"><input className={inputClass} name="surname" required /></Field>
          </div>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold mb-2">Gender</legend>
            <div className="flex flex-wrap gap-2">
              {[
                ['female', 'Female'],
                ['male', 'Male'],
                ['prefer_not_to_say', 'Prefer not to say'],
              ].map(([value, label]) => (
                <label key={value} className="bg-white border border-gray-300 rounded-full px-3 py-2 text-sm">
                  <input className="mr-2" type="radio" name="gender" value={value} required />
                  {label}
                </label>
              ))}
            </div>
            <p className="text-sm text-gray-500 mt-2">Only used so we show women-only trips to women riders.</p>
          </fieldset>
          <Field label="Emergency contact" help="We'll share your live trip details with them if you ask, or if something goes wrong.">
            <input className={inputClass} name="emergency_name" placeholder="e.g. Mom, Lindiwe" required />
          </Field>
          <Field label="Mobile number">
            <input className={inputClass} name="emergency_phone" placeholder="+27" required />
          </Field>
          <button className={buttonClass} type="submit">Continue</button>
          {formError ? <p className="text-red-700 mt-3">{formError}</p> : null}
        </form>
      ) : null}
    </Shell>
  );
}

export function VerifyIdPage({ role }: { role: 'rider' | 'driver' }) {
  const { session, error } = useSession();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');
  const driver = role === 'driver';

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await postForm('/api/wa/verify-id', { id_number: data.id_number, role });
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not verify');
    }
  };

  return (
    <Shell title={driver ? "Verify it's you" : 'Verify my ID'} step={driver ? '2 of 3' : '2 of 2'}>
      {error ? <p className="text-red-700">{error}</p> : null}
      {done ? <Done title="You're verified." body="Return to WhatsApp and reply HI to continue." /> : null}
      {session && !done ? (
        <form onSubmit={onSubmit}>
          {driver ? <p className="text-xs tracking-wide text-gray-500 font-semibold">DRIVER SIGN-UP · STEP 2 OF 3</p> : null}
          <Field label="SA ID number">
            <input className={inputClass} name="id_number" inputMode="numeric" maxLength={13} required />
          </Field>
          {driver ? (
            <div className="mt-4 h-56 rounded-2xl bg-gray-900 text-white flex items-center justify-center">
              <div className="w-36 h-44 border-2 border-white rounded-full flex items-end justify-center pb-4 text-xs text-center px-3">
                Fit your face in the oval · good light
              </div>
            </div>
          ) : null}
          <Field
            label="Selfie"
            help={driver
              ? "We compare your selfie with your Home Affairs photo and check it's a live person, not a photo. Photos are deleted after the check."
              : 'Take a selfie. No photos of photos. We only keep the result, not your photos.'}
          >
            <input className={inputClass} name="selfie" type="file" accept="image/*" capture="user" required />
          </Field>
          {driver ? (
            <Field label="Driver's licence">
              <input className={inputClass} name="licence" type="file" accept="image/*" capture="environment" required />
            </Field>
          ) : null}
          <button className={buttonClass} type="submit">{driver ? 'Take selfie' : 'Continue'}</button>
          {formError ? <p className="text-red-700 mt-3">{formError}</p> : null}
        </form>
      ) : null}
    </Shell>
  );
}

export function DriverCarPage() {
  const { session, error } = useSession();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');
  const [seats, setSeats] = useState(3);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await postForm('/api/wa/driver-car', { ...data, seats });
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save car');
    }
  };

  return (
    <Shell title="Your car" step="1 of 3">
      {error ? <p className="text-red-700">{error}</p> : null}
      {done ? <Done title="Car saved." body="Return to WhatsApp and reply HI to verify your ID, selfie and licence." /> : null}
      {session && !done ? (
        <form onSubmit={onSubmit}>
          <Field label="Make and model">
            <input className={inputClass} name="make_model" placeholder="Volkswagen Polo Vivo" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Year"><input className={inputClass} name="year" inputMode="numeric" required /></Field>
            <Field label="Colour"><input className={inputClass} name="colour" required /></Field>
          </div>
          <Field label="Registration number" help="Only shown to riders after they've paid.">
            <input className={inputClass} name="registration" placeholder="e.g. CA 123-456" required />
          </Field>
          <div className="mt-4">
            <p className="text-sm font-semibold">Seats you usually offer</p>
            <div className="mt-2 flex items-center justify-center gap-6">
              <button type="button" className="w-10 h-10 rounded-full border" onClick={() => setSeats((value) => Math.max(1, value - 1))}>−</button>
              <span className="text-2xl font-semibold">{seats}</span>
              <button type="button" className="w-10 h-10 rounded-full border" onClick={() => setSeats((value) => Math.min(8, value + 1))}>+</button>
            </div>
            <p className="text-sm text-gray-500 mt-2">You can change this per trip.</p>
          </div>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold mb-2">Boot space per rider</legend>
            <div className="flex flex-wrap gap-2">
              {[
                ['small', 'Small bag'],
                ['medium', 'Medium'],
                ['large', 'Large'],
              ].map(([value, label]) => (
                <label key={value} className="bg-white border border-gray-300 rounded-full px-3 py-2 text-sm">
                  <input className="mr-2" type="radio" name="boot_space" value={value} required defaultChecked={value === 'medium'} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Photo of your licence disc" help="We check that the disc matches your registration and hasn't expired.">
            <input className={inputClass} name="disc" type="file" accept="image/*" capture="environment" required />
          </Field>
          <button className={buttonClass} type="submit">Continue</button>
          {formError ? <p className="text-red-700 mt-3">{formError}</p> : null}
        </form>
      ) : null}
    </Shell>
  );
}

export function DriverPayoutPage() {
  const { session, error } = useSession();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await postForm('/api/wa/driver-payout', data);
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save payout details');
    }
  };

  return (
    <Shell title="Payout account" step="3 of 3">
      {error ? <p className="text-red-700">{error}</p> : null}
      {done ? <Done title="Payout account saved." body="Return to WhatsApp and reply HI. You are approved to drive." /> : null}
      {session && !done ? (
        <form onSubmit={onSubmit}>
          <p className="text-sm text-gray-600">You're paid each rider's fuel share as soon as they check in.</p>
          <Field label="Bank"><input className={inputClass} name="bank_name" required /></Field>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold mb-2">Account type</legend>
            <div className="flex flex-wrap gap-2">
              <label className="bg-white border border-gray-300 rounded-full px-3 py-2 text-sm">
                <input className="mr-2" type="radio" name="account_type" value="savings" required /> Savings
              </label>
              <label className="bg-white border border-gray-300 rounded-full px-3 py-2 text-sm">
                <input className="mr-2" type="radio" name="account_type" value="cheque" /> Cheque / current
              </label>
            </div>
          </fieldset>
          <Field label="Account number"><input className={inputClass} name="account_number" required /></Field>
          <button className={buttonClass} type="submit">Submit for review</button>
          {formError ? <p className="text-red-700 mt-3">{formError}</p> : null}
        </form>
      ) : null}
    </Shell>
  );
}

export function PostTripPage() {
  const { session, error } = useSession();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [seats, setSeats] = useState<number | null>(null);
  const seatCount = seats ?? session?.default_seats ?? 3;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    setSaving(true);
    setFormError('');
    try {
      await postForm('/api/wa/post-trip', { ...data, seats: seatCount });
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not post the trip');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Shell title="Post a trip" step="Driver">
      {error ? <p className="text-red-700">{error}</p> : null}
      {done ? <Done title="Your trip is live." body="Close this page. We've sent the details to you in WhatsApp." /> : null}
      {session && !done ? (
        <form onSubmit={onSubmit}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From"><input className={inputClass} name="pickup_location" placeholder="Cape Town" required /></Field>
            <Field label="To"><input className={inputClass} name="dropoff_location" placeholder="Johannesburg" required /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pickup spot"><input className={inputClass} name="pickup_area" placeholder="e.g. Bellville" /></Field>
            <Field label="Drop-off spot"><input className={inputClass} name="dropoff_area" placeholder="e.g. Sandton" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input className={inputClass} name="departure_date" type="date" min={session.today} required /></Field>
            <Field label="Time"><input className={inputClass} name="departure_time" type="time" required /></Field>
          </div>
          <div className="mt-4">
            <p className="text-sm font-semibold">Seats available</p>
            <div className="mt-2 flex items-center justify-center gap-6">
              <button type="button" className="w-10 h-10 rounded-full border" onClick={() => setSeats(Math.max(1, seatCount - 1))}>−</button>
              <span className="text-2xl font-semibold">{seatCount}</span>
              <button type="button" className="w-10 h-10 rounded-full border" onClick={() => setSeats(Math.min(8, seatCount + 1))}>+</button>
            </div>
          </div>
          <Field label="Fuel share per seat (R)" help="A fair split of petrol for the distance, not for profit.">
            <input className={inputClass} name="price_per_seat" type="number" inputMode="decimal" min={1} max={5000} placeholder="480" required />
          </Field>
          <Field label="Notes for riders">
            <textarea className={inputClass} name="comments" rows={3} maxLength={500} placeholder="e.g. One stop in Bloemfontein, no smoking" />
          </Field>
          <button className={buttonClass} type="submit" disabled={saving}>{saving ? 'Posting…' : 'Post trip'}</button>
          {formError ? <p className="text-red-700 mt-3">{formError}</p> : null}
        </form>
      ) : null}
    </Shell>
  );
}

export function WhatsAppFormRoute() {
  const path = window.location.pathname;
  if (path.startsWith('/wa/rider-details')) return <RiderDetailsPage />;
  if (path.startsWith('/wa/verify-id')) return <VerifyIdPage role="rider" />;
  if (path.startsWith('/wa/driver-car')) return <DriverCarPage />;
  if (path.startsWith('/wa/driver-verify')) return <VerifyIdPage role="driver" />;
  if (path.startsWith('/wa/driver-payout')) return <DriverPayoutPage />;
  if (path.startsWith('/wa/post-trip')) return <PostTripPage />;
  return null;
}
