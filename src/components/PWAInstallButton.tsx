import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { ASSETS } from '../constants';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onNotify?: (msg: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onNotify) onNotify('Vs Music installed on your device!');
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-95 ${
          compact
            ? 'px-3 py-1.5 rounded-full text-xs vs-glow-cta'
            : 'px-3.5 py-2 rounded-full text-xs vs-glow-cta'
        }`}
        aria-label="Install Vs Music App"
      >
        {isIOS ? <Smartphone className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Install Vs Music"
        >
          <div
            className="w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--vs-surface-solid)',
              border: '1px solid var(--vs-border-strong)',
              color: 'var(--vs-text)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={ASSETS.appIcon}
                  alt="Vs Music icon"
                  className="w-11 h-11 rounded-xl object-cover shadow-md"
                />
                <div>
                  <h3 className="text-base font-bold leading-tight">Install Vs Music</h3>
                  <p className="text-xs" style={{ color: 'var(--vs-muted)' }}>
                    Full-screen app experience
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
                style={{ color: 'var(--vs-muted)' }}
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm space-y-2 leading-relaxed" style={{ color: 'var(--vs-text-secondary)' }}>
                <li>1. Safari me neeche <strong>Share</strong> icon par tap karo.</li>
                <li>2. Scroll karke <strong>Add to Home Screen</strong> chuno.</li>
                <li>3. Upar <strong>Add</strong> dabao — Vs Music icon home screen par aa jayega!</li>
              </ol>
            ) : (
              <ol className="text-sm space-y-2 leading-relaxed" style={{ color: 'var(--vs-text-secondary)' }}>
                <li>1. Browser ke top menu (<strong>⋮</strong>) par tap karo.</li>
                <li>2. <strong>Install app</strong> ya <strong>Add to Home screen</strong> select karo.</li>
                <li>3. Confirm karo — app bilkul normal app ki tarah open hoga!</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl text-sm font-semibold vs-glow-cta"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
