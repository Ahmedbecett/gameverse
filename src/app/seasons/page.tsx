'use client';

/* Seasons & battle pass — XP curve, tier track, reward claims preview.
   Progress math lives in src/lib/seasons.ts; this page renders it. */
import { useEffect, useMemo, useState } from 'react';
import {
  awardXp, defaultPass, seasonFraction, totalXpForTier,
  type SeasonDef, type Progress, type PassReward
} from '@/lib/seasons';

const SEASON: SeasonDef = {
  id: 'neon-rise-1',
  name: 'Neon Rise',
  startsAt: Date.UTC(2026, 11, 1, 0, 0, 0),   // Dec 1 2026
  endsAt: Date.UTC(2027, 0, 5, 0, 0, 0),     // Jan 5 2027
  tiers: 50,
  xpPerTier: 500
};

const STORE_KEY = 'gv_season_progress';

export default function SeasonsPage() {
  const [progress, setProgress] = useState<Progress>({
    xp: 0,
    tier: 0,
    premiumUnlocked: false
  });
  const [lastTiers, setLastTiers] = useState<number[]>([]);
  const [flash, setFlash] = useState('');

  const pass: PassReward[] = useMemo(() => defaultPass(), []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) setProgress(JSON.parse(raw));
    } catch { /* first visit */ }
  }, []);

  const persist = (p: Progress) => {
    setProgress(p);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(p));
    } catch { /* non-fatal */ }
  };

  const grant = (xp: number, label: string) => {
    const { progress: next, tierUps } = awardXp(progress, xp, SEASON);
    persist(next);
    setLastTiers(tierUps);
    setFlash(
      tierUps.length
        ? `${label} +${xp} XP — tier up to ${tierUps[tierUps.length - 1]}!`
        : `${label} +${xp} XP`
    );
    setTimeout(() => setFlash(''), 2600);
  };

  const fraction = seasonFraction(SEASON, Date.now());
  const nextTierXp = progress.tier >= SEASON.tiers
    ? 0
    : totalXpForTier(progress.tier + 1, SEASON.xpPerTier) - totalXpForTier(progress.tier, SEASON.xpPerTier);
  const intoTier = progress.xp - totalXpForTier(progress.tier, SEASON.xpPerTier);
  const pct = nextTierXp > 0 ? Math.min(100, Math.floor((intoTier / nextTierXp) * 100)) : 100;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            Season live · {Math.round(fraction * 100)}% elapsed
          </p>
          <h1 className="mt-1 text-3xl font-extrabold">{SEASON.name}</h1>
          <p className="mut mt-1">
            {SEASON.tiers} tiers · earn XP from real matches and daily challenges.
          </p>
        </div>
        <div className="panel px-4 py-3 text-right">
          <div className="text-2xl font-extrabold text-amber-300">
            Tier {progress.tier}
          </div>
          <div className="mut tiny">
            {progress.tier >= SEASON.tiers
              ? 'Max tier reached'
              : `${intoTier} / ${nextTierXp} XP to next`}
          </div>
        </div>
      </div>

      {flash ? (
        <div className="mt-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-200">
          {flash}
        </div>
      ) : null}

      {/* XP bar */}
      <div className="mt-6">
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 flex gap-2">
          <button className="btn" type="button" onClick={() => grant(120, 'Match win')}>
            Simulate match win
          </button>
          <button className="btn ghost" type="button" onClick={() => grant(300, 'Daily challenge')}>
            Simulate challenge
          </button>
          <button className="btn ghost" type="button" onClick={() => grant(1000, 'First win bonus')}>
            First-win bonus
          </button>
        </div>
      </div>

      {/* Tier track */}
      <div className="mt-8 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {pass.map((r) => {
          const reached = progress.tier >= r.tier;
          const milestone = r.tier % 10 === 0;
          return (
            <div
              key={r.tier}
              className={`rounded-lg border p-2 text-center ${
                reached
                  ? milestone
                    ? 'border-amber-400/70 bg-amber-400/10'
                    : 'border-cyan-400/50 bg-cyan-400/10'
                  : 'border-[var(--border)] bg-slate-900/60 opacity-60'
              }`}
              title={`Tier ${r.tier}: ${r.free.kind}${r.premium ? ' + premium' : ''}`}
            >
              <div className="text-xs font-extrabold">{r.tier}</div>
              <div className="tiny mut mt-1 uppercase">
                {milestone ? r.free.ref ?? r.free.kind : r.free.kind}
              </div>
            </div>
          );
        })}
      </div>

      <section className="panel mt-8 p-4">
        <h2 className="font-bold">How the pass works</h2>
        <ul className="mut mt-2 list-inside list-disc space-y-1 text-sm">
          <li>XP comes from real play: wins, scores, daily challenges, first-win-of-day.</li>
          <li>XP per tier ramps +8% each tier — early tiers fly, later ones demand mastery.</li>
          <li>Free track rewards everyone; premium unlocks cosmetics on the same tiers.</li>
          <li>Daily XP is capped at 5,000 so the season stays skill-paced.</li>
        </ul>
        {lastTiers.length > 0 ? (
          <p className="mt-3 text-sm text-emerald-400">
            Recently reached: {lastTiers.map((t) => `Tier ${t}`).join(', ')}
          </p>
        ) : null}
      </section>
    </main>
  );
}
