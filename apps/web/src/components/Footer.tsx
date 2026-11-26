import { Link } from 'react-router';
import Logo from './Logo.tsx';

export default function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-light">
      <div className="container-x flex flex-col gap-8 py-12 md:flex-row md:items-center md:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-sm text-muted">
            ZeroMiss by viilasa · AI WhatsApp lead agent for Dubai real estate.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <li>
              <a href="/#how" className="hover:text-ink">
                How it works
              </a>
            </li>
            <li>
              <a href="/#features" className="hover:text-ink">
                Features
              </a>
            </li>
            <li>
              <a href="/#pricing" className="hover:text-ink">
                Pricing
              </a>
            </li>
            <li>
              <a href="/#faq" className="hover:text-ink">
                FAQ
              </a>
            </li>
            <li>
              <Link to="/signup" className="hover:text-ink">
                Free trial
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-ink">
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-ink">
                Terms
              </Link>
            </li>
            <li>
              <Link to="/data-deletion" className="hover:text-ink">
                Data deletion
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-ink/10">
        <p className="container-x py-6 text-xs text-muted">
          © {new Date().getFullYear()} viilasa. All rights reserved. WhatsApp is a trademark of Meta
          Platforms, Inc.
        </p>
      </div>
    </footer>
  );
}
