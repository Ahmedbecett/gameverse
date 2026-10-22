import { one, exec } from './db';
import { award, type Awarded } from './achievements';

/* Daily reward: claim once per UTC day. Consecutive days grow the streak;
   a missed day resets it to 1. Points: 25 × min(streak, 7). */
export type RewardStatus = {
  current: number; longest: number; points: number;
  lastClaim: string | null; canClaim: boolean; todayPoints: number;
};

const todayUtc = () => new Date().toISOString().slice(0, 10);

export async function rewardStatus(userId: string): Promise<RewardStatus> {
  const row = await one<{ current_streak: number; longest_streak: number; points_total: number; last_claim_date: string | null }>(
    `SELECT current_streak, longest_streak, points_total, last_claim_date::text AS last_claim_date
       FROM gameverse.daily_streaks WHERE user_id = $1`, [userId]);
  const current = row?.current_streak ?? 0;
  const last = row?.last_claim_date ?? null;
  const can = last !== todayUtc();
  const next = Math.min(can ? current + (last === yesterdayUtc() ? 1 : current === 0 ? 1 : 1) : current, 7);
  return {
    current, longest: row?.longest_streak ?? 0, points: row?.points_total ?? 0,
    lastClaim: last, canClaim: can, todayPoints: 25 * Math.max(1, Math.min(can ? current + 1 : current, 7))
  };
}

const yesterdayUtc = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

export async function claimReward(userId: string): Promise<{ ok: boolean; already?: boolean; streak?: number; points?: number; gained?: number; awarded?: Awarded[] }> {
  const st = await rewardStatus(userId);
  if (!st.canClaim) return { ok: false, already: true };
  const continued = st.lastClaim === yesterdayUtc();
  const streak = continued ? st.current + 1 : 1;
  const gained = 25 * Math.min(streak, 7);
  await exec(
    `INSERT INTO gameverse.daily_streaks (user_id, current_streak, longest_streak, points_total, last_claim_date, updated_at)
     VALUES ($1, $2, $2, $3, $4, now())
     ON CONFLICT (user_id) DO UPDATE SET
       current_streak = $2,
       longest_streak = GREATEST(gameverse.daily_streaks.longest_streak, $2),
       points_total = gameverse.daily_streaks.points_total + $3,
       last_claim_date = $4, updated_at = now()`,
    [userId, streak, gained, todayUtc()]
  );
  const awarded: Awarded[] = [];
  for (const [key, need] of [['streak-3', 3], ['streak-7', 7], ['streak-30', 30]] as const) {
    if (streak >= need) { const a = await award(userId, key); if (a) awarded.push(a); }
  }
  return { ok: true, streak, points: gained, gained, awarded };
}
