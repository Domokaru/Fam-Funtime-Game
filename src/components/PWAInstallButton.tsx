import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install Family Holiday Funtimes App"
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4C430]/40 bg-[#F4C430]/15 font-semibold text-[#F4C430] transition hover:bg-[#F4C430]/25 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="How to install on iPhone or iPad"
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F4C430]/35 bg-[#360914]/85 font-medium text-[#FFE082] transition hover:bg-[#4D0F1D] whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
          }`}
        >
          <Share className="h-3.5 w-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <div className="frost-panel w-full max-w-sm rounded-3xl p-6 text-left">
              <div className="flex items-start justify-between gap-3">
                <h2 id="ios-install-title" className="font-display text-xl font-bold text-[#FFF8F0]">
                  Install on iPhone / iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#E8D5CE] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#F5E6E0] list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#F4C430]">Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#F4C430]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#F4C430]">Add</strong> to launch Family Holiday Funtimes full screen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1B7F5C] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2A9D8F] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
