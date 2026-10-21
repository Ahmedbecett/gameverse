import { q } from '@/lib/db';
import PartnershipsAdmin from './PartnershipsAdmin';

export const dynamic = 'force-dynamic';

export default async function AdminPartnershipsPage() {
  const inquiries = await q<{ id: number; company: string; email: string; website: string; kind: string; message: string; status: string; created_at: string }>(
    `SELECT id, company, email, website, kind, message, status, created_at FROM gameverse.partnership_inquiries ORDER BY created_at DESC LIMIT 200`
  );
  return <PartnershipsAdmin initial={inquiries} />;
}
