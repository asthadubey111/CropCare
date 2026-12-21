import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { isNativeMobileApp } from '../lib/platform';

// Top-level destinations where pressing Back should leave the app instead of
// bouncing between the dashboard and a sign-in redirect.
const EXIT_PATHS = new Set(['/', '/login', '/register', '/dashboard']);

/**
 * Android hardware/gesture Back handling: step back through in-app history on
 * detail pages, and exit from top-level screens. No-op on web and desktop.
 */
export function NativeBackHandler() {
  const location = useLocation();
  const navigate = useNavigate();
  const locationRef = useRef(location);
  locationRef.current = location;

  useEffect(() => {
    if (!isNativeMobileApp()) return undefined;

    let disposed = false;
    let handle: PluginListenerHandle | null = null;

    void CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      const current = locationRef.current;
      if (EXIT_PATHS.has(current.pathname)) {
        void CapacitorApp.exitApp();
        return;
      }
      const historyIndex =
        typeof window.history.state === 'object' && window.history.state !== null
          ? (window.history.state as { idx?: number }).idx
          : undefined;
      if (canGoBack && typeof historyIndex === 'number' && historyIndex > 0) {
        navigate(-1);
      } else {
        navigate('/dashboard', { replace: true });
      }
    }).then((added) => {
      if (disposed) void added.remove();
      else handle = added;
    });

    return () => {
      disposed = true;
      if (handle) void handle.remove();
    };
  }, [navigate]);

  return null;
}
