import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import CategoryForm from './CategoryForm';

export const dynamic = 'force-dynamic';

export default async function AdminCategories() {
  const admin = await currentAdmin();
  if (!admin) return null;
  const cats = await q(
    `SELECT c.id, c.name, c.slug, c.description, (SELECT count(*) FROM gameverse.games g WHERE g.category_id=c.id)::int AS games
       FROM gameverse.categories c ORDER BY c.name`
  );
  return (
    <div>
      <h2 className="text-lg font-bold">Categories</h2>
      <table className="table mt-4">
        <thead><tr><th>Name</th><th>Slug</th><th>Games</th><th></th></tr></thead>
        <tbody>
          {cats.map((c) => <tr key={c.id}><td>{c.name}</td><td className="mut tiny">{c.slug}</td><td>{c.games}</td><td><CategoryForm deleteId={c.id} /></td></tr>)}
        </tbody>
      </table>
      <div className="mt-6 max-w-md"><CategoryForm /></div>
    </div>
  );
}
