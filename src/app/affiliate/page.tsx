'use client';

/* Affiliate dashboard — referral code, 30-day funnel, payout state.
   Data from GET /api/affiliate; click tracking via POST. */
import { useCallback, useEffect, useState } from 'react';

type Dashboard = {
  code: string;
  tier: string;
  commissionBps: number;
  pendingCents: number;
  paidCents: number;
  payout: { status: string; remainingCents?: number; amountCents?: number };
  window30d: {
    clicks: number;
    signups: number;
    sales: number;
    ctr: number;
    conv: number;
    epcCents: number;
    aovCents: number;
  };
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function AffiliatePage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/affiliate');
      if (res.status === 401) {
        setError('Sign in to open your affiliate dashboard.');
        return;
      }
      if (!res.ok) throw new Error('load');
      setData(await res.json());
      setError('');
    } catch {
      setError('Could not load dashboard.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const link =
    typeof window !== 'undefined' && data
      ? `${window.location.origin}/?ref=${data.code}`
      : data
      ? `/?ref=${data.code}`
      : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — link is selectable */
    }
  };

  const trackClick = async () => {
    if (!data) return;
    try {
      await fetch('/api/affiliate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: data.code, event: 'click' })
      });
    } catch { /* analytics is best-effort */ }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Affiliate Center</h1>
      <p className="mut mt-2">
        Share your link, earn commission on every sale within the 30-day
        attribution window. Self-referrals never count.
      </p>

      {error ? (
        <div className="panel mt-6 p-4 text-rose-400">{error}</div>
      ) : !data ? (
        <div className="panel mt-6 p-4 mut">Loading dashboard…</div>
      ) : (
        <>
          <div className="panel mt-6 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                  Your code · tier {data.tier}
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold">{data.code}</div>
                <div className="mut tiny">
                  {(data.commissionBps / 100).toFixed(0)}% commission per sale
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-amber-300">
                  {money(data.pendingCents)}
                </div>
                <div className="mut tiny">pending balance</div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <input
                className="input flex-1 font-mono text-sm"
                readOnly
                value={link}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Referral link"
              />
              <button className="btn" type="button" onClick={copy}>
                {copied ? 'Copied ✓' : 'Copy'}
              </button>
              <button className="btn ghost" type="button" onClick={trackClick}>
                Test click
              </button>
            </div>

            <div className="mt-3 text-sm">
              {data.payout.status === 'ready' ? (
                <span className="text-emerald-400">
                  Payout ready: {money(data.payout.amountCents ?? 0)} — minimum{' '}
                  {money(2500)} reached.
                </span>
              ) : (
                <span className="mut">
                  {money(data.payout.remainingCents ?? 0)} until minimum payout of{' '}
                  {money(2500)}.
                </span>
              )}
              <span className="mut"> · paid lifetime {money(data.paidCents)}</span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Clicks (30d)" value={String(data.window30d.clicks)} />
            <Stat
              label="Signups"
              value={String(data.window30d.signups)}
              sub={`${(data.window30d.ctr * 100).toFixed(1)}% CTR`}
            />
            <Stat
              label="Sales"
              value={String(data.window30d.sales)}
              sub={`${(data.window30d.conv * 100).toFixed(1)}% conv`}
            />
            <Stat
              label="EPC"
              value={money(data.window30d.epcCents)}
              sub={`AOV ${money(data.window30d.aovCents)}`}
            />
          </div>

          <section className="panel mt-6 p-4">
            <h2 className="font-bold">Program rules</h2>
            <ul className="mut mt-2 list-inside list-disc space-y-1 text-sm">
              <li>30-day cookie window from first click to purchase.</li>
              <li>Tiers: starter 5% → bronze 8% (5 sales) → silver 12% (20) → gold 15% (50) per month.</li>
              <li>Minimum payout $25; commissions post after the refund window.</li>
              <li>Your own purchases never earn commission (self-referral guard).</li>
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="panel p-4">
      <div className="mut tiny uppercase tracking-wider">{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
      {sub ? <div className="mut tiny mt-0.5">{sub}</div> : null}
    </div>
  );
}
