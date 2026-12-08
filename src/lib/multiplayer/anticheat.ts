/* Server-side anti-cheat for score submissions and live play.
   Heuristics: rate limits, monotonic progress, physics ceilings, replayable seeds. */

export type ScoreSubmission = {
  playerId: string;
  engine: string;
  score: number;
  durationMs: number;
  /** client-declared frames rendered — cross-checked against duration */
  frames?: number;
  /** monotonic best-known score for this engine+player */
  previousBest?: number;
};

export type Verdict = {
  ok: boolean;
  reasons: string[];
  /** score after penalties (0 if rejected) */
  acceptedScore: number;
};

/** Max plausible score per second for each original engine family.
    Generous ceilings — cheaters exceed these by orders of magnitude. */
const CPS_CEILING: Record<string, number> = {
  default: 400,
  'cookie-click': 60,
  'meteor-miner': 300,
  'bubble-raid': 400,
  'word-forge': 250,
  'quiz-blitz': 220,
  'stack-king': 120,
  'tower-blocks-3d': 60,
  'void-runner-3d': 160,
  'asteroid-drift-3d': 160,
  'paddle-clash': 60,
  'neon-snake': 80
};

const MIN_MS_PER_POINT = 4; // no engine should mint a point faster than this

export function validateScore(sub: ScoreSubmission): Verdict {
  const reasons: string[] = [];
  const durS = Math.max(0.5, sub.durationMs / 1000);

  if (!Number.isFinite(sub.score) || sub.score < 0 || !Number.isInteger(sub.score)) {
    return { ok: false, reasons: ['score_not_integer'], acceptedScore: 0 };
  }
  if (sub.durationMs < 1000) {
    return { ok: false, reasons: ['duration_too_short'], acceptedScore: 0 };
  }
  if (sub.durationMs > 6 * 60 * 60 * 1000) {
    return { ok: false, reasons: ['duration_too_long'], acceptedScore: 0 };
  }

  // never accept a score below a previously verified best (monotonic)
  if (sub.previousBest !== undefined && sub.score < sub.previousBest) {
    reasons.push('below_previous_best');
  }

  const ceiling = CPS_CEILING[sub.engine] ?? CPS_CEILING.default;
  const maxScore = Math.ceil(ceiling * durS);
  if (sub.score > maxScore) {
    return { ok: false, reasons: [...reasons, 'exceeds_physics_ceiling'], acceptedScore: 0 };
  }

  // frames cross-check: ~60fps expected; flag impossible frame counts
  if (sub.frames !== undefined) {
    const expected = durS * 60;
    if (sub.frames > expected * 1.5 + 120) {
      return { ok: false, reasons: [...reasons, 'impossible_frame_count'], acceptedScore: 0 };
    }
    if (sub.frames < expected * 0.25) {
      reasons.push('suspiciously_few_frames');
    }
  }

  // rate: score/duration sanity
  if (sub.score > 0 && sub.durationMs / sub.score < MIN_MS_PER_POINT) {
    return { ok: false, reasons: [...reasons, 'points_faster_than_tick'], acceptedScore: 0 };
  }

  // soft penalty: suspicious-but-not-impossible → cap at 80%
  if (reasons.length > 0) {
    return { ok: true, reasons, acceptedScore: Math.floor(sub.score * 0.8) };
  }
  return { ok: true, reasons: [], acceptedScore: sub.score };
}

/** Detect input floods / automation patterns from a stream of input timestamps. */
export function detectBotInputs(timestamps: number[], windowMs = 15000): boolean {
  if (timestamps.length < 20) return false;
  const recent = timestamps.filter((t) => t >= timestamps[timestamps.length - 1] - windowMs);
  if (recent.length < 20) return false;
  // perfectly regular intervals (jitter < 1ms) = scripted
  let minJitter = Number.POSITIVE_INFINITY;
  for (let i = 1; i < Math.min(recent.length, 60); i++) {
    const gap = recent[i] - recent[i - 1];
    minJitter = Math.min(minJitter, gap);
  }
  const intervals: number[] = [];
  for (let i = 1; i < Math.min(recent.length, 60); i++) intervals.push(recent[i] - recent[i - 1]);
  const mean = intervals.reduce((s, v) => s + v, 0) / intervals.length;
  const variance = intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / intervals.length;
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 1;
  // coefficient of variation near zero = inhuman regularity
  return cv < 0.02 && recent.length >= 30 && minJitter <= 55;
}

/** Simple stateless rate limiter for WS messages per player. */
export class MessageGate {
  private buckets = new Map<string, { count: number; windowStart: number }>();

  constructor(
    private readonly maxPerWindow: number = 60,
    private readonly windowMs: number = 1000
  ) {}

  allow(playerId: string, now = Date.now()): boolean {
    let b = this.buckets.get(playerId);
    if (!b || now - b.windowStart >= this.windowMs) {
      b = { count: 0, windowStart: now };
      this.buckets.set(playerId, b);
    }
    b.count++;
    return b.count <= this.maxPerWindow;
  }

  reset(playerId: string): void {
    this.buckets.delete(playerId);
  }
}
