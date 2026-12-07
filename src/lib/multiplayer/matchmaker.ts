/* Matchmaking queue with skill-based pairing (ELO windows that widen over time).
   Pure logic — no I/O — so it is unit-testable headless. */

export type QueuePlayer = {
  id: string;
  name: string;
  elo: number;
  joinedAt: number;
  region?: string;
};

export type MatchPair = {
  a: QueuePlayer;
  b: QueuePlayer;
  /** milliseconds either player waited before pairing */
  waitedMs: number;
};

const BASE_WINDOW = 120;       // ±ELO immediately after joining
const GROW_PER_SEC = 40;       // window widens per second in queue
const MAX_WINDOW = 800;
const MAX_WAIT_MS = 30_000;    // after this, pair anyone regardless of skill

export class Matchmaker {
  private queue: QueuePlayer[] = [];

  enqueue(p: QueuePlayer): void {
    if (this.queue.some((q) => q.id === p.id)) return;
    this.queue.push(p);
  }

  remove(id: string): void {
    this.queue = this.queue.filter((q) => q.id !== id);
  }

  size(): number {
    return this.queue.length;
  }

  peek(): readonly QueuePlayer[] {
    return this.queue;
  }

  /** Try to produce pairs. Fair FIFO with widening ELO window. */
  tick(now = Date.now()): MatchPair[] {
    const pairs: MatchPair[] = [];
    const waiting = [...this.queue].sort((a, b) => a.joinedAt - b.joinedAt);

    for (let i = 0; i < waiting.length; i++) {
      const a = waiting[i];
      if (!a) continue;
      const waited = now - a.joinedAt;
      const window = waited >= MAX_WAIT_MS
        ? Number.POSITIVE_INFINITY
        : Math.min(MAX_WINDOW, BASE_WINDOW + (waited / 1000) * GROW_PER_SEC);

      let bestIdx = -1;
      let bestGap = Number.POSITIVE_INFINITY;
      for (let j = i + 1; j < waiting.length; j++) {
        const b = waiting[j];
        const gap = Math.abs(a.elo - b.elo);
        if (gap <= window && gap < bestGap) {
          bestGap = gap;
          bestIdx = j;
        }
      }
      if (bestIdx >= 0) {
        const b = waiting[bestIdx];
        pairs.push({ a, b, waitedMs: now - Math.max(a.joinedAt, b.joinedAt) });
        this.remove(a.id);
        this.remove(b.id);
        // restart scan cleanly
        return [...pairs, ...this.tick(now)];
      }
    }
    return pairs;
  }

  /** Fill remaining solo players into a practice bot match after timeout. */
  forcePairSolo(now = Date.now()): MatchPair | null {
    const waiting = [...this.queue].sort((a, b) => a.joinedAt - b.joinedAt);
    const stale = waiting.filter((p) => now - p.joinedAt >= MAX_WAIT_MS);
    if (stale.length >= 2) {
      const a = stale[0];
      const b = stale[1];
      this.remove(a.id);
      this.remove(b.id);
      return { a, b, waitedMs: now - Math.max(a.joinedAt, b.joinedAt) };
    }
    return null;
  }
}

export const ELO_K = 32;

/** Standard ELO update. Returns [newA, newB]. */
export function updateElo(eloA: number, eloB: number, scoreA: number): [number, number] {
  const expectedA = 1 / (1 + 10 ** ((eloB - eloA) / 400));
  const sA = scoreA > 0.5 ? 1 : scoreA < 0.5 ? 0 : 0.5;
  const newA = Math.round(eloA + ELO_K * (sA - expectedA));
  const newB = Math.round(eloB + ELO_K * ((1 - sA) - (1 - expectedA)));
  return [newA, newB];
}
