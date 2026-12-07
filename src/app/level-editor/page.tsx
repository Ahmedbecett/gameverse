'use client';

/* UGC level editor — paint a grid, validate server-side, publish.
   Validation rules live in src/lib/level-editor.ts. */
import { useCallback, useMemo, useState } from 'react';
import { blankLevel, validateLevel, levelHash, type CellKind, type LevelDoc } from '@/lib/level-editor';

const PALETTE: { kind: CellKind; label: string; color: string }[] = [
  { kind: 1, label: 'Solid', color: '#64748b' },
  { kind: 2, label: 'Spike', color: '#f43f5e' },
  { kind: 3, label: 'Coin', color: '#fde047' },
  { kind: 4, label: 'Spawn', color: '#22d3ee' },
  { kind: 0, label: 'Erase', color: '#0f172a' }
];

export default function LevelEditorPage() {
  const [level, setLevel] = useState<LevelDoc>(() => blankLevel('you'));
  const [brush, setBrush] = useState<CellKind>(1);
  const [title, setTitle] = useState('Untitled Level');
  const [par, setPar] = useState(30);
  const [tags, setTags] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [publishing, setPublishing] = useState(false);

  const paint = useCallback(
    (idx: number) => {
      setLevel((prev) => {
        const cells = [...prev.cells];
        if (brush === 4) {
          // only one spawn allowed
          const existing = cells.indexOf(4);
          if (existing >= 0) cells[existing] = 0;
        }
        cells[idx] = brush;
        return { ...prev, cells };
      });
      setMessage(null);
    },
    [brush]
  );

  const onDrag = (idx: number, e: React.MouseEvent) => {
    if (e.buttons === 1) paint(idx);
  };

  const doc: LevelDoc = useMemo(
    () => ({
      ...level,
      title: title.trim() || 'Untitled Level',
      par,
      tags: tags.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    }),
    [level, title, par, tags]
  );

  const clientCheck = useMemo(() => validateLevel(doc), [doc]);
  const hash = useMemo(() => levelHash(doc), [doc]);

  const publish = async () => {
    setPublishing(true);
    setMessage(null);
    try {
      const res = await fetch('/api/levels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(doc)
      });
      const data = await res.json();
      if (res.status === 401) {
        setMessage({ kind: 'err', text: 'Sign in to publish levels.' });
      } else if (res.status === 422) {
        setMessage({
          kind: 'err',
          text: `Validation failed: ${(data.details ?? []).join(', ')}`
        });
      } else if (!res.ok) {
        setMessage({ kind: 'err', text: data.error ?? 'Publish failed.' });
      } else {
        setMessage({ kind: 'ok', text: `Published! /levels/${data.slug}` });
      }
    } catch {
      setMessage({ kind: 'err', text: 'Network error.' });
    } finally {
      setPublishing(false);
    }
  };

  const cellColor = (c: CellKind) =>
    c === 0 ? '#0f172a'
    : c === 1 ? '#475569'
    : c === 2 ? '#f43f5e'
    : c === 3 ? '#fde047'
    : '#22d3ee';

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Level Editor</h1>
      <p className="mut mt-2">
        Paint a platformer level — one spawn, reachable coins, borders recommended.
        Validation runs locally and again on the server.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* canvas grid */}
        <div
          className="panel p-3 select-none"
          style={{ touchAction: 'none' }}
          role="grid"
          aria-label="Level grid"
        >
          <div
            className="grid gap-px"
            style={{
              gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
              background: '#020617'
            }}
            onMouseLeave={() => undefined}
          >
            {level.cells.map((c, i) => (
              <button
                key={i}
                type="button"
                role="gridcell"
                aria-label={`cell ${i} kind ${c}`}
                className="aspect-square border-0 p-0 cursor-crosshair"
                style={{ background: cellColor(c) }}
                onMouseDown={() => paint(i)}
                onMouseEnter={(e) => onDrag(i, e)}
              />
            ))}
          </div>
        </div>

        {/* tools */}
        <div className="space-y-4">
          <div className="panel p-4">
            <h2 className="font-bold">Brush</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {PALETTE.map((p) => (
                <button
                  key={p.kind}
                  type="button"
                  onClick={() => setBrush(p.kind)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-bold ${
                    brush === p.kind
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                      : 'border-[var(--border)] bg-slate-900 text-slate-300'
                  }`}
                >
                  <span
                    className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                    style={{ background: p.color }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="panel p-4 space-y-3">
            <h2 className="font-bold">Details</h2>
            <label className="block text-sm">
              <span className="mut">Title</span>
              <input
                className="input mt-1 w-full"
                value={title}
                maxLength={60}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mut">Par time (seconds)</span>
              <input
                className="input mt-1 w-full"
                type="number"
                min={5}
                max={600}
                value={par}
                onChange={(e) => setPar(Number(e.target.value))}
              />
            </label>
            <label className="block text-sm">
              <span className="mut">Tags (comma separated, a-z0-9-)</span>
              <input
                className="input mt-1 w-full"
                value={tags}
                placeholder="platformer, speedrun"
                onChange={(e) => setTags(e.target.value)}
              />
            </label>
          </div>

          <div className="panel p-4">
            <h2 className="font-bold">Validation</h2>
            {clientCheck.ok ? (
              <ul className="mt-2 space-y-1 text-sm">
                <li className="text-emerald-400">✓ Document valid</li>
                {clientCheck.warnings.map((w) => (
                  <li key={w} className="text-amber-400">⚠ {w}</li>
                ))}
                <li className="mut tiny mt-1">hash · {hash}</li>
              </ul>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-rose-400">
                {clientCheck.errors.map((e) => (
                  <li key={e}>✗ {e}</li>
                ))}
              </ul>
            )}
            <button
              className="btn mt-3 w-full disabled:opacity-50"
              type="button"
              disabled={!clientCheck.ok || publishing}
              onClick={publish}
            >
              {publishing ? 'Publishing…' : 'Publish level'}
            </button>
            {message ? (
              <p
                className={`mt-2 text-sm ${
                  message.kind === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {message.text}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
