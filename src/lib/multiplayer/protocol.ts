/* Shared WebSocket protocol types for GameVerse realtime.
   Kept dependency-free so client, server and tests all import the same shapes. */

export type ClientMsg =
  | { type: 'hello'; id: string; name: string; elo?: number }
  | { type: 'queue' }
  | { type: 'leave_queue' }
  | { type: 'input'; seq: number; move: -1 | 0 | 1; action: 'none' | 'jump' | 'fire' }
  | { type: 'ping'; t: number }
  | { type: 'forfeit' };

export type ServerMsg =
  | { type: 'welcome'; serverTime: number; tickRate: number }
  | { type: 'queued'; position: number }
  | { type: 'left_queue' }
  | { type: 'matched'; roomId: string; you: string; warmupMs: number; winScore: number }
  | {
      type: 'state';
      tick: number;
      now: number;
      players: {
        id: string; name: string; x: number; y: number;
        hp: number; score: number; facing: -1 | 1; connected: boolean;
      }[];
      projectiles: { x: number; y: number; owner: string }[];
      events: string[];
      finished: boolean;
      winnerId: string | null;
    }
  | { type: 'results'; roomId: string; winnerId: string | null; results?: { playerId: string; score: number; eloDelta: number }[]; forfeit?: string; disconnect?: string }
  | { type: 'pong'; t: number; serverTime: number };

export const DEFAULT_REALTIME_URL =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_REALTIME_URL) ||
  'ws://localhost:8787';
