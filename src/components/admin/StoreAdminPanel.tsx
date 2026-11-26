'use client';
/* G6 — store admin: product create/edit/publish, order refunds. Every action hits
   admin-guarded APIs; refunds execute a REAL PayPal refund server-side. */
import { useState } from 'react';

type Product = { id: number; slug: string; kind: string; title: string; price_cents: number; compare_at_cents: number | null; currency: string; status: string };
type Order = { id: string; status: string; total_cents: number; currency: string; created_at: string; email: string };

export default function StoreAdminPanel({ products, orders, money }: { products: Product[]; orders: Order[]; money: (c: number, cur?: string, lang?: string) => string }) {
  const [rows, setRows] = useState(products);
  const [orderRows, setOrderRows] = useState(orders);
  const [form, setForm] = useState({ title: '', slug: '', priceCents: '499', kind: 'game', status: 'draft', cover: '', description: '' });
  const [msg, setMsg] = useState('');

  async function create() {
    const res = await fetch('/api/admin/store/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, priceCents: Number(form.priceCents) }) });
    const j = await res.json();
    setMsg(res.ok ? `created #${j.product.id}` : (j.error ?? 'failed'));
    if (res.ok) {
      const list = await fetch('/api/admin/store/products'); const lj = await list.json();
      setRows(lj.products ?? []);
    }
  }

  async function setStatus(id: number, status: string) {
    const res = await fetch(`/api/admin/store/products/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    const j = await res.json();
    setMsg(res.ok ? `#${id} -> ${status}` : (j.error ?? 'failed'));
    if (res.ok) setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  async function refund(orderId: string) {
    if (!window.confirm(`Refund order ${orderId.slice(0, 8)} via PayPal?`)) return;
    const res = await fetch(`/api/admin/store/orders/${orderId}/refund`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'admin-refund' }) });
    const j = await res.json();
    setMsg(res.ok ? `refund ${j.status}` : (j.error ?? 'failed'));
    if (res.ok && j.status === 'COMPLETED') setOrderRows((rs) => rs.map((r) => (r.id === orderId ? { ...r, status: 'refunded' } : r)));
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section>
        <h2 className="font-bold">Products</h2>
        <div className="panel mt-2 grid gap-2 p-3 md:grid-cols-7">
          <input className="input" placeholder="title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className="input" placeholder="slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          <input className="input" placeholder="price cents" value={form.priceCents} onChange={(e) => setForm({ ...form, priceCents: e.target.value })} />
          <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="game">game</option><option value="dlc">dlc</option><option value="bundle">bundle</option>
          </select>
          <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="draft">draft</option><option value="published">published</option>
          </select>
          <input className="input md:col-span-2" placeholder="cover path e.g. /covers/x.jpg" value={form.cover} onChange={(e) => setForm({ ...form, cover: e.target.value })} />
          <button className="btn" data-testid="admin-product-create" onClick={create}>Create</button>
        </div>
        <div className="panel mt-2 overflow-x-auto">
          <table className="w-full" style={{ fontSize: 13 }}>
            <thead><tr className="mut"><th className="p-2 text-start">id</th><th className="p-2 text-start">title</th><th className="p-2 text-start">price</th><th className="p-2 text-start">status</th><th className="p-2 text-start">actions</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t" style={{ borderColor: 'var(--line)' }}>
                  <td className="p-2 mut">{p.id}</td>
                  <td className="p-2">{p.title}</td>
                  <td className="p-2">{money(p.price_cents, p.currency)}</td>
                  <td className="p-2"><span className={`badge ${p.status === 'published' ? 'ok' : ''}`}>{p.status}</span></td>
                  <td className="p-2 flex gap-1">
                    {p.status !== 'published' ? <button className="btn ghost small" onClick={() => setStatus(p.id, 'published')}>publish</button> : null}
                    {p.status === 'published' ? <button className="btn ghost small" onClick={() => setStatus(p.id, 'archived')}>archive</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="font-bold">Orders</h2>
        <div className="panel mt-2 overflow-x-auto">
          <table className="w-full" style={{ fontSize: 13 }}>
            <thead><tr className="mut"><th className="p-2 text-start">id</th><th className="p-2 text-start">buyer</th><th className="p-2 text-start">total</th><th className="p-2 text-start">status</th><th className="p-2 text-start">actions</th></tr></thead>
            <tbody>
              {orderRows.map((o) => (
                <tr key={o.id} className="border-t" style={{ borderColor: 'var(--line)' }}>
                  <td className="p-2 mut">{o.id.slice(0, 8)}</td>
                  <td className="p-2">{o.email}</td>
                  <td className="p-2">{money(o.total_cents, o.currency)}</td>
                  <td className="p-2"><span className={`badge ${o.status === 'fulfilled' ? 'ok' : o.status === 'refunded' ? 'bad' : ''}`}>{o.status}</span></td>
                  <td className="p-2">{['paid', 'fulfilled'].includes(o.status) ? <button className="btn ghost small" data-testid={`refund-${o.id.slice(0, 8)}`} onClick={() => refund(o.id)}>refund</button> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {msg ? <p className="mut" role="status" data-testid="admin-store-msg">{msg}</p> : null}
    </div>
  );
}
