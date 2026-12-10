import type { PlaceKind, PlanSlot } from '../domain/plan';

export type { PlaceKind, PlanSlot };

export interface Trip {
  id: number;
  name: string;
  /** 'YYYY-MM-DD' */
  startDate: string;
  defaultDeposit: number;
  createdAt: number;
  /** Số ngày người dùng đã mở trong lịch trình (0 = chưa đặt). */
  planDays: number;
}

export interface TripListItem extends Trip {
  memberCount: number;
  expenseCount: number;
  totalExpense: number;
  totalDeposits: number;
  /** Chi từ quỹ (không tính khoản bạn bè ứng trước). */
  fundPaid: number;
  members: { id: number; name: string; isTreasurer: boolean }[];
}

export interface Member {
  id: number;
  tripId: number;
  name: string;
  isTreasurer: boolean;
  sortOrder: number;
}

export interface Deposit {
  id: number;
  tripId: number;
  memberId: number;
  amount: number;
  note: string;
  at: number;
}

export interface Expense {
  id: number;
  tripId: number;
  title: string;
  amount: number;
  /** null = trả từ quỹ */
  paidBy: number | null;
  at: number;
  sharerIds: number[];
  /** Số ảnh hóa đơn đang lưu trên máy. */
  receiptCount: number;
  /** Từng có ảnh nhưng đã giải phóng. */
  receiptsCleared: boolean;
}

export interface Receipt {
  id: number;
  expenseId: number;
  tripId: number;
  /** Tên file trong thư mục ảnh hóa đơn của app. */
  file: string;
  bytes: number;
}

export interface ReceiptStats {
  tripId: number;
  count: number;
  bytes: number;
}

export interface ExpenseTemplate {
  id: number;
  tripId: number;
  title: string;
  amount: number;
  paidBy: number | null;
  /** true = chia cho mọi thành viên hiện có. */
  shareAll: boolean;
  sharerIds: number[];
}

export interface ExpenseTemplateInput {
  tripId: number;
  title: string;
  amount: number;
  paidBy: number | null;
  shareAll: boolean;
  sharerIds: number[];
}

/* ---------------- Kế hoạch (tách hẳn khỏi phần tiền) ---------------- */


export interface Place {
  id: number;
  tripId: number;
  name: string;
  kind: PlaceKind;
  address: string;
  link: string;
  note: string;
  visited: boolean;
  createdAt: number;
}

export interface PlaceInput {
  id?: number;
  tripId: number;
  name: string;
  kind: PlaceKind;
  address: string;
  link: string;
  note: string;
  visited: boolean;
}

export interface PlanItem {
  id: number;
  tripId: number;
  /** Ngày thứ mấy của chuyến (bắt đầu = 1). */
  day: number;
  /** Phút trong ngày (0..1439); null = không ghi giờ. */
  startMin: number | null;
  endMin: number | null;
  /** Buổi, dùng khi không ghi giờ cụ thể. */
  slot: PlanSlot | null;
  title: string;
  note: string;
  placeId: number | null;
  /** Chi phí dự kiến (đồng) — CHỈ THAM KHẢO, không dùng để chia tiền. */
  estAmount: number | null;
  estPerPerson: boolean;
  done: boolean;
  createdAt: number;
}

export interface PlanItemInput {
  id?: number;
  tripId: number;
  day: number;
  startMin: number | null;
  endMin: number | null;
  slot: PlanSlot | null;
  title: string;
  note: string;
  placeId: number | null;
  estAmount: number | null;
  estPerPerson: boolean;
}

export interface ExpenseInput {
  id?: number;
  tripId: number;
  title: string;
  amount: number;
  paidBy: number | null;
  at: number;
  sharerIds: number[];
}
