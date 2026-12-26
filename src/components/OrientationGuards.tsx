import React, { useEffect } from 'react';
import { Smartphone } from 'lucide-react';

/**
 * Portrait Orientation Guard for mobile player controller.
 * Displays ONLY on mobile-landscape viewports (orientation: landscape, max-height: 540px, max-width: 1023px).
 * Never blocks desktop screens.
 */
export const PortraitOrientationGuard: React.FC = () => {
  useEffect(() => {
    const orientationApi = screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    if (orientationApi && typeof orientationApi.lock === 'function') {
      void orientationApi.lock('portrait').catch(() => {
        // Orientation lock requires fullscreen or supported mobile browser
      });
    }
  }, []);

  return (
    <div
      aria-live="assertive"
      className="hidden mobile-landscape:flex fixed inset-0 z-50 flex-col items-center justify-center bg-[#1F050B]/98 px-8 text-center text-[#FFF8F0]"
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F4C430]/45 bg-[#360914] text-[#F4C430]">
        <Smartphone className="h-8 w-8 -rotate-90 transition-transform" />
      </div>
      <h2 className="font-display text-2xl font-bold text-[#FFF8F0]">Rotate to Portrait Mode</h2>
      <p className="mt-2 max-w-xs text-sm text-[#E8D5CE]">
        Turn your phone upright for the best trivia buttons and finger-drawing controls.
      </p>
    </div>
  );
};
