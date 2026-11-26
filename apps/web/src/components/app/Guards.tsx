import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../lib/auth.tsx';
import { useMe } from '../../lib/useMe.ts';
import { ErrorBox, Spinner } from '../ui.tsx';

function FullPage({ children }: { children: ReactNode }) {
  return <div className="grid min-h-screen place-items-center bg-light p-6">{children}</div>;
}

/** Logged-in users only. `needs` decides where users without a finished setup go. */
export function RequireAuth({
  children,
  needs,
}: {
  children: ReactNode;
  needs: 'onboarding' | 'live';
}) {
  const { session, loading } = useAuth();
  const location = useLocation();
  const me = useMe();

  if (loading || (session && me.isLoading)) {
    return (
      <FullPage>
        <Spinner />
      </FullPage>
    );
  }
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.isError) {
    return (
      <FullPage>
        <ErrorBox>Could not load your account: {me.error.message}</ErrorBox>
      </FullPage>
    );
  }
  const live = Boolean(me.data?.org?.onboardingCompletedAt);
  if (needs === 'live' && !live) return <Navigate to="/onboarding" replace />;
  if (needs === 'onboarding' && live) return <Navigate to="/app" replace />;
  return <>{children}</>;
}
