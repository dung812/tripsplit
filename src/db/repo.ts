import { sameTitle } from '../domain/quickAdd';
import { getDb } from './database';
import { notifyChange } from './live';
import type {
  Deposit,
  Expense,
  ExpenseInput,
  ExpenseTemplate,
  ExpenseTemplateInput,
  Member,
  Place,
  PlaceInput,
  PlaceKind,
  PlanItem,
  PlanItemInput,
  PlanSlot,
  Receipt,
  ReceiptStats,
  Trip,
  TripListItem,
} from './types';

/* ----------------------------- settings ----------------------------- */

export function getSetting(key: string): string | null {
  const row = getDb().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
}

export function setSetting(key: string, value: string) {
  getDb().runSync(
    'INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
  notifyChange();
}

/* ------------------------------ friends ------------------------------ */

export function listFriends(): string[] {
  return getDb()
    .getAllSync<{ name: string }>(`SELECT DISTINCT f.name FROM friends f
      WHERE EXISTS (SELECT 1 FROM members m JOIN trips t ON t.id = m.trip_id
        WHERE m.name = f.name COLLATE NOCASE AND m.is_treasurer = 0)
      ORDER BY f.name COLLATE NOCASE`)
    .map((r) => r.name);
}

export function removeFriendSuggestion(name: string) {
  getDb().runSync('DELETE FROM friends WHERE name = ? COLLATE NOCASE', name);
  notifyChange();
}

function rememberFriend(name: string) {
  getDb().runSync('INSERT OR IGNORE INTO friends(name) VALUES(?)', name);
}

/* ------------------------------- trips ------------------------------- */

interface TripRow {
  id: number;
  name: string;
  start_date: string;
  default_deposit: number;
  created_at: number;
  plan_days?: number | null;
}

function mapTrip(r: TripRow): Trip {
  return {
    id: r.id,
    name: r.name,
    startDate: r.start_date,
    defaultDeposit: r.default_deposit,
    createdAt: r.created_at,
    planDays: r.plan_days ?? 0,
  };
}

export function listTrips(): TripListItem[] {
  const db = getDb();
  const rows = db.getAllSync<
    TripRow & {
      member_count: number;
      expense_count: number;
      total_expense: number;
      total_deposits: number;
      fund_paid: number;
    }
  >(
    `SELECT t.*,
        (SELECT COUNT(*) FROM members m WHERE m.trip_id = t.id) AS member_count,
        (SELECT COUNT(*) FROM expenses e WHERE e.trip_id = t.id) AS expense_count,
        (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e WHERE e.trip_id = t.id) AS total_expense,
        (SELECT COALESCE(SUM(d.amount), 0) FROM deposits d WHERE d.trip_id = t.id) AS total_deposits,
        (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e
            WHERE e.trip_id = t.id
              AND (e.paid_by IS NULL OR e.paid_by IN (SELECT id FROM members WHERE trip_id = t.id AND is_treasurer = 1))
        ) AS fund_paid
     FROM trips t
     ORDER BY t.created_at DESC, t.id DESC`,
  );
  const mrows = db.getAllSync<MemberRow>('SELECT * FROM members ORDER BY trip_id, sort_order, id');
  const byTrip = new Map<number, { id: number; name: string; isTreasurer: boolean }[]>();
  for (const m of mrows) {
    const arr = byTrip.get(m.trip_id) ?? [];
    arr.push({ id: m.id, name: m.name, isTreasurer: m.is_treasurer === 1 });
    byTrip.set(m.trip_id, arr);
  }
  return rows.map((r) => ({
    ...mapTrip(r),
    memberCount: r.member_count,
    expenseCount: r.expense_count,
    totalExpense: r.total_expense,
    totalDeposits: r.total_deposits,
    fundPaid: r.fund_paid,
    members: byTrip.get(r.id) ?? [],
  }));
}

export function renameTrip(id: number, rawName: string) {
  const name = rawName.trim();
  if (!name) throw new Error('Tên chuyến không được để trống');
  getDb().runSync('UPDATE trips SET name = ? WHERE id = ?', name, id);
  notifyChange();
}

export function getTrip(id: number): Trip | null {
  const row = getDb().getFirstSync<TripRow>('SELECT * FROM trips WHERE id = ?', id);
  return row ? mapTrip(row) : null;
}

export interface CreateTripInput {
  name: string;
  startDate: string;
  defaultDeposit: number;
  treasurerName: string;
  friendNames: string[];
  /** Ghi nhận luôn khoản cọc mặc định cho từng bạn bè. */
  recordDeposits: boolean;
}

export function createTrip(input: CreateTripInput): number {
  const db = getDb();
  let tripId = 0;
  const now = Date.now();
  db.withTransactionSync(() => {
    const res = db.runSync(
      'INSERT INTO trips(name, start_date, default_deposit, created_at) VALUES(?, ?, ?, ?)',
      input.name.trim(),
      input.startDate,
      input.defaultDeposit,
      now,
    );
    tripId = res.lastInsertRowId;

    db.runSync(
      'INSERT INTO members(trip_id, name, is_treasurer, sort_order) VALUES(?, ?, 1, 0)',
      tripId,
      input.treasurerName.trim(),
    );

    input.friendNames.forEach((raw, i) => {
      const name = raw.trim();
      if (!name) return;
      const r = db.runSync(
        'INSERT INTO members(trip_id, name, is_treasurer, sort_order) VALUES(?, ?, 0, ?)',
        tripId,
        name,
        i + 1,
      );
      rememberFriend(name);
      if (input.recordDeposits && input.defaultDeposit > 0) {
        db.runSync(
          'INSERT INTO deposits(trip_id, member_id, amount, note, at) VALUES(?, ?, ?, ?, ?)',
          tripId,
          r.lastInsertRowId,
          input.defaultDeposit,
          'Cọc ban đầu',
          now,
        );
      }
    });
  });
  setSetting('myName', input.treasurerName.trim());
  return tripId;
}

export function deleteTrip(id: number) {
  const db = getDb();
  const files = db.getAllSync<{ file: string }>('SELECT file FROM expense_receipts WHERE trip_id = ?', id).map((r) => r.file);
  db.withTransactionSync(() => {
    // Xóa theo thứ tự để không vướng ràng buộc RESTRICT
    db.runSync('DELETE FROM expense_receipts WHERE trip_id = ?', id);
    db.runSync('DELETE FROM plan_items WHERE trip_id = ?', id);
    db.runSync('DELETE FROM places WHERE trip_id = ?', id);
    db.runSync('DELETE FROM expense_templates WHERE trip_id = ?', id);
    db.runSync('DELETE FROM expense_shares WHERE expense_id IN (SELECT id FROM expenses WHERE trip_id = ?)', id);
    db.runSync('DELETE FROM expenses WHERE trip_id = ?', id);
    db.runSync('DELETE FROM deposits WHERE trip_id = ?', id);
    db.runSync('DELETE FROM members WHERE trip_id = ?', id);
    db.runSync('DELETE FROM trips WHERE id = ?', id);
  });
  discardReceiptFiles(files);
  notifyChange();
}

/* ------------------------------ members ------------------------------ */

interface MemberRow {
  id: number;
  trip_id: number;
  name: string;
  is_treasurer: number;
  sort_order: number;
}

function mapMember(r: MemberRow): Member {
  return {
    id: r.id,
    tripId: r.trip_id,
    name: r.name,
    isTreasurer: r.is_treasurer === 1,
    sortOrder: r.sort_order,
  };
}

export function listMembers(tripId: number): Member[] {
  return getDb()
    .getAllSync<MemberRow>('SELECT * FROM members WHERE trip_id = ? ORDER BY sort_order, id', tripId)
    .map(mapMember);
}

function nameTaken(tripId: number, name: string, exceptId?: number): boolean {
  const row = getDb().getFirstSync<{ c: number }>(
    'SELECT COUNT(*) AS c FROM members WHERE trip_id = ? AND name = ? COLLATE NOCASE AND id != ?',
    tripId,
    name,
    exceptId ?? -1,
  );
  return (row?.c ?? 0) > 0;
}

export function addMember(tripId: number, rawName: string): void {
  const name = rawName.trim();
  if (!name) throw new Error('Tên không được để trống');
  if (nameTaken(tripId, name)) throw new Error('Tên này đã có trong chuyến');
  const db = getDb();
  const max = db.getFirstSync<{ m: number | null }>('SELECT MAX(sort_order) AS m FROM members WHERE trip_id = ?', tripId);
  db.runSync(
    'INSERT INTO members(trip_id, name, is_treasurer, sort_order) VALUES(?, ?, 0, ?)',
    tripId,
    name,
    (max?.m ?? 0) + 1,
  );
  rememberFriend(name);
  notifyChange();
}

export function renameMember(memberId: number, tripId: number, rawName: string): void {
  const name = rawName.trim();
  if (!name) throw new Error('Tên không được để trống');
  if (nameTaken(tripId, name, memberId)) throw new Error('Tên này đã có trong chuyến');
  getDb().runSync('UPDATE members SET name = ? WHERE id = ?', name, memberId);
  notifyChange();
}

export function isMemberUsed(memberId: number): boolean {
  const db = getDb();
  const a = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM deposits WHERE member_id = ?', memberId);
  const b = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM expense_shares WHERE member_id = ?', memberId);
  const c = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM expenses WHERE paid_by = ?', memberId);
  return (a?.c ?? 0) + (b?.c ?? 0) + (c?.c ?? 0) > 0;
}

/** Chỉ xóa được thành viên chưa phát sinh gì và không phải người cầm quỹ. */
export function deleteMember(memberId: number): boolean {
  const m = getDb().getFirstSync<MemberRow>('SELECT * FROM members WHERE id = ?', memberId);
  if (!m || m.is_treasurer === 1) return false;
  if (isMemberUsed(memberId)) return false;
  getDb().runSync('DELETE FROM members WHERE id = ?', memberId);
  notifyChange();
  return true;
}

/* ----------------------------- deposits ------------------------------ */

interface DepositRow {
  id: number;
  trip_id: number;
  member_id: number;
  amount: number;
  note: string;
  at: number;
}

export function listDeposits(tripId: number): Deposit[] {
  return getDb()
    .getAllSync<DepositRow>('SELECT * FROM deposits WHERE trip_id = ? ORDER BY at DESC, id DESC', tripId)
    .map((r) => ({
      id: r.id,
      tripId: r.trip_id,
      memberId: r.member_id,
      amount: r.amount,
      note: r.note,
      at: r.at,
    }));
}

export function addDeposit(input: { tripId: number; memberId: number; amount: number; note?: string; at?: number }) {
  getDb().runSync(
    'INSERT INTO deposits(trip_id, member_id, amount, note, at) VALUES(?, ?, ?, ?, ?)',
    input.tripId,
    input.memberId,
    input.amount,
    (input.note ?? '').trim(),
    input.at ?? Date.now(),
  );
  notifyChange();
}

export function deleteDeposit(id: number) {
  getDb().runSync('DELETE FROM deposits WHERE id = ?', id);
  notifyChange();
}

/* ----------------------------- expenses ------------------------------ */

interface ExpenseRow {
  id: number;
  trip_id: number;
  title: string;
  amount: number;
  paid_by: number | null;
  at: number;
  receipt_count?: number | null;
  receipts_cleared?: number | null;
}

const EXPENSE_SELECT = `SELECT e.*, (SELECT COUNT(*) FROM expense_receipts r WHERE r.expense_id = e.id) AS receipt_count FROM expenses e`;

function attachSharers(rows: ExpenseRow[], shareRows: { expense_id: number; member_id: number }[]): Expense[] {
  const map = new Map<number, number[]>();
  for (const s of shareRows) {
    const arr = map.get(s.expense_id);
    if (arr) arr.push(s.member_id);
    else map.set(s.expense_id, [s.member_id]);
  }
  return rows.map((r) => ({
    id: r.id,
    tripId: r.trip_id,
    title: r.title,
    amount: r.amount,
    paidBy: r.paid_by,
    at: r.at,
    sharerIds: map.get(r.id) ?? [],
    receiptCount: r.receipt_count ?? 0,
    receiptsCleared: r.receipts_cleared === 1,
  }));
}

/** Mới nhất trước. */
export function listExpenses(tripId: number): Expense[] {
  const db = getDb();
  const rows = db.getAllSync<ExpenseRow>(
    `${EXPENSE_SELECT} WHERE e.trip_id = ? ORDER BY e.at DESC, e.id DESC`,
    tripId,
  );
  const shares = db.getAllSync<{ expense_id: number; member_id: number }>(
    `SELECT s.expense_id, s.member_id
       FROM expense_shares s JOIN expenses e ON e.id = s.expense_id
      WHERE e.trip_id = ?`,
    tripId,
  );
  return attachSharers(rows, shares);
}

export function getExpense(id: number): Expense | null {
  const db = getDb();
  const row = db.getFirstSync<ExpenseRow>(`${EXPENSE_SELECT} WHERE e.id = ?`, id);
  if (!row) return null;
  const shares = db.getAllSync<{ expense_id: number; member_id: number }>(
    'SELECT expense_id, member_id FROM expense_shares WHERE expense_id = ?',
    id,
  );
  return attachSharers([row], shares)[0];
}

export function saveExpense(input: ExpenseInput): number {
  const db = getDb();
  let id = input.id ?? 0;
  db.withTransactionSync(() => {
    if (input.id) {
      db.runSync(
        'UPDATE expenses SET title = ?, amount = ?, paid_by = ?, at = ? WHERE id = ?',
        input.title.trim(),
        input.amount,
        input.paidBy,
        input.at,
        input.id,
      );
      db.runSync('DELETE FROM expense_shares WHERE expense_id = ?', input.id);
    } else {
      const res = db.runSync(
        'INSERT INTO expenses(trip_id, title, amount, paid_by, at) VALUES(?, ?, ?, ?, ?)',
        input.tripId,
        input.title.trim(),
        input.amount,
        input.paidBy,
        input.at,
      );
      id = res.lastInsertRowId;
    }
    for (const memberId of Array.from(new Set(input.sharerIds))) {
      db.runSync('INSERT INTO expense_shares(expense_id, member_id) VALUES(?, ?)', id, memberId);
    }
  });
  notifyChange();
  return id;
}

export function deleteExpense(id: number) {
  const db = getDb();
  const files = db.getAllSync<{ file: string }>('SELECT file FROM expense_receipts WHERE expense_id = ?', id).map((r) => r.file);
  db.runSync('DELETE FROM expenses WHERE id = ?', id);
  discardReceiptFiles(files);
  notifyChange();
}

/* --------------------------- ảnh hóa đơn --------------------------- */

/**
 * Xóa file ảnh trên đĩa (đăng ký ở `_layout`, vì repo chạy được cả trong test không có expo-file-system).
 * Hàng DB luôn xóa trước; file mồ côi nếu có chỉ tốn chỗ, không ảnh hưởng dữ liệu.
 */
let receiptFileCleaner: ((files: string[]) => void) | null = null;
export function setReceiptFileCleaner(fn: ((files: string[]) => void) | null) {
  receiptFileCleaner = fn;
}
function discardReceiptFiles(files: string[]) {
  if (files.length > 0) receiptFileCleaner?.(files);
}

export function listReceipts(expenseId: number): Receipt[] {
  return getDb()
    .getAllSync<{ id: number; expense_id: number; trip_id: number; file: string; bytes: number }>(
      'SELECT * FROM expense_receipts WHERE expense_id = ? ORDER BY id',
      expenseId,
    )
    .map((r) => ({ id: r.id, expenseId: r.expense_id, tripId: r.trip_id, file: r.file, bytes: r.bytes }));
}

export const MAX_RECEIPTS_PER_EXPENSE = 3;

/** Thêm ảnh mới và gỡ ảnh cũ của một khoản chi (sau khi lưu khoản chi). Trả số ảnh đã thêm. */
export function updateExpenseReceipts(expenseId: number, add: { file: string; bytes: number }[], removeIds: number[]): number {
  const db = getDb();
  const exp = db.getFirstSync<{ trip_id: number }>('SELECT trip_id FROM expenses WHERE id = ?', expenseId);
  if (!exp) return 0;
  const removedFiles: string[] = [];
  let added = 0;
  db.withTransactionSync(() => {
    for (const rid of removeIds) {
      const r = db.getFirstSync<{ file: string }>('SELECT file FROM expense_receipts WHERE id = ? AND expense_id = ?', rid, expenseId);
      if (!r) continue;
      removedFiles.push(r.file);
      db.runSync('DELETE FROM expense_receipts WHERE id = ?', rid);
    }
    const have = db.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM expense_receipts WHERE expense_id = ?', expenseId)?.c ?? 0;
    for (const a of add.slice(0, Math.max(0, MAX_RECEIPTS_PER_EXPENSE - have))) {
      db.runSync('INSERT INTO expense_receipts(expense_id, trip_id, file, bytes, created_at) VALUES(?, ?, ?, ?, ?)', expenseId, exp.trip_id, a.file, Math.max(0, Math.round(a.bytes)), Date.now());
      added++;
    }
    if (added > 0) db.runSync('UPDATE expenses SET receipts_cleared = 0 WHERE id = ?', expenseId);
  });
  discardReceiptFiles(removedFiles);
  notifyChange();
  return added;
}

/** Số ảnh và dung lượng của từng chuyến đang có ảnh. */
export function listReceiptStats(): ReceiptStats[] {
  return getDb()
    .getAllSync<{ trip_id: number; c: number; b: number }>('SELECT trip_id, COUNT(*) AS c, COALESCE(SUM(bytes), 0) AS b FROM expense_receipts GROUP BY trip_id')
    .map((r) => ({ tripId: r.trip_id, count: r.c, bytes: r.b }));
}

export function getReceiptStats(tripId: number): ReceiptStats {
  return listReceiptStats().find((s) => s.tripId === tripId) ?? { tripId, count: 0, bytes: 0 };
}

/**
 * Giải phóng toàn bộ ảnh hóa đơn của một chuyến: xóa file + hàng ảnh, GIỮ NGUYÊN khoản chi, tiền, cọc.
 * Khoản chi từng có ảnh được đánh dấu để hiện "ảnh đã dọn".
 */
export function clearTripReceipts(tripId: number): ReceiptStats {
  const db = getDb();
  const rows = db.getAllSync<{ file: string; bytes: number; expense_id: number }>('SELECT file, bytes, expense_id FROM expense_receipts WHERE trip_id = ?', tripId);
  if (rows.length === 0) return { tripId, count: 0, bytes: 0 };
  db.withTransactionSync(() => {
    db.runSync('UPDATE expenses SET receipts_cleared = 1 WHERE id IN (SELECT DISTINCT expense_id FROM expense_receipts WHERE trip_id = ?)', tripId);
    db.runSync('DELETE FROM expense_receipts WHERE trip_id = ?', tripId);
  });
  discardReceiptFiles(rows.map((r) => r.file));
  notifyChange();
  return { tripId, count: rows.length, bytes: rows.reduce((s, r) => s + r.bytes, 0) };
}

/** Tạo nhiều khoản chi mới trong một giao dịch (lặp theo ngày). Trả về danh sách id. */
export function createExpenses(inputs: Omit<ExpenseInput, 'id'>[]): number[] {
  const db = getDb();
  const ids: number[] = [];
  db.withTransactionSync(() => {
    for (const input of inputs) {
      const res = db.runSync(
        'INSERT INTO expenses(trip_id, title, amount, paid_by, at) VALUES(?, ?, ?, ?, ?)',
        input.tripId,
        input.title.trim(),
        input.amount,
        input.paidBy,
        input.at,
      );
      for (const memberId of Array.from(new Set(input.sharerIds))) {
        db.runSync('INSERT INTO expense_shares(expense_id, member_id) VALUES(?, ?)', res.lastInsertRowId, memberId);
      }
      ids.push(res.lastInsertRowId);
    }
  });
  notifyChange();
  return ids;
}

/* --------------------------- mẫu khoản chi --------------------------- */

interface TemplateRow {
  id: number;
  trip_id: number;
  title: string;
  amount: number;
  paid_by: number | null;
  share_all: number;
  sharer_ids: string;
}

function mapTemplate(r: TemplateRow): ExpenseTemplate {
  return {
    id: r.id,
    tripId: r.trip_id,
    title: r.title,
    amount: r.amount,
    paidBy: r.paid_by,
    shareAll: r.share_all === 1,
    sharerIds: r.sharer_ids
      .split(',')
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0),
  };
}

export function listTemplates(tripId: number): ExpenseTemplate[] {
  return getDb()
    .getAllSync<TemplateRow>('SELECT * FROM expense_templates WHERE trip_id = ? ORDER BY created_at, id', tripId)
    .map(mapTemplate);
}

/** Lưu mẫu; cùng tên (không phân biệt hoa thường) trong chuyến thì cập nhật mẫu cũ. */
export function saveTemplate(input: ExpenseTemplateInput): number {
  const title = input.title.trim();
  if (!title) throw new Error('Tên mẫu không được để trống');
  if (!(input.amount > 0)) throw new Error('Số tiền phải lớn hơn 0');
  const db = getDb();
  // So khớp bằng JS: COLLATE NOCASE của SQLite chỉ xử lý hoa/thường ASCII, không đúng với tiếng Việt có dấu.
  const same = listTemplates(input.tripId).find((t) => sameTitle(t.title, title));
  const ids = Array.from(new Set(input.sharerIds)).join(',');
  let id = same?.id ?? 0;
  if (same) {
    db.runSync(
      'UPDATE expense_templates SET title = ?, amount = ?, paid_by = ?, share_all = ?, sharer_ids = ? WHERE id = ?',
      title,
      input.amount,
      input.paidBy,
      input.shareAll ? 1 : 0,
      ids,
      same.id,
    );
  } else {
    id = db.runSync(
      'INSERT INTO expense_templates(trip_id, title, amount, paid_by, share_all, sharer_ids, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
      input.tripId,
      title,
      input.amount,
      input.paidBy,
      input.shareAll ? 1 : 0,
      ids,
      Date.now(),
    ).lastInsertRowId;
  }
  notifyChange();
  return id;
}

export function deleteTemplate(id: number) {
  getDb().runSync('DELETE FROM expense_templates WHERE id = ?', id);
  notifyChange();
}

/* ------------------------------------------------------------------
 * KẾ HOẠCH — lịch trình + kho địa điểm.
 * Tách hẳn khỏi khoản chi / cọc: không hàm nào dưới đây đọc hay ghi bảng tiền,
 * và không hàm tính tiền nào đọc các bảng này.
 * ------------------------------------------------------------------ */

const PLACE_KINDS: PlaceKind[] = ['food', 'cafe', 'sight', 'other'];
const SLOTS: PlanSlot[] = ['morning', 'noon', 'afternoon', 'evening'];

interface PlaceRow {
  id: number;
  trip_id: number;
  name: string;
  kind: string;
  address: string;
  link: string;
  note: string;
  visited: number;
  created_at: number;
}

function mapPlace(r: PlaceRow): Place {
  return {
    id: r.id,
    tripId: r.trip_id,
    name: r.name,
    kind: (PLACE_KINDS as string[]).includes(r.kind) ? (r.kind as PlaceKind) : 'other',
    address: r.address,
    link: r.link,
    note: r.note,
    visited: r.visited === 1,
    createdAt: r.created_at,
  };
}

export function listPlaces(tripId: number): Place[] {
  return getDb()
    .getAllSync<PlaceRow>('SELECT * FROM places WHERE trip_id = ? ORDER BY created_at, id', tripId)
    .map(mapPlace);
}

export function savePlace(input: PlaceInput): number {
  const name = input.name.trim();
  if (!name) throw new Error('Tên địa điểm không được để trống');
  const db = getDb();
  const vals = [name, input.kind, input.address.trim(), input.link.trim(), input.note.trim(), input.visited ? 1 : 0] as const;
  let id = input.id ?? 0;
  if (input.id) {
    db.runSync('UPDATE places SET name = ?, kind = ?, address = ?, link = ?, note = ?, visited = ? WHERE id = ?', ...vals, input.id);
  } else {
    id = db.runSync(
      'INSERT INTO places(trip_id, name, kind, address, link, note, visited, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?)',
      input.tripId,
      ...vals,
      Date.now(),
    ).lastInsertRowId;
  }
  notifyChange();
  return id;
}

/** Thêm nhiều địa điểm một lượt (dán danh sách). */
export function addPlaces(tripId: number, list: Omit<PlaceInput, 'tripId' | 'id'>[]): number {
  const db = getDb();
  const now = Date.now();
  let n = 0;
  db.withTransactionSync(() => {
    list.forEach((p, i) => {
      const name = p.name.trim();
      if (!name) return;
      db.runSync(
        'INSERT INTO places(trip_id, name, kind, address, link, note, visited, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?)',
        tripId,
        name,
        p.kind,
        p.address.trim(),
        p.link.trim(),
        p.note.trim(),
        p.visited ? 1 : 0,
        now + i,
      );
      n++;
    });
  });
  notifyChange();
  return n;
}

export function setPlaceVisited(id: number, visited: boolean) {
  getDb().runSync('UPDATE places SET visited = ? WHERE id = ?', visited ? 1 : 0, id);
  notifyChange();
}

/** Xóa địa điểm; hoạt động đang gắn địa điểm này vẫn giữ, chỉ bỏ liên kết. */
export function deletePlace(id: number) {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('UPDATE plan_items SET place_id = NULL WHERE place_id = ?', id);
    db.runSync('DELETE FROM places WHERE id = ?', id);
  });
  notifyChange();
}

interface PlanItemRow {
  id: number;
  trip_id: number;
  day: number;
  start_min: number | null;
  end_min: number | null;
  slot: string | null;
  title: string;
  note: string;
  place_id: number | null;
  est_amount: number | null;
  est_per_person: number;
  done: number;
  created_at: number;
}

function mapPlanItem(r: PlanItemRow): PlanItem {
  return {
    id: r.id,
    tripId: r.trip_id,
    day: r.day,
    startMin: r.start_min,
    endMin: r.end_min,
    slot: r.slot && (SLOTS as string[]).includes(r.slot) ? (r.slot as PlanSlot) : null,
    title: r.title,
    note: r.note,
    placeId: r.place_id,
    estAmount: r.est_amount,
    estPerPerson: r.est_per_person === 1,
    done: r.done === 1,
    createdAt: r.created_at,
  };
}

export function listPlanItems(tripId: number): PlanItem[] {
  return getDb()
    .getAllSync<PlanItemRow>('SELECT * FROM plan_items WHERE trip_id = ? ORDER BY day, created_at, id', tripId)
    .map(mapPlanItem);
}

export function savePlanItem(input: PlanItemInput): number {
  const title = input.title.trim();
  if (!title) throw new Error('Tên hoạt động không được để trống');
  if (!Number.isInteger(input.day) || input.day < 1) throw new Error('Ngày không hợp lệ');
  const est = input.estAmount !== null && input.estAmount > 0 ? Math.round(input.estAmount) : null;
  const db = getDb();
  const vals = [
    input.day,
    input.startMin,
    input.startMin === null ? null : input.endMin,
    input.startMin === null ? input.slot : null,
    title,
    input.note.trim(),
    input.placeId,
    est,
    input.estPerPerson ? 1 : 0,
  ] as const;
  let id = input.id ?? 0;
  if (input.id) {
    db.runSync(
      'UPDATE plan_items SET day = ?, start_min = ?, end_min = ?, slot = ?, title = ?, note = ?, place_id = ?, est_amount = ?, est_per_person = ? WHERE id = ?',
      ...vals,
      input.id,
    );
  } else {
    id = db.runSync(
      'INSERT INTO plan_items(trip_id, day, start_min, end_min, slot, title, note, place_id, est_amount, est_per_person, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      input.tripId,
      ...vals,
      Date.now(),
    ).lastInsertRowId;
  }
  notifyChange();
  return id;
}

export function setPlanItemDone(id: number, done: boolean) {
  getDb().runSync('UPDATE plan_items SET done = ? WHERE id = ?', done ? 1 : 0, id);
  notifyChange();
}

export function deletePlanItem(id: number) {
  getDb().runSync('DELETE FROM plan_items WHERE id = ?', id);
  notifyChange();
}

/** Đặt số ngày hiển thị trong lịch trình (không xóa hoạt động nào). */
export function setPlanDays(tripId: number, days: number) {
  getDb().runSync('UPDATE trips SET plan_days = ? WHERE id = ?', Math.max(0, Math.floor(days)), tripId);
  notifyChange();
}

/** Gợi ý tên khoản chi: hay dùng nhất và gần đây nhất (toàn bộ các chuyến). */
export function topTitles(limit = 10): string[] {
  return getDb()
    .getAllSync<{ title: string }>(
      `SELECT title, COUNT(*) AS c, MAX(at) AS last
         FROM expenses
        WHERE title != ''
        GROUP BY lower(title)
        ORDER BY c DESC, last DESC
        LIMIT ?`,
      limit,
    )
    .map((r) => r.title);
}

