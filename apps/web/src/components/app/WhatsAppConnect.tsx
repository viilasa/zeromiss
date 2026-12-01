import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api.ts';
import { appApi, type Org } from '../../lib/appApi.ts';
import {
  EmbeddedSignupCancelled,
  embeddedSignupAvailability,
  launchEmbeddedSignup,
} from '../../lib/facebook.ts';
import { Badge, ErrorBox, Field, Input } from '../ui.tsx';

function FacebookConnect() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const availability = embeddedSignupAvailability();

  const connect = useMutation({
    mutationFn: async () => {
      setNotice(null);
      const result = await launchEmbeddedSignup();
      return appApi.connectWhatsapp(result);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
    onError: (err) => {
      if (err instanceof EmbeddedSignupCancelled)
        setNotice('Setup was closed. You can try again any time.');
    },
  });

  if (availability === 'not_configured') return null;

  return (
    <div className="rounded-2xl bg-light p-5">
      <p className="font-semibold">Connect in about 2 minutes</p>
      <p className="mt-1 text-sm text-muted">
        Log in with Facebook, then choose or add the WhatsApp number your leads message. Uses Meta’s
        official WhatsApp Cloud API; you’ll verify the number by SMS or call.
      </p>
      <div role="note" className="mt-3 rounded-xl border border-amber/40 bg-amber/15 p-3 text-sm">
        <p className="font-semibold">Use a new number</p>
        <p className="mt-1">
          Numbers that are active on the WhatsApp or WhatsApp Business app can’t be connected yet.
          Use a number that has never been on WhatsApp (a new SIM or second line is easiest), or
          delete the WhatsApp account on that number first (Settings → Account → Delete my
          account). Deleting erases that number’s WhatsApp chats.
        </p>
      </div>
      <button
        type="button"
        onClick={() => connect.mutate()}
        disabled={connect.isPending || availability !== 'ready'}
        className="btn mt-4 bg-[#1877F2] text-white hover:bg-[#166fe0]"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z" />
        </svg>
        {connect.isPending ? 'Connecting…' : 'Continue with Facebook'}
      </button>
      {availability === 'needs_https' && (
        <p className="mt-2 text-xs text-muted">
          Available on the live site (HTTPS). Use the option below meanwhile.
        </p>
      )}
      {notice && <p className="mt-3 text-sm text-muted">{notice}</p>}
      {connect.isError && !(connect.error instanceof EmbeddedSignupCancelled) && (
        <div className="mt-3">
          <ErrorBox>{connect.error.message}</ErrorBox>
        </div>
      )}
    </div>
  );
}

function ManualRequest({ org }: { org: Org }) {
  const qc = useQueryClient();
  const [number, setNumber] = useState(org.waRequestedNumber ?? '');
  const m = useMutation({
    mutationFn: () => appApi.requestWhatsapp(number),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
  const fields = (m.error instanceof ApiError ? m.error.fields : {}) as Record<string, string[]>;

  function submit(e: FormEvent) {
    e.preventDefault();
    m.mutate();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Or let our team connect it for you</p>
      {org.waStatus === 'requested' && (
        <div className="flex items-start gap-3 rounded-2xl bg-amber/15 p-4">
          <Badge value="requested" />
          <p className="text-sm">
            We’re connecting <span className="font-semibold">{org.waRequestedNumber}</span> and will
            message you on WhatsApp within 24 hours. You can keep setting up meanwhile.
          </p>
        </div>
      )}
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="WhatsApp number for leads" htmlFor="wa-number" error={fields.number?.[0]}>
            <Input
              id="wa-number"
              type="tel"
              placeholder="+971 50 123 4567"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </Field>
        </div>
        <button type="submit" className="btn-ghost" disabled={m.isPending || !number}>
          {m.isPending
            ? 'Sending…'
            : org.waStatus === 'requested'
              ? 'Update number'
              : 'Request setup'}
        </button>
      </form>
      {m.isError && !Object.keys(fields).length && <ErrorBox>{m.error.message}</ErrorBox>}
    </div>
  );
}

export default function WhatsAppConnect({ org }: { org: Org }) {
  if (org.waStatus === 'connected') {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-accent-soft p-5">
        <Badge value="connected" />
        <p className="text-sm">
          WhatsApp is live on{' '}
          <span className="font-semibold">{org.waDisplayPhone ?? 'your number'}</span>. Every lead
          gets answered automatically.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <FacebookConnect />
      <ManualRequest org={org} />
    </div>
  );
}
