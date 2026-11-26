import { SUPPORT_EMAIL } from '../../lib/config.ts';
import LegalLayout from './LegalLayout.tsx';

export default function DataDeletion() {
  return (
    <LegalLayout title="Data Deletion Instructions">
      <p>You can ask us to delete your data at any time.</p>

      <h2>If you are a brokerage (ZeroMiss customer)</h2>
      <p>
        Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from your account email with
        the subject “Delete my account”. We delete your account, agents, listings, leads and
        conversations within 30 days and confirm by email. Disconnecting your WhatsApp number from
        ZeroMiss stops all processing immediately.
      </p>

      <h2>If you messaged a brokerage on WhatsApp</h2>
      <p>
        Contact the brokerage you messaged and ask them to delete your data, or email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your WhatsApp number and the
        brokerage name. We delete your conversation and lead details within 30 days and confirm once
        done.
      </p>

      <h2>If you connected via Facebook / Meta</h2>
      <p>
        You can remove ZeroMiss from your Facebook Business Integrations at any time. Then email us
        as above to delete the data we stored about your WhatsApp Business account.
      </p>
    </LegalLayout>
  );
}
