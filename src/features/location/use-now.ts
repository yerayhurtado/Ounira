import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

/** The current time, kept moving while `running`: "6 min ago" is only true if it does. */
export function useNow(running: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, [running]);
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  return now;
}
