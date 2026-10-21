import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { one } from '@/lib/db';
import { site, langAlternates } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Press & media kit — GameVerse',
    description: 'Facts, brand assets, advertising inventory and partnership channels for journalists and advertisers. Every number on this page is read live from our database.',
    alternates: { canonical: '/press', languages: langAlternates(`${site.url}/press`) }
  };
}

/* Journalist/advertiser kit. Honesty rule: only live DB counts and real channels;
   no audience projections, no invented press quotes, revenue-share status stated as-is. */
export default async function PressPage() {
  const { lang } = await prefs();
  const c = await one<{ games: string; originals: string; downloads: string; cats: string; sessions: string; langs: string }>(
    `SELECT (SELECT count(*) FROM gameverse.games WHERE status='published')::text AS games,
            (SELECT count(*) FROM gameverse.games WHERE status='published' AND engine IS NOT NULL)::text AS originals,
            (SELECT count(*) FROM gameverse.games WHERE status='published' AND game_type <> 'play')::text AS downloads,
            (SELECT count(*) FROM gameverse.categories)::text AS cats,
            (SELECT count(*) FROM gameverse.play_sessions)::text AS sessions,
            '7'::text AS langs`
  );
  const asOf = new Date().toISOString().slice(0, 10);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }} data-testid="press-kit">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'press_kit') }]} />
      <h1 className="text-3xl font-extrabold">{t(lang, 'press_kit')}</h1>
      <p className="mut tiny">Facts verified live from the platform database · as of {asOf}</p>

      <h2 className="mt-8 text-xl font-bold">The platform in numbers</h2>
      <ul className="mt-2 list-disc ps-6">
        <li>{c?.games ?? 0} published games across {c?.cats ?? 0} categories.</li>
        <li>{c?.originals ?? 0} originals built in-house by GameVerse Studio; {c?.downloads ?? 0} curated open-source download titles linked to their official releases.</li>
        <li>{c?.sessions ?? 0} recorded play sessions powering leaderboards, challenges and public player profiles.</li>
        <li>Interface localized in {c?.langs} languages (EN, AR, FR, ES, PT-BR, TR, ID) with RTL support.</li>
        <li>Independent developer portal: submission queue, automated safety scan, human review, published builds served sandboxed.</li>
      </ul>

      <h2 className="mt-8 text-xl font-bold">Advertising inventory</h2>
      <p>Display advertising is served exclusively by Google AdSense in fixed, labelled slots on content pages (home, game pages, articles). We run no interstitials, no pop-unders, and no ad unit ever mimics a game control or a download button. EEA/UK visitors see a Google Consent Mode v2 choice before any ad personalisation. Detailed impression metrics are available to advertisers on request through the contact channels below.</p>

      <h2 className="mt-8 text-xl font-bold">Partnerships &amp; revenue share</h2>
      <p>The developer submission programme is open today via <a className="navlink" href="/dev">/dev</a>. Automated revenue-share payouts are <strong>not active yet</strong>; approved studios currently publish for free exposure, leaderboards and player analytics. Any future payout scheme will be announced on this page before it accepts submissions — we do not promise money we cannot pay.</p>

      <h2 className="mt-8 text-xl font-bold">Brand assets</h2>
      <p>Wordmark: <strong><span style={{ color: 'var(--electric)' }}>Game</span><span style={{ color: 'var(--violet)' }}>Verse</span></strong> (one word, capital G and V). Palette tokens: electric <code>#22d3ee</code>-family cyan, violet <code>#a78bfa</code>-family, deep navy panels. The inline SVG mark below may be used unmodified for press purposes; contact us for other uses.</p>
      <svg width="72" height="72" viewBox="0 0 64 64" role="img" aria-label="GameVerse logo" className="mt-2">
        <rect x="4" y="14" width="56" height="36" rx="14" fill="#0b1220" stroke="#22d3ee" strokeWidth="2" />
        <circle cx="20" cy="32" r="6" fill="none" stroke="#a78bfa" strokeWidth="3" />
        <circle cx="42" cy="28" r="3" fill="#22d3ee" />
        <circle cx="48" cy="36" r="3" fill="#a78bfa" />
      </svg>

      <h2 className="mt-8 text-xl font-bold">Press contact</h2>
      <ul className="mt-2 list-disc ps-6">
        <li>Email: <a className="navlink" href="mailto:ahmedbecetti41@gmail.com">ahmedbecetti41@gmail.com</a></li>
        <li>Telegram channel: <a className="navlink" href="https://t.me/GameVerseGames" rel="noopener">t.me/GameVerseGames</a></li>
        <li>WhatsApp: +213 784 302 071</li>
      </ul>
      <p className="mut tiny mt-6">Journalists may quote the numbers above with the date stamp; they change as the platform grows.</p>
    </div>
  );
}
