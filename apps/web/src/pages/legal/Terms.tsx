import { COMPANY, SUPPORT_EMAIL } from '../../lib/config.ts';
import LegalLayout from './LegalLayout.tsx';

export default function Terms() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        These terms govern your use of ZeroMiss, operated by {COMPANY}. By creating an account you
        agree to them on behalf of your brokerage.
      </p>

      <h2>The service</h2>
      <p>
        ZeroMiss provides an AI assistant that responds to WhatsApp messages sent to your connected
        number, qualifies leads, answers questions using the listings you provide, and notifies your
        agents. AI replies can contain mistakes; you remain responsible for the information you
        provide and for your agents’ follow-up.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Provide accurate listing information and keep it up to date.</li>
        <li>
          Have a lawful basis to message the people who contact your number, and follow WhatsApp’s
          Business and Commerce policies.
        </li>
        <li>Comply with applicable real estate advertising and data protection rules.</li>
        <li>Keep your account credentials secure.</li>
      </ul>

      <h2>Trial, plans and billing</h2>
      <p>
        New accounts get a 14-day free trial. After the trial, continued use requires a paid plan
        billed per agent per month through our payment provider. Prices are shown on our website and
        may change with notice. WhatsApp conversation fees charged by Meta, if any, are billed
        according to your WhatsApp Business account setup.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don’t use ZeroMiss to send spam, misleading or unlawful content, or to process data you’re
        not allowed to process. We may suspend accounts that violate these terms or WhatsApp
        policies.
      </p>

      <h2>Data</h2>
      <p>
        You own your data. We process it as described in our <a href="/privacy">Privacy Policy</a>.
        You can export or delete your data at any time by contacting us.
      </p>

      <h2>Availability and liability</h2>
      <p>
        We work to keep ZeroMiss available but don’t guarantee uninterrupted service. To the extent
        permitted by law, our total liability is limited to the amount you paid us in the 3 months
        before the claim, and we are not liable for lost profits or indirect damages.
      </p>

      <h2>Termination</h2>
      <p>
        You can cancel at any time. We may end the service with notice. On termination we delete
        your data as described in the Privacy Policy.
      </p>

      <h2>Contact</h2>
      <p>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>
    </LegalLayout>
  );
}
