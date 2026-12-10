import { addDaysKey, dateKey, diffDays } from './dates';

/**
 * Chuyến coi là "đã xong" khi hôm nay cách ngày cuối của chuyến quá `graceDays` ngày.
 * Ngày cuối = muộn nhất trong: ngày bắt đầu, ngày cuối của lịch trình (nếu có), ngày của khoản chi cuối cùng.
 * Chỉ dùng để gợi ý / dọn ảnh hàng loạt, không ảnh hưởng tính tiền.
 */
export function isTripFinished(
  trip: { startDate: string; planDays: number },
  lastExpenseAt: number | null,
  today: string,
  graceDays = 3,
): boolean {
  let end = trip.startDate;
  if (trip.planDays > 0) {
    const planEnd = addDaysKey(trip.startDate, trip.planDays - 1);
    if (planEnd > end) end = planEnd;
  }
  if (lastExpenseAt !== null) {
    const k = dateKey(lastExpenseAt);
    if (k > end) end = k;
  }
  return diffDays(end, today) > graceDays;
}
