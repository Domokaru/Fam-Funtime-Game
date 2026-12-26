import React, { createContext, useContext, useMemo } from 'react';

const CLIENT_ID_STORAGE_KEY = 'tmhb_client_id_v2';

function generateStableClientId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^p_[a-zA-Z0-9_-]{8,32}$/.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage read failures in restricted contexts
  }

  let randomHex = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    randomHex = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  } else {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 16; i += 1) {
      randomHex += chars[Math.floor(Math.random() * chars.length)];
    }
  }

  const nextId = `p_${randomHex}`;
  try {
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, nextId);
  } catch {
    // Ignore storage write failures
  }
  return nextId;
}

interface ClientIdentityContextValue {
  clientId: string;
  isReady: boolean;
}

const FirebaseAuthContext = createContext<ClientIdentityContextValue>({
  clientId: '',
  isReady: false,
});

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const clientId = useMemo(() => generateStableClientId(), []);

  const value = useMemo<ClientIdentityContextValue>(
    () => ({
      clientId,
      isReady: Boolean(clientId),
    }),
    [clientId]
  );

  return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
};

export function useClientIdentity(): ClientIdentityContextValue {
  return useContext(FirebaseAuthContext);
}
