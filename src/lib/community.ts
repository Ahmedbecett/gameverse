/* G3 — community core. Posting is a membership benefit validated SERVER-SIDE
   (hasBenefit 'community_post'); reading is open to everyone. */
import { q, one, exec } from './db';
import type { SessionUser } from './auth';
import { hasBenefit } from './membership';

export type PostRow = {
  id: number; body: string; game_id: number | null; created_at: string; edited_at: string | null;
  user_id: string; username: string | null; avatar: string | null;
  author_tier?: string | null;
  game_title?: string | null;
  game_slug?: string | null;
  reactions: number;
  likes?: number;
  loves?: number;
  ggs?: number;
  comments: number;
  my_reaction: string | null;
  am_following?: boolean;
};

const POST_SELECT = `
  SELECT p.id, p.body, p.game_id, p.created_at, p.edited_at, p.user_id, u.username, u.avatar,
         CASE WHEN m.tier IS NOT NULL AND (m.expires_at IS NULL OR m.expires_at > now()) THEN m.tier ELSE 'free' END AS author_tier,
         g.title AS game_title, g.slug AS game_slug,
         (SELECT count(*)::int FROM gameverse.post_reactions r WHERE r.post_id = p.id) AS reactions,
         (SELECT count(*)::int FROM gameverse.post_reactions r WHERE r.post_id = p.id AND r.kind = 'like') AS likes,
         (SELECT count(*)::int FROM gameverse.post_reactions r WHERE r.post_id = p.id AND r.kind = 'love') AS loves,
         (SELECT count(*)::int FROM gameverse.post_reactions r WHERE r.post_id = p.id AND r.kind = 'gg') AS ggs,
         (SELECT count(*)::int FROM gameverse.post_comments c WHERE c.post_id = p.id AND c.deleted_at IS NULL) AS comments
    FROM gameverse.posts p
    JOIN gameverse.users u ON u.id = p.user_id
    LEFT JOIN gameverse.memberships m ON m.user_id = p.user_id
    LEFT JOIN gameverse.games g ON g.id = p.game_id
   WHERE p.deleted_at IS NULL`;

export async function feed(limit = 30, before?: string, viewer?: SessionUser | null): Promise<PostRow[]> {
  const rows = await q<PostRow>(
    `${POST_SELECT} AND ($2::timestamptz IS NULL OR p.created_at < $2)
     ORDER BY p.created_at DESC LIMIT $1`,
    [limit, before ?? null]);
  if (!viewer) return rows.map((r) => ({ ...r, my_reaction: null, am_following: false }));
  const [mine, follows] = await Promise.all([
    q<{ post_id: number; kind: string }>(`SELECT post_id, kind FROM gameverse.post_reactions WHERE user_id = $1`, [viewer.id]),
    q<{ followed_id: string }>(`SELECT followed_id FROM gameverse.follows WHERE follower_id = $1`, [viewer.id])
  ]);
  const map = new Map(mine.map((m) => [m.post_id, m.kind]));
  const fset = new Set(follows.map((f) => f.followed_id));
  return rows.map((r) => ({ ...r, my_reaction: map.get(r.id) ?? null, am_following: fset.has(r.user_id) }));
}

export async function createPost(user: SessionUser, body: string, gameId?: number | null): Promise<PostRow> {
  const allowed = await hasBenefit(user, 'community_post');
  if (!allowed) { const e = new Error('benefit-required'); throw e; }
  const clean = String(body ?? '').trim().slice(0, 2000);
  if (!clean) throw new Error('empty-post');
  const row = await one<PostRow>(
    `INSERT INTO gameverse.posts (user_id, body, game_id) VALUES ($1, $2, $3)
     RETURNING id, body, game_id, created_at, edited_at, user_id`, [user.id, clean, gameId ?? null]);
  return { ...row!, username: user.username, avatar: user.avatar, reactions: 0, likes: 0, loves: 0, ggs: 0, comments: 0, my_reaction: null };
}

export async function commentsFor(postId: number, _viewer?: SessionUser | null) {
  return q<{ id: number; body: string; created_at: string; user_id: string; username: string | null; avatar: string | null; author_tier: string }>(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.username, u.avatar,
            CASE WHEN m.tier IS NOT NULL AND (m.expires_at IS NULL OR m.expires_at > now()) THEN m.tier ELSE 'free' END AS author_tier
       FROM gameverse.post_comments c
       JOIN gameverse.users u ON u.id = c.user_id
       LEFT JOIN gameverse.memberships m ON m.user_id = c.user_id
      WHERE c.post_id = $1 AND c.deleted_at IS NULL ORDER BY c.created_at`, [postId]);
}

export async function createComment(user: SessionUser, postId: number, body: string): Promise<void> {
  const allowed = await hasBenefit(user, 'community_post');
  if (!allowed) throw new Error('benefit-required');
  const clean = String(body ?? '').trim().slice(0, 1000);
  if (!clean) throw new Error('empty-comment');
  const post = await one<{ user_id: string }>(`SELECT user_id FROM gameverse.posts WHERE id = $1 AND deleted_at IS NULL`, [postId]);
  if (!post) throw new Error('post-not-found');
  await exec(`INSERT INTO gameverse.post_comments (post_id, user_id, body) VALUES ($1, $2, $3)`, [postId, user.id, clean]);
  if (post.user_id !== user.id) {
    await exec(
      `INSERT INTO gameverse.notifications (user_id, kind, body, link) VALUES ($1, 'comment', $2, $3)`,
      [post.user_id, clean.slice(0, 140), `/community#post-${postId}`]);
  }
}

export async function toggleReaction(user: SessionUser, postId: number, kind: string): Promise<'added' | 'removed'> {
  const valid = ['like', 'love', 'gg'].includes(kind);
  if (!valid) throw new Error('bad-kind');
  const existing = await one<{ id: number; kind: string }>(`SELECT id, kind FROM gameverse.post_reactions WHERE post_id = $1 AND user_id = $2`, [postId, user.id]);
  if (existing) {
    if (existing.kind === kind) {
      await exec(`DELETE FROM gameverse.post_reactions WHERE id = $1`, [existing.id]);
      return 'removed';
    }
    await exec(`UPDATE gameverse.post_reactions SET kind = $1 WHERE id = $2`, [kind, existing.id]);
    return 'added';
  }
  await exec(`INSERT INTO gameverse.post_reactions (post_id, user_id, kind) VALUES ($1, $2, $3)`, [postId, user.id, kind]);
  const post = await one<{ user_id: string }>(`SELECT user_id FROM gameverse.posts WHERE id = $1`, [postId]);
  if (post && post.user_id !== user.id) {
    await exec(`INSERT INTO gameverse.notifications (user_id, kind, body, link) VALUES ($1, 'reaction', $2, $3)`,
      [post.user_id, kind, `/community#post-${postId}`]);
  }
  return 'added';
}

export async function toggleFollow(user: SessionUser, targetId: string): Promise<'followed' | 'unfollowed'> {
  if (targetId === user.id) throw new Error('self-follow');
  const target = await one(`SELECT id FROM gameverse.users WHERE id = $1`, [targetId]);
  if (!target) throw new Error('user-not-found');
  const existing = await one(`SELECT 1 FROM gameverse.follows WHERE follower_id = $1 AND followed_id = $2`, [user.id, targetId]);
  if (existing) {
    await exec(`DELETE FROM gameverse.follows WHERE follower_id = $1 AND followed_id = $2`, [user.id, targetId]);
    return 'unfollowed';
  }
  await exec(`INSERT INTO gameverse.follows (follower_id, followed_id) VALUES ($1, $2)`, [user.id, targetId]);
  await exec(`INSERT INTO gameverse.notifications (user_id, kind, body, link) VALUES ($1, 'follow', $2, $3)`,
    [targetId, user.username ?? '', `/players/${encodeURIComponent(user.username ?? '')}`]);
  return 'followed';
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const row = await one<{ n: number }>(`SELECT count(*)::int AS n FROM gameverse.notifications WHERE user_id = $1 AND read_at IS NULL`, [userId]);
  return row?.n ?? 0;
}

export async function notificationsFor(user: SessionUser, limit = 50) {
  return q<{ id: number; kind: string; body: string; link: string; read_at: string | null; created_at: string }>(
    `SELECT id, kind, body, link, read_at, created_at FROM gameverse.notifications
      WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`, [user.id, limit]);
}

export async function markNotificationsRead(user: SessionUser): Promise<void> {
  await exec(`UPDATE gameverse.notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`, [user.id]);
}

export async function reportContent(user: SessionUser, target: { postId?: number; commentId?: number }, reason: string): Promise<void> {
  const clean = String(reason ?? '').trim().slice(0, 500);
  if (clean.length < 3) throw new Error('bad-reason');
  await exec(
    `INSERT INTO gameverse.community_reports (reporter_id, post_id, comment_id, reason) VALUES ($1, $2, $3, $4)`,
    [user.id, target.postId ?? null, target.commentId ?? null, clean]);
}
