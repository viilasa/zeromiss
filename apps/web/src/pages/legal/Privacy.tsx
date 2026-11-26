import { COMPANY, SUPPORT_EMAIL } from '../../lib/config.ts';
import LegalLayout from './LegalLayout.tsx';

export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        ZeroMiss (“ZeroMiss”, “we”, “us”) is operated by {COMPANY}. ZeroMiss is an AI assistant that
        answers WhatsApp enquiries on behalf of real estate brokerages (“Customers”). This policy
        explains what data we process and why.
      </p>

      <h2>Who is responsible</h2>
      <p>
        For the data of people who message a Customer’s WhatsApp number (“Leads”), the Customer is
        the controller and ZeroMiss processes that data on the Customer’s behalf. For Customer
        account data (e.g. your login email), ZeroMiss is the controller.
      </p>

      <h2>Data we process</h2>
      <ul>
        <li>Account data: name, email address, brokerage name and settings.</li>
        <li>
          Agent data provided by Customers: agent names, WhatsApp numbers, areas and availability.
        </li>
        <li>Listing data provided by Customers.</li>
        <li>
          Lead data: WhatsApp phone number and profile name, message content, and details shared in
          the conversation such as property preferences, budget, payment method and timeline.
        </li>
        <li>Technical data: logs needed to operate and secure the service.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>
          To reply to Leads on WhatsApp, qualify their requirements and hand them to the Customer’s
          agents.
        </li>
        <li>To show Customers their conversations and leads in the dashboard.</li>
        <li>To operate, secure, support and bill for the service.</li>
      </ul>
      <p>
        We do not sell personal data, and we do not use Lead or Customer data to train AI models.
      </p>

      <h2>Service providers</h2>
      <p>We use these providers to run ZeroMiss, under agreements that protect your data:</p>
      <ul>
        <li>Meta Platforms (WhatsApp Business Platform): message delivery.</li>
        <li>Anthropic (Claude API): generating replies.</li>
        <li>Supabase: database and authentication.</li>
        <li>Vercel and Railway: hosting.</li>
        <li>Dodo Payments: subscription billing.</li>
      </ul>

      <h2>Retention</h2>
      <p>
        We keep Customer and Lead data for as long as the Customer’s account is active, and delete
        it within 30 days after the account is closed or upon a valid deletion request, unless we
        must keep it longer by law.
      </p>

      <h2>Security</h2>
      <p>
        Data is encrypted in transit. WhatsApp access tokens are encrypted at rest, and access to
        production systems is restricted.
      </p>

      <h2>Your rights</h2>
      <p>
        You can request access to, correction of, or deletion of your personal data. Leads should
        contact the brokerage they messaged; we will assist the brokerage. See our{' '}
        <a href="/data-deletion">data deletion instructions</a>.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}
