/**
 * Chuỗi mã VietQR (chuẩn EMVCo / NAPAS 247, chuyển tới số tài khoản) sinh hoàn toàn trên máy.
 * Không gọi dịch vụ ngoài, không gửi số tài khoản hay tên ra mạng.
 *
 * Cấu trúc (mỗi trường: id 2 số + độ dài 2 số + giá trị):
 *  00 phiên bản · 01 "12" (có số tiền) hoặc "11" · 38 thông tin tài khoản
 *    (00 "A000000727", 01 {00 BIN, 01 số tài khoản}, 02 "QRIBFTTA")
 *  53 "704" (VND) · 54 số tiền · 58 "VN" · 62 {08 nội dung} · 63 CRC16
 */

import { stripAccents } from './category';

function tlv(id: string, value: string): string {
  const len = value.length;
  if (len > 99) throw new Error('Trường VietQR quá dài');
  return `${id}${len < 10 ? `0${len}` : len}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), in HOA 4 ký tự. */
export function crc16(s: string): string {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Nội dung chuyển khoản: không dấu, chỉ chữ + số + khoảng trắng, tối đa 25 ký tự. */
export function transferMemo(text: string): string {
  return stripAccents(text)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, 25)
    .trim();
}

export function isValidAccount(account: string): boolean {
  return /^\d{6,19}$/.test(account);
}

export interface VietQrInput {
  bin: string;
  account: string;
  /** Số đồng nguyên dương; bỏ trống = để người chuyển tự nhập. */
  amount?: number;
  memo?: string;
}

export function buildVietQr({ bin, account, amount, memo }: VietQrInput): string {
  if (!/^\d{6}$/.test(bin)) throw new Error('Mã ngân hàng không hợp lệ');
  if (!isValidAccount(account)) throw new Error('Số tài khoản không hợp lệ');
  const hasAmount = amount !== undefined && amount > 0;
  if (hasAmount && (!Number.isSafeInteger(amount) || String(amount).length > 13)) throw new Error('Số tiền không hợp lệ');
  const m = memo ? transferMemo(memo) : '';
  const bank = tlv('00', bin) + tlv('01', account);
  const body =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('38', tlv('00', 'A000000727') + tlv('01', bank) + tlv('02', 'QRIBFTTA')) +
    tlv('53', '704') +
    (hasAmount ? tlv('54', String(amount)) : '') +
    tlv('58', 'VN') +
    (m ? tlv('62', tlv('08', m)) : '') +
    '6304';
  return body + crc16(body);
}
