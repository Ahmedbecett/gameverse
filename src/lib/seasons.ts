/* Seasons & battle pass — pure progression math. No I/O.
   XP curve, tier unlocks, season window checks — headless-testable. */

export type SeasonDef = {
  id: string;
  name: string;
  startsAt: number;   // epoch ms
  endsAt: number;     // epoch ms
  tiers: number;      // total pass tiers (e.g. 50)
  xpPerTier: number;  // base XP to advance one tier
};

export type PassReward = {
  tier: number;
  free: { kind: 'xp' | 'coins' | 'badge' | 'title'; amount: number; ref?: string };
  premium?: { kind: 'coins' | 'skin' | 'badge' | 'title' | 'emote'; amount: number; ref?: string };
};

export type Progress = {
  xp: number;
  tier: number;           // derived: floor curve
  premiumUnlocked: boolean;
};

/** XP required to go from tier t → t+1 (ramping curve). */
export function xpForTier(tier: number, base: number): number {
  // +8% per tier, capped growth keeps early tiers fast
  return Math.round(base * (1 + Math.min(tier, 40) * 0.08));
}

/** Total XP needed to reach a given tier from 0. */
export function totalXpForTier(tier: number, base: number): number {
  let sum = 0;
  for (let t = 0; t < tier; t++) sum += xpForTier(t, base);
  return sum;
}

/** Derive tier from total XP. */
export function tierFromXp(xp: number, base: number, maxTiers: number): number {
  let remaining = Math.max(0, xp);
  let tier = 0;
  while (tier < maxTiers) {
    const need = xpForTier(tier, base);
    if (remaining < need) break;
    remaining -= need;
    tier++;
  }
  return tier;
}

/** Apply XP gain; returns new progress + any tier-ups. */
export function awardXp(p: Progress, gain: number, season: SeasonDef): {
  progress: Progress;
  tierUps: number[];
} {
  if (!Number.isFinite(gain) || gain <= 0) {
    return { progress: p, tierUps: [] };
  }
  // daily XP soft cap
  const capped = Math.min(gain, 5000);
  const xp = p.xp + capped;
  const before = tierFromXp(p.xp, season.xpPerTier, season.tiers);
  const after = tierFromXp(xp, season.xpPerTier, season.tiers);
  const tierUps: number[] = [];
  for (let t = before + 1; t <= after; t++) tierUps.push(t);
  return {
    progress: { ...p, xp, tier: after, premiumUnlocked: p.premiumUnlocked },
    tierUps
  };
}

export function isActive(season: SeasonDef, now = Date.now()): boolean {
  return now >= season.startsAt && now < season.endsAt;
}

/** Rewards unlocked at a tier (free always; premium only if owned). */
export function rewardsForTier(tier: number, pass: PassReward[], premiumUnlocked: boolean) {
  return pass
    .filter((r) => r.tier === tier)
    .map((r) => ({
      tier: r.tier,
      free: r.free,
      premium: premiumUnlocked ? r.premium : null
    }));
}

/** Standard 50-tier reward track template (configurable). */
export function defaultPass(): PassReward[] {
  const out: PassReward[] = [];
  for (let t = 1; t <= 50; t++) {
    const milestone = t % 10 === 0;
    out.push({
      tier: t,
      free: milestone
        ? { kind: 'badge', amount: 1, ref: `season_badge_${t}` }
        : { kind: 'xp', amount: 100 },
      premium: milestone
        ? { kind: 'skin', amount: 1, ref: `skin_${t}` }
        : { kind: 'coins', amount: 50 }
    });
  }
  return out;
}

/** Match XP from a duel/score result — shared formula. */
export function matchXp(opts: {
  won: boolean;
  score: number;
  durationMs: number;
  firstWinOfDay?: boolean;
}): number {
  let xp = 40 + Math.min(160, Math.floor(opts.score * 4));
  if (opts.won) xp += 60;
  if (opts.firstWinOfDay) xp += 100;
  // length bonus capped — long grinds don't outpace skill
  xp += Math.min(40, Math.floor(opts.durationMs / 30_000) * 5);
  return xp;
}

/** Current season from a list, or null in off-season. */
export function currentSeason(seasons: SeasonDef[], now = Date.now()): SeasonDef | null {
  return seasons.find((s) => now >= s.startsAt && now < s.endsAt) ?? null;
}

/** Season progress 0..1 for UI bars. */
export function seasonFraction(season: SeasonDef, now = Date.now()): number {
  const total = season.endsAt - season.startsAt;
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, (now - season.startsAt) / total));
}
