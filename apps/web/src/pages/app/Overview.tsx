import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import WhatsAppConnect from '../../components/app/WhatsAppConnect.tsx';
import { Card, Spinner } from '../../components/ui.tsx';
import { appApi } from '../../lib/appApi.ts';
import { useMe } from '../../lib/useMe.ts';
import { PageTitle } from './AppLayout.tsx';

export default function Overview() {
  const { data: me } = useMe();
  const stats = useQuery({ queryKey: ['stats'], queryFn: appApi.stats, refetchInterval: 30_000 });
  const s = stats.data;
  const by = s?.leadsByStatus ?? {};
  const total = Object.values(by).reduce((a, b) => a + (b ?? 0), 0);

  const tiles = [
    { label: 'Leads (7 days)', value: s?.leadsLast7Days },
    { label: 'Total leads', value: total },
    { label: 'Qualifying now', value: by.qualifying ?? 0 },
    { label: 'Handed to agents', value: by.handed_off ?? 0 },
  ];

  return (
    <>
      <PageTitle
        title={`Welcome${me?.org ? `, ${me.org.name}` : ''}`}
        sub="Every lead answered, day and night."
      />
      {me?.org && me.org.waStatus !== 'connected' && (
        <Card className="mb-6">
          <h2 className="mb-4 font-semibold">Connect your WhatsApp number</h2>
          <WhatsAppConnect org={me.org} />
        </Card>
      )}
      {stats.isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((t) => (
            <Card key={t.label}>
              <p className="text-sm text-muted">{t.label}</p>
              <p className="mt-2 font-display text-3xl font-bold">{t.value ?? 0}</p>
            </Card>
          ))}
        </div>
      )}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card>
          <p className="font-semibold">{s?.activeAgents ?? 0} active agents</p>
          <Link to="/app/agents" className="mt-2 inline-block text-sm text-accent hover:underline">
            Manage agents
          </Link>
        </Card>
        <Card>
          <p className="font-semibold">{s?.activeListings ?? 0} active listings</p>
          <Link
            to="/app/listings"
            className="mt-2 inline-block text-sm text-accent hover:underline"
          >
            Manage listings
          </Link>
        </Card>
        <Card>
          <p className="font-semibold">Try your AI</p>
          <Link to="/app/test" className="mt-2 inline-block text-sm text-accent hover:underline">
            Open test chat
          </Link>
        </Card>
      </div>
    </>
  );
}
