import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { q, one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { userAchievements } from '@/lib/achievements';
import { membershipFor } from '@/lib/membership';
import MemberBadge from '@/components/membership/MemberBadge';
import { originalCover } from '@/lib/cover';
import AccountDelete from '@/components/profile/AccountDelete';
import SettingsPanel from '@/components/profile/SettingsPanel';
import SessionsPanel from '@/components/profile/SessionsPanel';
import RewardsPanel from '@/components/profile/RewardsPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile', robots: { index: false, follow: false } };

export default async function ProfilePage() {
  const { lang } = await prefs();
  const user = await currentUser();
  if (!user) redirect('/login');
  const me = await one<{ profile_public: boolean; digest_optin: boolean }>(`SELECT profile_public, digest_optin FROM gameverse.users WHERE id = $1`, [user.id]);
  const [favorites, reviews, sessions, downloads, badges, membership] = await Promise.all([
    q<{ id: number; title: string; slug: string; cover_image: string; platforms: string[] }>(`SELECT g.id, g.title, g.slug, g.cover_image, g.platforms FROM gameverse.favorites f JOIN gameverse.games g ON g.id = f.game_id WHERE f.user_id = $1 ORDER BY f.created_at DESC`, [user.id]),
    q<{ title: string; slug: string; rating: number; comment: string }>(`SELECT g.title, g.slug, r.rating, r.comment FROM gameverse.reviews r JOIN gameverse.games g ON g.id = r.game_id WHERE r.user_id = $1 ORDER BY r.created_at DESC`, [user.id]),
    q<{ title: string; score: number | null; completed_at: string }>(`SELECT g.title, p.score, p.completed_at FROM gameverse.play_sessions p JOIN gameverse.games g ON g.id = p.game_id WHERE p.user_id = $1 ORDER BY p.started_at DESC LIMIT 30`, [user.id]),
    q<{ title: string; source_url: string; created_at: string }>(`SELECT g.title, d.source_url, d.created_at FROM gameverse.downloads d JOIN gameverse.games g ON g.id = d.game_id WHERE d.user_id = $1 ORDER BY d.created_at DESC LIMIT 30`, [user.id]),
    userAchievements(user.id),
    membershipFor(user)
  ]);
  const menu = [
    { href: '/for-you', label: t(lang, 'nav_for_you'), icon: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /> },
    { href: '/library', label: t(lang, 'nav_library'), icon: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /> },
    { href: '/membership', label: t(lang, 'nav_membership'), icon: <path d="M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z" /> },
    { href: '#favorites', label: t(lang, 'favorites'), icon: <path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.5 12 20 12 20z" /> },
    { href: '#achievements', label: t(lang, 'achievements'), icon: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a2 2 0 0 0 2 4M17 6h3a2 2 0 0 1-2 4" /> },
    { href: '/dev', label: t(lang, 'nav_dev'), icon: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13 4l-2 16" /> },
    { href: '#history', label: t(lang, 'play_history'), icon: <path d="M12 7v5l3 3M21 12a9 9 0 1 1-9-9" /> },
    { href: '#downloads', label: t(lang, 'download_history'), icon: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" /> },
    { href: '#reviews', label: t(lang, 'my_reviews'), icon: <path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.1L12 17l-5.6 3 1.2-6.1L3 9.6l6.3-.8z" /> },
    { href: '#settings', label: t(lang, 'settings'), icon: <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /> },
    { href: '/privacy', label: t(lang, 'footer_privacy'), icon: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /> }
  ];
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[280px_1fr]">
      <aside className="panel h-fit p-5" data-testid="profile-side">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center font-extrabold" style={{ width: 52, height: 52, borderRadius: 999, background: 'linear-gradient(135deg, var(--electric), var(--violet))', color: '#fff', fontSize: 20 }}>
            {(user.username ?? user.email).slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="block truncate font-extrabold">{user.username ?? user.email}</span>
              <MemberBadge tier={membership.tier} />
            </span>
            <span className="mut tiny block truncate">{user.email}</span>
            {user.username ? (
              <Link href={`/players/${encodeURIComponent(user.username)}`} className="navlink tiny" style={{ color: 'var(--electric)' }}>
                {t(lang, 'player_profile')} →
              </Link>
            ) : null}
          </span>
        </div>
        <nav className="mt-5 flex flex-col gap-1">
          {menu.map((m) => (
            <a key={m.href} className="navlink flex items-center gap-2" href={m.href} style={{ padding: '8px 6px', borderRadius: 8 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{m.icon}</svg>
              {m.label}
            </a>
          ))}
        </nav>
        <div id="settings" className="mt-5 border-t pt-4" style={{ borderColor: 'var(--line)' }}>
          <SettingsPanel lang={lang} profilePublic={me?.profile_public ?? true} digestOptIn={me?.digest_optin ?? false} labels={{ language: t(lang, 'language'), theme: t(lang, 'theme'), dark: t(lang, 'dark'), light: t(lang, 'light'), signOut: t(lang, 'sign_out'), profilePublic: t(lang, 'profile_public_label'), deleteAccount: t(lang, 'delete_account'), deleteConfirm: t(lang, 'delete_confirm'), digestOptIn: t(lang, 'digest_label'), digestHint: t(lang, 'digest_hint'), digestPreview: t(lang, 'digest_preview'), exportData: t(lang, 'export_my_data') }} />
          <div className="mt-3"><AccountDelete label={t(lang, 'delete_account')} /></div>
        </div>
      </aside>

      <div className="flex flex-col gap-6">
        <section id="achievements" className="panel p-5" data-testid="achievements">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'achievements')}</h2>
            <Link className="navlink tiny" href="/achievements">{t(lang, 'ach_view_all')} →</Link>
          </div>
          <p className="mut tiny mt-1">{t(lang, 'achievements_sub')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {badges.length === 0 ? <p className="mut tiny">—</p> : badges.map((b) => (
              <span key={b.key} className="panel flex items-center gap-2 p-2 tiny" title={`${lang === 'ar' ? b.description_ar : b.description} · ${new Date(b.awarded_at).toISOString().slice(0, 10)}`} data-testid={`badge-${b.key}`}>
                <span aria-hidden="true" style={{ fontSize: 18 }}>{b.icon}</span>
                <span><strong className="block" style={{ fontSize: 12 }}>{lang === 'ar' && b.name_ar ? b.name_ar : b.name}</strong>
                  <span className="mut">{lang === 'ar' && b.description_ar ? b.description_ar : b.description}</span></span>
              </span>
            ))}
          </div>
        </section>

        <section id="favorites" className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'favorites')}</h2>
          {favorites.length === 0 ? <p className="mut tiny mt-2">—</p> : (
            <ul className="mt-3 flex flex-col gap-3">
              {favorites.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <GameCover src={originalCover(f.cover_image)} alt={`${f.title} cover art`} width={96} height={54} loading="lazy" style={{ width: 72, height: 40, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }} />
                  <Link href={`/games/${f.slug}`} className="no-underline" style={{ color: 'var(--text)' }}><strong style={{ fontSize: 14 }}>{f.title}</strong></Link>
                  <span className="flex gap-1">{f.platforms.slice(0, 2).map((p) => <span key={p} className="badge">{p}</span>)}</span>
                  <span className="mut ms-auto" aria-hidden="true" style={{ color: 'var(--violet)' }}>♥</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="history" className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'play_history')}</h2>
          {sessions.length === 0 ? <p className="mut tiny mt-2">—</p> : (
            <table className="table mt-2"><tbody>
              {sessions.map((s, i) => <tr key={i}><td>{s.title}</td><td>{s.score ?? '—'}</td><td className="mut tiny">{s.completed_at ? new Date(s.completed_at).toISOString().slice(0, 16).replace('T', ' ') : ''}</td></tr>)}
            </tbody></table>
          )}
        </section>

        <section id="downloads" className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'download_history')}</h2>
          {downloads.length === 0 ? <p className="mut tiny mt-2">—</p> : (
            <table className="table mt-2"><tbody>
              {downloads.map((d, i) => <tr key={i}><td>{d.title}</td><td className="mut tiny">{d.source_url ? new URL(d.source_url).hostname : ''}</td><td className="mut tiny">{new Date(d.created_at).toISOString().slice(0, 10)}</td></tr>)}
            </tbody></table>
          )}
        </section>

        <section id="reviews" className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'my_reviews')}</h2>
          {reviews.length === 0 ? <p className="mut tiny mt-2">—</p> : (
            <ul className="mt-2 flex flex-col gap-2">
              {reviews.map((r, i) => <li key={i} className="panel p-3 tiny"><Link className="navlink" href={`/games/${r.slug}`}>{r.title}</Link> ★{r.rating} {r.comment ? <span className="mut">— {r.comment}</span> : null}</li>)}
            </ul>
          )}
        </section>
        <SessionsPanel labels={{ title: t(lang, 'sessions_title'), current: t(lang, 'current_session'), revoke: t(lang, 'revoke'), revokeOthers: t(lang, 'revoke_others'), none: t(lang, 'no_sessions'), unknown: t(lang, 'session_unknown') }} />
        <RewardsPanel labels={{ rw_title: t(lang, 'rw_title'), rw_sub: t(lang, 'rw_sub'), rw_claim: t(lang, 'rw_claim'), rw_claimed: t(lang, 'rw_claimed'), rw_streak: t(lang, 'rw_streak'), rw_longest: t(lang, 'rw_longest'), rw_points: t(lang, 'rw_points'), rw_next: t(lang, 'rw_next'), rw_got: t(lang, 'rw_got') }} />
      </div>
    </div>
  );
}
