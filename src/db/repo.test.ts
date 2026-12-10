/**
 * Kiểm thử lớp dữ liệu với SQLite thật (node:sqlite) thay cho expo-sqlite,
 * để bắt lỗi SQL / migration / ràng buộc trước khi build APK.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { before, describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';

const nodeRequire = createRequire(__filename);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Module = nodeRequire('module') as any;

function makeFake() {
  const raw = new DatabaseSync(':memory:');
  const norm = (params: unknown[]): never[] =>
    ((params.length === 1 && Array.isArray(params[0]) ? params[0] : params) as unknown[]).map((p) =>
      p === undefined ? null : p,
    ) as never[];
  return {
    execSync: (sql: string) => raw.exec(sql),
    runSync: (sql: string, ...params: unknown[]) => {
      const r = raw.prepare(sql).run(...norm(params));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getAllSync: (sql: string, ...params: unknown[]) => raw.prepare(sql).all(...norm(params)),
    getFirstSync: (sql: string, ...params: unknown[]) => raw.prepare(sql).get(...norm(params)) ?? null,
    withTransactionSync: (fn: () => void) => {
      raw.exec('BEGIN');
      try {
        fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const originalLoad = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  if (request === 'expo-sqlite') return { openDatabaseSync: () => makeFake() };
  return originalLoad.call(this, request, ...rest);
};

// eslint-disable-next-line @typescript-eslint/no-var-requires
const repo = nodeRequire('./repo') as typeof import('./repo');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { computeSummary } = nodeRequire('../domain/settlement') as typeof import('../domain/settlement');
const { MIGRATIONS } = nodeRequire('./database') as typeof import('./database');

it('migration v2 chỉ dọn chuyến mẫu và tên gợi ý không còn dùng', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(MIGRATIONS[0]);
  db.exec(`INSERT INTO trips(name,start_date,default_deposit,created_at) VALUES
    ('Chuyến mẫu Đà Lạt','2026-11-14',0,1),('Chuyến thật','2026-11-14',0,2);
    INSERT INTO members(trip_id,name,is_treasurer,sort_order) VALUES
    (1,'Tôi',1,0),(1,'Hoàng',0,1),(2,'Tôi',1,0),(2,'Đức',0,1);
    INSERT INTO friends(name) VALUES ('Hoàng'),('Đức'),('Duy'),('An');
    INSERT INTO expenses(trip_id,title,amount,paid_by,at) VALUES (1,'Ăn',1000,2,1);
    INSERT INTO expense_shares(expense_id,member_id) VALUES (1,2);
    INSERT INTO deposits(trip_id,member_id,amount,note,at) VALUES (1,2,1000,'',1);`);
  db.exec(MIGRATIONS[1]);
  assert.deepEqual(db.prepare('SELECT name FROM trips').all().map((r) => r.name), ['Chuyến thật']);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM expenses').get()?.c, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM deposits').get()?.c, 0);
  assert.deepEqual(db.prepare('SELECT name FROM friends ORDER BY name').all().map((r) => r.name), ['An','Đức']);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM members WHERE name = ?').get('Đức')?.c, 1);
});

it('migration v3 thêm kế hoạch, giữ nguyên chuyến cũ', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(MIGRATIONS[0]);
  db.exec(MIGRATIONS[1]);
  db.exec(`INSERT INTO trips(name,start_date,default_deposit,created_at) VALUES ('Quy Nhơn','2026-07-05',0,1);`);
  db.exec(MIGRATIONS[2]);
  assert.equal(db.prepare('SELECT plan_days FROM trips').get()?.plan_days, 0);
  db.exec(`INSERT INTO places(trip_id,name,created_at) VALUES (1,'Eo Gió',1);
    INSERT INTO plan_items(trip_id,day,title,place_id,created_at) VALUES (1,1,'Tour',1,1);`);
  db.exec('DELETE FROM places WHERE id = 1');
  assert.equal(db.prepare('SELECT place_id FROM plan_items').get()?.place_id, null);
  db.exec('DELETE FROM trips WHERE id = 1');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM plan_items').get()?.c, 0);
});

it('migration v4 thêm mẫu khoản chi, xóa chuyến thì mẫu bị xóa, xóa thành viên không vướng mẫu', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (let i = 0; i < 3; i++) db.exec(MIGRATIONS[i]);
  db.exec(`INSERT INTO trips(name,start_date,default_deposit,created_at) VALUES ('A','2026-07-05',0,1);
    INSERT INTO members(trip_id,name,is_treasurer,sort_order) VALUES (1,'Tôi',1,0),(1,'Hoàng',0,1);`);
  db.exec(MIGRATIONS[3]);
  db.exec(`INSERT INTO expense_templates(trip_id,title,amount,paid_by,created_at) VALUES (1,'Tiền phòng',1200000,2,1);`);
  db.exec('DELETE FROM members WHERE id = 2');
  assert.equal(db.prepare('SELECT paid_by FROM expense_templates').get()?.paid_by, null);
  db.exec('DELETE FROM trips WHERE id = 1');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM expense_templates').get()?.c, 0);
});

it('migration v5 thêm ảnh hóa đơn, giữ nguyên khoản chi cũ, xóa khoản chi thì xóa hàng ảnh', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (let i = 0; i < 4; i++) db.exec(MIGRATIONS[i]);
  db.exec(`INSERT INTO trips(name,start_date,default_deposit,created_at) VALUES ('A','2026-07-05',0,1);
    INSERT INTO members(trip_id,name,is_treasurer,sort_order) VALUES (1,'Tôi',1,0);
    INSERT INTO expenses(trip_id,title,amount,paid_by,at) VALUES (1,'Ăn',50000,NULL,1);`);
  db.exec(MIGRATIONS[4]);
  assert.equal(db.prepare('SELECT receipts_cleared FROM expenses').get()?.receipts_cleared, 0);
  db.exec(`INSERT INTO expense_receipts(expense_id,trip_id,file,bytes,created_at) VALUES (1,1,'a.jpg',100,1)`);
  db.exec('DELETE FROM expenses WHERE id = 1');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM expense_receipts').get()?.c, 0);
});

describe('repo (SQLite thật)', () => {
  let tripId = 0;

  before(() => {
    tripId = repo.createTrip({ name: 'Kiểm tra', startDate: '2026-11-14', defaultDeposit: 2_000_000, treasurerName: 'Tôi', friendNames: ['Hoàng', 'Đức', 'Duy'], recordDeposits: true });
    const members = repo.listMembers(tripId);
    const all = members.map((m) => m.id);
    const duc = members.find((m) => m.name === 'Đức')!.id;
    const at = Date.now();
    repo.saveExpense({ tripId, title: 'Ăn sáng', amount: 284_000, paidBy: null, at: at + 1, sharerIds: all });
    repo.saveExpense({ tripId, title: 'Vé sở thú', amount: 320_000, paidBy: null, at: at + 2, sharerIds: all });
    repo.saveExpense({ tripId, title: 'Highland', amount: 238_000, paidBy: null, at: at + 3, sharerIds: all.filter((id) => id !== duc) });
    repo.saveExpense({ tripId, title: 'Cơm Nhật', amount: 595_000, paidBy: null, at: at + 4, sharerIds: [all[0], duc] });
  });

  it('chuyến tự tạo: thành viên, cọc, khoản chi', () => {
    const members = repo.listMembers(tripId);
    assert.deepEqual(
      members.map((m) => m.name),
      ['Tôi', 'Hoàng', 'Đức', 'Duy'],
    );
    assert.equal(members[0].isTreasurer, true);
    assert.equal(repo.listDeposits(tripId).length, 3);
    assert.equal(repo.listExpenses(tripId).length, 4);
    const list = repo.listTrips();
    assert.equal(list.length, 1);
    assert.equal(list[0].totalExpense, 1_437_000);
    assert.equal(list[0].memberCount, 4);
  });

  it('tổng kết chuyến tự tạo khớp ví dụ ghi chú', () => {
    const members = repo.listMembers(tripId);
    const s = computeSummary(
      members.map((m) => ({ id: m.id, name: m.name, isTreasurer: m.isTreasurer })),
      repo.listExpenses(tripId),
      repo.listDeposits(tripId),
    );
    const by = (n: string) => s.members.find((m) => m.name === n)!;
    assert.equal(by('Hoàng').balance, 1_769_667);
    assert.equal(by('Đức').balance, 1_551_500);
    assert.equal(by('Duy').balance, 1_769_667);
    assert.equal(s.holderNet, -527_834);
  });

  it('khoản chi: sắp xếp mới nhất trước và người chia đúng', () => {
    const exps = repo.listExpenses(tripId);
    assert.equal(exps[0].title, 'Cơm Nhật');
    assert.equal(exps[0].sharerIds.length, 2);
    assert.equal(exps[3].title, 'Ăn sáng');
    assert.equal(exps[3].sharerIds.length, 4);
  });

  it('sửa khoản chi: đổi người chia và người trả', () => {
    const members = repo.listMembers(tripId);
    const hoang = members.find((m) => m.name === 'Hoàng')!;
    const duc = members.find((m) => m.name === 'Đức')!;
    const e = repo.listExpenses(tripId).find((x) => x.title === 'Highland')!;
    repo.saveExpense({
      id: e.id,
      tripId,
      title: 'Highland',
      amount: 300_000,
      paidBy: hoang.id,
      at: e.at,
      sharerIds: [hoang.id, duc.id],
    });
    const after = repo.getExpense(e.id)!;
    assert.equal(after.amount, 300_000);
    assert.equal(after.paidBy, hoang.id);
    assert.deepEqual([...after.sharerIds].sort(), [hoang.id, duc.id].sort());
  });

  it('thành viên đã phát sinh thì không xóa được; người cầm quỹ không xóa được', () => {
    const members = repo.listMembers(tripId);
    const hoang = members.find((m) => m.name === 'Hoàng')!;
    const me = members.find((m) => m.isTreasurer)!;
    assert.equal(repo.deleteMember(hoang.id), false);
    assert.equal(repo.deleteMember(me.id), false);
  });

  it('thêm thành viên mới, chặn trùng tên (không phân biệt hoa thường), rồi xóa được', () => {
    repo.addMember(tripId, 'Minh');
    assert.throws(() => repo.addMember(tripId, 'minh'), /đã có/);
    assert.throws(() => repo.addMember(tripId, '   '), /trống/);
    const minh = repo.listMembers(tripId).find((m) => m.name === 'Minh')!;
    repo.renameMember(minh.id, tripId, 'Minh Anh');
    assert.ok(repo.listMembers(tripId).some((m) => m.name === 'Minh Anh'));
    assert.equal(repo.deleteMember(minh.id), true);
  });

  it('thu cọc thêm và xóa cọc', () => {
    const duy = repo.listMembers(tripId).find((m) => m.name === 'Duy')!;
    repo.addDeposit({ tripId, memberId: duy.id, amount: 500_000, note: 'Thu thêm' });
    const deps = repo.listDeposits(tripId);
    assert.equal(deps.length, 4);
    repo.deleteDeposit(deps.find((d) => d.note === 'Thu thêm')!.id);
    assert.equal(repo.listDeposits(tripId).length, 3);
  });

  it('gợi ý tên khoản chi, bạn bè đã lưu, cài đặt', () => {
    assert.ok(repo.topTitles(10).includes('Highland'));
    assert.deepEqual(repo.listFriends().sort(), ['Duy', 'Hoàng', 'Đức'].sort());
    repo.removeFriendSuggestion('Hoàng');
    assert.deepEqual(repo.listFriends().sort(), ['Duy', 'Đức'].sort());
    assert.ok(repo.listMembers(tripId).some((m) => m.name === 'Hoàng'));
    repo.setSetting('theme', 'light');
    assert.equal(repo.getSetting('theme'), 'light');
    repo.setSetting('theme', 'dark');
    assert.equal(repo.getSetting('theme'), 'dark');
    assert.equal(repo.getSetting('khong-co'), null);
  });

  it('kế hoạch: lưu riêng, không làm đổi số liệu chia tiền', () => {
    const summaryNow = () => {
      const members = repo.listMembers(tripId);
      return computeSummary(
        members.map((m) => ({ id: m.id, name: m.name, isTreasurer: m.isTreasurer })),
        repo.listExpenses(tripId),
        repo.listDeposits(tripId),
      );
    };
    const before = summaryNow();
    const tripsBefore = repo.listTrips()[0];

    const ga = repo.savePlace({ tripId, name: 'Gà chỉ bốn mùa', kind: 'food', address: 'QL1D', link: '', note: '', visited: false });
    assert.equal(repo.addPlaces(tripId, [
      { name: 'The sound', kind: 'cafe', address: '', link: 'https://vt.tiktok.com/x', note: '', visited: false },
      { name: '  ', kind: 'other', address: '', link: '', note: '', visited: false },
    ]), 1);
    const it1 = repo.savePlanItem({ tripId, day: 2, startMin: 720, endMin: 900, slot: 'morning', title: 'Lên đèo ăn gà chỉ', note: '', placeId: ga, estAmount: 150_000, estPerPerson: true });
    repo.savePlanItem({ tripId, day: 1, startMin: null, endMin: 600, slot: 'evening', title: 'Ăn tối', note: 'hải sản', placeId: null, estAmount: 0, estPerPerson: false });
    assert.throws(() => repo.savePlanItem({ tripId, day: 0, startMin: null, endMin: null, slot: null, title: 'x', note: '', placeId: null, estAmount: null, estPerPerson: true }), /Ngày/);
    assert.throws(() => repo.savePlace({ tripId, name: ' ', kind: 'food', address: '', link: '', note: '', visited: false }), /trống/);

    const items = repo.listPlanItems(tripId);
    assert.equal(items.length, 2);
    const a = items.find((i) => i.id === it1)!;
    assert.equal(a.slot, null, 'có giờ thì bỏ buổi');
    assert.equal(a.estAmount, 150_000);
    const b = items.find((i) => i.title === 'Ăn tối')!;
    assert.equal(b.endMin, null, 'không có giờ bắt đầu thì bỏ giờ kết thúc');
    assert.equal(b.slot, 'evening');
    assert.equal(b.estAmount, null, '0 đồng = không ghi dự kiến');

    repo.setPlanItemDone(it1, true);
    repo.setPlaceVisited(ga, true);
    repo.setPlanDays(tripId, 4);
    assert.equal(repo.getTrip(tripId)!.planDays, 4);
    assert.equal(repo.listPlanItems(tripId).find((i) => i.id === it1)!.done, true);
    assert.equal(repo.listPlaces(tripId).find((p) => p.id === ga)!.visited, true);

    // Xóa địa điểm: hoạt động vẫn còn, chỉ bỏ liên kết
    repo.deletePlace(ga);
    assert.equal(repo.listPlanItems(tripId).find((i) => i.id === it1)!.placeId, null);
    assert.equal(repo.listPlaces(tripId).length, 1);

    // Phần tiền giữ nguyên tuyệt đối
    assert.deepEqual(summaryNow(), before);
    const tripsAfter = repo.listTrips()[0];
    assert.equal(tripsAfter.totalExpense, tripsBefore.totalExpense);
    assert.equal(tripsAfter.totalDeposits, tripsBefore.totalDeposits);
    assert.equal(tripsAfter.fundPaid, tripsBefore.fundPaid);
  });

  it('mẫu khoản chi: lưu, cập nhật theo tên, chia cho tất cả / một số người', () => {
    const all = repo.listMembers(tripId).map((m) => m.id);
    const a = repo.saveTemplate({ tripId, title: 'Tiền phòng', amount: 1_200_000, paidBy: null, shareAll: true, sharerIds: all });
    const again = repo.saveTemplate({ tripId, title: 'tiền PHÒNG', amount: 1_300_000, paidBy: all[1], shareAll: false, sharerIds: [all[0], all[1]] });
    assert.equal(again, a);
    const t = repo.listTemplates(tripId);
    assert.equal(t.length, 1);
    assert.equal(t[0].amount, 1_300_000);
    assert.equal(t[0].paidBy, all[1]);
    assert.equal(t[0].shareAll, false);
    assert.deepEqual(t[0].sharerIds, [all[0], all[1]]);
    assert.throws(() => repo.saveTemplate({ tripId, title: ' ', amount: 1, paidBy: null, shareAll: true, sharerIds: [] }));
    assert.throws(() => repo.saveTemplate({ tripId, title: 'x', amount: 0, paidBy: null, shareAll: true, sharerIds: [] }));
    repo.deleteTemplate(a);
    assert.equal(repo.listTemplates(tripId).length, 0);
  });

  it('tạo nhiều khoản chi một lượt (lặp theo ngày) và tính tiền đúng', () => {
    const all = repo.listMembers(tripId).map((m) => m.id);
    const before = repo.listExpenses(tripId).length;
    const day = 86_400_000;
    const base = Date.now();
    const ids = repo.createExpenses([0, 1, 2].map((i) => ({ tripId, title: 'Tiền phòng', amount: 1_200_000, paidBy: null, at: base + i * day, sharerIds: all })));
    assert.equal(ids.length, 3);
    assert.equal(repo.listExpenses(tripId).length, before + 3);
    assert.deepEqual(repo.getExpense(ids[1])!.sharerIds.sort(), [...all].sort());
    for (const id of ids) repo.deleteExpense(id);
    assert.equal(repo.listExpenses(tripId).length, before);
  });

  it('ảnh hóa đơn: thêm, giới hạn 3, gỡ, giải phóng cả chuyến mà không đổi tiền', () => {
    const removed: string[] = [];
    repo.setReceiptFileCleaner((f) => removed.push(...f));
    const all = repo.listMembers(tripId).map((m) => m.id);
    const summaryNow = () =>
      computeSummary(
        repo.listMembers(tripId).map((m) => ({ id: m.id, name: m.name, isTreasurer: m.isTreasurer })),
        repo.listExpenses(tripId),
        repo.listDeposits(tripId),
      );
    const e1 = repo.saveExpense({ tripId, title: 'Hóa đơn 1', amount: 100_000, paidBy: null, at: Date.now(), sharerIds: all });
    const e2 = repo.saveExpense({ tripId, title: 'Hóa đơn 2', amount: 200_000, paidBy: null, at: Date.now(), sharerIds: all });
    const e3 = repo.saveExpense({ tripId, title: 'Không ảnh', amount: 50_000, paidBy: null, at: Date.now(), sharerIds: all });
    const files = (n: number, p: string) => Array.from({ length: n }, (_, i) => ({ file: `${p}${i}.jpg`, bytes: 1000 }));
    assert.equal(repo.updateExpenseReceipts(e1, files(5, 'a'), []), 3); // tối đa 3 ảnh
    assert.equal(repo.updateExpenseReceipts(e2, files(1, 'b'), []), 1);
    assert.equal(repo.getExpense(e1)!.receiptCount, 3);
    assert.equal(repo.listExpenses(tripId).find((e) => e.id === e2)!.receiptCount, 1);

    // gỡ một ảnh rồi thêm ảnh khác
    const first = repo.listReceipts(e1)[0];
    assert.equal(repo.updateExpenseReceipts(e1, files(1, 'c'), [first.id]), 1);
    assert.ok(removed.includes(first.file));
    assert.equal(repo.getExpense(e1)!.receiptCount, 3);

    const stats = repo.getReceiptStats(tripId);
    assert.deepEqual([stats.count, stats.bytes], [4, 4000]);

    // giải phóng: tiền giữ nguyên, ảnh mất, khoản có ảnh được đánh dấu
    const money = JSON.stringify(summaryNow());
    const trips = repo.listTrips()[0];
    removed.length = 0;
    const freed = repo.clearTripReceipts(tripId);
    assert.deepEqual([freed.count, freed.bytes], [4, 4000]);
    assert.equal(removed.length, 4);
    assert.equal(repo.getReceiptStats(tripId).count, 0);
    assert.equal(repo.getExpense(e1)!.receiptCount, 0);
    assert.equal(repo.getExpense(e1)!.receiptsCleared, true);
    assert.equal(repo.getExpense(e3)!.receiptsCleared, false);
    assert.equal(JSON.stringify(summaryNow()), money);
    assert.equal(repo.listTrips()[0].totalExpense, trips.totalExpense);
    assert.equal(repo.clearTripReceipts(tripId).count, 0); // dọn lần 2: không có gì

    // thêm lại ảnh thì bỏ nhãn "đã dọn"
    repo.updateExpenseReceipts(e1, files(1, 'd'), []);
    assert.equal(repo.getExpense(e1)!.receiptsCleared, false);

    // xóa khoản chi: ảnh của nó bị xóa file
    removed.length = 0;
    repo.deleteExpense(e1);
    assert.deepEqual(removed, ['d0.jpg']);
    repo.deleteExpense(e2);
    repo.deleteExpense(e3);
    repo.setReceiptFileCleaner(null);
  });

  it('xóa chuyến xóa luôn file ảnh hóa đơn', () => {
    const removed: string[] = [];
    repo.setReceiptFileCleaner((f) => removed.push(...f));
    const all = repo.listMembers(tripId).map((m) => m.id);
    const e = repo.saveExpense({ tripId, title: 'Có ảnh', amount: 10_000, paidBy: null, at: Date.now(), sharerIds: all });
    repo.updateExpenseReceipts(e, [{ file: 'x.jpg', bytes: 10 }, { file: 'y.jpg', bytes: 10 }], []);
    const other = repo.createTrip({ name: 'Chuyến khác', startDate: '2026-11-14', defaultDeposit: 0, treasurerName: 'Tôi', friendNames: [], recordDeposits: false });
    const oe = repo.saveExpense({ tripId: other, title: 'Ảnh chuyến khác', amount: 10_000, paidBy: null, at: Date.now(), sharerIds: [repo.listMembers(other)[0].id] });
    repo.updateExpenseReceipts(oe, [{ file: 'z.jpg', bytes: 5 }], []);
    repo.deleteTrip(other);
    assert.deepEqual(removed, ['z.jpg']);
    assert.equal(repo.getReceiptStats(tripId).count, 2); // chuyến kia không bị ảnh hưởng
    repo.deleteExpense(e);
    repo.setReceiptFileCleaner(null);
  });

  it('xóa chuyến xóa sạch dữ liệu liên quan', () => {
    repo.saveTemplate({ tripId, title: 'Thuê xe', amount: 500_000, paidBy: null, shareAll: true, sharerIds: [] });
    repo.deleteTrip(tripId);
    assert.equal(repo.listTemplates(tripId).length, 0);
    assert.equal(repo.listPlanItems(tripId).length, 0);
    assert.equal(repo.listPlaces(tripId).length, 0);
    assert.equal(repo.listTrips().length, 0);
    assert.equal(repo.listExpenses(tripId).length, 0);
    assert.equal(repo.listMembers(tripId).length, 0);
    assert.equal(repo.listDeposits(tripId).length, 0);
  });
});
