'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function MembershipAdminPanel() {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [email, setEmail] = useState('');
  const [tier, setTier] = useState<'plus' | 'pro' | 'free'>('pro');
  const [days, setDays] = useState('30');

  async function provisionPaypal() {
    setBusy('provision');
    setMsg('');
    try {
      const r = await fetch('/api/admin/memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'provision_paypal' })
      });
      const j = await r.json();
      if (r.ok) {
        setMsg(`Provisioned ${j.provisioned?.length ?? 0} PayPal billing plans.`);
        router.refresh();
      } else {
        setMsg(j?.error ?? 'Failed to provision PayPal plans.');
      }
    } finally {
      setBusy('');
    }
  }

  async function grantVip() {
    setBusy('grant');
    setMsg('');
    try {
      const r = await fetch('/api/admin/memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'grant', email, tier, days: days ? Number(days) : null })
      });
      const j = await r.json();
      if (r.ok) {
        setMsg(`Updated ${j.email} → ${j.tier.toUpperCase()}`);
        setEmail('');
        router.refresh();
      } else {
        setMsg(j?.error ?? 'Grant failed.');
      }
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <div className="panel p-4">
        <h3 className="font-bold">PayPal Subscriptions Auto-Provisioner</h3>
        <p className="mut tiny mt-1">Creates or syncs live PayPal Catalog & Billing Plan IDs directly into membership_plans.</p>
        <button type="button" className="btn small mt-3" disabled={busy !== ''} onClick={provisionPaypal}>
          {busy === 'provision' ? 'Syncing with PayPal…' : '⚡ Sync & Activate PayPal Plans'}
        </button>
      </div>
      <div className="panel p-4">
        <h3 className="font-bold">Manual VIP / Member Tier Grant</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="player@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="input" style={{ width: 95 }} value={tier} onChange={(e) => setTier(e.target.value as any)}>
            <option value="pro">PRO</option>
            <option value="plus">PLUS</option>
            <option value="free">FREE</option>
          </select>
          <input className="input" style={{ width: 85 }} placeholder="days" value={days} onChange={(e) => setDays(e.target.value)} />
          <button type="button" className="btn small" disabled={busy !== '' || !email.trim()} onClick={grantVip}>
            {busy === 'grant' ? '…' : 'Grant'}
          </button>
        </div>
      </div>
      {msg ? <p className="mut tiny md:col-span-2" role="status">{msg}</p> : null}
    </div>
  );
}
