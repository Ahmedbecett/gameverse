import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { getStudioForUser, listStudioSubmissions, type Submission } from '@/lib/devportal';
import DevPortal from '@/components/dev/DevPortal';
import DevAssetsAndStats from '@/components/dev/DevAssetsAndStats';
import DevIntegrations from '@/components/dev/DevIntegrations';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Developer dashboard', robots: { index: false, follow: false } };

/* Self-service developer portal dashboard (spec §E + mandatory feature).
   Real studio profile, real submissions with the full review workflow,
   real statistics — no mocked screens anywhere. */
export default async function DevPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/dev');
  const studio = await getStudioForUser(user.id);
  const [submissions, categories] = await Promise.all([
    studio ? listStudioSubmissions(studio.id) : Promise.resolve([] as Submission[]),
    q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`)
  ]);
  return (
    <>
    <DevPortal
      userEmail={user.email}
      isAdmin={user.role === 'admin'}
      studio={studio ? {
        id: studio.id, studio_name: studio.studio_name, contact_email: studio.contact_email,
        website: studio.website, bio: studio.bio, ad_prefs: studio.ad_prefs, monetization: studio.monetization
      } : null}
      submissions={submissions.map((s) => ({
        id: s.id, title: s.title, description: s.description, instructions: s.instructions,
        category_name: s.category_name ?? null, devices: s.devices, ownership: s.ownership,
        play_url: s.play_url, build_entry: s.build_entry, build_files: s.build_files, build_size: s.build_size,
        version: s.version, status: s.status, review_notes: s.review_notes,
        security_report: s.security_report, published_slug: s.published_slug ?? null,
        updated_at: s.updated_at
      }))}
      categories={categories}
    />
      <DevAssetsAndStats />
      <DevIntegrations studioId={studio?.id ?? null} />
    </>
  );
}
