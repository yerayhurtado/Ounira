import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { useSignedInUser } from '@/features/auth/session-provider';

import type { Family } from './types';

type ActiveFamilyValue = {
  families: Family[];
  /** The family every family-scoped screen is showing. Null when the person has none. */
  activeFamily: Family | null;
  selectFamily: (familyId: string) => void;
};

const ActiveFamilyContext = createContext<ActiveFamilyValue | null>(null);

const storageKey = (userId: string) => `ounira.activeFamily.${userId}`;

/**
 * Holds which family is active. The choice is remembered per person on the device.
 * If the remembered family is gone (the person left or was removed), the first
 * remaining family takes its place, so a screen never points at a family the
 * person can no longer read.
 */
export function ActiveFamilyProvider({
  families,
  children,
}: {
  families: Family[];
  children: ReactNode;
}) {
  const { userId } = useSignedInUser();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey(userId))
      .then((stored) => {
        if (active && stored !== null) {
          setSelectedId((current) => current ?? stored);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId]);

  function selectFamily(familyId: string) {
    setSelectedId(familyId);
    void AsyncStorage.setItem(storageKey(userId), familyId).catch(() => undefined);
  }

  const activeFamily = families.find((family) => family.id === selectedId) ?? families[0] ?? null;

  return (
    <ActiveFamilyContext value={{ families, activeFamily, selectFamily }}>
      {children}
    </ActiveFamilyContext>
  );
}

export function useActiveFamily(): ActiveFamilyValue {
  const value = use(ActiveFamilyContext);
  if (value === null) {
    throw new Error('useActiveFamily must be used inside ActiveFamilyProvider');
  }
  return value;
}

/** For screens that only exist once the person belongs to a family. */
export function useRequiredActiveFamily(): Family {
  const { activeFamily } = useActiveFamily();
  if (activeFamily === null) {
    throw new Error('This screen requires an active family');
  }
  return activeFamily;
}
