import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

/**
 * SQLite cục bộ (dùng API đồng bộ của expo-sqlite).
 * Dữ liệu nhỏ (vài trăm dòng) nên truy vấn tính bằng mili-giây, không chặn luồng JS đáng kể,
 * và không có bước mã hóa/băm nặng nào khi khởi động.
 *
 * Migration theo PRAGMA user_version: mỗi phiên bản app MỚI chỉ được THÊM migration,
 * không sửa migration cũ => cập nhật APK vẫn giữ nguyên dữ liệu.
 */

const DB_NAME = 'tripsplit.db';

export const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS friends (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );

  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    default_deposit INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_treasurer INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_members_trip ON members(trip_id);

  CREATE TABLE IF NOT EXISTS deposits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_deposits_trip ON deposits(trip_id);

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    amount INTEGER NOT NULL,
    paid_by INTEGER REFERENCES members(id) ON DELETE RESTRICT,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_trip_at ON expenses(trip_id, at);

  CREATE TABLE IF NOT EXISTS expense_shares (
    expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
    PRIMARY KEY (expense_id, member_id)
  );
  `,
  // v2: chỉ dọn các chuyến được tạo bởi tính năng mẫu cũ.
  `
  DELETE FROM expense_shares WHERE expense_id IN
    (SELECT e.id FROM expenses e JOIN trips t ON t.id = e.trip_id
      WHERE t.name IN ('Chuyến mẫu Đà Lạt', 'Chuyến mẫu'));
  DELETE FROM expenses WHERE trip_id IN
    (SELECT id FROM trips WHERE name IN ('Chuyến mẫu Đà Lạt', 'Chuyến mẫu'));
  DELETE FROM deposits WHERE trip_id IN
    (SELECT id FROM trips WHERE name IN ('Chuyến mẫu Đà Lạt', 'Chuyến mẫu'));
  DELETE FROM members WHERE trip_id IN
    (SELECT id FROM trips WHERE name IN ('Chuyến mẫu Đà Lạt', 'Chuyến mẫu'));
  DELETE FROM trips WHERE name IN ('Chuyến mẫu Đà Lạt', 'Chuyến mẫu');
  DELETE FROM friends WHERE name IN ('Hoàng', 'Đức', 'Duy')
    AND NOT EXISTS (SELECT 1 FROM members WHERE members.name = friends.name COLLATE NOCASE);
  `,
  // v3: kế hoạch chuyến đi (lịch trình + kho địa điểm). Bảng RIÊNG, không liên kết với khoản chi / cọc:
  // chi phí dự kiến chỉ để tham khảo, không bao giờ đi vào phép chia tiền.
  `
  ALTER TABLE trips ADD COLUMN plan_days INTEGER NOT NULL DEFAULT 0;

  CREATE TABLE IF NOT EXISTS places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'other',
    address TEXT NOT NULL DEFAULT '',
    link TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    visited INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_places_trip ON places(trip_id);

  CREATE TABLE IF NOT EXISTS plan_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    day INTEGER NOT NULL,
    start_min INTEGER,
    end_min INTEGER,
    slot TEXT,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
    est_amount INTEGER,
    est_per_person INTEGER NOT NULL DEFAULT 1,
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_plan_items_trip ON plan_items(trip_id, day);
  `,
  // v4: mẫu khoản chi (nhập nhanh các khoản hay lặp: tiền phòng, thuê xe…). Theo từng chuyến.
  // share_all = 1: chia cho mọi thành viên hiện có (kể cả người thêm sau); ngược lại dùng sharer_ids ("1,2,3").
  `
  CREATE TABLE IF NOT EXISTS expense_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    amount INTEGER NOT NULL,
    paid_by INTEGER REFERENCES members(id) ON DELETE SET NULL,
    share_all INTEGER NOT NULL DEFAULT 1,
    sharer_ids TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_templates_trip ON expense_templates(trip_id);
  `,
  // v5: ảnh hóa đơn. DB chỉ giữ TÊN file (ảnh nằm trong thư mục riêng của app), nên dọn ảnh không đụng tới tiền.
  // receipts_cleared = 1: khoản chi từng có ảnh nhưng đã được "giải phóng ảnh" (để hiện nhãn "ảnh đã dọn").
  `
  CREATE TABLE IF NOT EXISTS expense_receipts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    file TEXT NOT NULL,
    bytes INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_receipts_expense ON expense_receipts(expense_id);
  CREATE INDEX IF NOT EXISTS idx_receipts_trip ON expense_receipts(trip_id);
  ALTER TABLE expenses ADD COLUMN receipts_cleared INTEGER NOT NULL DEFAULT 0;
  `,
];

let db: SQLiteDatabase | null = null;

function migrate(database: SQLiteDatabase) {
  const row = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    database.withTransactionSync(() => {
      database.execSync(MIGRATIONS[v]);
      database.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

export function getDb(): SQLiteDatabase {
  if (!db) {
    db = openDatabaseSync(DB_NAME);
    db.execSync('PRAGMA journal_mode = WAL;');
    db.execSync('PRAGMA foreign_keys = ON;');
    migrate(db);
  }
  return db;
}
