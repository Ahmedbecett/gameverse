import { q } from '@/lib/db';
import SubmissionsAdmin, { type Row } from './SubmissionsAdmin';

export const dynamic = 'force-dynamic';

/* Admin review queue for developer submissions (spec §9): approve, reject,
   suspend, remove, verify rights, publish to the catalog — every action audited. */
export default async function AdminSubmissionsPage() {
  const submissions = await q<Omit<Row, 'security_report'> & { security_report: string }>(
    `SELECT s.id, s.title, s.status, s.version, s.build_files, s.build_size, s.play_url, s.build_entry,
            s.ownership, s.security_report::text AS security_report, s.review_notes, s.devices,
            s.created_at, s.updated_at, s.published_game_id, g.slug AS published_slug,
            st.studio_name, st.contact_email AS studio_email, st.website, c.name AS category_name
       FROM gameverse.dev_submissions s
       JOIN gameverse.dev_studios st ON st.id = s.studio_id
       LEFT JOIN gameverse.games g ON g.id = s.published_game_id
       LEFT JOIN gameverse.categories c ON c.id = s.category_id
      WHERE s.status <> 'removed'
      ORDER BY CASE s.status WHEN 'submitted' THEN 0 WHEN 'under_review' THEN 1 WHEN 'approved' THEN 2 WHEN 'published' THEN 3 ELSE 4 END, s.updated_at DESC
      LIMIT 200`
  );
  const rows: Row[] = submissions.map((s) => ({ ...s, security_report: JSON.parse(s.security_report || '{}') }));
  return <SubmissionsAdmin initial={rows} />;
}
