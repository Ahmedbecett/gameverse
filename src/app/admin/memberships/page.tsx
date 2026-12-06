import type { Metadata } from 'next';
import { currentAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { ensureDefaultPlans } from '@/lib/membership';
import { formatMoney } from '@/lib/money';
import MembershipAdminPanel from '@/components/admin/MembershipAdminPanel';
import MemberBadge from '@/components/membership/MemberBadge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin — Memberships', robots: { index: false, follow: false } };

export default async function AdminMembershipsPage() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin');
  await ensureDefaultPlans();
  const plans = await q(`SELECT * FROM gameverse.membership_plans ORDER BY tier, interval`);
  const subs = await q(
    `SELECT s.id, s.status, s.created_at, s.current_period_end, u.email, p.tier, p.interval
       FROM gameverse.subscriptions s JOIN gameverse.users u ON u.id = s.user_id
       JOIN gameverse.membership_plans p ON p.id = s.plan_id ORDER BY s.created_at DESC LIMIT 100`);
  const members = await q(`SELECT m.tier, m.source, m.expires_at, u.email FROM gameverse.memberships m JOIN gameverse.users u ON u.id = m.user_id WHERE m.tier <> 'free' ORDER BY m.since DESC`);
  return (
    <div className="mx-auto max-w-6xl px-4 py-4">
      <h1 className="text-2xl font-extrabold">Membership administration</h1>
      <MembershipAdminPanel />
      <section className="mt-6">
        <h2 className="font-bold">Plans</h2>
        <div className="panel mt-2 overflow-x-auto">
          <table className="w-full" style={{ fontSize: 13 }}>
            <thead><tr className="mut"><th className="p-2 text-start">tier</th><th className="p-2 text-start">interval</th><th className="p-2 text-start">price</th><th className="p-2 text-start">paypal plan</th><th className="p-2 text-start">active</th></tr></thead>
            <tbody>{plans.map((p: any) => (
              <tr key={p.id} className="border-t" style={{ borderColor: 'var(--line)' }}>
                <td className="p-2"><MemberBadge tier={p.tier} /></td><td className="p-2">{p.interval}</td>
                <td className="p-2">{formatMoney(p.price_cents, p.currency)}</td>
                <td className="p-2 mut">{p.paypal_plan_id ?? 'auto-on-first-subscribe'}</td>
                <td className="p-2"><span className={`badge ${p.active ? 'ok' : ''}`}>{String(p.active)}</span></td>
              </tr>))}</tbody>
          </table>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="font-bold">Subscriptions</h2>
        <div className="panel mt-2 overflow-x-auto" data-testid="admin-subs">
          <table className="w-full" style={{ fontSize: 13 }}>
            <thead><tr className="mut"><th className="p-2 text-start">user</th><th className="p-2 text-start">plan</th><th className="p-2 text-start">status</th><th className="p-2 text-start">period end</th></tr></thead>
            <tbody>{subs.map((s: any) => (
              <tr key={s.id} className="border-t" style={{ borderColor: 'var(--line)' }}>
                <td className="p-2">{s.email}</td><td className="p-2">{s.tier}/{s.interval}</td>
                <td className="p-2"><span className={`badge ${s.status === 'active' ? 'ok' : s.status === 'canceled' ? 'bad' : ''}`}>{s.status}</span></td>
                <td className="p-2 mut">{s.current_period_end ? new Date(s.current_period_end).toISOString().slice(0, 10) : '—'}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="font-bold">Active Plus & Pro members</h2>
        {members.length === 0 ? <p className="mut mt-2">—</p> : (
          <ul className="panel mt-2 p-3 flex flex-col gap-1.5" style={{ fontSize: 13 }}>
            {members.map((m: any, i: number) => (
              <li key={i} className="flex items-center gap-2">
                <span>{m.email}</span>
                <MemberBadge tier={m.tier} />
                <span className="mut">· {m.source}{m.expires_at ? ` · until ${new Date(m.expires_at).toISOString().slice(0, 10)}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
