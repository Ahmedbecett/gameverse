import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import type { GameRow } from '@/lib/games';
import type { Lang } from '@/lib/i18n';
import { t } from '@/lib/i18n';
import { originalCover } from '@/lib/cover';

/* Phase-2 game card: 16:9 art frame with gradient scrim, category badge on art,
   hover/focus play CTA, standardized info stack and action row. */
export default function GameCard({ g, lang }: { g: GameRow; lang: Lang }) {
  const plays = Number(g.play_count ?? 0);
  const isPlay = g.game_type !== 'download';
  return (
    <article className="panel card-game">
      <Link href={isPlay ? `/play/${g.slug}` : `/games/${g.slug}`} aria-label={g.title} className="no-underline">
        <span className="art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <GameCover src={originalCover(g.cover_image)} alt={`${g.title} cover art`} width={640} height={360} loading="lazy" />
          {g.category_name ? <span className="badge art-badge" style={{ background: 'color-mix(in srgb, var(--bg) 70%, transparent)' }}>{g.category_name}</span> : null}
          <span className="art-cta" aria-hidden="true">
            {isPlay
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>}
          </span>
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-bold" style={{ fontSize: 15.5, lineHeight: 1.25 }}>
          <Link href={`/games/${g.slug}`} className="no-underline" style={{ color: 'var(--text)' }}>{g.title}</Link>
        </h3>
        <p className="mut tiny" style={{ minHeight: 34 }}>{g.description}</p>
        <div className="flex flex-wrap gap-1">
          <span className={`badge ${isPlay ? 'ok' : ''}`}>{isPlay ? t(lang, 'live_tag') : t(lang, 'dl_tag')}</span>
          {g.platforms.slice(0, 3).map((p) => <span key={p} className="badge">{p}</span>)}
          <span className="badge">{plays.toLocaleString('en-US')} {t(lang, 'play_sessions')}</span>
          {g.rating_avg ? <span className="badge ok">★ {Number(g.rating_avg).toFixed(1)} ({g.rating_count})</span> : null}
        </div>
        <div className="mt-auto flex gap-2 pt-2">
          {isPlay ? <Link className="btn small green" href={`/play/${g.slug}`}>{t(lang, 'play_now')}</Link> : null}
          {g.game_type !== 'play' ? <Link className="btn small ghost" href={`/games/${g.slug}#download`}>{t(lang, 'download')}</Link> : null}
        </div>
      </div>
    </article>
  );
}
