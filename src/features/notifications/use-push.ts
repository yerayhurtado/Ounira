import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getPushPermission,
  requestPushPermission,
  type PushPermission,
} from '@/lib/notifications/device-push';

const pushPermissionKey = ['push-permission'] as const;

/**
 * What this phone lets Ounira do with notifications, and the way to ask. `undefined`
 * while it is not known yet.
 */
export function usePushPermission(): {
  permission: PushPermission | undefined;
  ask: () => Promise<PushPermission>;
} {
  const client = useQueryClient();
  const permission = useQuery({
    queryKey: pushPermissionKey,
    queryFn: getPushPermission,
    // The person may have changed it in the phone's settings in the meantime.
    staleTime: 0,
  }).data;

  async function ask() {
    const answer = await requestPushPermission();
    client.setQueryData(pushPermissionKey, answer);
    return answer;
  }

  return { permission, ask };
}
