/* Opponent AI — deterministic decision functions for bots and practice modes.
   Pure logic: takes observations, returns intents. Headless-testable. */

export type Vec = { x: number; y: number };

export type DuelObs = {
  self: Vec & { hp: number; grounded: boolean };
  foe: Vec;
  projectiles: { x: number; y: number; owner: string }[];
  arenaW: number;
  arenaH: number;
  selfId: string;
  tick: number;
};

export type BotIntent = { move: -1 | 0 | 1; action: 'none' | 'jump' | 'fire' };

/** Difficulty knobs. */
export type BotProfile = {
  reactionTicks: number;   // lower = faster reactions
  accuracy: number;        // 0..1 chance to face the right way when firing
  aggression: number;      // 0..1 chance to push forward vs hold ground
  jumpiness: number;       // 0..1 chance to jump when foe is above / projectile near
};

export const PROFILES: Record<'easy' | 'normal' | 'hard', BotProfile> = {
  easy:   { reactionTicks: 9, accuracy: 0.55, aggression: 0.35, jumpiness: 0.3 },
  normal: { reactionTicks: 5, accuracy: 0.8,  aggression: 0.6,  jumpiness: 0.55 },
  hard:   { reactionTicks: 2, accuracy: 0.95, aggression: 0.8,  jumpiness: 0.8 }
};

/** Seeded PRNG so bot tests are reproducible (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Decide one duel input for the bot.
 * Stateless per call but reaction gating uses tick + profile for fairness.
 */
export function duelBot(obs: DuelObs, profile: BotProfile, rnd: () => number): BotIntent {
  const { self, foe, projectiles, arenaW } = obs;

  // reaction gate: only act every N ticks (deterministic per profile)
  if (obs.tick % Math.max(1, profile.reactionTicks) !== 0) {
    return { move: 0, action: 'none' };
  }

  const dx = foe.x - self.x;
  const dy = foe.y - self.y;
  const dist = Math.hypot(dx, dy);
  let move: -1 | 0 | 1 = 0;
  let action: 'none' | 'jump' | 'fire' = 'none';

  // dodge incoming projectiles aimed at us
  const threat = projectiles.find(
    (p) => p.owner !== obs.selfId &&
      Math.abs(p.y - (self.y - 8)) < 30 &&
      (p.x < self.x ? p.x > self.x - 140 : p.x < self.x + 140)
  );

  if (threat) {
    // jump or sidestep
    if (self.grounded && rnd() < profile.jumpiness) {
      action = 'jump';
      move = threat.x < self.x ? 1 : -1;
    } else {
      move = threat.x < self.x ? 1 : -1;
    }
  } else {
    // positioning: preferred engagement range ~180px
    const ideal = 180;
    if (dist > ideal + 60) {
      move = dx > 0 ? 1 : -1;                 // close in
      if (rnd() < profile.aggression * 0.3 && self.grounded) action = 'jump';
    } else if (dist < ideal - 80) {
      move = dx > 0 ? -1 : 1;                 // back off
    } else {
      // strafe at ideal range
      const strafe = rnd() < 0.5 ? -1 : 1;
      move = strafe as -1 | 0 | 1;
    }

    // fire when roughly aligned and in range
    const aligned = Math.abs(dy) < 46 && dist < 420;
    if (aligned && rnd() < profile.accuracy) {
      action = 'fire';
    }

    // jump if foe well above us
    if (dy < -70 && self.grounded && rnd() < profile.jumpiness) {
      action = 'jump';
    }
  }

  // never walk off arena edges
  if (move === -1 && self.x < 40) move = 0;
  if (move === 1 && self.x > arenaW - 40) move = 0;

  return { move, action };
}

/** Pathfinding helper for top-down / grid games: 4-direction step toward target. */
export function gridStep(
  from: { x: number; y: number },
  to: { x: number; y: number },
  blocked: (x: number, y: number) => boolean
): { x: number; y: number } {
  const options = [
    { x: from.x + 1, y: from.y },
    { x: from.x - 1, y: from.y },
    { x: from.x, y: from.y + 1 },
    { x: from.x, y: from.y - 1 }
  ].filter((o) => !blocked(o.x, o.y));
  if (options.length === 0) return from;
  options.sort((a, b) => {
    const da = Math.abs(a.x - to.x) + Math.abs(a.y - to.y);
    const db = Math.abs(b.x - to.x) + Math.abs(b.y - to.y);
    return da - db;
  });
  return options[0];
}
