'use client';
import { useState } from 'react';

/* Mockup detail-page tabs (description / info / reviews). Panels are server-rendered
   and only visibility toggles client-side, so content stays crawlable. */
export default function GameTabs({ labels, panels }: { labels: string[]; panels: React.ReactNode[] }) {
  const [i, setI] = useState(0);
  return (
    <div data-testid="game-tabs">
      <div className="flex flex-wrap gap-2" role="tablist">
        {labels.map((l, idx) => (
          <button key={l} type="button" role="tab" aria-selected={idx === i} className={`chip ${idx === i ? 'active' : ''}`} onClick={() => setI(idx)}
            style={idx === i ? { background: 'color-mix(in srgb, var(--violet) 22%, var(--bg-soft))' } : undefined}>
            {l}
          </button>
        ))}
      </div>
      <div className="mt-4">{panels.map((p, idx) => <div key={idx} role="tabpanel" hidden={idx !== i}>{p}</div>)}</div>
    </div>
  );
}
