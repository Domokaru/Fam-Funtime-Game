import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { FirebaseAuthProvider } from './contexts/FirebaseAuthContext';
import { IS_FIREBASE_CONFIGURED } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerView } from './views/PlayerView';
import { HostView } from './views/HostView';
import { PresenterView } from './views/PresenterView';

type AppRoute = 'player' | 'host' | 'presenter';

const ROLE_SESSION_KEY = 'fhf_unlocked_role_v1';

function getNormalizedBasePath(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

function getRelativePath(): string {
  const base = getNormalizedBasePath();
  const pathname = window.location.pathname;
  if (base !== '/' && pathname.startsWith(base)) {
    return `/${pathname.slice(base.length)}`;
  }
  return pathname;
}

function resolveRouteFromLocation(): AppRoute {
  const rel = getRelativePath().replace(/\/+$/, '') || '/';
  let unlockedRole: string | null = null;
  try {
    unlockedRole = window.sessionStorage.getItem(ROLE_SESSION_KEY);
  } catch {
    unlockedRole = null;
  }

  if (rel === '/host') {
    if (unlockedRole === 'host') return 'host';
    window.history.replaceState(null, '', getNormalizedBasePath());
    return 'player';
  }
  if (rel === '/presenter') {
    if (unlockedRole === 'presenter') return 'presenter';
    window.history.replaceState(null, '', getNormalizedBasePath());
    return 'player';
  }
  return 'player';
}

function buildUrlForRoute(route: AppRoute): string {
  const base = getNormalizedBasePath();
  if (route === 'player') return base;
  return `${base}${route}`;
}

const AppRouter: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => resolveRouteFromLocation());

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleUnlockRole = useCallback((nextRole: 'host' | 'presenter') => {
    try {
      window.sessionStorage.setItem(ROLE_SESSION_KEY, nextRole);
    } catch {
      // Ignore storage error
    }
    window.history.pushState(null, '', buildUrlForRoute(nextRole));
    setRoute(nextRole);
  }, []);

  const handleExitToLogin = useCallback(() => {
    try {
      window.sessionStorage.removeItem(ROLE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    window.history.pushState(null, '', buildUrlForRoute('player'));
    setRoute('player');
  }, []);

  if (!IS_FIREBASE_CONFIGURED) {
    return (
      <div className="min-h-screen w-full bg-[#1F050B] text-[#FFF8F0] flex items-center justify-center p-6">
        <div className="frost-panel max-w-lg w-full rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#FFF8F0]">
            Firebase Configuration Needed
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#E8D5CE]">
            Configure your brand-new Firebase project credentials in <code className="font-mono text-[#FFE082]">.env</code> or{' '}
            <code className="font-mono text-[#FFE082]">firebase-applet-config.json</code> and restart the server to start playing.
          </p>
        </div>
      </div>
    );
  }

  if (route === 'host') {
    return <HostView onExit={handleExitToLogin} />;
  }
  if (route === 'presenter') {
    return <PresenterView onExit={handleExitToLogin} />;
  }
  return <PlayerView onUnlockRole={handleUnlockRole} />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseAuthProvider>
        <AppRouter />
        <OfflineIndicator />
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}
