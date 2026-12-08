'use client';

import { useEffect, useState } from 'react';

/* PWA install banner + service-worker update toast.
   - Install: captures beforeinstallprompt (Chromium family), shows a dismissible
     bar; dismissal is remembered for 30 days so we never nag.
   - Update: SwRegister posts `gv-sw-update` when a new worker is waiting;
     accepting calls SKIP_WAITING and reloads on controllerchange. */
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const DISMISS_KEY = 'gv_pwa_install_dismissed';
const DISMISS_DAYS = 30;

function dismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_DAYS * 86_400_000;
  } catch { return false; }
}

export default function PwaInstall() {
  const [installEvt, setInstallEvt] = useState<BIPEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BIPEvent);
      if (!dismissedRecently()) setShowInstall(true);
    };
    const onUpdate = (e: Event) => {
      setUpdateWaiting((e as CustomEvent<ServiceWorker>).detail ?? null);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('gv-sw-update', onUpdate as EventListener);
    // standalone / already-installed visitors never need the bar
    if (window.matchMedia('(display-mode: standalone)').matches) setShowInstall(false);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('gv-sw-update', onUpdate as EventListener);
    };
  }, []);

  async function acceptInstall() {
    if (!installEvt) return;
    try {
      await installEvt.prompt();
      const choice = await installEvt.userChoice;
      if (choice.outcome === 'accepted') setShowInstall(false);
      setInstallEvt(null);
    } catch { /* prompt already consumed */ }
  }

  function dismissInstall() {
    setShowInstall(false);
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* private mode */ }
  }

  function applyUpdate() {
    updateWaiting?.postMessage({ type: 'SKIP_WAITING' });
    setVisible(false);
    const reload = () => window.location.reload();
    navigator.serviceWorker?.addEventListener('controllerchange', reload, { once: true });
    // fallback if controllerchange already fired
    window.setTimeout(() => { if (document.visibilityState === 'visible') reload(); }, 1500);
  }

  if (!visible && !(showInstall && installEvt)) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-3"
      role="region"
      aria-label="App install and updates"
      data-testid="pwa-bar"
    >
      <div className="panel flex w-full max-w-xl flex-wrap items-center justify-between gap-3 p-3 shadow-2xl">
        {updateWaiting ? (
          <>
            <p className="tiny" role="status">
              <strong>A new version of GameVerse is ready.</strong> Reload to get the latest build.
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn small" onClick={applyUpdate}>Reload</button>
              <button type="button" className="btn ghost small" onClick={() => setVisible(false)}>Later</button>
            </div>
          </>
        ) : (
          <>
            <p className="tiny">
              <strong>Install GameVerse</strong> — play offline and launch like an app.
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn small" onClick={acceptInstall}>Install</button>
              <button type="button" className="btn ghost small" onClick={dismissInstall}>Not now</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
