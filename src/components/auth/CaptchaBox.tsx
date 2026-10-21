'use client';
import { useCallback, useEffect, useState } from 'react';

/* Server-verified anti-bot challenge: distorted SVG code, single use, 5-minute TTL. */
export default function CaptchaBox({ label, onValid }: { label: string; onValid: (id: string, answer: string) => void }) {
  const [id, setId] = useState('');
  const [svg, setSvg] = useState('');
  const [answer, setAnswer] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/captcha', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setId(j.id); setSvg(j.svg); }
    } catch { /* keep previous */ }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { onValid(id, answer); }, [id, answer, onValid]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)', lineHeight: 0 }}
        dangerouslySetInnerHTML={{ __html: svg || '<svg width="170" height="54"><rect width="170" height="54" fill="#0b1122"/></svg>' }}
        aria-label="captcha image"
      />
      <button type="button" className="btn ghost small" onClick={load} aria-label="New captcha">↻</button>
      <input
        className="input"
        style={{ width: 110, textTransform: 'uppercase' }}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder={label}
        maxLength={5}
        autoComplete="off"
        aria-label={label}
      />
    </div>
  );
}
