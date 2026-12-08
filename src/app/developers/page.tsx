import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates, site } from '@/lib/seo';
import { q } from '@/lib/db';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'GameVerse Developers — Publish your HTML5 game',
    description: 'Independent game developers can publish HTML5 games on GameVerse: self-service studio profiles, secure build uploads, admin review, real launch statistics and a full audit trail.',
    alternates: await localizedAlternates('/developers')
  };
}

const steps = [
  { n: '1', title: 'Create your studio profile', body: 'Studio name, contact email, website and portfolio. Any verified GameVerse account can open a studio in one step.' },
  { n: '2', title: 'Submit your game', body: 'Title, genre, description, controls, supported devices, your rights declaration, plus an HTML5 ZIP build (up to 4MB, index.html required) or an approved https playable URL, and cover art.' },
  { n: '3', title: 'Automated security checks', body: 'Every upload is scanned: file-type whitelist, path-traversal and ZIP-bomb rejection, size caps, mandatory entry point, and blocking of any code touching platform credentials. The full report is stored for review.' },
  { n: '4', title: 'Admin review', body: 'Draft → Submitted → Under Review → Approved / Rejected with written feedback. Distribution rights are verified before anything goes live.' },
  { n: '5', title: 'Published to the catalog', body: 'Approved games get a real catalog page, sandboxed player, leaderboards, reviews and favorites — exactly like every other game on GameVerse.' }
];

export default async function DevelopersPage() {
  const { lang } = await prefs();
  const counts = await q<{ published: string; studios: string }>(
    `SELECT (SELECT count(*) FROM gameverse.dev_submissions WHERE status = 'published')::text AS published,
            (SELECT count(*) FROM gameverse.dev_studios)::text AS studios`
  ).then((r) => r[0]);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: 'Developers' }]} />
      <h1 className="text-3xl font-extrabold" data-testid="dev-portal-title">GameVerse Developer Portal</h1>
      <p className="mut mt-2">
        Publish your HTML5 game on GameVerse — a self-service portal, not a contact form.
        Register a studio, upload your build, track the review, and watch real player statistics after launch.
      </p>
      <p className="mt-3">
        <Link className="btn ghost" href="/developers/api">Read the API reference →</Link>
      </p>
      <p className="mut tiny mt-1" data-testid="dev-real-counts">
        {counts ? `${counts.studios} registered studios · ${counts.published} community games published through the portal` : ''}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="btn" href="/dev" data-testid="dev-open-portal">Open the developer dashboard</Link>
        <Link className="btn ghost" href="/partners">Partnership & licensing center</Link>
      </div>

      <h2 className="mt-10 text-xl font-bold">How publishing works</h2>
      <ol className="mt-3 flex flex-col gap-3">
        {steps.map((s) => (
          <li key={s.n} className="panel flex gap-4 p-4">
            <span className="panel flex items-center justify-center font-extrabold" style={{ width: 40, height: 40, borderRadius: 12, background: 'color-mix(in srgb, var(--violet) 25%, var(--bg-soft))', flexShrink: 0 }}>{s.n}</span>
            <span>
              <strong className="block">{s.title}</strong>
              <span className="mut tiny">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-xl font-bold">What developers get</h2>
      <ul className="mut mt-2 list-disc space-y-1 ps-6">
        <li>A dedicated game page with SEO metadata, cover art, screenshots, reviews and related games.</li>
        <li>Sandboxed hosting of your build — served from an isolated origin that cannot touch player sessions.</li>
        <li>Real dashboard statistics: game launches, page visits, distinct players, favorites and review averages — recorded, never estimated.</li>
        <li>Written moderation feedback on every rejection, and a full audit trail of your submission.</li>
        <li>Weekly and daily leaderboards for your game, powered by real recorded scores.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Rules & requirements</h2>
      <ul className="mut mt-2 list-disc space-y-1 ps-6">
        <li>You must own the game or hold written distribution rights — you declare this on every submission and admins verify it before publishing.</li>
        <li>HTML5 ZIP builds up to 4MB with an <code>index.html</code> entry point, or an approved https playable URL you are authorized to distribute.</li>
        <li>Allowed asset types only (web game assets: html, js, css, images, audio, video, fonts, wasm, glTF). No executables, scripts or server code.</li>
        <li>Builds must not access platform cookies, sessions or internal APIs — the automated scanner rejects them and the sandbox enforces it at runtime.</li>
        <li>GameVerse never claims a partnership with you or your publishers unless a signed agreement exists.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Revenue sharing</h2>
      <p className="mut mt-2">
        The portal architecture is ready for advertising revenue sharing and developer payouts, but payouts are
        <strong> not active yet</strong>: they will be enabled only after contracts, payment arrangements, tax
        requirements, fraud controls and accounting are in place. The dashboard never displays simulated or
        projected earnings as actual revenue.
      </p>

      <p className="mut tiny mt-8">
        Questions? <a className="navlink" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> or{' '}
        <a className="navlink" href={`https://wa.me/${site.contactWhatsapp}`} rel="noopener">WhatsApp {site.contactWhatsappDisplay}</a>.
      </p>
    </div>
  );
}
