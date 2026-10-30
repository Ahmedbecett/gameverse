'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/*
 * R137 — live diagnostics board for /adtest.
 *
 * For every configured partner it runs two independent checks:
 *  1. frame probe: loads the REAL production path (/partner-frame) in a
 *     sandboxed iframe and listens for the frame's `gv-partner-state`
 *     postMessage — did the network actually paint a creative?
 *  2. server probe: asks /api/adcheck to fetch the tag server-side and report
 *     HTTP status + byte count — separates "network returns nothing" (zone
 *     inactive / site unapproved / campaign paused) from "nothing painted here"
 *     (geo, device, ad blocker).
 *
 * After 15 seconds anything still silent is marked empty. The verdict panel
 * states plainly which of the three states the integration is in.
 */

type ProbeResult =
  | 'loading'
  | {
      ok?: boolean;
      partner?: string;
      status?: number;
      bytes?: number;
      empty?: boolean;
      contentType?: string | null;
      ms?: number;
      error?: string;
    };

type FrameState = 'filled' | 'empty';

const VERDICTS: Record<string, { label: string; detail: string; tone: string }> = {
  filled: {
    label: 'Creative received ✅',
    detail: 'The network returned an ad and it painted. The integration works.',
    tone: 'ok'
  },
  'network-empty': {
    label: 'Network returns 0 bytes ❌',
    detail:
      'The tag answers with HTTP 200 and an empty body. That is a network-side state — the zone is not active, the site is not approved, or the campaign is paused. No front-end change can fix it.',
    tone: 'bad'
  },
  unknown: {
    label: 'No creative yet ⚠️',
    detail:
      'The script loaded but nothing painted within 15 seconds. Usual causes: no fill for this country/device, the zone is still in review, or an ad blocker is active.',
    tone: 'warn'
  },
  'no partner configured': {
    label: 'No partner configured ⚠️',
    detail: 'GV_AD_PARTNERS is empty, so there is nothing to test.',
    tone: 'warn'
  }
};

export default function AdTestBoard({
  partners
}: {
  partners: { name: string; height: number }[];
}) {
  const [frameStates, setFrameStates] = useState<Record<string, FrameState>>({});
  const [probes, setProbes] = useState<Record<string, ProbeResult>>({});
  const [runId, setRunId] = useState(0);
  const startedRef = useRef(Date.now());

  /* Frame reports: same-origin postMessage from /partner-frame only. */
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; partner?: string; filled?: boolean } | null;
      if (!data || data.type !== 'gv-partner-state' || !data.partner) return;
      const partner = data.partner;
      setFrameStates((prev) => ({ ...prev, [partner]: data.filled ? 'filled' : 'empty' }));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const runProbe = useCallback(async (name: string) => {
    setProbes((prev) => ({ ...prev, [name]: 'loading' }));
    try {
      const res = await fetch(`/api/adcheck?p=${encodeURIComponent(name)}`, { cache: 'no-store' });
      const json = (await res.json()) as ProbeResult;
      setProbes((prev) => ({ ...prev, [name]: json }));
    } catch (err) {
      setProbes((prev) => ({
        ...prev,
        [name]: { ok: false, error: err instanceof Error ? err.message : 'request failed' }
      }));
    }
  }, []);

  const runAll = useCallback(() => {
    setFrameStates({});
    setProbes({});
    setRunId((n) => n + 1);
    startedRef.current = Date.now();
    partners.forEach((p) => void runProbe(p.name));
  }, [partners, runProbe]);

  /* Kick off the server probes on mount. */
  useEffect(() => {
    partners.forEach((p) => void runProbe(p.name));
  }, [partners, runProbe]);

  /* 15 s guard: whatever never reported a paint counts as empty. */
  useEffect(() => {
    const guard = window.setTimeout(() => {
      setFrameStates((prev) => {
        const next = { ...prev };
        partners.forEach((p) => {
          if (!next[p.name]) next[p.name] = 'empty';
        });
        return next;
      });
    }, 15000);
    return () => window.clearTimeout(guard);
  }, [partners, runId]);

  const verdict = useMemo(() => {
    if (partners.length === 0) return 'no partner configured';
    const filled = partners.filter((p) => frameStates[p.name] === 'filled').length;
    const networkEmpty = partners.filter((p) => {
      const probe = probes[p.name];
      return probe && probe !== 'loading' && probe.ok && probe.empty;
    }).length;
    if (filled > 0) return 'filled';
    if (networkEmpty > 0) return 'network-empty';
    return 'unknown';
  }, [partners, frameStates, probes]);

  const current = VERDICTS[verdict] ?? VERDICTS.unknown;

  return (
    <div className="flex flex-col gap-6">
      <div className="panel p-4" data-testid="adtest-verdict">
        <p className="text-lg font-semibold">{current.label}</p>
        <p className="mut mt-1 text-sm">{current.detail}</p>
        <button type="button" className="btn btn-secondary mt-3" onClick={runAll}>
          Run again
        </button>
      </div>

      {partners.map((partner) => {
        const frame = (frameStates[partner.name] ?? 'waiting') as FrameState | 'waiting';
        const probe = probes[partner.name];
        return (
          <div className="panel p-4" key={`${partner.name}-${runId}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="badge">{partner.name}</span>
              <span className="mut">
                frame:{' '}
                {frame === 'waiting'
                  ? 'waiting…'
                  : frame === 'filled'
                    ? 'painted ✅'
                    : 'nothing painted ❌'}
              </span>
              <span className="mut">
                server probe:{' '}
                {probe
                  ? probe === 'loading'
                    ? 'checking…'
                    : probe.ok
                      ? `HTTP ${probe.status ?? '?'} · ${probe.bytes ?? 0} bytes`
                      : `error: ${probe.error ?? 'unknown'}`
                  : '—'}
              </span>
            </div>
            <div
              className="overflow-hidden rounded border border-white/10"
              style={{ height: partner.height }}
            >
              <iframe
                src={`/partner-frame?p=${encodeURIComponent(partner.name)}&path=/adtest`}
                title={`partner ${partner.name}`}
                width="100%"
                height={partner.height}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="strict-origin-when-cross-origin"
                style={{
                  display: 'block',
                  width: '100%',
                  height: partner.height,
                  border: 0,
                  background: '#111'
                }}
              />
            </div>
          </div>
        );
      })}

      <p className="mut text-xs">
        This page is noindex and is not part of navigation. Ad blockers must be off; test on
        mobile data as well as Wi-Fi, because different networks see different ad fill.
      </p>
    </div>
  );
}
