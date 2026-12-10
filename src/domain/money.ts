/**
 * Tiền tệ VNĐ.
 * Quy ước: mọi số tiền lưu và tính toán là SỐ NGUYÊN ĐỒNG (không dùng số lẻ).
 */

/** Tối đa số chữ số cho phép khi nhập (tránh vượt quá số nguyên an toàn). */
export const MAX_DIGITS = 10;

/** 1234567 -> "1.234.567" */
export function groupDigits(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  return String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1234567 -> "1.234.567 ₫" ; -50000 -> "-50.000 ₫" */
export function formatVND(n: number, withSymbol = true): string {
  const sign = n < 0 ? '-' : '';
  const body = `${sign}${groupDigits(n)}`;
  return withSymbol ? `${body} ₫` : body;
}

/** Lọc chuỗi chỉ còn chữ số, bỏ số 0 đầu, giới hạn độ dài. */
export function sanitizeDigits(input: string): string {
  const digits = input.replace(/\D/g, '').replace(/^0+/, '');
  return digits.slice(0, MAX_DIGITS);
}

/**
 * Chuyển chuỗi chữ số người dùng gõ thành số đồng.
 * - Chế độ "nghìn" (mặc định): gõ 284 => 284.000 đ
 * - Chế độ "đồng": gõ 284 => 284 đ
 */
export function digitsToAmount(digits: string, thousands: boolean): number {
  if (!digits) return 0;
  const n = Number(digits);
  if (!Number.isFinite(n)) return 0;
  return thousands ? n * 1000 : n;
}

/** Ngược lại: số đồng -> chuỗi chữ số để sửa lại trong ô nhập (tự chọn chế độ phù hợp). */
export function amountToDigits(amount: number): { digits: string; thousands: boolean } {
  if (amount > 0 && amount % 1000 === 0) {
    return { digits: String(amount / 1000), thousands: true };
  }
  return { digits: String(Math.max(0, Math.trunc(amount))), thousands: false };
}
