import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/**
 * The only place that talks to the phone's camera and photo library. Whatever the
 * person picks comes back as a small square JPEG, drawn again from its pixels: the
 * original file, with whatever it carried about where and when it was taken, never
 * leaves the phone.
 */

export type PhotoSource = 'library' | 'camera';

export type PickedPhoto = {
  /** Shows the photo on this phone before it has been uploaded. */
  uri: string;
  /** The JPEG itself, Base64-encoded. */
  base64: string;
};

export type PickResult =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'cancelled' }
  /** The camera is not allowed. `blocked` means the phone will not ask again. */
  | { status: 'denied'; blocked: boolean };

/** Large enough to look sharp at any size the app draws a face; a few dozen kilobytes. */
const side = 512;

export async function pickSquarePhoto(source: PhotoSource): Promise<PickResult> {
  // The photo library needs no permission: the system's own picker hands over only
  // what the person chooses. The camera does.
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return { status: 'denied', blocked: !permission.canAskAgain };
    }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (asset === undefined) {
    return { status: 'cancelled' };
  }

  const image = ImageManipulator.manipulate(asset.uri);
  // Not every platform lets the person crop, so a photo that is not square is cut to
  // its middle.
  const { width, height } = asset;
  if (width > 0 && height > 0 && width !== height) {
    const edge = Math.min(width, height);
    image.crop({
      originX: Math.round((width - edge) / 2),
      originY: Math.round((height - edge) / 2),
      width: edge,
      height: edge,
    });
  }
  image.resize({ width: side, height: side });
  const rendered = await image.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (saved.base64 === undefined) {
    throw new Error('The photo could not be read.');
  }
  return { status: 'picked', photo: { uri: saved.uri, base64: saved.base64 } };
}
