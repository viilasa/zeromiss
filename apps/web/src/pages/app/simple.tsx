import AgentsManager from '../../components/app/AgentsManager.tsx';
import ListingsManager from '../../components/app/ListingsManager.tsx';
import OrgForm from '../../components/app/OrgForm.tsx';
import TestChatPanel from '../../components/app/TestChatPanel.tsx';
import WhatsAppConnect from '../../components/app/WhatsAppConnect.tsx';
import { Card } from '../../components/ui.tsx';
import { useMe } from '../../lib/useMe.ts';
import { PageTitle } from './AppLayout.tsx';

export function TestChatPage() {
  return (
    <>
      <PageTitle
        title="Test chat"
        sub="Talk to your AI exactly like a buyer. Nothing is sent on WhatsApp and agents aren’t notified."
      />
      <TestChatPanel />
    </>
  );
}

export function AgentsPage() {
  return (
    <>
      <PageTitle
        title="Agents"
        sub="Hot leads go to the active agent covering the buyer’s area, with a one-line summary on WhatsApp."
      />
      <Card>
        <AgentsManager />
      </Card>
    </>
  );
}

export function ListingsPage() {
  return (
    <>
      <PageTitle
        title="Listings"
        sub="The AI only quotes facts from these listings and never makes up prices or availability."
      />
      <Card>
        <ListingsManager />
      </Card>
    </>
  );
}

export function SettingsPage() {
  const { data } = useMe();
  const org = data?.org;
  if (!org) return null;
  return (
    <>
      <PageTitle title="Settings" />
      <div className="space-y-6">
        <Card>
          <h2 className="mb-5 font-semibold">Brokerage & AI</h2>
          <OrgForm key={org.id} org={org} submitLabel="Save changes" />
        </Card>
        <Card>
          <h2 className="mb-5 font-semibold">WhatsApp</h2>
          <WhatsAppConnect org={org} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Plan & billing</h2>
          <p className="text-sm text-muted">
            Free trial
            {org.trialEndsAt ? ` until ${new Date(org.trialEndsAt).toLocaleDateString()}` : ''}.
            Paid plans (Starter $149, Growth $299 per agent/month) will be available here soon.
          </p>
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Account</h2>
          <p className="text-sm text-muted">Signed in as {data.user.email}</p>
        </Card>
      </div>
    </>
  );
}
