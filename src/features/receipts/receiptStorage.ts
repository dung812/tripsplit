import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { setReceiptFileCleaner } from '../../db/repo';

/**
 * Ảnh hóa đơn nằm trong thư mục riêng của app (documentDirectory/receipts), DB chỉ giữ tên file.
 * Mỗi ảnh được thu nhỏ (cạnh dài 1280 px) và nén JPEG 0.7 ngay khi chọn => khoảng 100–300 KB.
 */

const DIR = `${FileSystem.documentDirectory}receipts/`;
const MAX_EDGE = 1280;
const QUALITY = 0.7;

export const receiptUri = (file: string) => DIR + file;

export interface StoredPhoto {
  file: string;
  bytes: number;
}

async function ensureDir() {
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
}

/** Chọn / chụp một ảnh, nén và lưu. Trả null nếu người dùng hủy. Ném lỗi (tiếng Việt) nếu thiếu quyền. */
export async function pickReceipt(source: 'camera' | 'library'): Promise<StoredPhoto | null> {
  let res: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Chưa cho phép dùng camera');
    res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  } else {
    res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: false });
  }
  if (res.canceled || res.assets.length === 0) return null;
  const a = res.assets[0];
  const resize =
    a.width >= a.height
      ? a.width > MAX_EDGE ? [{ resize: { width: MAX_EDGE } }] : []
      : a.height > MAX_EDGE ? [{ resize: { height: MAX_EDGE } }] : [];
  const out = await ImageManipulator.manipulateAsync(a.uri, resize, { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG });
  await ensureDir();
  const file = `rc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  await FileSystem.moveAsync({ from: out.uri, to: DIR + file });
  const info = await FileSystem.getInfoAsync(DIR + file);
  return { file, bytes: info.exists ? info.size ?? 0 : 0 };
}

export function deleteReceiptFiles(files: string[]) {
  for (const f of files) FileSystem.deleteAsync(DIR + f, { idempotent: true }).catch(() => {});
}

/** Gọi một lần lúc khởi động: để repo xóa file ảnh khi xóa khoản chi / chuyến / giải phóng ảnh. */
export function registerReceiptCleaner() {
  setReceiptFileCleaner(deleteReceiptFiles);
}
