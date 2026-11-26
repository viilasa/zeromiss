import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import AgentsManager from '../../components/app/AgentsManager.tsx';
import ListingsManager from '../../components/app/ListingsManager.tsx';
import OrgForm from '../../components/app/OrgForm.tsx';
import TestChatPanel from '../../components/app/TestChatPanel.tsx';
import WhatsAppConnect from '../../components/app/WhatsAppConnect.tsx';
import Logo from '../../components/Logo.tsx';
import { ErrorBox, Spinner } from '../../components/ui.tsx';
import { appApi } from '../../lib/appApi.ts';
import { useAuth } from '../../lib/auth.tsx';
import { useMe } from '../../lib/useMe.ts';

const STEPS = [
  { key: 'brokerage', title: 'Your brokerage', blurb: 'How your AI introduces itself.' },
  { key: 'whatsapp', title: 'Connect WhatsApp', blurb: 'The number your leads message.' },
  { key: 'agents', title: 'Add agents', blurb: 'Who receives hot leads.' },
  { key: 'listings', title: 'Add listings', blurb: 'What the AI can recommend.' },
  { key: 'test', title: 'Test your AI', blurb: 'Chat with it like a buyer.' },
  { key: 'live', title: 'Go live', blurb: 'Start answering every lead.' },
] as const;

export default function Onboarding() {
  const me = useMe();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const org = me.data?.org ?? null;
  const agents = useQuery({ queryKey: ['agents'], queryFn: appApi.agents, enabled: Boolean(org) });
  const listings = useQuery({
    queryKey: ['listings'],
    queryFn: appApi.listings,
    enabled: Boolean(org),
  });
  const [chosen, setStep] = useState<number | null>(null);

  // Resume at the first unfinished step (until the user picks a step themselves).
  let resume: number | null = null;
  if (!me.isLoading) {
    if (!org) resume = 0;
    else if (!agents.isLoading && !listings.isLoading) {
      if (org.waStatus === 'not_connected') resume = 1;
      else if (!agents.data?.agents.length) resume = 2;
      else if (!listings.data?.listings.length) resume = 3;
      else resume = 4;
    }
  }
  const step = chosen ?? resume;

  const goLive = useMutation({
    mutationFn: appApi.goLive,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['me'] });
      navigate('/app');
    },
  });

  const current = step ?? 0;
  const s = STEPS[current] ?? STEPS[0];
  const next = () => setStep(Math.min(current + 1, STEPS.length - 1));
  const hasAgents = Boolean(agents.data?.agents.length);

  return (
    <div className="min-h-screen bg-light">
      <header className="border-b border-ink/10 bg-white">
        <div className="container-x flex h-16 items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-sm text-muted hover:text-ink"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="container-x grid gap-8 py-10 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Setup steps">
          <ol className="space-y-1">
            {STEPS.map((st, i) => {
              const locked = !org && i > 0;
              return (
                <li key={st.key}>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => setStep(i)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      i === current
                        ? 'bg-white font-semibold shadow-sm ring-1 ring-ink/10'
                        : 'text-muted hover:bg-white/60'
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                        i < current
                          ? 'bg-accent text-white'
                          : i === current
                            ? 'bg-ink text-white'
                            : 'bg-ink/10'
                      }`}
                    >
                      {i < current ? '✓' : i + 1}
                    </span>
                    {st.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ink/10 sm:p-8">
          {step === null ? (
            <Spinner />
          ) : (
            <>
              <p className="eyebrow">
                Step {current + 1} of {STEPS.length}
              </p>
              <h1 className="mt-2 text-2xl font-semibold">{s.title}</h1>
              <p className="mt-1 text-muted">{s.blurb}</p>
              <div className="mt-8">
                {s.key === 'brokerage' && (
                  <OrgForm
                    org={org}
                    onSaved={next}
                    submitLabel={org ? 'Save and continue' : 'Create my brokerage'}
                  />
                )}
                {s.key === 'whatsapp' && org && (
                  <>
                    <WhatsAppConnect org={org} />
                    <StepNav
                      onNext={next}
                      nextLabel={org.waStatus === 'not_connected' ? 'Skip for now' : 'Continue'}
                    />
                  </>
                )}
                {s.key === 'agents' && (
                  <>
                    <AgentsManager />
                    <StepNav
                      onNext={next}
                      disabled={!hasAgents}
                      hint={hasAgents ? undefined : 'Add at least one agent to continue.'}
                    />
                  </>
                )}
                {s.key === 'listings' && (
                  <>
                    <ListingsManager />
                    <StepNav
                      onNext={next}
                      nextLabel={listings.data?.listings.length ? 'Continue' : 'Skip for now'}
                    />
                  </>
                )}
                {s.key === 'test' && (
                  <>
                    <TestChatPanel />
                    <StepNav onNext={next} />
                  </>
                )}
                {s.key === 'live' && org && (
                  <div className="space-y-5">
                    <ul className="space-y-2 text-sm">
                      <Check ok>Brokerage: {org.name}</Check>
                      <Check ok={org.waStatus === 'connected'}>
                        WhatsApp:{' '}
                        {org.waStatus === 'connected'
                          ? `live on ${org.waDisplayPhone ?? 'your number'}`
                          : org.waStatus === 'requested'
                            ? 'connection in progress (we’ll message you)'
                            : 'not connected yet'}
                      </Check>
                      <Check ok={hasAgents}>{agents.data?.agents.length ?? 0} agents</Check>
                      <Check ok={Boolean(listings.data?.listings.length)}>
                        {listings.data?.listings.length ?? 0} listings
                      </Check>
                    </ul>
                    <p className="text-sm text-muted">
                      Your 14-day free trial
                      {org.trialEndsAt
                        ? ` runs until ${new Date(org.trialEndsAt).toLocaleDateString()}`
                        : ' has started'}
                      .
                      {org.waStatus !== 'connected' &&
                        ' Leads start flowing in as soon as your WhatsApp number is connected.'}
                    </p>
                    {goLive.isError && <ErrorBox>{goLive.error.message}</ErrorBox>}
                    <button
                      type="button"
                      className="btn-primary px-8 py-3.5"
                      disabled={goLive.isPending || !hasAgents}
                      onClick={() => goLive.mutate()}
                    >
                      {goLive.isPending ? 'Finishing…' : 'Open my dashboard'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function StepNav({
  onNext,
  nextLabel = 'Continue',
  disabled,
  hint,
}: {
  onNext: () => void;
  nextLabel?: string;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div className="mt-8 flex items-center justify-end gap-4 border-t border-ink/10 pt-6">
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <button type="button" className="btn-primary" disabled={disabled} onClick={onNext}>
        {nextLabel}
      </button>
    </div>
  );
}

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={`grid h-5 w-5 place-items-center rounded-full text-xs ${ok ? 'bg-accent text-white' : 'bg-amber/40'}`}
      >
        {ok ? '✓' : '!'}
      </span>
      {children}
    </li>
  );
}
