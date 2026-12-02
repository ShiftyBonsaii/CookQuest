// Pick or take a photo and shrink it to a small JPEG, so it can sync with your
// account without using much space. Stored as a data: URI.

import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

async function pick(source: 'camera' | 'library', square: boolean) {
  const options: ImagePicker.ImagePickerOptions = square
    ? { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 }
    : { mediaTypes: ['images'], allowsEditing: false, quality: 0.9 };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  return result.canceled ? null : (result.assets?.[0] ?? null);
}

async function toJpeg(uri: string, actions: ImageManipulator.Action[], compress: number) {
  const out = await ImageManipulator.manipulateAsync(uri, actions, { compress, format: ImageManipulator.SaveFormat.JPEG, base64: true });
  return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
}

export async function pickProfilePhoto(source: 'camera' | 'library'): Promise<string | null> {
  const asset = await pick(source, true);
  if (!asset) return null;
  // Crop to a centred square (the editor may be skipped on some devices), then shrink.
  const side = Math.min(asset.width || 0, asset.height || 0);
  const actions: ImageManipulator.Action[] = [];
  if (side && asset.width !== asset.height) {
    actions.push({ crop: { originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side } });
  }
  actions.push({ resize: { width: 240, height: 240 } });
  return toJpeg(asset.uri, actions, 0.7);
}

/** A photo of your own food: longest side about 800 px, roughly 60–120 KB. */
export async function pickFoodPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const asset = await pick(source, false);
  if (!asset) return null;
  const MAX = 800;
  const w = asset.width || 0;
  const h = asset.height || 0;
  const actions: ImageManipulator.Action[] = [];
  if (w && h && Math.max(w, h) > MAX) actions.push({ resize: w >= h ? { width: MAX } : { height: MAX } });
  else if (!w || !h) actions.push({ resize: { width: MAX } });
  return toJpeg(asset.uri, actions, 0.6);
}
