/* GameVerse mobile API client — talks to the Next.js backend.
   BASE_URL is injected at build time via expo constants or defaults to prod. */

declare const process: { env: Record<string, string | undefined> };

const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://gameverse.dpdns.org';

export type ApiError = { status: number; message: string };

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {})
    }
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      if (body?.error) message = String(body.error);
    } catch { /* keep statusText */ }
    throw { status: res.status, message } satisfies ApiError;
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export type GameSummary = {
  id: number;
  slug: string;
  title: string;
  cover_image: string;
  category?: string;
  game_type?: string;
};

export type LeaderRow = {
  username: string;
  score: number;
  at?: string;
};

export type ProfileSummary = {
  username: string;
  joined: string;
  sessions: number;
  gamesPlayed: number;
  public: boolean;
};

export const api = {
  games: {
    list: (params?: { category?: string; q?: string; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params?.category) qs.set('category', params.category);
      if (params?.q) qs.set('q', params.q);
      qs.set('limit', String(params?.limit ?? 30));
      return request<{ games: GameSummary[] }>(`/api/games?${qs}`);
    },
    bySlug: (slug: string) =>
      request<{ game: GameSummary & { description?: string } }>(
        `/api/games/${encodeURIComponent(slug)}`
      )
  },
  leaderboard: {
    weekly: (slug: string) =>
      request<{ rows: LeaderRow[] }>(
        `/api/leaderboard?slug=${encodeURIComponent(slug)}&window=week`
      ),
    allTime: (slug: string) =>
      request<{ rows: LeaderRow[] }>(
        `/api/leaderboard?slug=${encodeURIComponent(slug)}&window=all`
      )
  },
  profile: {
    me: () => request<ProfileSummary>('/api/profile/me'),
    byName: (name: string) =>
      request<ProfileSummary>(`/api/profile/${encodeURIComponent(name)}`)
  },
  sessions: {
    submit: (body: { gameSlug: string; score: number; durationMs: number }) =>
      request<{ ok: boolean; accepted: number }>('/api/play-sessions', {
        method: 'POST',
        body: JSON.stringify(body)
      })
  }
};
