import { isTripFinished } from './tripStatus';

export interface QuickTripInput {
  id: number;
  startDate: string;
  planDays: number;
}

/**
 * Chuyến "đang đi" để mở thẳng ô nhập nhanh từ phím tắt / widget:
 * đã bắt đầu (ngày bắt đầu <= hôm nay) và chưa xong (xem `isTripFinished`).
 * Giữ nguyên thứ tự đầu vào (chuyến mới tạo nhất trước).
 */
export function ongoingTrips<T extends QuickTripInput>(trips: readonly T[], lastExpenseAt: (id: number) => number | null, today: string): T[] {
  return trips.filter((t) => t.startDate <= today && !isTripFinished(t, lastExpenseAt(t.id), today));
}
