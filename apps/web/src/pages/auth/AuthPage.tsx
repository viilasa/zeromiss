import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '../../components/Logo.tsx';
import { ErrorBox, Field, Input } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth.tsx';
import { GOOGLE_ENABLED, supabase } from '../../lib/supabase.ts';

export default function AuthPage({ mode }: { mode: 'signup' | 'login' }) {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const signup = mode === 'signup';

  if (!loading && session) return <Navigate to="/app" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      if (signup) {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/onboarding` },
        });
        if (err) throw err;
        if (data.session) navigate('/onboarding');
        else setCheckEmail(true);
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        navigate('/app');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/app` },
    });
    if (err) setError(err.message);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-light px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mx-auto mb-8 flex w-fit" aria-label="ZeroMiss home">
          <Logo />
        </Link>
        <div className="rounded-3xl bg-white p-8 shadow-xl shadow-ink/5 ring-1 ring-ink/10">
          {checkEmail ? (
            <div className="text-center" role="status">
              <h1 className="text-2xl font-semibold">Check your email</h1>
              <p className="mt-3 text-muted">
                We sent a confirmation link to <span className="font-medium text-ink">{email}</span>
                . Click it to finish creating your account.
              </p>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-semibold">
                {signup ? 'Start your 14-day free trial' : 'Welcome back'}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {signup ? 'No card required. Set up in about 10 minutes.' : 'Log in to ZeroMiss.'}
              </p>

              {GOOGLE_ENABLED && (
                <>
                  <button type="button" onClick={google} className="btn-ghost mt-6 w-full">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"
                      />
                    </svg>
                    Continue with Google
                  </button>
                  <div className="my-6 flex items-center gap-3 text-xs text-muted">
                    <span className="h-px flex-1 bg-ink/10" /> or{' '}
                    <span className="h-px flex-1 bg-ink/10" />
                  </div>
                </>
              )}

              <form onSubmit={onSubmit} className={`space-y-4 ${GOOGLE_ENABLED ? '' : 'mt-6'}`}>
                <Field label="Work email" htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field
                  label="Password"
                  htmlFor="password"
                  hint={signup ? 'At least 8 characters' : undefined}
                >
                  <Input
                    id="password"
                    type="password"
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                {error && <ErrorBox>{error}</ErrorBox>}
                <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
                  {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
                </button>
              </form>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          {signup ? (
            <>
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-accent hover:underline">
                Log in
              </Link>
            </>
          ) : (
            <>
              New to ZeroMiss?{' '}
              <Link to="/signup" className="font-medium text-accent hover:underline">
                Start a free trial
              </Link>
            </>
          )}
        </p>
        {signup && (
          <p className="mt-3 text-center text-xs text-muted">
            By signing up you agree to our{' '}
            <Link to="/terms" className="underline">
              Terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        )}
      </div>
    </main>
  );
}
