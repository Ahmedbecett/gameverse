import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { userAchievements } from '@/lib/achievements';

/* GDPR-style data portability: everything we store about the signed-in user,
   as one JSON download. Nothing else is included (no other users' data, no secrets). */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const [profile, favorites, reviews, sessions, downloads, digestSends, achievements] = await Promise.all([
    q(`SELECT username, email, created_at, profile_public, digest_optin FROM gameverse.users WHERE id = $1`, [user.id]),
    q(`SELECT g.title, g.slug, f.created_at FROM gameverse.favorites f JOIN gameverse.games g ON g.id = f.game_id WHERE f.user_id = $1 ORDER BY f.created_at`, [user.id]),
    q(`SELECT g.title, r.rating, r.comment AS body, r.created_at FROM gameverse.reviews r JOIN gameverse.games g ON g.id = r.game_id WHERE r.user_id = $1 ORDER BY r.created_at`, [user.id]),
    q(`SELECT g.title, p.score, p.duration_sec, p.started_at, p.completed_at FROM gameverse.play_sessions p JOIN gameverse.games g ON g.id = p.game_id WHERE p.user_id = $1 ORDER BY p.started_at DESC LIMIT 5000`, [user.id]),
    q(`SELECT g.title, d.created_at FROM gameverse.downloads d JOIN gameverse.games g ON g.id = d.game_id WHERE d.user_id = $1 ORDER BY d.created_at`, [user.id]),
    q(`SELECT status, created_at FROM gameverse.digest_sends WHERE user_id = $1 ORDER BY created_at`, [user.id]),
    userAchievements(user.id)
  ]);
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'GameVerse',
    profile: profile[0] ?? null,
    favorites, reviews, achievements,
    playSessions: sessions,
    downloads,
    digestSends,
    note: 'Complete copy of the data GameVerse stores about this account. Delete it any time from Settings.'
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="gameverse-my-data.json"`,
      'Cache-Control': 'no-store'
    }
  });
}
