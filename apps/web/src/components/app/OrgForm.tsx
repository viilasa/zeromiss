import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api.ts';
import { appApi, type Org } from '../../lib/appApi.ts';
import { ErrorBox, Field, Input, Select } from '../ui.tsx';

const TONES = ['friendly, professional, concise', 'warm and casual', 'formal and premium'];

export default function OrgForm({
  org,
  onSaved,
  submitLabel,
}: {
  org: Org | null;
  onSaved?: () => void;
  submitLabel: string;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(org?.name ?? '');
  const [defaultLanguage, setLang] = useState<'en' | 'ar'>(org?.defaultLanguage ?? 'en');
  const [aiTone, setTone] = useState(org?.aiTone ?? TONES[0] ?? '');

  const m = useMutation({
    mutationFn: () => {
      const body = { name, defaultLanguage, aiTone, timezone: org?.timezone ?? 'Asia/Dubai' };
      return org ? appApi.updateOrg(body) : appApi.createOrg(body);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['me'] });
      onSaved?.();
    },
  });
  const fields = m.error instanceof ApiError ? m.error.fields : {};

  function submit(e: FormEvent) {
    e.preventDefault();
    m.mutate();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field
        label="Brokerage name"
        htmlFor="org-name"
        error={(fields as Record<string, string[]>).name?.[0]}
      >
        <Input
          id="org-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Marina Homes Real Estate"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Main language of your leads"
          htmlFor="org-lang"
          hint="The AI always replies in the buyer’s language"
        >
          <Select
            id="org-lang"
            value={defaultLanguage}
            onChange={(e) => setLang(e.target.value as 'en' | 'ar')}
          >
            <option value="en">English</option>
            <option value="ar">Arabic</option>
          </Select>
        </Field>
        <Field label="Tone of voice" htmlFor="org-tone">
          <Select id="org-tone" value={aiTone} onChange={(e) => setTone(e.target.value)}>
            {[...new Set([aiTone, ...TONES])].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {m.isError && Object.keys(fields).length === 0 && <ErrorBox>{m.error.message}</ErrorBox>}
      <button type="submit" className="btn-primary" disabled={m.isPending}>
        {m.isPending ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
