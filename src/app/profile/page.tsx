import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import AuthPanel from '@/components/auth/AuthPanel';
import AccountDelete from '@/components/profile/AccountDelete';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile', robots: { index: false, follow: false } };

export default async function ProfilePage() {
  const { lang } = await prefs();
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="panel p-6">
          <h1 className="text-xl font-extrabold">{t(lang, 'nav_profile')}</h1>
          <p className="mut tiny mt-2">{t(lang, 'sign_in_hint')}</p>
          <div className="mt-4"><AuthPanel labels={{ google: t(lang, 'sign_in_google'), captcha: t(lang, 'captcha_label'), phone: t(lang, 'phone_label'), send: t(lang, 'phone_send'), verify: t(lang, 'phone_verify'), or: t(lang, 'phone_or'), orMail: t(lang, 'email_or'), mail: t(lang, 'email_label'), mailSend: t(lang, 'email_send'), hint: t(lang, 'captcha_hint') }} /></div>
        </div>
      </div>
    );
  }
  const [favorites, reviews, sessions, downloads] = await Promise.all([
    q<{ id: number; title: string; slug: string }>(`SELECT g.id, g.title, g.slug FROM gameverse.favorites f JOIN gameverse.games g ON g.id = f.game_id WHERE f.user_id = $1 ORDER BY f.created_at DESC`, [user.id]),
    q<{ title: string; slug: string; rating: number; comment: string }>(`SELECT g.title, g.slug, r.rating, r.comment FROM gameverse.reviews r JOIN gameverse.games g ON g.id = r.game_id WHERE r.user_id = $1 ORDER BY r.created_at DESC`, [user.id]),
    q<{ title: string; score: number | null; completed_at: string }>(`SELECT g.title, p.score, p.completed_at FROM gameverse.play_sessions p JOIN gameverse.games g ON g.id = p.game_id WHERE p.user_id = $1 ORDER BY p.started_at DESC LIMIT 30`, [user.id]),
    q<{ title: string; source_url: string; created_at: string }>(`SELECT g.title, d.source_url, d.created_at FROM gameverse.downloads d JOIN gameverse.games g ON g.id = d.game_id WHERE d.user_id = $1 ORDER BY d.created_at DESC LIMIT 30`, [user.id])
  ]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="text-2xl font-extrabold">{user.username ?? user.email}</h1>
          <p className="mut tiny">{user.email} · {user.role}</p>
        </div>
        <AccountDelete label={t(lang, 'delete_account')} />
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-bold">{t(lang, 'favorites')}</h2>
        {favorites.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <ul className="mt-2 flex flex-wrap gap-2">{favorites.map((f) => <li key={f.id}><Link className="chip" href={`/games/${f.slug}`}>{f.title}</Link></li>)}</ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">{t(lang, 'play_history')}</h2>
        {sessions.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <table className="table mt-2"><tbody>
            {sessions.map((s, i) => <tr key={i}><td>{s.title}</td><td>{s.score ?? '—'}</td><td className="mut tiny">{s.completed_at ? new Date(s.completed_at).toISOString().slice(0, 16).replace('T', ' ') : ''}</td></tr>)}
          </tbody></table>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">{t(lang, 'download_history')}</h2>
        {downloads.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <table className="table mt-2"><tbody>
            {downloads.map((d, i) => <tr key={i}><td>{d.title}</td><td className="mut tiny">{new Date(d.created_at).toISOString().slice(0, 10)}</td></tr>)}
          </tbody></table>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">{t(lang, 'my_reviews')}</h2>
        {reviews.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <ul className="mt-2 flex flex-col gap-2">
            {reviews.map((r, i) => <li key={i} className="panel p-3 tiny"><Link className="navlink" href={`/games/${r.slug}`}>{r.title}</Link> ★{r.rating} {r.comment ? <span className="mut">— {r.comment}</span> : null}</li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
