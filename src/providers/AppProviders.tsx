'use client';

import React, { useEffect } from 'react';
import { SessionProvider, useSession } from 'next-auth/react';
import { Provider } from 'react-redux';
import { store } from '../store';
import { platformActions } from '../store/slices/platformSlice';
import { readPersistedPlatformState } from '../store/middleware/persistence';

function ReduxPlatformHydrator() {
  useEffect(() => {
    store.dispatch(platformActions.hydratePlatform(readPersistedPlatformState()));
  }, []);

  return null;
}

// Audit entries and notes are written as the signed-in admin, not a placeholder address.
function SessionAdminEmailSync() {
  const { data: session } = useSession();
  const email = session?.user?.email || '';
  useEffect(() => {
    store.dispatch(platformActions.setAdminEmail(email));
  }, [email]);
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <ReduxPlatformHydrator />
      <SessionProvider refetchOnWindowFocus={false}>
        <SessionAdminEmailSync />
        {children}
      </SessionProvider>
    </Provider>
  );
}
