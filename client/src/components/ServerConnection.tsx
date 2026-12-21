import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  checkServerHealth,
  errorMessage,
  getApiBase,
  saveApiBase,
  validateApiBase,
} from '../api/client';
import { Field } from './forms/Field';
import { InlineError } from './ui/StateViews';
import { ServerIcon } from './ui/Icons';

interface ServerConnectionProps {
  /** True only when a server address is configured and its health check passed. */
  onReadyChange?: (ready: boolean) => void;
}

type Phase = 'checking' | 'editing' | 'ready';

/**
 * Mobile-only card that lets the Android/iOS app point at a CropCare API
 * (a LAN address during field use or a Cloud Run HTTPS URL). The address is
 * health-checked before it is saved so users never sign in against a typo.
 */
export function ServerConnection({ onReadyChange }: ServerConnectionProps) {
  const initialBase = getApiBase();
  const [phase, setPhase] = useState<Phase>(initialBase ? 'checking' : 'editing');
  const [connectedBase, setConnectedBase] = useState<string | null>(null);
  const [draft, setDraft] = useState(initialBase);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(Boolean(initialBase));
  const activeCheck = useRef(0);

  useEffect(() => {
    onReadyChange?.(phase === 'ready');
  }, [phase, onReadyChange]);

  const verifyBase = useCallback(async (base: string, mode: 'initial' | 'connect') => {
    const checkId = activeCheck.current + 1;
    activeCheck.current = checkId;
    setChecking(true);
    setError(null);
    try {
      await checkServerHealth(base);
      if (activeCheck.current !== checkId) return;
      setConnectedBase(base);
      setDraft(base);
      setPhase('ready');
    } catch (checkError) {
      if (activeCheck.current !== checkId) return;
      if (mode === 'connect') {
        setError(errorMessage(checkError));
      } else {
        // Stored address is stale (server off or network changed): let the user edit it.
        setError(errorMessage(checkError));
        setPhase('editing');
      }
    } finally {
      if (activeCheck.current === checkId) setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (initialBase) void verifyBase(initialBase, 'initial');
    // Only run on mount; later checks are triggered by the Connect button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking) return;
    let normalized: string;
    try {
      normalized = validateApiBase(draft);
    } catch (validationError) {
      setError(errorMessage(validationError));
      return;
    }

    const checkId = activeCheck.current + 1;
    activeCheck.current = checkId;
    setChecking(true);
    setError(null);
    try {
      await checkServerHealth(normalized);
      if (activeCheck.current !== checkId) return;
      // Save only after a successful probe; this also clears any old session.
      saveApiBase(normalized);
      setConnectedBase(normalized);
      setDraft(normalized);
      setPhase('ready');
    } catch (checkError) {
      if (activeCheck.current === checkId) setError(errorMessage(checkError));
    } finally {
      if (activeCheck.current === checkId) setChecking(false);
    }
  }

  function startEditing() {
    activeCheck.current += 1;
    setDraft(connectedBase ?? draft);
    setError(null);
    setChecking(false);
    setPhase('editing');
  }

  function cancelEditing() {
    if (!connectedBase) return;
    setDraft(connectedBase);
    setError(null);
    setPhase('ready');
  }

  if (phase === 'ready' && connectedBase) {
    return (
      <div className="server-card server-card-ready">
        <span className="server-dot" aria-hidden="true" />
        <div className="server-card-text">
          <strong>Server connected</strong>
          <span className="server-card-url">{connectedBase}</span>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={startEditing}>
          Change
        </button>
      </div>
    );
  }

  return (
    <section className="server-card" aria-label="Server connection">
      <div className="server-card-head">
        <ServerIcon size={18} />
        <div>
          <strong>Connect to your CropCare server</strong>
          <span>
            Enter the address of the API this app should use. It is checked before saving.
          </span>
        </div>
      </div>

      {phase === 'checking' && (
        <p className="server-card-status" role="status">
          Checking {initialBase}…
        </p>
      )}

      {phase === 'editing' && (
        <form onSubmit={handleConnect} className="server-card-form" noValidate>
          <Field
            label="Server address"
            htmlFor="server-address"
            hint="On the same Wi-Fi use http://<computer-ip>:8080; over the internet use your HTTPS Cloud Run URL."
            required
          >
            <input
              id="server-address"
              className="input"
              type="url"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="http://192.168.1.20:8080"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={checking}
              required
            />
          </Field>

          {error && <InlineError message={error} />}

          <div className="server-card-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={checking}>
              {checking ? 'Checking…' : 'Connect'}
            </button>
            {connectedBase && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={cancelEditing}
                disabled={checking}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
