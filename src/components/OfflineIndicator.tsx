import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-[#F4C430]/45 bg-[#360914]/95 px-3.5 py-2 text-xs font-semibold text-[#F4C430] shadow-xl"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline Mode — Reconnecting when signal returns</span>
    </div>
  );
};
