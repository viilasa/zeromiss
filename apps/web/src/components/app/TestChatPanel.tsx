import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { appApi } from '../../lib/appApi.ts';
import { Badge, ErrorBox } from '../ui.tsx';

const SUGGESTIONS = [
  'Hi, looking for a 2 bed in Dubai Marina',
  'Mortgage, pre-approved 2.5M. Moving next month. Can I see it Saturday?',
  'Can I talk to a real person?',
  'مرحبا، أبحث عن شقة للإيجار',
];

export default function TestChatPanel() {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const q = useQuery({
    queryKey: ['test-chat'],
    queryFn: appApi.testChat,
    refetchInterval: (query) => {
      const msgs = query.state.data?.messages ?? [];
      const waiting = msgs.length > 0 && msgs[msgs.length - 1]?.direction === 'in';
      return waiting && query.state.data?.lead?.status !== 'handed_off' ? 1200 : false;
    },
  });
  const send = useMutation({
    mutationFn: appApi.sendTestMessage,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['test-chat'] }),
  });
  const reset = useMutation({
    mutationFn: appApi.resetTestChat,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['test-chat'] }),
  });

  const msgs = q.data?.messages ?? [];
  const lead = q.data?.lead;
  const waiting =
    msgs.length > 0 && msgs[msgs.length - 1]?.direction === 'in' && lead?.status !== 'handed_off';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [msgs.length, waiting]);

  function submit(e: FormEvent, value = text) {
    e.preventDefault();
    if (!value.trim()) return;
    send.mutate(value.trim());
    setText('');
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="flex h-[520px] flex-col overflow-hidden rounded-3xl bg-wa-bg ring-1 ring-ink/10">
        <div className="flex items-center justify-between bg-accent-dark px-4 py-3 text-white">
          <p className="text-sm font-semibold">Test chat (nothing is sent on WhatsApp)</p>
          <button
            type="button"
            className="text-xs text-white/80 hover:text-white"
            onClick={() => reset.mutate()}
          >
            Start over
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4 text-sm" aria-live="polite">
          {msgs.length === 0 && (
            <p className="mx-auto mt-10 max-w-xs text-center text-muted">
              Message your AI like a buyer would. Try one of the examples on the right.
            </p>
          )}
          {msgs.map((m) => (
            <div
              key={m.id}
              dir="auto"
              className={`max-w-[80%] rounded-xl px-3 py-2 whitespace-pre-wrap shadow-sm ${
                m.direction === 'in' ? 'ml-auto rounded-tr-sm bg-wa-out' : 'rounded-tl-sm bg-white'
              }`}
            >
              {m.body}
            </div>
          ))}
          {waiting && (
            <div className="w-fit rounded-xl rounded-tl-sm bg-white px-3 py-2 text-muted shadow-sm">
              typing…
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form onSubmit={submit} className="flex gap-2 border-t border-ink/10 bg-white p-3">
          <input
            aria-label="Message"
            dir="auto"
            className="flex-1 rounded-full border border-ink/15 px-4 py-2 text-sm focus:border-accent focus:outline-none"
            placeholder="Type a message…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            className="btn-primary px-5 py-2"
            disabled={send.isPending || !text.trim()}
          >
            Send
          </button>
        </form>
      </div>

      <aside className="space-y-4">
        <div>
          <p className="text-sm font-semibold">Try these</p>
          <div className="mt-2 flex flex-col gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                dir="auto"
                className="rounded-xl bg-light px-3 py-2 text-left text-sm hover:bg-accent-soft"
                onClick={(e) => submit(e, s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        {lead && (
          <div className="rounded-2xl bg-light p-4 text-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold">What the AI captured</p>
              <Badge value={lead.status} />
            </div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-muted">Intent</dt>
              <dd>{lead.intent ?? '—'}</dd>
              <dt className="text-muted">Areas</dt>
              <dd>{lead.areas.join(', ') || '—'}</dd>
              <dt className="text-muted">Beds</dt>
              <dd>{lead.beds ?? '—'}</dd>
              <dt className="text-muted">Budget</dt>
              <dd>{lead.budgetAed?.toLocaleString('en-US') ?? '—'}</dd>
              <dt className="text-muted">Payment</dt>
              <dd>{lead.payment ?? '—'}</dd>
              <dt className="text-muted">Timeline</dt>
              <dd>{lead.timeline ?? '—'}</dd>
              <dt className="text-muted">Viewing</dt>
              <dd>{lead.wantsViewing ? 'yes' : '—'}</dd>
            </dl>
            {lead.handoffSummary && (
              <p className="mt-3 rounded-xl bg-ink p-3 text-light">
                <span className="text-amber">Handed to agent:</span> {lead.handoffSummary}
              </p>
            )}
          </div>
        )}
        {(send.isError || q.isError) && <ErrorBox>{(send.error ?? q.error)?.message}</ErrorBox>}
      </aside>
    </div>
  );
}
