import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { Badge, Card, Spinner, formatAedShort, timeAgo } from '../../components/ui.tsx';
import { appApi, type Lead } from '../../lib/appApi.ts';
import { PageTitle } from './AppLayout.tsx';

export default function Leads() {
  const { id } = useParams();
  const list = useQuery({ queryKey: ['leads'], queryFn: appApi.leads, refetchInterval: 10_000 });
  const leads = list.data?.leads ?? [];

  return (
    <>
      <PageTitle title="Leads" sub="Every WhatsApp conversation, qualified by your AI." />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit p-0">
          {list.isLoading ? (
            <div className="p-6">
              <Spinner />
            </div>
          ) : leads.length === 0 ? (
            <p className="p-6 text-sm text-muted">
              No leads yet. They appear here as soon as buyers message your WhatsApp number.
            </p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {leads.map((l) => (
                <li key={l.id}>
                  <Link
                    to={`/app/leads/${l.id}`}
                    className={`block px-4 py-3 hover:bg-light ${l.id === id ? 'bg-accent-soft/60' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-medium">{l.name ?? `+${l.waId}`}</p>
                      <Badge value={l.status} />
                    </div>
                    <p className="mt-1 truncate text-sm text-muted" dir="auto">
                      {l.lastMessage?.direction === 'out' ? 'AI: ' : ''}
                      {l.lastMessage?.body ?? ''}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{timeAgo(l.lastInboundAt)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {id ? (
          <LeadDetail id={id} />
        ) : (
          <Card className="hidden place-items-center text-sm text-muted lg:grid">
            Select a lead to read the conversation.
          </Card>
        )}
      </div>
    </>
  );
}

function Profile({ lead }: { lead: Lead }) {
  const rows: [string, string][] = [
    ['Intent', lead.intent ?? '—'],
    ['Areas', lead.areas.join(', ') || '—'],
    ['Beds', lead.beds == null ? '—' : lead.beds === 0 ? 'Studio' : String(lead.beds)],
    ['Budget', formatAedShort(lead.budgetAed)],
    ['Payment', lead.payment ?? '—'],
    ['Timeline', lead.timeline ?? '—'],
    ['Viewing', lead.wantsViewing ? 'Wants a viewing' : '—'],
    ['Source', lead.source ?? '—'],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-muted">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function LeadDetail({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ['lead', id],
    queryFn: () => appApi.lead(id),
    refetchInterval: 10_000,
  });
  if (q.isLoading)
    return (
      <Card>
        <Spinner />
      </Card>
    );
  if (!q.data) return <Card>Lead not found.</Card>;
  const { lead, messages } = q.data;
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{lead.name ?? `+${lead.waId}`}</h2>
          <a
            href={`https://wa.me/${lead.waId}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-accent hover:underline"
          >
            +{lead.waId} · open in WhatsApp
          </a>
        </div>
        <Badge value={lead.status} />
      </div>
      {lead.handoffSummary && (
        <p className="rounded-xl bg-ink p-3 text-sm text-light">
          <span className="text-amber">Handoff ({lead.handoffReason?.replace('_', ' ')}):</span>{' '}
          {lead.handoffSummary}
        </p>
      )}
      <Profile lead={lead} />
      <div className="max-h-[480px] space-y-2 overflow-y-auto rounded-2xl bg-wa-bg p-4 text-sm">
        {messages.map((m) => (
          <div
            key={m.id}
            dir="auto"
            className={`max-w-[80%] rounded-xl px-3 py-2 whitespace-pre-wrap shadow-sm ${
              m.direction === 'in' ? 'rounded-tl-sm bg-white' : 'ml-auto rounded-tr-sm bg-wa-out'
            }`}
          >
            {m.sender === 'agent' && (
              <span className="block text-xs font-semibold text-accent-dark">Agent</span>
            )}
            {m.body}
            <span className="mt-1 block text-right text-[10px] text-ink/40">
              {new Date(m.createdAt).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
