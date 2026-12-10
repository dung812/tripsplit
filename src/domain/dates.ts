/**
 * Tiện ích ngày giờ theo giờ địa phương, tự viết để không phụ thuộc Intl.
 * - Thời điểm lưu dạng epoch ms.
 * - "Ngày" của chuyến lưu dạng khóa 'YYYY-MM-DD' (giờ địa phương).
 */

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function dateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayKey(): string {
  return dateKey(Date.now());
}

/** 'YYYY-MM-DD' -> epoch ms lúc 12:00 trưa địa phương (tránh lệch do múi giờ). */
export function keyToNoonMs(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0).getTime();
}

/** 'YYYY-MM-DD' -> '13/11/2026' */
export function formatKey(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDate(ms: number): string {
  return formatKey(dateKey(ms));
}

export function formatTime(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function weekdayOf(ms: number): string {
  return WEEKDAYS[new Date(ms).getDay()];
}

/** "Thứ Sáu, 13/11/2026" */
export function formatDayLabel(ms: number): string {
  return `${weekdayOf(ms)}, ${formatDate(ms)}`;
}

/** Số ngày chênh nhau giữa hai khóa ngày (b - a). */
export function diffDays(aKey: string, bKey: string): number {
  return Math.round((keyToNoonMs(bKey) - keyToNoonMs(aKey)) / 86400000);
}

/** Cộng `n` ngày vào khóa ngày: ('2026-07-05', 2) -> '2026-07-07'. */
export function addDaysKey(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, (m ?? 1) - 1, (d ?? 1) + n, 12, 0, 0, 0).getTime());
}

/** `count` mốc thời gian, mỗi ngày một mốc, cùng giờ:phút với `at` (mốc đầu = `at`). */
export function repeatDaily(at: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const first = dateKey(at);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(i === 0 ? at : withDateKey(at, addDaysKey(first, i)));
  return out;
}

/** Ngày thứ mấy của chuyến (bắt đầu = 1). Có thể <= 0 nếu khoản chi trước ngày bắt đầu. */
export function tripDayNumber(startKey: string, ms: number): number {
  return diffDays(startKey, dateKey(ms)) + 1;
}

/** Giữ giờ:phút của `timeMs`, đổi sang ngày `key`. */
export function withDateKey(timeMs: number, key: string): number {
  const t = new Date(timeMs);
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, t.getHours(), t.getMinutes(), 0, 0).getTime();
}

/** Giữ ngày của `dateMs`, đổi giờ:phút theo `timeMs`. */
export function withTimeOf(dateMs: number, timeMs: number): number {
  const d = new Date(dateMs);
  const t = new Date(timeMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.getHours(), t.getMinutes(), 0, 0).getTime();
}
