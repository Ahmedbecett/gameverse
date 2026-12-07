import { useCallback, useEffect, useState } from 'react';
import { api, type GameSummary } from '../api/client';

type State =
  | { status: 'loading'; games: GameSummary[] }
  | { status: 'ready'; games: GameSummary[] }
  | { status: 'error'; games: GameSummary[]; message: string };

/** Fetch the game catalog with simple retry-on-focus behavior. */
export function useGames(category?: string, query?: string): State & { reload: () => void } {
  const [state, setState] = useState<State>({
    status: 'loading',
    games: []
  });

  const load = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, status: 'loading' }));
    api.games
      .list({ category, q: query })
      .then((res) => {
        if (!cancelled) setState({ status: 'ready', games: res.games ?? [] });
      })
      .catch((err: { message?: string }) => {
        if (!cancelled) {
          setState((s) => ({
            status: 'error',
            games: s.games,
            message: err?.message ?? 'Network error'
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category, query]);

  useEffect(() => load(), [load]);

  return { ...state, reload: load };
}
