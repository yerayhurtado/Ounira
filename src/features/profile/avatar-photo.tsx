import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { useAvatarUrl } from './use-avatar-url';

/**
 * A person's photo, filling the round mark it is placed in. It draws nothing while
 * there is no photo, or until it has arrived, so whatever sits underneath (the
 * person's initial) shows in the meantime. The mark must clip its content.
 */
export function AvatarPhoto({
  path,
  localUri,
}: {
  /** Where the photo is stored, as the profile or the roster gives it. */
  path: string | null | undefined;
  /** A photo just chosen on this phone, shown at once while it is being saved. */
  localUri?: string;
}) {
  if (localUri !== undefined) {
    return <Photo uri={localUri} />;
  }
  return path == null ? null : <StoredPhoto path={path} />;
}

function StoredPhoto({ path }: { path: string }) {
  const url = useAvatarUrl(path);
  return url === undefined ? null : <Photo uri={url} />;
}

function Photo({ uri }: { uri: string }) {
  // A photo that fails to load steps aside for the initial instead of leaving a hole.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (failedUri === uri) {
    return null;
  }
  return (
    <Image
      source={{ uri }}
      resizeMode="cover"
      // The name is always written next to the photo.
      accessible={false}
      aria-hidden
      accessibilityIgnoresInvertColors
      testID="avatar-photo"
      onError={() => setFailedUri(uri)}
      style={StyleSheet.absoluteFill}
    />
  );
}
