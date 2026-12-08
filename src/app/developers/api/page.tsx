import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'GameVerse API reference',
    description: 'REST API for GameVerse studios: read your submissions and statistics with API keys, receive signed webhooks on review events, and consume the public catalog endpoints.',
    alternates: await localizedAlternates('/developers/api'),
    robots: { index: true, follow: true }
  };
}

function Endpoint({ method, path, auth, children, params }: {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  auth?: string;
  params?: { name: string; desc: string }[];
  children: React.ReactNode;
}) {
  const color = method === 'GET' ? 'var(--green)' : method === 'POST' ? 'var(--electric)' : method === 'PATCH' ? 'var(--violet)' : 'var(--danger)';
  return (
    <section className="panel mt-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge" style={{ color, borderColor: color }}>{method}</span>
        <code className="font-bold">{path}</code>
        {auth ? <span className="badge">{auth}</span> : <span className="badge">public</span>}
      </div>
      <div className="mut tiny mt-3" style={{ lineHeight: 1.7 }}>{children}</div>
      {params?.length ? (
        <ul className="mt-3 grid gap-1.5">
          {params.map((p) => (
            <li key={p.name} className="tiny">
              <code>{p.name}</code> — <span className="mut">{p.desc}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

const Code = ({ children }: { children: string }) => (
  <pre className="mt-3 overflow-x-auto rounded-lg border p-3" style={{ borderColor: 'var(--line)', background: 'var(--bg-soft)' }}>
    <code className="tiny" style={{ whiteSpace: 'pre' }}>{children}</code>
  </pre>
);

export default async function ApiDocsPage() {
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-4xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/developers', label: 'Developers' }, { label: 'API' }]} />

      <h1 className="text-3xl font-extrabold">GameVerse API reference</h1>
      <p className="mut mt-2">
        Two tiers: <strong>public catalog endpoints</strong> (no auth, cacheable) and{' '}
        <strong>studio endpoints</strong> (API-key authenticated, scoped to your own submissions).
        All responses are JSON. Base URL: <code>https://gameverse.dpdns.org</code>.
      </p>

      <nav className="panel mt-6 p-4" aria-label="API sections">
        <h2 className="text-sm font-bold">On this page</h2>
        <ul className="mt-2 grid gap-1 tiny">
          <li><a className="navlink" href="#auth">Authentication &amp; API keys</a></li>
          <li><a className="navlink" href="#catalog">Public catalog endpoints</a></li>
          <li><a className="navlink" href="#studio">Studio endpoints</a></li>
          <li><a className="navlink" href="#webhooks">Webhooks &amp; signing</a></li>
          <li><a className="navlink" href="#limits">Rate limits &amp; errors</a></li>
        </ul>
      </nav>

      {/* ---------- auth ---------- */}
      <h2 id="auth" className="mt-10 scroll-mt-24 text-xl font-bold">Authentication &amp; API keys</h2>
      <p className="mut mt-2">
        Create keys in the <Link className="navlink" href="/dev">developer dashboard</Link> →
        “API keys &amp; webhooks”. Keys look like <code>gvk_…</code>, are stored hashed, and are shown
        exactly once at creation. Revoke anytime from the same panel.
      </p>
      <Code>{`curl -H "Authorization: Bearer gvk_YOUR_KEY" \\
  https://gameverse.dpdns.org/api/dev/remote`}</Code>
      <p className="mut tiny mt-2">
        Every studio key grants <code>read</code> access to your own submissions and statistics only —
        never to other studios, player data, or platform secrets. The last-used timestamp per key is
        shown in the dashboard so you can spot stale credentials.
      </p>

      {/* ---------- catalog ---------- */}
      <h2 id="catalog" className="mt-10 scroll-mt-24 text-xl font-bold">Public catalog endpoints</h2>
      <p className="mut mt-2">No authentication. Responses are CDN-cacheable for 60–120s.</p>

      <Endpoint method="GET" path="/api/games" params={[
        { name: 'q', desc: 'full-text search over title/description' },
        { name: 'category', desc: 'category slug filter' },
        { name: 'platform', desc: 'Web | Windows | Android | macOS | Linux' },
        { name: 'type', desc: 'play | download | both' },
        { name: 'original', desc: '1 to only show in-house originals' },
        { name: 'sort', desc: 'newest | plays | rating | title' },
        { name: 'limit', desc: 'page size, default 24, max 60' }
      ]}>
        Browse the catalog. Returns <code>{`{ games: [...] }`}</code> with id, slug, title, category,
        cover URL, platforms, play/download availability and rating summary.
        <Code>{`GET /api/games?original=1&sort=plays&limit=12`}</Code>
      </Endpoint>

      <Endpoint method="GET" path="/api/games/{slug}">
        Single game by slug (published only). 404 for unknown or disabled titles.
        <Code>{`{ "game": { "slug": "neon-snake", "title": "Neon Snake", ... } }`}</Code>
      </Endpoint>

      <Endpoint method="GET" path="/api/leaderboard?slug={slug}" params={[
        { name: 'slug', desc: 'game slug, required, [a-z0-9-]{1,60}' }
      ]}>
        Top-20 weekly and all-time scores from real recorded sessions.
        <Code>{`{ "slug": "neon-snake", "weekly": [...], "allTime": [...] }`}</Code>
      </Endpoint>

      <Endpoint method="GET" path="/api/categories">
        All categories with published-game counts. Cacheable 120s.
      </Endpoint>

      {/* ---------- studio ---------- */}
      <h2 id="studio" className="mt-10 scroll-mt-24 text-xl font-bold">Studio endpoints</h2>

      <Endpoint method="GET" path="/api/dev/remote" auth="Bearer key">
        Your studio profile data: submission list (status, version, build size, review notes,
        published slug) plus aggregate statistics (plays, builds, published count, status breakdown).
        Intended for CI dashboards and analytics bots.
        <Code>{`{
  "ok": true,
  "studio_id": 12,
  "stats": { "plays": 4811, "publishedGames": 3, ... },
  "submissions": [ { "id": 7, "title": "…", "status": "published", ... } ]
}`}</Code>
      </Endpoint>

      <Endpoint method="GET" path="/api/dev/keys" auth="session">
        List your API keys (prefix only — raw keys are never re-returned).
      </Endpoint>
      <Endpoint method="POST" path="/api/dev/keys" auth="session" params={[
        { name: 'name', desc: 'label for the key, 2–60 chars' }
      ]}>
        Create a key. <strong>The raw key is in the response and shown only once.</strong>
      </Endpoint>
      <Endpoint method="DELETE" path="/api/dev/keys?id={id}" auth="session">
        Revoke a key immediately. Revoked keys fail verification on the next request.
      </Endpoint>

      <Endpoint method="GET" path="/api/dev/webhooks" auth="session">
        List webhook subscriptions (URL, events, last delivery status).
      </Endpoint>
      <Endpoint method="POST" path="/api/dev/webhooks" auth="session" params={[
        { name: 'url', desc: 'http(s) endpoint, max 500 chars' },
        { name: 'events', desc: 'subset of submission.updated | submission.published | submission.removed' }
      ]}>
        Create a subscription. <strong>The signing secret is returned once.</strong>
      </Endpoint>
      <Endpoint method="DELETE" path="/api/dev/webhooks?id={id}" auth="session">
        Delete a subscription.
      </Endpoint>

      {/* ---------- webhooks ---------- */}
      <h2 id="webhooks" className="mt-10 scroll-mt-24 text-xl font-bold">Webhooks &amp; signing</h2>
      <p className="mut mt-2">
        When an admin reviews, publishes or removes one of your submissions, GameVerse POSTs a JSON
        payload to each matching subscription. Delivery is retried once after 2 seconds on network
        error or 5xx; the final HTTP status is visible in the dashboard.
      </p>
      <Code>{`POST /your-endpoint
content-type: application/json
x-gv-event-signature: sha256=<hex hmac of raw body>
x-gv-webhook-id: 12

{
  "event": "submission.updated",
  "submission_id": 7,
  "sent_at": "2026-12-08T10:00:00.000Z",
  "status": "approved",
  "action": "approve",
  "notes": "Great polish, ship it.",
  "by": "admin"
}`}</Code>
      <p className="mut tiny mt-3">Verification example (Node):</p>
      <Code>{`import { createHmac, timingSafeEqual } from 'node:crypto';

function verify(rawBody, header, secret) {
  const expected = 'sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(header ?? '');
  return a.length === b.length && timingSafeEqual(a, b);
}`}</Code>
      <ul className="mut tiny mt-3 list-disc space-y-1 ps-6">
        <li><code>submission.updated</code> — opened, approved, rejected, suspended, resumed (with status + notes).</li>
        <li><code>submission.published</code> — includes the catalog <code>game_id</code> and live <code>slug</code>.</li>
        <li><code>submission.removed</code> — final state before the submission row is deleted.</li>
      </ul>

      {/* ---------- limits ---------- */}
      <h2 id="limits" className="mt-10 scroll-mt-24 text-xl font-bold">Rate limits &amp; errors</h2>
      <ul className="mut mt-2 list-disc space-y-1.5 ps-6" style={{ lineHeight: 1.9 }}>
        <li>Catalog endpoints: cache-first, 60–120s public caching — be a good citizen and cache too.</li>
        <li><code>/api/dev/remote</code>: 60 requests/hour per IP, on top of key verification.</li>
        <li>Dashboard writes (keys, webhooks, submissions): 60/hour per account.</li>
        <li>Errors are JSON: <code>{`{ "error": "human-readable message" }`}</code> with a conventional status (400/401/403/404/409/429).</li>
        <li>429 means back off — the <code>Retry-After</code> semantics are fixed-window (seconds until reset).</li>
      </ul>

      <div className="panel mt-10 p-5">
        <h2 className="text-base font-bold">Ready to integrate?</h2>
        <p className="mut tiny mt-2">
          Open the <Link className="navlink" href="/dev">dashboard</Link> to create your first key,
          or read the <Link className="navlink" href="/developers">publishing guide</Link> to submit a game.
          Questions: <Link className="navlink" href="/support">support</Link>.
        </p>
      </div>
    </div>
  );
}
