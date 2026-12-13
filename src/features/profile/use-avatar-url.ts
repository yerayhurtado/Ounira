import { useQuery } from '@tanstack/react-query';

import { avatarUrlLifetimeSeconds, getAvatarUrl } from './avatar-repository';

/**
 * A temporary address for a stored photo, asked for again well before it stops
 * working. `undefined` while it is not known.
 */
export function useAvatarUrl(path: string): string | undefined {
  const refreshAfter = avatarUrlLifetimeSeconds * 1000 * 0.75;
  return useQuery({
    queryKey: ['avatar', path],
    queryFn: () => getAvatarUrl(path),
    staleTime: refreshAfter,
    gcTime: refreshAfter,
    refetchInterval: refreshAfter,
  }).data;
}
