// Pick or take a profile picture and shrink it to a small square JPEG, so it
// can sync with your profile without using much space.

import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export async function pickProfilePhoto(source: 'camera' | 'library'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;
  // Crop to a centred square (the editor may be skipped on some devices), then shrink.
  const side = Math.min(asset.width || 0, asset.height || 0);
  const actions: ImageManipulator.Action[] = [];
  if (side && asset.width !== asset.height) {
    actions.push({ crop: { originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side } });
  }
  actions.push({ resize: { width: 240, height: 240 } });
  const out = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
}
