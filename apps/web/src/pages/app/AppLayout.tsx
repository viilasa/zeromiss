import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import Logo from '../../components/Logo.tsx';
import { Badge } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth.tsx';
import { useMe } from '../../lib/useMe.ts';

const NAV = [
  { to: '/app', label: 'Overview', end: true },
  { to: '/app/leads', label: 'Leads' },
  { to: '/app/test', label: 'Test chat' },
  { to: '/app/agents', label: 'Agents' },
  { to: '/app/listings', label: 'Listings' },
  { to: '/app/settings', label: 'Settings' },
];

export default function AppLayout() {
  const { data } = useMe();
  const { signOut } = useAuth();
  const org = data?.org;
  const [now] = useState(() => Date.now());
  const trialDays = org?.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(org.trialEndsAt).getTime() - now) / 86_400_000))
    : null;

  return (
    <div className="min-h-screen bg-light lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-ink/10 bg-white lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <div className="flex h-16 items-center justify-between px-5">
          <Logo />
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-sm text-muted hover:text-ink lg:hidden"
          >
            Sign out
          </button>
        </div>
        <div className="px-5 pb-3">
          <p className="truncate text-sm font-semibold">{org?.name}</p>
          <div className="mt-1 flex items-center gap-2">
            <Badge value={org?.waStatus ?? 'not_connected'} />
            {trialDays !== null && (
              <span className="text-xs text-muted">Trial: {trialDays}d left</span>
            )}
          </div>
        </div>
        <nav
          aria-label="Dashboard"
          className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible"
        >
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2 text-sm whitespace-nowrap ${isActive ? 'bg-accent-soft font-semibold text-accent-dark' : 'text-muted hover:bg-light hover:text-ink'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute bottom-5 hidden px-5 lg:block">
          <p className="truncate text-xs text-muted">{data?.user.email}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-1 text-sm text-muted hover:text-ink"
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 p-5 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {sub && <p className="mt-1 text-muted">{sub}</p>}
    </div>
  );
}
