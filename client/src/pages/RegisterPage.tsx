import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { DISCLAIMER, USER_ROLE_CHOICES } from '@cropcare/shared';
import type { UserRole } from '@cropcare/shared';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';
import { registerFootnote, isNativeMobileApp } from '../lib/platform';
import { Field } from '../components/forms/Field';
import { ServerConnection } from '../components/ServerConnection';
import { InlineError } from '../components/ui/StateViews';
import { ArrowRightIcon, LeafIcon, ShieldIcon } from '../components/ui/Icons';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requiresServer = isNativeMobileApp();
  const [serverReady, setServerReady] = useState(() => !requiresServer);

  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (requiresServer && !serverReady) {
      setError('Connect to your CropCare server first.');
      return;
    }

    if (displayName.trim().length < 2) {
      setError('Enter your name (at least 2 characters).');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        role,
      });
      navigate('/dashboard', { replace: true });
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSubmitting(false);
    }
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
          <p className="eyebrow eyebrow-light">Start a field record</p>
          <h1>A second pair of eyes, with its reasoning shown.</h1>
          <p>
            Create an account to map your farms, track each crop and build a comparable record
            of what you observe — season after season.
          </p>
        </div>

        <ul className="auth-features">
          <li>
            <LeafIcon size={18} />
            <span>
              <strong>Your records, your account.</strong> Farms and observations are scoped to
              your user and never shared with other accounts.
            </span>
          </li>
          <li>
            <ShieldIcon size={18} />
            <span>
              <strong>Responsible by default.</strong> Scores are early warnings, guidance stays
              conservative, and urgency is never invented.
            </span>
          </li>
        </ul>

        <p className="auth-disclaimer">{DISCLAIMER}</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">Create your account</p>
          <h2>Set up your field log</h2>
          <p className="muted">
            You can add farms and crops straight after signing up.
          </p>

          {requiresServer && <ServerConnection onReadyChange={setServerReady} />}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <Field label="Your name" htmlFor="register-name" required>
              <input
                id="register-name"
                className="input"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
                maxLength={60}
                placeholder="e.g. Asha Menon"
                required
              />
            </Field>

            <Field label="Email" htmlFor="register-email" required>
              <input
                id="register-email"
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                placeholder="you@example.com"
                required
              />
            </Field>

            <Field
              label="Password"
              htmlFor="register-password"
              hint="At least 8 characters. Stored as a salted scrypt hash."
              required
            >
              <input
                id="register-password"
                className="input"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={72}
                placeholder="Choose a password"
                required
              />
            </Field>

            <Field label="How do you work with crops?" htmlFor="register-role">
              <select
                id="register-role"
                className="select"
                value={role}
                onChange={(event) => setRole(event.target.value as UserRole)}
              >
                {USER_ROLE_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </Field>

            {error && <InlineError message={error} />}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting || !serverReady}
            >
              {submitting ? 'Creating account…' : 'Create account'}
              {!submitting && <ArrowRightIcon size={17} />}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>

        <p className="auth-footnote">{registerFootnote()}</p>
      </main>
    </div>
  );
}
