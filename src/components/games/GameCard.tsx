import Link from 'next/link';
import type { GameRow } from '@/lib/games';
import type { Lang } from '@/lib/i18n';
import { t } from '@/lib/i18n';

export default function GameCard({ g, lang }: { g: GameRow; lang: Lang }) {
  const plays = Number(g.play_count ?? 0);
  return (
    <article className="panel card-game">
      <Link href={`/games/${g.slug}`} aria-label={g.title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.cover_image} alt={`${g.title} cover art`} width={640} height={360} loading="lazy" style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }} />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold" style={{ fontSize: 15 }}><Link href={`/games/${g.slug}`} className="no-underline" style={{ color: 'var(--text)' }}>{g.title}</Link></h3>
          {g.category_name ? <span className="badge">{g.category_name}</span> : null}
        </div>
        <p className="mut tiny" style={{ minHeight: 34 }}>{g.description}</p>
        <div className="flex flex-wrap gap-1">
          <span className={`badge ${g.game_type !== 'download' ? 'ok' : ''}`}>{g.game_type !== 'download' ? t(lang, 'live_tag') : t(lang, 'dl_tag')}</span>
          {g.platforms.slice(0, 3).map((p) => <span key={p} className="badge">{p}</span>)}
          <span className="badge">{plays} {t(lang, 'play_sessions')}</span>
          {g.rating_avg ? <span className="badge ok">★ {Number(g.rating_avg).toFixed(1)} ({g.rating_count})</span> : null}
        </div>
        <div className="mt-auto flex gap-2 pt-2">
          {g.game_type !== 'download' ? <Link className="btn small green" href={`/play/${g.slug}`}>{t(lang, 'play_now')}</Link> : null}
          {g.game_type !== 'play' ? <Link className="btn small" href={`/games/${g.slug}#download`}>{t(lang, 'download')}</Link> : null}
        </div>
      </div>
    </article>
  );
}
