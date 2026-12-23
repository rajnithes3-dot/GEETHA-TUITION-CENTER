import {Download, WifiOff, X} from 'lucide-react';
import React, {useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {isInstallable: Boolean(deferredPrompt), isInstalled, isIOS, install};
}

export const PWAInstallButton: React.FC<{variant?: 'dark' | 'light'; className?: string}> = ({
  variant = 'dark',
  className = '',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const baseCls =
    variant === 'dark'
      ? 'inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/15 transition whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-neutral-50 transition whitespace-nowrap shrink-0';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button type="button" onClick={handleClick} className={`${baseCls} ${className}`}>
        <Download className="h-3.5 w-3.5 text-[#39C95A]" />
        <span>Install GTC App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 text-[#171717]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Install Geetha Tuition Centre (GTC)</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-neutral-500 hover:text-[#171717]"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Install GTC as a native-feel app on your Android phone, iPhone, or desktop. Your installed app connects directly to the same centralized GTC database.
            </p>
            <div className="mt-4 rounded-lg bg-neutral-50 border border-neutral-200 p-4 text-sm space-y-2">
              {isIOS ? (
                <>
                  <p className="font-semibold text-[#171717]">On iPhone / iPad (Safari):</p>
                  <p className="text-neutral-600">1. Tap the <strong>Share</strong> icon in the Safari toolbar.</p>
                  <p className="text-neutral-600">2. Scroll and tap <strong>Add to Home Screen</strong>.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#171717]">On Android Chrome / Desktop Browser:</p>
                  <p className="text-neutral-600">1. Open the browser menu (three dots) or address bar install icon.</p>
                  <p className="text-neutral-600">2. Choose <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#171717] py-2.5 text-sm font-medium text-white hover:bg-neutral-800 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[95] flex items-center gap-2 rounded-lg bg-[#A31C1B] px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode — Reconnect to sync changes with the centralized GTC database.</span>
    </div>
  );
};
