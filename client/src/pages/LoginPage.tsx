import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { DISCLAIMER } from '@cropcare/shared';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';
import { loginFootnote, isNativeMobileApp } from '../lib/platform';
import { Field } from '../components/forms/Field';
import { ServerConnection } from '../components/ServerConnection';
import { InlineError } from '../components/ui/StateViews';
import { ArrowRightIcon, ChartIcon, LeafIcon, ShieldIcon } from '../components/ui/Icons';

const DEMO_EMAIL = 'demo@cropcare.local';
const DEMO_PASSWORD = 'demo12345';

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requiresServer = isNativeMobileApp();
  const [serverReady, setServerReady] = useState(() => !requiresServer);

  if (user) return <Navigate to="/dashboard" replace />;

  const destination =
    (location.state as LocationState | null)?.from?.pathname ?? '/dashboard';

  async function signIn(input: { email: string; password: string }) {
    if (requiresServer && !serverReady) {
      setError('Connect to your CropCare server first.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(input);
      navigate(destination, { replace: true });
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void signIn({ email: email.trim(), password });
  }

  function handleDemo() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    void signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Link to="/" className="brand brand-light" aria-label="CropCare Insight">
          <span className="brand-mark">
            <LeafIcon size={21} />
          </span>
          <span className="brand-text">
            <strong>CropCare</strong>
            <span>Insight</span>
          </span>
        </Link>

        <div className="auth-pitch">
          <p className="eyebrow eyebrow-light">For small and marginal farms</p>
          <h1>Notice the warning before the harvest pays for it.</h1>
          <p>
            Turn what you see in the field into a transparent early-warning score — with the
            evidence, the uncertainty and the next cautious step shown together.
          </p>
        </div>

        <ul className="auth-features">
          <li>
            <ChartIcon size={18} />
            <span>
              <strong>Explainable by design.</strong> Every point of risk traces back to a rule
              you can read.
            </span>
          </li>
          <li>
            <ShieldIcon size={18} />
            <span>
              <strong>No black box, no fake certainty.</strong> Missing context lowers confidence
              instead of being guessed.
            </span>
          </li>
          <li>
            <LeafIcon size={18} />
            <span>
              <strong>Built for the field.</strong> Works on a phone, keeps a history and never
              calls itself a diagnosis.
            </span>
          </li>
        </ul>

        <p className="auth-disclaimer">{DISCLAIMER}</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">Welcome back</p>
          <h2>Sign in to your field log</h2>
          <p className="muted">
            Your farms, crops and observation history stay tied to this account.
          </p>

          {requiresServer && <ServerConnection onReadyChange={setServerReady} />}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <Field label="Email" htmlFor="login-email" required>
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </Field>

            <Field label="Password" htmlFor="login-password" required>
              <input
                id="login-password"
                className="input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                required
              />
            </Field>

            {error && <InlineError message={error} />}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting || !serverReady}
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <ArrowRightIcon size={17} />}
            </button>
          </form>

          <div className="demo-note">
            <div>
              <strong>Just exploring?</strong>
              <span>
                Use the seeded demo farm with a month of observation history.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDemo}
              disabled={submitting || !serverReady}
            >
              Open demo account
            </button>
            <p className="demo-credentials">
              {DEMO_EMAIL} · {DEMO_PASSWORD}
            </p>
          </div>

          <p className="auth-switch">
            New to CropCare? <Link to="/register">Create an account</Link>
          </p>
        </div>

        <p className="auth-footnote">{loginFootnote()}</p>
      </main>
    </div>
  );
}
