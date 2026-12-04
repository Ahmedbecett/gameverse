import { q, one, exec } from '@/lib/db';
import { sendMail } from '@/lib/mail';
import { canonicalOrigin } from '@/lib/origin';

/* Weekly digest built ONLY from the recipient's real rows (sessions, best scores,
   badges). Opt-in only; every attempt is logged in digest_sends. No marketing lists,
   no third-party sender: same Brevo transactional account as the OTP flow. */
export async function buildDigest(userId: string): Promise<{ subject: string; text: string } | null> {
  const user = await one<{ username: string | null; email: string }>(
    `SELECT username, email FROM gameverse.users WHERE id = $1`, [userId]
  );
  if (!user) return null;
  const [sessions, badges] = await Promise.all([
    q<{ title: string; plays: number; best: number }>(
      `SELECT g.title, count(*)::int AS plays, max(p.score) AS best
         FROM gameverse.play_sessions p JOIN gameverse.games g ON g.id = p.game_id
        WHERE p.user_id = $1 AND COALESCE(p.completed_at, p.started_at) > now() - interval '7 days'
        GROUP BY g.title ORDER BY best DESC LIMIT 5`, [userId]
    ),
    q<{ name: string; icon: string }>(
      `SELECT a.name, a.icon FROM gameverse.user_achievements ua JOIN gameverse.achievements a ON a.id = ua.achievement_id
        WHERE ua.user_id = $1 AND ua.awarded_at > now() - interval '7 days' ORDER BY ua.awarded_at LIMIT 5`, [userId]
    )
  ]);
  const totalPlays = sessions.reduce((s, r) => s + r.plays, 0);
  const siteBase = canonicalOrigin();
  const lines: string[] = [
    `Hello ${user.username ?? 'player'},`,
    '',
    `Your GameVerse week (last 7 days):`,
    totalPlays ? `- ${totalPlays} play session(s) across ${sessions.length} game(s).` : `- No play sessions this week — your games are waiting at ${siteBase}/games`,
    ...sessions.map((s) => `  · ${s.title}: ${s.plays} play(s), best score ${s.best ?? 0}`),
    badges.length ? `- New badge(s): ${badges.map((b) => `${b.icon} ${b.name}`).join(', ')}` : '- No new badges this week.',
    '',
    'You receive this because you opted in from Settings > weekly digest.',
    'Opt out any time from the same switch; no other mail is sent from this list.',
    '',
    '— GameVerse'
  ];
  return { subject: 'Your GameVerse week', text: lines.join('\n') };
}

export async function sendDigestTo(userId: string): Promise<'accepted' | 'failed'> {
  const user = await one<{ email: string }>(`SELECT email FROM gameverse.users WHERE id = $1`, [userId]);
  const d = await buildDigest(userId);
  if (!user || !d) return 'failed';
  const ok = await sendMail(user.email, d.subject, d.text);
  await exec(`INSERT INTO gameverse.digest_sends (user_id, status, detail) VALUES ($1, $2, $3)`,
    [userId, ok ? 'accepted' : 'failed', ok ? 'brevo 201' : 'brevo rejected or unreachable']);
  return ok ? 'accepted' : 'failed';
}

/* Shared weekly run used by BOTH the owner endpoint and the Vercel cron:
   opted-in users not mailed in the last 6 days, logged per recipient. */
export async function runWeeklyDigest(): Promise<{ due: number; sent: number; failed: number; optedIn: number }> {
  const due = await q<{ id: string }>(
    `SELECT id FROM gameverse.users
      WHERE digest_optin = true AND (digest_last_sent IS NULL OR digest_last_sent < now() - interval '6 days')
      ORDER BY created_at LIMIT 200`
  );
  let sent = 0, failed = 0;
  for (const u of due) {
    const st = await sendDigestTo(u.id);
    if (st === 'accepted') { sent++; await exec(`UPDATE gameverse.users SET digest_last_sent = now() WHERE id = $1`, [u.id]); }
    else failed++;
  }
  const optedIn = await q<{ n: number }>(`SELECT count(*)::int AS n FROM gameverse.users WHERE digest_optin = true`);
  return { due: due.length, sent, failed, optedIn: optedIn[0]?.n ?? 0 };
}
