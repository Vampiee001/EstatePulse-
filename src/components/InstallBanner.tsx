import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { InstallModal } from './InstallModal';

const DISMISS_KEY = 'estatepulse_install_dismissed_at';
const DISMISS_DAYS = 7;

/**
 * Mobile install prompt. The header Install button is desktop-only, so on
 * Mark's Android phone this banner is the visible way to add EstatePulse to
 * the home screen. Shows the native prompt when Chrome offers it, otherwise
 * opens step-by-step instructions. Hidden once installed or dismissed
 * (reappears after 7 days). Stacked ABOVE the Vampiee AI pill
 * (bottom 5.75rem + its height) so the two never overlap on mobile.
 */
export const InstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (isInstalled) { setVisible(false); return; }
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000) return;
    const isAndroid = /android/i.test(navigator.userAgent);
    // Native prompt captured, or Android (instructions fallback). iOS gets
    // the modal via the header button on larger screens; skip banner there
    // to avoid nagging clients on the landing page.
    if (!isInstallable && !isAndroid) return;
    const t = setTimeout(() => setVisible(true), 2000);
    return () => clearTimeout(t);
  }, [isInstallable, isInstalled]);

  if (!visible || isInstalled) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  const handleInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) { setVisible(false); return; }
    }
    setShowModal(true);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Install EstatePulse app"
        className="fixed inset-x-3 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-40 md:hidden"
      >
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-[#0B1220]/97 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <img src="/pwa-192x192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="whitespace-nowrap text-[13px] font-bold leading-tight text-white">Install EstatePulse</p>
            <p className="truncate text-xs text-slate-400">Leads &amp; off-plan on your home screen</p>
          </div>
          <button
            onClick={handleInstall}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/25 active:scale-95"
          >
            <Download className="h-4 w-4" /> Install
          </button>
          <button
            onClick={dismiss}
            aria-label="Dismiss install prompt"
            className="flex h-11 w-8 shrink-0 items-center justify-center rounded-full text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <InstallModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </>
  );
};
