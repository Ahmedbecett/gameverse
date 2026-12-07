/* Authoritative game room: fixed-tick simulation, input buffering, state snapshots.
   The server owns the truth — clients only send intents (inputs), never positions.
   Pure logic; the WebSocket layer feeds it and broadcasts results. */

export type PlayerInput = {
  seq: number;           // client input sequence number (for reconciliation)
  t: number;             // client timestamp (ms) — used for latency stats only
  move: -1 | 0 | 1;      // horizontal intent
  action: 'none' | 'jump' | 'fire';
};

export type RoomPlayerState = {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  score: number;
  facing: -1 | 1;
  lastSeq: number;
  connected: boolean;
};

export type Snapshot = {
  tick: number;
  players: RoomPlayerState[];
  projectiles: { x: number; y: number; vx: number; vy: number; owner: string }[];
  events: string[];
  finished: boolean;
  winnerId: string | null;
};

export const ARENA_W = 800;
export const ARENA_H = 450;
export const TICK_RATE = 30;               // Hz
export const TICK_MS = 1000 / TICK_RATE;
export const MATCH_SECONDS = 90;
export const WIN_SCORE = 5;
const MOVE_SPEED = 260;
const JUMP_VY = -380;
const GRAVITY = 900;
const FIRE_COOLDOWN_MS = 450;
const PROJ_SPEED = 420;
const PROJ_DMG = 1;

type InternalPlayer = RoomPlayerState & {
  inputBuf: PlayerInput[];
  grounded: boolean;
  lastFire: number;
  spawnX: number;
  invulnUntil: number;
};

export class Room {
  readonly id: string;
  readonly createdAt = Date.now();
  tick = 0;
  finished = false;
  winnerId: string | null = null;
  private players = new Map<string, InternalPlayer>();
  private projectiles: { x: number; y: number; vx: number; vy: number; owner: string; life: number }[] = [];
  private events: string[] = [];
  private startedAt: number | null = null;
  private scores = new Map<string, number>();

  constructor(id: string, players: { id: string; name: string }[]) {
    this.id = id;
    const n = players.length;
    players.forEach((p, i) => {
      const spawnX = n === 2
        ? (i === 0 ? ARENA_W * 0.25 : ARENA_W * 0.75)
        : (i + 1) * (ARENA_W / (n + 1));
      this.players.set(p.id, {
        id: p.id,
        name: p.name,
        x: spawnX,
        y: ARENA_H - 60,
        vx: 0, vy: 0,
        hp: 3,
        score: 0,
        facing: i % 2 === 0 ? 1 : -1,
        lastSeq: 0,
        connected: true,
        inputBuf: [],
        grounded: true,
        lastFire: 0,
        spawnX,
        invulnUntil: 0
      });
      this.scores.set(p.id, 0);
    });
  }

  playerIds(): string[] {
    return [...this.players.keys()];
  }

  has(id: string): boolean {
    return this.players.has(id);
  }

  setConnected(id: string, connected: boolean): void {
    const p = this.players.get(id);
    if (p) p.connected = connected;
  }

  pushInput(id: string, input: PlayerInput): void {
    const p = this.players.get(id);
    if (!p || !p.connected) return;
    // reject stale or absurd inputs (anti-cheat: seq must move forward)
    if (input.seq <= p.lastSeq) return;
    if (!Number.isFinite(input.move) || input.move < -1 || input.move > 1) return;
    p.inputBuf.push(input);
    p.lastSeq = input.seq;
    // buffer is bounded — drop oldest beyond 30
    if (p.inputBuf.length > 30) p.inputBuf.shift();
  }

  start(now = Date.now()): void {
    this.startedAt = now;
  }

  /** Advance one fixed tick. Returns the broadcast snapshot. */
  step(now = Date.now()): Snapshot {
    this.tick++;
    const events: string[] = [];

    if (!this.finished && this.startedAt !== null && now - this.startedAt >= MATCH_SECONDS * 1000) {
      this.finished = true;
      events.push('timeout');
    }

    for (const p of this.players.values()) {
      if (!p.connected || this.finished) continue;

      const input = p.inputBuf.shift();
      const move = input ? input.move : 0;
      const action = input ? input.action : 'none';

      // movement (clamped to arena)
      p.vx = move * MOVE_SPEED;
      if (move !== 0) p.facing = move > 0 ? 1 : -1;
      p.x += p.vx * (1 / TICK_RATE);
      p.x = Math.max(20, Math.min(ARENA_W - 20, p.x));

      // jump
      if (action === 'jump' && p.grounded) {
        p.vy = JUMP_VY;
        p.grounded = false;
      }
      // gravity + floor
      p.vy += GRAVITY * (1 / TICK_RATE);
      p.y += p.vy * (1 / TICK_RATE);
      if (p.y >= ARENA_H - 40) {
        p.y = ARENA_H - 40;
        p.vy = 0;
        p.grounded = true;
      }
      if (p.y < 40) { p.y = 40; p.vy = Math.max(0, p.vy); }

      // fire
      if (action === 'fire' && now - p.lastFire >= FIRE_COOLDOWN_MS) {
        p.lastFire = now;
        this.projectiles.push({
          x: p.x + p.facing * 24,
          y: p.y - 8,
          vx: p.facing * PROJ_SPEED,
          vy: 0,
          owner: p.id,
          life: 2
        });
        events.push(`fire:${p.id}`);
      }
    }

    // projectiles
    for (const proj of this.projectiles) {
      proj.x += proj.vx / TICK_RATE;
      proj.life -= 1 / TICK_RATE;
      for (const p of this.players.values()) {
        if (p.id === proj.owner || !p.connected) continue;
        if (now < p.invulnUntil) continue;
        if (Math.abs(proj.x - p.x) < 22 && Math.abs(proj.y - (p.y - 8)) < 26) {
          p.hp -= PROJ_DMG;
          p.invulnUntil = now + 600;
          proj.life = 0;
          events.push(`hit:${p.id}:${proj.owner}`);
          if (p.hp <= 0) {
            const scorer = this.players.get(proj.owner);
            if (scorer) {
              scorer.score++;
              this.scores.set(scorer.id, scorer.score);
              events.push(`score:${scorer.id}`);
              if (scorer.score >= WIN_SCORE) {
                this.finished = true;
                this.winnerId = scorer.id;
                events.push(`win:${scorer.id}`);
              }
            }
            // respawn victim
            p.hp = 3;
            p.x = p.spawnX;
            p.y = ARENA_H - 60;
            p.vy = 0;
            p.invulnUntil = now + 1500;
          }
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter(
      (pr) => pr.life > 0 && pr.x > -40 && pr.x < ARENA_W + 40
    );

    // timeout → highest score wins
    if (this.finished && !this.winnerId) {
      let best: RoomPlayerState | null = null;
      let tie = false;
      for (const p of this.players.values()) {
        if (!best || p.score > best.score) { best = p; tie = false; }
        else if (p.score === best.score) tie = true;
      }
      this.winnerId = tie || !best ? null : best.id;
      if (this.winnerId) events.push(`win:${this.winnerId}`);
    }

    this.events = events;
    return this.snapshot();
  }

  snapshot(): Snapshot {
    return {
      tick: this.tick,
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, x: p.x, y: p.y, vx: p.vx, vy: p.vy,
        hp: p.hp, score: p.score, facing: p.facing, lastSeq: p.lastSeq,
        connected: p.connected
      })),
      projectiles: this.projectiles.map((p) => ({
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, owner: p.owner
      })),
      events: this.events,
      finished: this.finished,
      winnerId: this.winnerId
    };
  }

  /** Final scoreboard for persistence. */
  results(): { playerId: string; score: number; eloDelta: number }[] {
    const players = [...this.players.values()];
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return players.map((p) => {
      const opp = players.find((o) => o.id !== p.id);
      const myRank = sorted.indexOf(p);
      const won = this.winnerId === p.id;
      const oppScore = opp ? opp.score : 0;
      return {
        playerId: p.id,
        score: p.score,
        eloDelta: won ? Math.max(1, Math.round(16 + (p.score - oppScore)))
          : this.winnerId === null ? 0
          : -Math.max(1, Math.round(16 - (p.score - oppScore) / 2))
      };
      void myRank;
    });
  }
}

/** All inputs from one client in a batch — convenience for the WS layer. */
export function applyInputs(room: Room, playerId: string, inputs: PlayerInput[]): void {
  for (const i of inputs) room.pushInput(playerId, i);
}
