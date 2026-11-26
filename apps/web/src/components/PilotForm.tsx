import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ApiError,
  submitPilotRequest,
  type FieldErrors,
  type PilotRequestPayload,
} from '../lib/api.ts';
import { AGENTS_RANGES, LEADS_RANGES } from '../lib/config.ts';
import Check from './Check.tsx';

const EMPTY: PilotRequestPayload = {
  name: '',
  brokerage: '',
  whatsapp: '',
  agentsRange: '',
  leadsRange: '',
  website: '',
};

const inputCls =
  'mt-1.5 block w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink placeholder:text-ink/40 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none aria-[invalid=true]:border-red-500';

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function PilotForm() {
  const [form, setForm] = useState<PilotRequestPayload>(EMPTY);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const mutation = useMutation({ mutationFn: submitPilotRequest });
  const serverErrors = mutation.error instanceof ApiError ? mutation.error.fields : {};
  const errorFor = (k: keyof PilotRequestPayload) => clientErrors[k]?.[0] ?? serverErrors[k]?.[0];

  const set = (k: keyof PilotRequestPayload) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setClientErrors((ce) => ({ ...ce, [k]: undefined }));
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (form.name.trim().length < 2) errs.name = ['Please enter your name'];
    if (form.brokerage.trim().length < 2) errs.brokerage = ['Please enter your brokerage'];
    if (form.whatsapp.replace(/\D/g, '').length < 8) errs.whatsapp = ['Enter your WhatsApp number'];
    if (!form.agentsRange) errs.agentsRange = ['Select how many agents'];
    if (!form.leadsRange) errs.leadsRange = ['Select monthly leads'];
    setClientErrors(errs);
    if (Object.keys(errs).length === 0) mutation.mutate(form);
  }

  const aria = (k: keyof PilotRequestPayload) => ({
    'aria-invalid': Boolean(errorFor(k)),
    'aria-describedby': errorFor(k) ? `${k}-error` : undefined,
  });

  return (
    <section
      id="pilot"
      aria-labelledby="pilot-title"
      className="bg-accent py-20 text-white sm:py-28"
    >
      <div className="container-x grid gap-12 lg:grid-cols-2 lg:items-start">
        <div className="lg:sticky lg:top-28">
          <p className="text-xs font-semibold tracking-[0.18em] text-amber uppercase">
            Done-for-you setup
          </p>
          <h2 id="pilot-title" className="section-title mt-3">
            Prefer we set it up for you?
          </h2>
          <p className="mt-5 text-lg text-white/80">
            Bigger team, or short on time? Leave your details and we&apos;ll WhatsApp you, connect
            your number, load your listings and get you live.
          </p>
          <ul className="mt-8 space-y-3">
            {[
              'We connect WhatsApp and import your listings',
              'Runs on your WhatsApp Business number',
              'Cancel anytime, no card required',
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="text-amber" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl bg-white p-6 text-ink shadow-2xl shadow-ink/30 sm:p-10">
          {mutation.isSuccess ? (
            <div className="py-10 text-center" role="status" aria-live="polite">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent-soft">
                <Check size="h-8 w-8" />
              </span>
              <h3 className="mt-6 text-2xl font-semibold">You&apos;re on the list!</h3>
              <p className="mt-3 text-muted">
                Thanks, {form.name.split(' ')[0]}. We&apos;ll message you on WhatsApp at{' '}
                <span className="font-medium text-ink">{form.whatsapp}</span> within one business
                day to set up {form.brokerage}.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <h3 className="text-xl font-semibold">Request done-for-you setup</h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="name" label="Your name" error={errorFor('name')}>
                  <input
                    id="name"
                    name="name"
                    autoComplete="name"
                    className={inputCls}
                    value={form.name}
                    onChange={set('name')}
                    {...aria('name')}
                  />
                </Field>
                <Field id="brokerage" label="Brokerage" error={errorFor('brokerage')}>
                  <input
                    id="brokerage"
                    name="brokerage"
                    autoComplete="organization"
                    className={inputCls}
                    value={form.brokerage}
                    onChange={set('brokerage')}
                    {...aria('brokerage')}
                  />
                </Field>
              </div>

              <Field id="whatsapp" label="WhatsApp number" error={errorFor('whatsapp')}>
                <input
                  id="whatsapp"
                  name="whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+971 50 123 4567"
                  className={inputCls}
                  value={form.whatsapp}
                  onChange={set('whatsapp')}
                  {...aria('whatsapp')}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="agentsRange" label="Number of agents" error={errorFor('agentsRange')}>
                  <select
                    id="agentsRange"
                    name="agentsRange"
                    className={inputCls}
                    value={form.agentsRange}
                    onChange={set('agentsRange')}
                    {...aria('agentsRange')}
                  >
                    <option value="" disabled>
                      Select…
                    </option>
                    {AGENTS_RANGES.map((r) => (
                      <option key={r} value={r}>
                        {r} agents
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="leadsRange" label="Leads per month" error={errorFor('leadsRange')}>
                  <select
                    id="leadsRange"
                    name="leadsRange"
                    className={inputCls}
                    value={form.leadsRange}
                    onChange={set('leadsRange')}
                    {...aria('leadsRange')}
                  >
                    <option value="" disabled>
                      Select…
                    </option>
                    {LEADS_RANGES.map((r) => (
                      <option key={r} value={r}>
                        {r} leads
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {/* Honeypot: hidden from humans and screen readers */}
              <div className="absolute -left-[9999px]" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  id="website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={set('website')}
                />
              </div>

              {mutation.isError && Object.keys(serverErrors).length === 0 && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {mutation.error.message}
                </p>
              )}

              <button
                type="submit"
                className="btn-primary w-full py-4 text-base"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? 'Sending…' : 'Request setup'}
              </button>
              <p className="text-center text-xs text-muted">
                We&apos;ll only use your number to set up your account. No spam.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
