import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import GameForm from '../GameForm';

export const dynamic = 'force-dynamic';

export default async function NewGamePage() {
  const admin = await currentAdmin();
  if (!admin) return null;
  const categories = await q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`);
  return (
    <div>
      <h2 className="mb-4 text-lg font-bold">New game</h2>
      <GameForm mode="new" initial={null} categories={categories} />
    </div>
  );
}
