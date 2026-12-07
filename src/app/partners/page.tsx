import type { Metadata } from 'next';
import InquiryForm from '@/components/partners/InquiryForm';
import { site } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Partners & Content Sources',
  description: 'How GameVerse sources games: official partnerships, open-source licences and written permissions — never pirated content.',
  alternates: { canonical: '/partners' }
};

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <tr><th style={{ whiteSpace: 'nowrap' }}>{k}</th><td>{v}</td></tr>
);

export default function PartnersPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">Partners & Content Sources</h1>
      <p className="mut mt-2">
        GameVerse only distributes games it has the right to distribute: our own originals, open-source
        titles under commercial-friendly licences, partner content through official integration
        contracts, and commercial titles as official-store pointers only.
      </p>

      <h2 className="mt-8 text-xl font-bold">GameDistribution (Azerion)</h2>
      <p>
        Partnership application submitted on 2026-10-21 for the <em>Direct Game Integration</em> track.
        Once contracted, partner games are embedded exclusively through the official URLs/SDK provided
        by GameDistribution, inside our sandboxed player. We never copy or re-host partner files.
      </p>
      <ul className="mut tiny mt-2 list-disc ps-6">
        <li><a href="https://www.gamedistribution.com/publishers/" rel="noopener nofollow">Publisher program</a></li>
        <li><a href="https://gamedistribution.com/publishers/embedded-links/" rel="noopener nofollow">Embedded links guide</a></li>
        <li><a href="https://gamedistribution.com/publishers/partnership/" rel="noopener nofollow">Partnership</a></li>
      </ul>

      <h2 className="mt-6 text-xl font-bold">Applications submitted</h2>
      <table className="table mt-2"><tbody>
        <tr><th>GameDistribution (Azerion)</th><td>Publisher partnership — Direct Game Integration · 2026-10-21 · partnership@azerion.com</td></tr>
        <tr><th>Poki</th><td>Originals submission & developer onboarding · 2026-10-21 · hello@poki.com</td></tr>
        <tr><th>itch.io</th><td>Studio onboarding & HTML5 upload checklist · 2026-10-21 · support@itch.io</td></tr>
        <tr><th>CrazyGames · Steam · Google Play · GOG</th><td>Submission kits prepared; accounts/fees remain the owner’s action (documented in repo kits)</td></tr>
      </tbody></table>

      <h2 className="mt-6 text-xl font-bold">itch.io & CrazyGames</h2>
      <p>
        Used to discover HTML5 developers and to submit <strong>our own originals</strong> to their
        portals. Listing a game on itch.io or CrazyGames grants no redistribution rights; hosting any
        third-party game on GameVerse requires written permission recorded in our admin governance
        fields (developer, publisher, licence, permission proof).
      </p>
      <ul className="mut tiny mt-2 list-disc ps-6">
        <li><a href="https://itch.io/games/html5" rel="noopener nofollow">itch.io HTML5 games</a> · <a href="https://itch.io/docs/creators/html5" rel="noopener nofollow">creator guide</a></li>
        <li><a href="https://developer.crazygames.com/" rel="noopener nofollow">CrazyGames developer portal</a> · <a href="https://docs.crazygames.com/" rel="noopener nofollow">docs</a></li>
      </ul>

      <h2 className="mt-6 text-xl font-bold">Open-source games</h2>
      <p>
        Sourced from public repositories (e.g. GitHub topics <code>html5-game</code>) only when the
        licence permits commercial use and redistribution. Asset licences (art, audio, fonts) are
        verified separately and attribution is preserved where required. The licence and source of
        every title are shown on its game page.
      </p>

      <h2 className="mt-6 text-xl font-bold">Download games (PC / Android)</h2>
      <p>
        We link official stores and release pages — Google Play, Steam, GOG and developer release
        pages — and verify each link with real HTTP checks. We do not host APK/EXE binaries without an
        explicit distribution licence.
      </p>
      <table className="table mt-3"><tbody>
        <Row k="Google Play" v={<a href="https://play.google.com/store/games" rel="noopener nofollow">play.google.com/store/games</a>} />
        <Row k="Steam" v={<a href="https://store.steampowered.com/" rel="noopener nofollow">store.steampowered.com</a>} />
        <Row k="GOG" v={<a href="https://www.gog.com/" rel="noopener nofollow">gog.com</a>} />
      </tbody></table>

      <h2 className="mt-10 text-xl font-bold">Work with GameVerse — partnership & licensing center</h2>
      <p>
        GameVerse actively collaborates with independent studios, publishers and game distribution
        networks. We are interested in: HTML5 browser games, official game embeds, authorized game
        catalogs, download distribution agreements, original game development, sponsored games
        (always clearly labeled), exclusive releases, advertising and revenue-share agreements, and
        cross-promotion / marketing partnerships.
      </p>
      <p className="mut tiny mt-2">
        Outreach priority: legitimate distribution platforms and independent developers first, major
        publishers only through their official licensing programs.
      </p>

      <h3 className="mt-6 text-lg font-bold">Research & outreach targets</h3>
      <p className="mut tiny mt-1" data-testid="outreach-disclaimer">
        These are research and outreach targets — <strong>not confirmed GameVerse partners</strong>.
        Their terms and eligibility requirements are checked before any integration, and GameVerse
        never claims an official partnership without a signed agreement or explicit authorization.
      </p>
      <table className="table mt-3"><tbody>
        <Row k="GameDistribution" v={<a href="https://gamedistribution.com/publishers/" rel="noopener nofollow">gamedistribution.com/publishers</a>} />
        <Row k="Playtouch" v={<a href="https://playtouch.net/" rel="noopener nofollow">playtouch.net</a>} />
        <Row k="Poki developers" v={<a href="https://developers.poki.com/" rel="noopener nofollow">developers.poki.com</a>} />
        <Row k="Atari licensing" v={<a href="https://atari.com/pages/licensing" rel="noopener nofollow">atari.com/pages/licensing</a>} />
        <Row k="Gameloft licensing" v={<a href="https://www.gameloft.com/licensing-out" rel="noopener nofollow">gameloft.com/licensing-out</a>} />
        <Row k="Nintendo developer contact" v={<a href="https://developer.nintendo.com/contact" rel="noopener nofollow">developer.nintendo.com/contact</a>} />
      </tbody></table>

      <div className="mt-8">
        <InquiryForm />
      </div>

      <h2 className="mt-10 text-xl font-bold">Report a rights issue</h2>
      <p>
        If you own rights to any content listed here and believe its presentation exceeds its licence,
        contact <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> — takedown or
        correction happens promptly.
      </p>
    </div>
  );
}
