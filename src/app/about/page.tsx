import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates, site } from '@/lib/seo';
import { one } from '@/lib/db';
import EdgeCard from '@/components/layout/EdgeCard';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'About GameVerse',
    description: 'GameVerse is an independent international gaming platform: original browser games, legal open-source downloads and a self-service portal for independent developers.',
    alternates: await localizedAlternates('/about')
  };
}

/* Real facts only — counts come from the live database, never invented. */
export default async function AboutPage() {
  const { lang } = await prefs();
  const c = await one<{ games: string; originals: string; downloads: string; sessions: string; players: string }>(
    `SELECT (SELECT count(*) FROM gameverse.games WHERE status='published')::text AS games,
            (SELECT count(*) FROM gameverse.games WHERE status='published' AND engine IS NOT NULL)::text AS originals,
            (SELECT count(*) FROM gameverse.games WHERE status='published' AND game_type <> 'play')::text AS downloads,
            (SELECT count(*) FROM gameverse.play_sessions)::text AS sessions,
            (SELECT count(*) FROM gameverse.users)::text AS players`
  );
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: 'About' }]} />
      <h1 className="text-3xl font-extrabold">About GameVerse</h1>
      <p className="mt-3">
        GameVerse is an independent international gaming platform built by developer <strong>Ahmed Becetti</strong> and
        GameVerse Studio. It brings together three things players usually find on separate sites: instant browser games,
        legal downloads of open-source PC and Android titles, and a growing community around real scores and reviews.
      </p>
      <h2 className="mt-8 text-xl font-bold">The platform today (live numbers)</h2>
      <ul className="mt-2 list-disc ps-6">
        <li>{c?.games ?? 0} published games — {c?.originals ?? 0} GameVerse originals built in-house, {c?.downloads ?? 0} verified download titles.</li>
        <li>{c?.sessions ?? 0} recorded play sessions from {c?.players ?? 0} registered players.</li>
        <li>Leaderboards, daily challenges and achievements powered exclusively by real recorded actions.</li>
        <li>A self-service <Link className="navlink" href="/developers">developer portal</Link> where independent studios publish HTML5 games through security checks and admin review.</li>
      </ul>
      <h2 className="mt-8 text-xl font-bold">What we stand for</h2>
      <ul className="mut mt-2 list-disc ps-6">
        <li><strong>Legal sourcing only.</strong> Our own originals, open-source games linked to their official release pages, and partner content only under signed agreements with written permissions on file.</li>
        <li><strong>No fake numbers.</strong> No invented player counts, ratings, downloads or revenue — every statistic you see is recorded by the platform.</li>
        <li><strong>Player privacy & zero ads.</strong> 100% ad-free experience with minimal first-party analytics, zero third-party ad trackers, Gmail-verified accounts and self-service data deletion.</li>
        <li><strong>Developers first.</strong> Transparent review workflow, written feedback, full audit trails, and revenue sharing once contracts and payment rails are in place.</li>
      </ul>
      <h2 className="mt-8 text-xl font-bold">Contact</h2>
      <p className="mut mt-2">
        Business & partnerships: <a className="navlink" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> ·{' '}
        <a className="navlink" href={`https://wa.me/${site.contactWhatsapp}`} rel="noopener">WhatsApp {site.contactWhatsappDisplay}</a> ·{' '}
        <a className="navlink" href={site.telegramUrl} rel="noopener">Telegram channel</a>
      </p>
      <p className="mut tiny mt-8">
        GameVerse is not affiliated with, endorsed by, or partnered with Rockstar Games, Nintendo, SEGA or any other
        publisher unless a signed agreement exists — trademarked titles appear only as pointers to their official stores.
      </p>
      <div className="mt-4">
        <EdgeCard labels={{ edge_title: t(lang, 'edge_title'), edge_sub: t(lang, 'edge_sub'), edge_region: t(lang, 'edge_region') }} />
      </div>
    </div>
  );
}
