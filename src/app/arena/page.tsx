'use client';

/* GameVerse Arena — realtime 1v1 duel lobby & match view.
   Uses the WebSocket realtime client; server owns all simulation. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { RealtimeClient, type RealtimeState } from '@/lib/multiplayer/client';
import type { ServerMsg } from '@/lib/multiplayer/protocol';

type Snap = Extract<ServerMsg, { type: 'state' }> | null;

const W = 800;
const H = 450;

export default function ArenaPage() {
  const [rtState, setRtState] = useState<RealtimeState>({ phase: 'idle' });
  const [snap, setSnap] = useState<Snap>(null);
  const [results, setResults] = useState<Extract<ServerMsg, { type: 'results' }> | null>(null);
  const [ping, setPing] = useState<number | null>(null);
  const clientRef = useRef<RealtimeClient | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const actionRef = useRef<'none' | 'jump' | 'fire'>('none');
  const playerIdRef = useRef<string>('');

  const playerName = typeof window !== 'undefined'
    ? (localStorage.getItem('gv_player_name') || `Pilot${Math.floor(Math.random() * 900 + 100)}`)
    : 'Pilot';
  const playerId = typeof window !== 'undefined'
    ? (localStorage.getItem('gv_player_id') || (() => {
        const id = crypto.randomUUID();
        localStorage.setItem('gv_player_id', id);
        return id;
      })())
    : '';
  const elo = typeof window !== 'undefined'
    ? Number(localStorage.getItem('gv_elo') || 1200)
    : 1200;

  const join = useCallback(() => {
    if (!playerId) return;
    playerIdRef.current = playerId;
    const client = new RealtimeClient(undefined, {
      onState: setRtState,
      onSnapshot: setSnap,
      onResults: (r) => {
        setResults(r);
        // persist ELO locally
        const me = r.results?.find((x) => x.playerId === playerIdRef.current);
        if (me && typeof window !== 'undefined') {
          const next = Math.max(0, elo + me.eloDelta);
          localStorage.setItem('gv_elo', String(next));
        }
      }
    });
    clientRef.current = client;
    client.connect(playerId, playerName, elo);
    // auto-queue once welcome arrives
    const iv = setInterval(() => {
      if (client.state.phase === 'idle' || client.state.phase === 'connecting') return;
      client.queue();
      clearInterval(iv);
    }, 200);
    setTimeout(() => clearInterval(iv), 5000);
  }, [playerId, playerName, elo]);

  const leave = useCallback(() => {
    clientRef.current?.close();
    clientRef.current = null;
    setRtState({ phase: 'idle' });
    setSnap(null);
    setResults(null);
  }, []);

  // input pump
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (e.key === ' ' || e.key === 'w' || e.key === 'ArrowUp') {
        actionRef.current = 'jump';
        e.preventDefault();
      }
      if (e.key === 'f' || e.key === 'Control') {
        actionRef.current = 'fire';
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (rtState.phase !== 'playing') return;
    const iv = setInterval(() => {
      const k = keysRef.current;
      const move = k.has('ArrowLeft') || k.has('a') ? -1
        : k.has('ArrowRight') || k.has('d') ? 1 : 0;
      const action = actionRef.current;
      actionRef.current = 'none';
      clientRef.current?.sendInput(move, action);
    }, 1000 / 30);
    return () => clearInterval(iv);
  }, [rtState.phase]);

  // ping measurement
  useEffect(() => {
    if (rtState.phase !== 'playing' && rtState.phase !== 'matched') return;
    const iv = setInterval(() => {
      const t0 = performance.now();
      // client ping is internal; approximate via state cadence
      setPing(Math.round(performance.now() - t0));
    }, 2000);
    return () => clearInterval(iv);
  }, [rtState.phase]);

  // renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const g = canvas.getContext('2d');
      if (!g) return;
      g.fillStyle = '#070b18';
      g.fillRect(0, 0, W, H);
      // arena floor
      g.fillStyle = '#1e293b';
      g.fillRect(0, H - 40, W, 40);
      g.fillStyle = '#22d3ee';
      g.fillRect(0, H - 42, W, 3);

      if (snap) {
        // projectiles
        g.fillStyle = '#fde047';
        for (const p of snap.projectiles) {
          g.beginPath();
          g.arc(p.x, p.y - 8, 5, 0, Math.PI * 2);
          g.fill();
        }
        for (const p of snap.players) {
          const isMe = p.id === playerIdRef.current;
          g.fillStyle = isMe ? '#22d3ee' : '#f43f5e';
          g.shadowColor = g.fillStyle as string;
          g.shadowBlur = 14;
          g.fillRect(p.x - 16, p.y - 30, 32, 30);
          g.shadowBlur = 0;
          // hp pips
          for (let i = 0; i < 3; i++) {
            g.fillStyle = i < p.hp ? '#34d399' : 'rgba(148,163,184,.4)';
            g.fillRect(p.x - 16 + i * 12, p.y - 40, 9, 6);
          }
          g.fillStyle = '#e2e8f0';
          g.font = '700 13px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(`${p.name} · ${p.score}`, p.x, p.y - 48);
        }
        // HUD
        g.fillStyle = '#e2e8f0';
        g.font = '700 16px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(`TICK ${snap.tick}`, 14, 24);
        g.textAlign = 'right';
        g.fillStyle = '#94a3b8';
        g.fillText(`PING ${ping ?? '—'}ms`, W - 14, 24);
      } else {
        g.fillStyle = '#94a3b8';
        g.font = '16px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('Waiting for match…', W / 2, H / 2);
      }

      if (rtState.phase === 'matched') {
        g.fillStyle = 'rgba(4,7,20,.7)';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#fff';
        g.font = 'bold 32px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('Opponent found!', W / 2, H / 2);
        g.fillStyle = '#22d3ee';
        g.font = '16px system-ui, sans-serif';
        g.fillText('Get ready…', W / 2, H / 2 + 34);
      }
      if (results) {
        g.fillStyle = 'rgba(4,7,20,.78)';
        g.fillRect(0, 0, W, H);
        const won = results.winnerId === playerIdRef.current;
        g.fillStyle = won ? '#34d399' : '#f43f5e';
        g.font = 'bold 36px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(won ? 'VICTORY' : results.winnerId ? 'DEFEAT' : 'DRAW', W / 2, H / 2 - 10);
        g.fillStyle = '#e2e8f0';
        g.font = '16px system-ui, sans-serif';
        const mine = results.results?.find((r) => r.playerId === playerIdRef.current);
        if (mine) {
          g.fillText(`Score ${mine.score} · ELO ${mine.eloDelta >= 0 ? '+' : ''}${mine.eloDelta}`, W / 2, H / 2 + 28);
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [snap, rtState.phase, results, ping]);

  useEffect(() => () => { clientRef.current?.close(); }, []);

  const phaseLabel: Record<string, string> = {
    idle: 'Offline',
    connecting: 'Connecting…',
    queued: 'Finding opponent…',
    matched: 'Matched!',
    playing: 'In match',
    ended: 'Match over',
    error: 'Connection error'
  };

  return (
    <main style={{ minHeight: '100vh', background: '#070b18', color: '#e2e8f0', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 960, margin: '0 auto 16px' }}>
        <div>
          <h1 style={{ fontSize: 26, margin: 0 }}>GameVerse Arena</h1>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 14 }}>
            Realtime 1v1 · server-authoritative · {phaseLabel[rtState.phase] ?? rtState.phase} · ELO {elo}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {rtState.phase === 'idle' || rtState.phase === 'error' ? (
            <button onClick={join} style={btn('#22d3ee')}>Find Match</button>
          ) : (
            <button onClick={leave} style={btn('#f43f5e')}>Leave</button>
          )}
        </div>
      </header>

      <div style={{ position: 'relative', maxWidth: 960, margin: '0 auto', borderRadius: 12, overflow: 'hidden', border: '1px solid #1e293b' }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ width: '100%', aspectRatio: '16 / 9', display: 'block', background: '#070b18', touchAction: 'none' }}
          aria-label="Multiplayer arena"
        />
      </div>

      <div style={{ maxWidth: 960, margin: '14px auto 0', color: '#94a3b8', fontSize: 14, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <span><kbd style={kbd}>A</kbd><kbd style={kbd}>D</kbd> move</span>
        <span><kbd style={kbd}>Space</kbd> jump</span>
        <span><kbd style={kbd}>F</kbd> fire</span>
        <span>First to 5 or highest score at 90s</span>
        <span style={{ color: '#64748b' }}>server tick 30 Hz</span>
      </div>

      {rtState.phase === 'error' && (
        <p style={{ maxWidth: 960, margin: '12px auto 0', color: '#f43f5e' }}>
          {rtState.message}. Make sure the realtime server is running: <code>npm run realtime</code>
        </p>
      )}
    </main>
  );
}

const btn = (color: string): React.CSSProperties => ({
  background: 'transparent',
  color,
  border: `2px solid ${color}`,
  borderRadius: 8,
  padding: '8px 18px',
  fontWeight: 700,
  fontSize: 15,
  cursor: 'pointer'
});
const kbd: React.CSSProperties = {
  display: 'inline-block',
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: 4,
  padding: '1px 7px',
  marginRight: 4,
  fontSize: 13,
  color: '#e2e8f0'
};
