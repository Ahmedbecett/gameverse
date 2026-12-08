/* GameVerse realtime server — WebSocket matchmaking + authoritative rooms.
   Run: node scripts/realtime-server.mjs   (PORT env, default 8787)
   Protocol (JSON): client → {type, ...} / server → {type, ...}
   See src/lib/multiplayer/protocol.ts for the shared shape. */
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT ?? 8787);
const TICK_MS = 1000 / 30;
const MATCH_SECONDS = 90;
const WIN_SCORE = 5;
const ARENA_W = 800, ARENA_H = 450;
const MOVE_SPEED = 260, JUMP_VY = -380, GRAVITY = 900;
const FIRE_COOLDOWN_MS = 450, PROJ_SPEED = 420;

/** @typedef {{id:string,name:string,elo:number,joinedAt:number}} QueuePlayer */

const wss = new WebSocketServer({ port: PORT, maxPayload: 32 * 1024 });

/** @type {Map<string, import('ws').WebSocket>} */
const sockets = new Map();
/** @type {QueuePlayer[]} */
const queue = [];
/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {Map<string, {count:number,windowStart:number}>} */
const gates = new Map();

let nextRoom = 1;
const BASE_WINDOW = 120, GROW_PER_SEC = 40, MAX_WINDOW = 800, MAX_WAIT_MS = 30000;

function gateAllow(id, now = Date.now()) {
  let b = gates.get(id);
  if (!b || now - b.windowStart >= 1000) {
    b = { count: 0, windowStart: now };
    gates.set(id, b);
  }
  b.count++;
  return b.count <= 60;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcastRoom(room, msg) {
  for (const pid of room.players.keys()) {
    const ws = sockets.get(pid);
    if (ws) send(ws, msg);
  }
}

function createRoom(a, b) {
  const id = `room-${nextRoom++}`;
  const now = Date.now();
  const mk = (p, i) => ({
    id: p.id,
    name: p.name,
    elo: p.elo,
    x: i === 0 ? ARENA_W * 0.25 : ARENA_W * 0.75,
    y: ARENA_H - 60,
    vx: 0, vy: 0,
    hp: 3, score: 0,
    facing: i === 0 ? 1 : -1,
    grounded: true,
    lastFire: 0,
    lastSeq: 0,
    inputBuf: [],
    connected: true,
    spawnX: i === 0 ? ARENA_W * 0.25 : ARENA_W * 0.75,
    invulnUntil: 0
  });
  const room = {
    id,
    createdAt: now,
    startedAt: now + 3000, // 3s warmup
    tick: 0,
    finished: false,
    winnerId: null,
    players: new Map([[a.id, mk(a, 0)], [b.id, mk(b, 1)]]),
    projectiles: [],
    lastTick: now
  };
  rooms.set(id, room);
  for (const p of [a, b]) {
    const ws = sockets.get(p.id);
    if (ws) send(ws, { type: 'matched', roomId: id, you: p.id, warmupMs: 3000, winScore: WIN_SCORE });
  }
  return room;
}

function stepRoom(room, now) {
  const events = [];
  if (!room.finished && now >= room.startedAt) {
    room.tick++;
    const dt = 1 / 30;
    for (const p of room.players.values()) {
      if (!p.connected) continue;
      const input = p.inputBuf.shift();
      const move = input ? input.move : 0;
      const action = input ? input.action : 'none';
      p.vx = move * MOVE_SPEED;
      if (move !== 0) p.facing = move > 0 ? 1 : -1;
      p.x = Math.max(20, Math.min(ARENA_W - 20, p.x + p.vx * dt));
      if (action === 'jump' && p.grounded) { p.vy = JUMP_VY; p.grounded = false; }
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y >= ARENA_H - 40) { p.y = ARENA_H - 40; p.vy = 0; p.grounded = true; }
      if (action === 'fire' && now - p.lastFire >= FIRE_COOLDOWN_MS) {
        p.lastFire = now;
        room.projectiles.push({
          x: p.x + p.facing * 24, y: p.y - 8,
          vx: p.facing * PROJ_SPEED, vy: 0,
          owner: p.id, life: 2
        });
        events.push(`fire:${p.id}`);
      }
    }
    for (const proj of room.projectiles) {
      proj.x += proj.vx * dt;
      proj.life -= dt;
      for (const p of room.players.values()) {
        if (p.id === proj.owner || !p.connected || now < p.invulnUntil) continue;
        if (Math.abs(proj.x - p.x) < 22 && Math.abs(proj.y - (p.y - 8)) < 26) {
          p.hp -= 1;
          p.invulnUntil = now + 600;
          proj.life = 0;
          events.push(`hit:${p.id}:${proj.owner}`);
          if (p.hp <= 0) {
            const scorer = room.players.get(proj.owner);
            if (scorer) {
              scorer.score++;
              events.push(`score:${scorer.id}`);
              if (scorer.score >= WIN_SCORE) {
                room.finished = true;
                room.winnerId = scorer.id;
                events.push(`win:${scorer.id}`);
              }
            }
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
    room.projectiles = room.projectiles.filter((pr) => pr.life > 0 && pr.x > -40 && pr.x < ARENA_W + 40);

    if (now - room.startedAt >= MATCH_SECONDS * 1000) {
      room.finished = true;
      events.push('timeout');
      if (!room.winnerId) {
        const ps = [...room.players.values()].sort((a, b) => b.score - a.score);
        if (ps.length === 2 && ps[0].score !== ps[1].score) {
          room.winnerId = ps[0].id;
          events.push(`win:${ps[0].id}`);
        }
      }
    }
  }

  const snap = {
    type: 'state',
    tick: room.tick,
    now,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
      hp: p.hp, score: p.score, facing: p.facing, connected: p.connected
    })),
    projectiles: room.projectiles.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), owner: p.owner })),
    events,
    finished: room.finished,
    winnerId: room.winnerId
  };
  broadcastRoom(room, snap);

  if (room.finished && !room._resultsSent) {
    room._resultsSent = true;
    const results = [...room.players.values()].map((p) => ({
      playerId: p.id, score: p.score,
      eloDelta: room.winnerId === p.id ? 16 : room.winnerId === null ? 0 : -16
    }));
    broadcastRoom(room, { type: 'results', roomId: room.id, winnerId: room.winnerId, results });
    // drop room shortly after
    setTimeout(() => rooms.delete(room.id), 15000);
  }
}

function tryMatch(now = Date.now()) {
  const waiting = [...queue].sort((a, b) => a.joinedAt - b.joinedAt);
  for (let i = 0; i < waiting.length; i++) {
    const a = waiting[i];
    const waited = now - a.joinedAt;
    const window = waited >= MAX_WAIT_MS ? Infinity
      : Math.min(MAX_WINDOW, BASE_WINDOW + (waited / 1000) * GROW_PER_SEC);
    for (let j = i + 1; j < waiting.length; j++) {
      const b = waiting[j];
      if (Math.abs(a.elo - b.elo) <= window) {
        const ia = queue.indexOf(a), ib = queue.indexOf(b);
        if (ia >= 0) queue.splice(ia, 1);
        const ib2 = queue.indexOf(b);
        if (ib2 >= 0) queue.splice(ib2, 1);
        createRoom(a, b);
        return;
      }
    }
  }
}

setInterval(() => {
  const now = Date.now();
  tryMatch(now);
  for (const room of rooms.values()) stepRoom(room, now);
  // prune dead connections
  for (const [pid, ws] of sockets) {
    if (ws.readyState !== 1) sockets.delete(pid);
  }
}, TICK_MS);

wss.on('connection', (ws) => {
  let playerId = null;
  let playerName = 'Player';
  let playerElo = 1200;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    if (typeof msg?.type !== 'string') return;
    const now = Date.now();

    if (msg.type === 'hello') {
      playerId = String(msg.id ?? '').slice(0, 64);
      playerName = String(msg.name ?? 'Player').slice(0, 24);
      playerElo = Number.isFinite(msg.elo) ? Math.max(0, Math.min(4000, msg.elo)) : 1200;
      if (!playerId) return ws.close(4000, 'bad id');
      sockets.set(playerId, ws);
      send(ws, { type: 'welcome', serverTime: now, tickRate: 30 });
      return;
    }
    if (!playerId) return;
    if (!gateAllow(playerId, now)) return; // flood guard

    switch (msg.type) {
      case 'queue': {
        if (queue.some((q) => q.id === playerId)) return;
        queue.push({ id: playerId, name: playerName, elo: playerElo, joinedAt: now });
        send(ws, { type: 'queued', position: queue.length });
        tryMatch(now);
        break;
      }
      case 'leave_queue': {
        const i = queue.findIndex((q) => q.id === playerId);
        if (i >= 0) queue.splice(i, 1);
        send(ws, { type: 'left_queue' });
        break;
      }
      case 'input': {
        // find room
        for (const room of rooms.values()) {
          const p = room.players.get(playerId);
          if (!p) continue;
          const seq = Number(msg.seq);
          const move = msg.move === -1 || msg.move === 1 || msg.move === 0 ? msg.move : 0;
          const action = msg.action === 'jump' || msg.action === 'fire' ? msg.action : 'none';
          if (!Number.isFinite(seq) || seq <= p.lastSeq) break;
          p.lastSeq = seq;
          p.inputBuf.push({ seq, move, action });
          if (p.inputBuf.length > 30) p.inputBuf.shift();
          break;
        }
        break;
      }
      case 'ping':
        send(ws, { type: 'pong', t: msg.t, serverTime: now });
        break;
      case 'forfeit': {
        for (const room of rooms.values()) {
          if (room.players.has(playerId) && !room.finished) {
            room.finished = true;
            const other = [...room.players.keys()].find((id) => id !== playerId);
            room.winnerId = other ?? null;
            broadcastRoom(room, { type: 'results', roomId: room.id, winnerId: room.winnerId, forfeit: playerId });
            setTimeout(() => rooms.delete(room.id), 5000);
          }
        }
        break;
      }
      default: break;
    }
  });

  ws.on('close', () => {
    if (!playerId) return;
    sockets.delete(playerId);
    const i = queue.findIndex((q) => q.id === playerId);
    if (i >= 0) queue.splice(i, 1);
    for (const room of rooms.values()) {
      const p = room.players.get(playerId);
      if (p) {
        p.connected = false;
        if (!room.finished) {
          // opponent wins by disconnect after grace
          setTimeout(() => {
            if (!room.finished) {
              room.finished = true;
              const other = [...room.players.keys()].find((id) => id !== playerId);
              room.winnerId = other ?? null;
              broadcastRoom(room, { type: 'results', roomId: room.id, winnerId: room.winnerId, disconnect: playerId });
            }
          }, 10000);
        }
      }
    }
  });
});

console.log(`[gameverse-realtime] ws://0.0.0.0:${PORT} — matchmaking + ${rooms.size} rooms`);
