/* Social graph: friends, requests, presence, direct messages.
   Pure domain logic — persistence is handled by API routes via db.ts.
   Headless-testable. */

export type FriendshipStatus = 'none' | 'outgoing' | 'incoming' | 'friends' | 'blocked';

export type FriendRequest = {
  fromId: string;
  toId: string;
  createdAt: number;
};

export type Presence = {
  userId: string;
  state: 'offline' | 'online' | 'in-game';
  gameSlug?: string;
  lastSeen: number;
};

export type DirectMessage = {
  id: string;
  fromId: string;
  toId: string;
  body: string;
  at: number;
  readAt: number | null;
};

export const MAX_MESSAGE_LEN = 500;
export const MAX_FRIENDS = 200;
export const MAX_PENDING = 50;
export const PRESENCE_TTL_MS = 90_000;

/** Sanitize a chat message. Returns null when unusable. */
export function sanitizeMessage(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_MESSAGE_LEN) return null;
  // strip C0 control characters (keep nothing below 0x20 except what survived trim)
  let clean = '';
  for (const ch of trimmed) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x20 || code === 0x09) clean += ch;
  }
  return clean.length ? clean : null;
}

export function relationship(
  me: string,
  other: string,
  requests: FriendRequest[],
  blocked: Set<string>
): FriendshipStatus {
  if (me === other) return 'none';
  if (blocked.has(other)) return 'blocked';
  const out = requests.find((r) => r.fromId === me && r.toId === other);
  if (out) return 'outgoing';
  const inc = requests.find((r) => r.fromId === other && r.toId === me);
  if (inc) return 'incoming';
  return 'none';
}

export type FriendStateInput = {
  me: string;
  other: string;
  friendIds: Set<string>;
  requests: FriendRequest[];
  blocked: Set<string>;
};

export function friendState(input: FriendStateInput): FriendshipStatus {
  const base = relationship(input.me, input.other, input.requests, input.blocked);
  if (base !== 'none') return base;
  return input.friendIds.has(input.other) ? 'friends' : 'none';
}

/** Accept a request; returns updated lists or an error code. */
export function acceptRequest(
  requests: FriendRequest[],
  friendIds: Set<string>,
  fromId: string,
  toId: string,
  maxFriends = MAX_FRIENDS
): { ok: true; requests: FriendRequest[]; friendIds: Set<string> }
| { ok: false; error: 'not_found' | 'friend_limit' } {
  const idx = requests.findIndex((r) => r.fromId === fromId && r.toId === toId);
  if (idx < 0) return { ok: false, error: 'not_found' };
  if (friendIds.size >= maxFriends) return { ok: false, error: 'friend_limit' };
  const next = requests.filter((_, i) => i !== idx);
  const ids = new Set(friendIds);
  ids.add(fromId);
  return { ok: true, requests: next, friendIds: ids };
}

/** Send a request with basic etiquette rules. */
export function sendRequest(
  requests: FriendRequest[],
  friendIds: Set<string>,
  blocked: Set<string>,
  fromId: string,
  toId: string,
  now = Date.now(),
  maxPending = MAX_PENDING
): { ok: true; requests: FriendRequest[] }
| { ok: false; error: 'self' | 'already_friends' | 'already_pending' | 'blocked' | 'pending_limit' } {
  if (fromId === toId) return { ok: false, error: 'self' };
  if (friendIds.has(toId)) return { ok: false, error: 'already_friends' };
  if (blocked.has(toId)) return { ok: false, error: 'blocked' };
  const pending = requests.filter((r) => r.fromId === fromId || r.toId === fromId);
  if (pending.length >= maxPending) return { ok: false, error: 'pending_limit' };
  const exists = requests.some(
    (r) => (r.fromId === fromId && r.toId === toId) || (r.fromId === toId && r.toId === fromId)
  );
  if (exists) return { ok: false, error: 'already_pending' };
  return { ok: true, requests: [...requests, { fromId, toId, createdAt: now }] };
}

/** Presence is fresh when seen within TTL. */
export function isOnline(p: Presence | undefined, now = Date.now()): boolean {
  return !!p && now - p.lastSeen <= PRESENCE_TTL_MS;
}

export function presenceLabel(p: Presence | undefined, now = Date.now()): Presence['state'] {
  if (!isOnline(p, now)) return 'offline';
  return p!.state === 'in-game' && p!.gameSlug ? 'in-game' : 'online';
}

/** Conversation ordering + read receipts. */
export function conversationOf(msgs: DirectMessage[], a: string, b: string): DirectMessage[] {
  return msgs
    .filter(
      (m) =>
        (m.fromId === a && m.toId === b) ||
        (m.fromId === b && m.toId === a)
    )
    .sort((x, y) => x.at - y.at);
}

export function unreadCount(msgs: DirectMessage[], me: string, other: string): number {
  return msgs.filter(
    (m) => m.fromId === other && m.toId === me && m.readAt === null
  ).length;
}

export function markRead(msgs: DirectMessage[], me: string, other: string, now = Date.now()): DirectMessage[] {
  return msgs.map((m) =>
    m.fromId === other && m.toId === me && m.readAt === null
      ? { ...m, readAt: now }
      : m
  );
}

/** Feed-style mutuals: friends of friends suggestion, capped. */
export function suggestFriends(
  me: string,
  friendIds: Set<string>,
  graph: Map<string, Set<string>>,
  limit = 8
): { userId: string; mutuals: number }[] {
  const mutuals = new Map<string, number>();
  for (const f of friendIds) {
    const theirFriends = graph.get(f);
    if (!theirFriends) continue;
    for (const cand of theirFriends) {
      if (cand === me || friendIds.has(cand)) continue;
      mutuals.set(cand, (mutuals.get(cand) ?? 0) + 1);
    }
  }
  return [...mutuals.entries()]
    .map(([userId, count]) => ({ userId, mutuals: count }))
    .sort((a, b) => b.mutuals - a.mutuals)
    .slice(0, limit);
}
