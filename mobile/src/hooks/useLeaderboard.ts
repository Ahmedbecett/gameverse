import { useCallback, useEffect, useState } from 'react';
import { api, type LeaderRow } from '../api/client';

/** Weekly / all-time leaderboard for one game slug. */
export function useLeaderboard(slug: string | null, window: 'week' | 'all' = 'week') {
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!slug) return;
    setStatus('loading');
    const fn = window === 'week' ? api.leaderboard.weekly : api.leaderboard.allTime;
    fn(slug)
      .then((res) => {
        setRows(res.rows ?? []);
        setStatus('ready');
        setError(null);
      })
      .catch((e: { message?: string }) => {
        setStatus('error');
        setError(e?.message ?? 'Failed to load');
      });
  }, [slug, window]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rows, status, error, reload };
}
