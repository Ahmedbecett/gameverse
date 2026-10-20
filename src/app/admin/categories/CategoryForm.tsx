'use client';
import { useState } from 'react';

export default function CategoryForm({ deleteId }: { deleteId?: number }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [msg, setMsg] = useState('');
  if (deleteId) {
    return (
      <button className="btn ghost small" style={{ color: 'var(--danger)' }} onClick={async () => {
        if (!window.confirm('Delete category? Games keep existing (category becomes empty).')) return;
        await fetch(`/api/admin/categories?id=${deleteId}`, { method: 'DELETE' });
        window.location.reload();
      }}>Delete</button>
    );
  }
  return (
    <form className="panel flex flex-col gap-2 p-4" onSubmit={async (e) => {
      e.preventDefault(); setMsg('');
      const r = await fetch('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug, description: '' }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? 'Added.' : j.error ?? 'Error');
      if (r.ok) window.setTimeout(() => window.location.reload(), 500);
    }}>
      <p className="font-bold" style={{ fontSize: 14 }}>Add category</p>
      <input className="input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
      <input className="input" placeholder="slug (a-z0-9-)" value={slug} onChange={(e) => setSlug(e.target.value)} required pattern="[a-z0-9-]{2,60}" />
      <button className="btn small" type="submit">Add</button>
      {msg ? <p className="tiny mut">{msg}</p> : null}
    </form>
  );
}
