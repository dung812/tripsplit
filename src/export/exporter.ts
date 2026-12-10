import { Asset } from 'expo-asset';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { getSetting, setSetting } from '../db/repo';
import { formatDate, formatTime } from '../domain/dates';
import type { PlanDoc } from '../domain/plan';
import type { Report } from '../domain/report';
import { buildPdfHtml } from './pdfHtml';
import { buildPlanPdfHtml } from './planPdf';
import { buildPlanXlsx } from './planXlsx';
import { buildXlsx } from './xlsx';
import { toBase64 } from './zip';

export type ExportFormat = 'png' | 'pdf' | 'xlsx' | 'text';

export const MIME: Record<Exclude<ExportFormat, 'text'>, string> = {
  png: 'image/png',
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export interface ExportedFile {
  uri: string;
  name: string;
  format: Exclude<ExportFormat, 'text'>;
}

async function outPath(name: string) {
  const dir = `${FileSystem.cacheDirectory}exports/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const uri = dir + name;
  await FileSystem.deleteAsync(uri, { idempotent: true });
  return uri;
}

/* --------------------------- font cho PDF --------------------------- */

let fontCssCache: string | null = null;

async function fontFace(mod: number, family: string, weight: number, style = 'normal') {
  const a = Asset.fromModule(mod);
  await a.downloadAsync();
  const b64 = await FileSystem.readAsStringAsync(a.localUri ?? a.uri, { encoding: FileSystem.EncodingType.Base64 });
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(data:font/ttf;base64,${b64}) format('truetype');}`;
}

/** Nhúng Be Vietnam Pro + Fraunces vào PDF. Lỗi thì dùng font hệ thống (vẫn đủ dấu tiếng Việt). */
async function loadFontCss(): Promise<string> {
  if (fontCssCache !== null) return fontCssCache;
  try {
    const parts = await Promise.all([
      fontFace(require('../../assets/fonts/BeVietnamPro-Regular.ttf'), 'BVP', 400),
      fontFace(require('../../assets/fonts/BeVietnamPro-Bold.ttf'), 'BVP', 700),
      fontFace(require('../../assets/fonts/Fraunces-Medium.ttf'), 'FRA', 500),
    ]);
    fontCssCache = parts.join('');
  } catch {
    fontCssCache = '';
  }
  return fontCssCache;
}

/** Icon app (PNG) dạng data URI để in vào khối thương hiệu của PDF. Lỗi thì PDF dùng logo CSS. */
let logoCache: string | null = null;
async function loadLogoDataUri(): Promise<string | undefined> {
  if (logoCache !== null) return logoCache || undefined;
  try {
    const a = Asset.fromModule(require('../../assets/icon.png'));
    await a.downloadAsync();
    const b64 = await FileSystem.readAsStringAsync(a.localUri ?? a.uri, { encoding: FileSystem.EncodingType.Base64 });
    logoCache = `data:image/png;base64,${b64}`;
  } catch {
    logoCache = '';
  }
  return logoCache || undefined;
}

/* ------------------------------ tạo file ----------------------------- */

export async function makePdf(rep: Report, opts: { expenses: boolean; people: boolean }): Promise<ExportedFile> {
  const now = Date.now();
  const html = buildPdfHtml(rep, { ...opts, fontCss: await loadFontCss(), logoDataUri: await loadLogoDataUri(), generatedAt: `${formatDate(now)} ${formatTime(now)}` });
  const res = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const name = `${rep.fileBase}.pdf`;
  const uri = await outPath(name);
  await FileSystem.moveAsync({ from: res.uri, to: uri });
  return { uri, name, format: 'pdf' };
}

export async function makeXlsx(rep: Report): Promise<ExportedFile> {
  const name = `${rep.fileBase}.xlsx`;
  const uri = await outPath(name);
  await FileSystem.writeAsStringAsync(uri, toBase64(buildXlsx(rep)), { encoding: FileSystem.EncodingType.Base64 });
  return { uri, name, format: 'xlsx' };
}

export async function makePng(rep: { fileBase: string }, view: View): Promise<ExportedFile> {
  const tmp = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  const name = `${rep.fileBase}.png`;
  const uri = await outPath(name);
  await FileSystem.copyAsync({ from: tmp, to: uri });
  return { uri, name, format: 'png' };
}

/* --------------------------- lịch trình --------------------------- */

export async function makePlanPdf(doc: PlanDoc): Promise<ExportedFile> {
  const now = Date.now();
  const html = buildPlanPdfHtml(doc, { fontCss: await loadFontCss(), logoDataUri: await loadLogoDataUri(), generatedAt: `${formatDate(now)} ${formatTime(now)}` });
  const res = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const name = `${doc.fileBase}.pdf`;
  const uri = await outPath(name);
  await FileSystem.moveAsync({ from: res.uri, to: uri });
  return { uri, name, format: 'pdf' };
}

export async function makePlanXlsx(doc: PlanDoc): Promise<ExportedFile> {
  const name = `${doc.fileBase}.xlsx`;
  const uri = await outPath(name);
  await FileSystem.writeAsStringAsync(uri, toBase64(buildPlanXlsx(doc)), { encoding: FileSystem.EncodingType.Base64 });
  return { uri, name, format: 'xlsx' };
}

/* ------------------------------ mang đi ------------------------------ */

export async function shareFile(f: ExportedFile, dialogTitle = 'Gửi báo cáo') {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Máy không hỗ trợ chia sẻ file');
  await Sharing.shareAsync(f.uri, { mimeType: MIME[f.format], dialogTitle });
}

/**
 * Lưu vào máy.
 *  - Ảnh: vào thư viện ảnh (Bộ sưu tập).
 *  - PDF / Excel: vào thư mục bạn chọn lần đầu (vd. Download). App nhớ thư mục cho lần sau.
 * Trả về mô tả nơi đã lưu.
 */
export async function saveToDevice(f: ExportedFile): Promise<string> {
  if (f.format === 'png') {
    const perm = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (!perm.granted) throw new Error('Chưa cho phép lưu ảnh');
    await MediaLibrary.saveToLibraryAsync(f.uri);
    return 'Đã lưu vào Bộ sưu tập';
  }
  const SAF = FileSystem.StorageAccessFramework;
  const base64 = await FileSystem.readAsStringAsync(f.uri, { encoding: FileSystem.EncodingType.Base64 });
  const baseName = f.name.replace(/\.[^.]+$/, '');

  const writeTo = async (dir: string) => {
    const target = await SAF.createFileAsync(dir, baseName, MIME[f.format]);
    await FileSystem.writeAsStringAsync(target, base64, { encoding: FileSystem.EncodingType.Base64 });
  };

  const saved = getSetting('exportDir');
  if (saved) {
    try {
      await writeTo(saved);
      return `Đã lưu vào ${folderLabel(saved)}`;
    } catch {
      // Quyền thư mục cũ hết hạn => hỏi lại
    }
  }
  const perm = await SAF.requestDirectoryPermissionsAsync();
  if (!perm.granted) throw new Error('Chưa chọn thư mục lưu');
  setSetting('exportDir', perm.directoryUri);
  await writeTo(perm.directoryUri);
  return `Đã lưu vào ${folderLabel(perm.directoryUri)}`;
}

function folderLabel(treeUri: string): string {
  try {
    const dec = decodeURIComponent(treeUri);
    const last = dec.split(':').pop() ?? '';
    return last ? `thư mục ${last}` : 'thư mục đã chọn';
  } catch {
    return 'thư mục đã chọn';
  }
}

export async function copyText(text: string) {
  await Clipboard.setStringAsync(text);
}
