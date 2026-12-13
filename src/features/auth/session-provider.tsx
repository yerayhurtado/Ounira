import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { queryClient } from '@/lib/query/query-client';

import { onSessionChange, type SessionUser } from './auth-repository';

export type SessionState =
  { status: 'loading' } | { status: 'signedOut' } | ({ status: 'signedIn' } & SessionUser);

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(
    () =>
      onSessionChange((user) => {
        setState((previous) => {
          const previousUserId = previous.status === 'signedIn' ? previous.userId : null;
          if (previousUserId !== (user?.userId ?? null)) {
            // Cached family data belongs to the previous person. Never show it to the next one.
            queryClient.clear();
          }
          return user ? { status: 'signedIn', ...user } : { status: 'signedOut' };
        });
      }),
    [],
  );

  return <SessionContext value={state}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  const state = use(SessionContext);
  if (state === null) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return state;
}

/** For screens inside the signed-in area, where the route guard guarantees a user. */
export function useSignedInUser(): SessionUser {
  const state = useSession();
  if (state.status !== 'signedIn') {
    throw new Error('useSignedInUser was used outside the signed-in area');
  }
  return state;
}
