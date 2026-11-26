import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api.ts';
import { appApi } from '../../lib/appApi.ts';
import { ErrorBox, Field, Input, Spinner } from '../ui.tsx';

export default function AgentsManager() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['agents'], queryFn: appApi.agents });
  const [name, setName] = useState('');
  const [whatsappNumber, setNumber] = useState('');
  const [areas, setAreas] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['agents'] });

  const add = useMutation({
    mutationFn: () =>
      appApi.addAgent({
        name,
        whatsappNumber,
        areas: areas
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
      }),
    onSuccess: async () => {
      setName('');
      setNumber('');
      setAreas('');
      await refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: (a: { id: string; active: boolean }) =>
      appApi.updateAgent(a.id, { active: a.active }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: appApi.deleteAgent, onSuccess: refresh });
  const fields = (add.error instanceof ApiError ? add.error.fields : {}) as Record<
    string,
    string[]
  >;

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate();
  }

  return (
    <div className="space-y-6">
      {q.isLoading ? (
        <Spinner />
      ) : q.data?.agents.length ? (
        <ul className="divide-y divide-ink/10 rounded-2xl ring-1 ring-ink/10">
          {q.data.agents.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-muted">
                  {a.whatsappNumber}
                  {a.areas.length ? ` · ${a.areas.join(', ')}` : ' · all areas'}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={a.active}
                  onChange={(e) => toggle.mutate({ id: a.id, active: e.target.checked })}
                  className="h-4 w-4 accent-[#0e7a5c]"
                />
                Receives leads
              </label>
              <button
                type="button"
                className="text-sm text-red-600 hover:underline"
                onClick={() => confirm(`Remove ${a.name}?`) && remove.mutate(a.id)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-light p-4 text-sm text-muted">
          No agents yet. Add the people who should receive hot leads on WhatsApp.
        </p>
      )}

      <form
        onSubmit={submit}
        className="grid gap-4 rounded-2xl bg-light p-5 sm:grid-cols-[1fr_1fr_1.3fr_auto] sm:items-end"
      >
        <Field label="Agent name" htmlFor="ag-name" error={fields.name?.[0]}>
          <Input
            id="ag-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sara Khan"
          />
        </Field>
        <Field label="WhatsApp" htmlFor="ag-wa" error={fields.whatsappNumber?.[0]}>
          <Input
            id="ag-wa"
            type="tel"
            value={whatsappNumber}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="+971 50…"
          />
        </Field>
        <Field label="Areas (comma separated)" htmlFor="ag-areas">
          <Input
            id="ag-areas"
            value={areas}
            onChange={(e) => setAreas(e.target.value)}
            placeholder="Dubai Marina, JLT"
          />
        </Field>
        <button
          type="submit"
          className="btn-primary"
          disabled={add.isPending || !name || !whatsappNumber}
        >
          {add.isPending ? 'Adding…' : 'Add agent'}
        </button>
      </form>
      {add.isError && !Object.keys(fields).length && <ErrorBox>{add.error.message}</ErrorBox>}
    </div>
  );
}
