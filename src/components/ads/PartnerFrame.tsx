'use client';
import { useEffect, useRef, useState } from 'react';

/*
 * R135b — the parent half of the isolated partner frame.
 *
 * A third-party network that returns an empty creative (dead zone, no fill,
 * geo-block) leaves an empty box on the page, which looks broken. The frame
 * document (same origin, ours) reports back whether the network actually
 * painted something; if nothing arrives within the timeout the whole section
 * unmounts so visitors never see an empty "Sponsored" shell.
 *
 * The iframe keeps `sandbox="allow-scripts allow-popups ..."` — no
 * allow-same-origin, no top-navigation — so the network still cannot touch the
 * page, the session or the tab.
 */
export default function PartnerFrame({
  partner,
  path,
  height
}: {
  partner: string;
  path: string;
  height: number;
}) {
  const [state, setState] = useState<'waiting' | 'filled' | 'empty'>('waiting');
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      /* Same-origin only: our own /partner-frame document. */
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; partner?: string; filled?: boolean } | null;
      if (!data || data.partner !== partner) return;
      if (data.type === 'gv-partner-state') setState(data.filled ? 'filled' : 'empty');
    };
    window.addEventListener('message', onMessage);
    /* Belt and braces: if the frame never reports at all, drop the shell too. */
    const guard = window.setTimeout(() => setState((s) => (s === 'waiting' ? 'empty' : s)), 12000);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(guard);
    };
  }, [partner]);

  if (state === 'empty') return null;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6" aria-label="Sponsored" data-testid="partner-zone">
      <div className="mb-2 flex items-center gap-2">
        <span className="badge">Sponsored</span>
        <span className="mut tiny">External ad network — isolated frame</span>
      </div>
      <div className="panel overflow-hidden p-0" style={{ height }}>
        <iframe
          ref={ref}
          src={`/partner-frame?p=${encodeURIComponent(partner)}&path=${encodeURIComponent(path)}`}
          title="Sponsored"
          width="100%"
          height={height}
          loading="lazy"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ display: 'block', width: '100%', height, border: 0, background: 'transparent' }}
        />
      </div>
    </section>
  );
}
