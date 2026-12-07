import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { listGames } from '@/lib/games';
import CollectionsManager, { type CollRow } from '@/components/admin/CollectionsManager';

export const dynamic = 'force-dynamic';

/* Admin curation console: the curated sets behind /collections and the home picks row. */
export default async function AdminCollectionsPage() {
  const { lang } = await prefs();
  const [rows, games] = await Promise.all([
    q<CollRow>(
      `SELECT c.id, c.slug, c.title, c.active, ci.position, ci.note, g.slug AS game_slug, g.title AS game_title
         FROM gameverse.collections c
         LEFT JOIN gameverse.collection_items ci ON ci.collection_id = c.id
         LEFT JOIN gameverse.games g ON g.id = ci.game_id
        ORDER BY c.created_at, ci.position`
    ),
    listGames({ limit: 48 })
  ]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8" data-testid="admin-collections">
      <h1 className="text-2xl font-extrabold">{t(lang, 'manage_collections')}</h1>
      <CollectionsManager
        rows={rows}
        available={games.map((g) => ({ slug: g.slug, title: g.title }))}
        labels={{
          manage: t(lang, 'manage_collections'), add: t(lang, 'add_to_collection'), remove: t(lang, 'remove_from_collection'),
          hidden: t(lang, 'collection_inactive'), note: t(lang, 'curator_note'), busy: '…'
        }}
      />
    </div>
  );
}
