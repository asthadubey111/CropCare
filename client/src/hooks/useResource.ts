import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/client';

interface ResourceState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

export interface Resource<T> extends ResourceState<T> {
  reload: () => void;
  setData: (updater: T | ((current: T | null) => T | null)) => void;
}

/**
 * Small data-loading helper: runs `loader` when the given values change and
 * exposes loading, error and reload state without adding a data-fetching
 * dependency to the project.
 */
export function useResource<T>(loader: () => Promise<T>, deps: readonly unknown[]): Resource<T> {
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    error: null,
    loading: true,
  });
  const [version, setVersion] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let active = true;
    setState((previous) => ({ data: previous.data, error: null, loading: true }));

    loaderRef
      .current()
      .then((data) => {
        if (active) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (active) setState({ data: null, error: errorMessage(error), loading: false });
      });

    return () => {
      active = false;
    };
    // The caller owns the dependency list; spreading it here keeps the hook
    // generic without needing an extra lint plugin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const setData = useCallback(
    (updater: T | ((current: T | null) => T | null)) => {
      setState((previous) => ({
        ...previous,
        data:
          typeof updater === 'function'
            ? (updater as (current: T | null) => T | null)(previous.data)
            : updater,
      }));
    },
    [],
  );

  return { ...state, reload, setData };
}
