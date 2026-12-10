import { BRAND_TEXT } from '../export/brand';
import { formatVND } from './money';
import { transferMemo } from './vietqr';

export interface ReminderBank {
  name: string;
  account: string;
  holder: string;
}

export interface ReminderInput {
  kind: 'collect' | 'refund';
  name: string;
  tripName: string;
  /** Số đồng nguyên dương (đã làm tròn nếu người dùng bật làm tròn khi xuất). */
  amount: number;
  bank?: ReminderBank | null;
}

/** Nội dung chuyển khoản gợi ý: "HOANG DA LAT" (không dấu, tối đa 25 ký tự). */
export function reminderMemo(name: string, tripName: string): string {
  return transferMemo(`${name} ${tripName}`);
}

/** Tin nhắn nhắc nợ / báo hoàn tiền để dán vào Zalo, Messenger. */
export function reminderText(r: ReminderInput): string {
  const L: string[] = [];
  if (r.kind === 'collect') {
    L.push(`Chào ${r.name}! Tổng kết chuyến “${r.tripName}”: bạn đóng thêm ${formatVND(r.amount)}.`);
    if (r.bank) {
      L.push(`Chuyển khoản: ${r.bank.name} · ${r.bank.account}${r.bank.holder ? ` · ${r.bank.holder}` : ''}`);
      L.push(`Nội dung: ${reminderMemo(r.name, r.tripName)}`);
    }
    L.push('Cảm ơn bạn!');
  } else {
    L.push(`Chào ${r.name}! Tổng kết chuyến “${r.tripName}”: mình hoàn lại cho bạn ${formatVND(r.amount)}.`);
    L.push('Cảm ơn bạn đã đi cùng!');
  }
  L.push('', BRAND_TEXT);
  return L.join('\n');
}
