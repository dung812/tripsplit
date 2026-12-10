import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dateKey, diffDays, formatDayLabel, formatKey, tripDayNumber, withDateKey } from './dates';
import { describeSharers } from './labels';
import { buildReport, reportText, slugify } from './report';
import { applyExportRounding, roundFriendBalance } from './rounding';
import { buildSheets } from '../export/xlsx';
import { amountToDigits, digitsToAmount, formatVND, sanitizeDigits } from './money';
import { computeSummary, type SettlementExpense, type SettlementMember } from './settlement';

const T = { id: 1, name: 'Tôi', isTreasurer: true };
const HOANG = { id: 2, name: 'Hoàng', isTreasurer: false };
const DUC = { id: 3, name: 'Đức', isTreasurer: false };
const DUY = { id: 4, name: 'Duy', isTreasurer: false };
const MEMBERS: SettlementMember[] = [T, HOANG, DUC, DUY];
const dep = (memberId: number, amount = 2_000_000) => ({ memberId, amount });

function byId(s: ReturnType<typeof computeSummary>, id: number) {
  const r = s.members.find((m) => m.memberId === id);
  assert.ok(r, `thiếu thành viên ${id}`);
  return r;
}

describe('money', () => {
  it('định dạng VNĐ có dấu chấm ngăn cách', () => {
    assert.equal(formatVND(0), '0 ₫');
    assert.equal(formatVND(999), '999 ₫');
    assert.equal(formatVND(1000), '1.000 ₫');
    assert.equal(formatVND(1769000), '1.769.000 ₫');
    assert.equal(formatVND(-526000), '-526.000 ₫');
    assert.equal(formatVND(1234567, false), '1.234.567');
  });

  it('nhập theo nghìn / đồng', () => {
    assert.equal(digitsToAmount('284', true), 284_000);
    assert.equal(digitsToAmount('284', false), 284);
    assert.equal(digitsToAmount('', true), 0);
    assert.equal(sanitizeDigits('00a12b3'), '123');
    assert.equal(sanitizeDigits('12345678901234'), '1234567890');
  });

  it('đổi số tiền về chuỗi nhập để sửa', () => {
    assert.deepEqual(amountToDigits(238_000), { digits: '238', thousands: true });
    assert.deepEqual(amountToDigits(238_500), { digits: '238500', thousands: false });
  });
});

describe('dates', () => {
  it('khóa ngày, nhãn ngày, số thứ tự ngày', () => {
    const ms = new Date(2026, 10, 13, 14, 32).getTime();
    assert.equal(dateKey(ms), '2026-11-13');
    assert.equal(formatKey('2026-11-13'), '13/11/2026');
    assert.equal(formatDayLabel(ms), 'Thứ Sáu, 13/11/2026');
    assert.equal(diffDays('2026-11-13', '2026-11-15'), 2);
    assert.equal(tripDayNumber('2026-11-13', ms), 1);
    assert.equal(tripDayNumber('2026-11-12', ms), 2);
    assert.equal(tripDayNumber('2026-11-14', ms), 0);
  });

  it('đổi ngày nhưng giữ giờ phút', () => {
    const ms = new Date(2026, 10, 13, 14, 32).getTime();
    const moved = new Date(withDateKey(ms, '2026-11-20'));
    assert.equal(moved.getDate(), 20);
    assert.equal(moved.getHours(), 14);
    assert.equal(moved.getMinutes(), 32);
  });
});

describe('settlement: ví dụ ghi chú của Dũng', () => {
  // 284 ăn sáng (tất cả) | 320 vé sở thú (tất cả) | 238 highland (trừ Đức) | 595 cơm Nhật (trừ Hoàng, Duy)
  const expenses: SettlementExpense[] = [
    { id: 1, amount: 284_000, paidBy: null, sharerIds: [1, 2, 3, 4] },
    { id: 2, amount: 320_000, paidBy: null, sharerIds: [1, 2, 3, 4] },
    { id: 3, amount: 238_000, paidBy: null, sharerIds: [1, 2, 4] },
    { id: 4, amount: 595_000, paidBy: null, sharerIds: [1, 3] },
  ];
  const s = computeSummary(MEMBERS, expenses, [dep(2), dep(3), dep(4)]);

  it('tổng chi và quỹ', () => {
    assert.equal(s.totalExpense, 1_437_000);
    assert.equal(s.totalDeposits, 6_000_000);
    assert.equal(s.fundPaid, 1_437_000);
    assert.equal(s.fundCash, 4_563_000);
  });

  it('phần chi tính chính xác tới đồng, KHÔNG làm tròn lên 1.000đ', () => {
    assert.equal(byId(s, 2).share, 230_333); // 230.333,33
    assert.equal(byId(s, 3).share, 448_500);
    assert.equal(byId(s, 4).share, 230_333);
    // người cầm quỹ nhận phần lẻ đồng còn lại: 527.833,33 → 527.834
    assert.equal(byId(s, 1).share, 527_834);
  });

  it('hoàn lại cho bạn bè đúng số chưa làm tròn', () => {
    assert.equal(byId(s, 2).balance, 1_769_667);
    assert.equal(byId(s, 3).balance, 1_551_500);
    assert.equal(byId(s, 4).balance, 1_769_667);
    assert.equal(byId(s, 2).action, 'refund');
    assert.equal(s.totalRefund, 5_090_834);
    assert.equal(s.totalCollect, 0);
  });

  it('người cầm quỹ bù đúng phần chi của mình', () => {
    assert.equal(s.holderNet, -527_834);
    assert.equal(byId(s, 1).balance, -527_834);
  });

  it('khớp sổ: tổng phần chi của mọi người = tổng chi', () => {
    const all = s.members.reduce((a, m) => a + m.share, 0);
    assert.equal(all, s.totalExpense);
  });
});

describe('settlement: người khác ứng trước khi người cầm quỹ vắng mặt', () => {
  // Hoàng trả bữa tối 600.000 cho Hoàng, Đức, Duy (người cầm quỹ không đi)
  const expenses: SettlementExpense[] = [{ id: 1, amount: 600_000, paidBy: 2, sharerIds: [2, 3, 4] }];
  const s = computeSummary(MEMBERS, expenses, [dep(2), dep(3), dep(4)]);

  it('Hoàng được hoàn cả tiền cọc lẫn tiền ứng trừ phần của mình', () => {
    const h = byId(s, 2);
    assert.equal(h.advanced, 600_000);
    assert.equal(h.contributed, 2_600_000);
    assert.equal(h.share, 200_000);
    assert.equal(h.balance, 2_400_000);
  });

  it('Đức và Duy hoàn cọc trừ 200.000', () => {
    assert.equal(byId(s, 3).balance, 1_800_000);
    assert.equal(byId(s, 4).balance, 1_800_000);
  });

  it('quỹ không bị trừ khoản ứng; người cầm quỹ hoàn đủ và không còn dư', () => {
    assert.equal(s.fundPaid, 0);
    assert.equal(s.advancedTotal, 600_000);
    assert.equal(s.fundCash, 6_000_000);
    assert.equal(s.totalRefund, 6_000_000);
    assert.equal(s.holderNet, 0);
  });
});

describe('settlement: không làm tròn lên', () => {
  it('bạn bè đóng thêm đúng số lẻ', () => {
    const s = computeSummary(
      [T, HOANG],
      [{ id: 1, amount: 1_234_567, paidBy: null, sharerIds: [2] }],
      [dep(2, 500_000)],
    );
    assert.equal(byId(s, 2).share, 1_234_567);
    assert.equal(byId(s, 2).balance, -734_567);
    assert.equal(byId(s, 2).action, 'collect');
    assert.equal(s.totalCollect, 734_567);
  });

  it('tiền cọc lẻ đồng được hoàn đúng từng đồng', () => {
    const r = computeSummary(
      [T, HOANG],
      [{ id: 1, amount: 231_000, paidBy: null, sharerIds: [2] }],
      [dep(2, 2_000_500)],
    );
    assert.equal(byId(r, 2).balance, 1_769_500);
  });

  it('chia hết thì ra số tròn (3 khoản 100.000 chia 3 người)', () => {
    const three: SettlementMember[] = [T, HOANG, DUC];
    const exps: SettlementExpense[] = [1, 2, 3].map((id) => ({
      id,
      amount: 100_000,
      paidBy: null,
      sharerIds: [1, 2, 3],
    }));
    const s = computeSummary(three, exps, [dep(2), dep(3)]);
    assert.equal(byId(s, 2).share, 100_000);
    assert.equal(byId(s, 2).balance, 1_900_000);
    assert.equal(byId(s, 1).share, 100_000);
  });

  it('nhóm đông: mỗi người lệch phần chính xác dưới 1 đồng, sổ vẫn khớp', () => {
    const many: SettlementMember[] = [{ id: 1, name: 'Tôi', isTreasurer: true }];
    for (let i = 2; i <= 9; i++) many.push({ id: i, name: `B${i}`, isTreasurer: false });
    const exps: SettlementExpense[] = [
      { id: 1, amount: 1_000_000, paidBy: null, sharerIds: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
      { id: 2, amount: 100_000, paidBy: null, sharerIds: [2, 3, 4, 5, 6, 7, 8] },
    ];
    const deps = many.filter((m) => !m.isTreasurer).map((m) => dep(m.id, 1_000_000));
    const s = computeSummary(many, exps, deps);
    const exactFriend = 1_000_000 / 9 + 100_000 / 7;
    for (const m of s.members) {
      if (m.isTreasurer || m.memberId === 9) continue;
      assert.ok(Math.abs(m.share - exactFriend) < 1);
    }
    assert.equal(s.members.reduce((a, m) => a + m.share, 0), s.totalExpense);
    // người cầm quỹ chỉ chịu 1/9 khoản 1.000.000 (± vài đồng lẻ)
    assert.ok(Math.abs(s.holderNet + 1_000_000 / 9) < 5);
  });

  it('thành viên không phát sinh gì: đã đều', () => {
    const s = computeSummary([T, HOANG], [], []);
    assert.equal(byId(s, 2).action, 'even');
    assert.equal(byId(s, 2).balance, 0);
    assert.equal(s.holderNet, 0);
  });

  it('người cầm quỹ tự trả được coi là trả từ quỹ', () => {
    const s = computeSummary(
      [T, HOANG],
      [{ id: 1, amount: 100_000, paidBy: 1, sharerIds: [1, 2] }],
      [dep(2, 500_000)],
    );
    assert.equal(s.fundPaid, 100_000);
    assert.equal(s.advancedTotal, 0);
    assert.equal(byId(s, 2).balance, 450_000);
  });
});

describe('labels', () => {
  const ms = MEMBERS.map(({ id, name }) => ({ id, name }));
  it('mô tả người chia', () => {
    assert.equal(describeSharers(ms, [1, 2, 3, 4]), 'Tất cả');
    assert.equal(describeSharers(ms, [1, 2, 4]), 'Trừ Đức');
    assert.equal(describeSharers(ms, [1, 3]), 'Tôi, Đức');
    assert.equal(describeSharers(ms, [2]), 'Hoàng');
  });

  it('văn bản tổng kết', () => {
    const s = computeSummary(
      [T, HOANG],
      [{ id: 1, amount: 230_500, paidBy: null, sharerIds: [2] }],
      [dep(2)],
    );
    const rep = buildReport({
      tripName: 'Đà Lạt',
      startDate: '2026-11-13',
      members: [T, HOANG],
      expenses: [{ id: 1, title: 'Ăn', amount: 230_500, paidBy: null, at: new Date(2026, 10, 13, 8).getTime(), sharerIds: [2] }],
      deposits: [],
      summary: s,
    });
    const text = reportText(rep);
    assert.ok(text.includes('TỔNG KẾT CHUYẾN: Đà Lạt'));
    assert.ok(text.includes('Hoàng: đóng 2.000.000, chi 230.500 → HOÀN 1.769.500 ₫'));
    assert.ok(!text.includes('Tôi:'));
  });
});

describe('báo cáo xuất ra', () => {
  const at = (h: number, m: number) => new Date(2026, 10, 13, h, m).getTime();
  const expenses = [
    { id: 1, title: 'Ăn sáng', amount: 284_000, paidBy: null, at: at(7, 30), sharerIds: [1, 2, 3, 4] },
    { id: 2, title: 'Vé sở thú', amount: 320_000, paidBy: null, at: at(9, 15), sharerIds: [1, 2, 3, 4] },
    { id: 3, title: 'Highland', amount: 238_000, paidBy: 2, at: at(15, 0), sharerIds: [1, 2, 4] },
    { id: 4, title: 'Cơm Nhật', amount: 595_000, paidBy: null, at: at(19, 0), sharerIds: [1, 3] },
  ];
  const s = computeSummary(MEMBERS, expenses, [dep(2), dep(3), dep(4)]);
  const rep = buildReport({
    tripName: 'Đà Lạt 3N2Đ',
    startDate: '2026-11-13',
    members: MEMBERS,
    expenses,
    deposits: [2, 3, 4].map((id) => ({ memberId: id, amount: 2_000_000, note: '', at: at(6, 0) })),
    summary: s,
  });

  it('nhóm theo ngày, cũ trước, có người ứng', () => {
    assert.equal(rep.days.length, 1);
    assert.equal(rep.days[0].label, 'Ngày 1 · Thứ Sáu 13/11/2026');
    assert.equal(rep.days[0].total, 1_437_000);
    assert.deepEqual(rep.days[0].items.map((i) => i.title), ['Ăn sáng', 'Vé sở thú', 'Highland', 'Cơm Nhật']);
    assert.equal(rep.days[0].items[2].payerLabel, 'Hoàng ứng');
    assert.equal(rep.days[0].items[2].sharersLabel, 'Trừ Đức');
  });

  it('chi tiết từng người khớp phần chi', () => {
    const hoang = rep.people.find((p) => p.name === 'Hoàng')!;
    assert.equal(hoang.lines.length, 3);
    assert.equal(hoang.exactTotal, 230_333);
    assert.equal(hoang.share, 230_333);
    const toi = rep.rows.find((r) => r.isTreasurer)!;
    assert.equal(toi.kind, s.holderNet < 0 ? 'holder-topup' : 'holder-keep');
  });

  it('văn bản có chi tiết khi bật tùy chọn', () => {
    const t = reportText(rep, { expenses: true, people: true });
    assert.ok(t.includes('15:00 Highland: 238.000 (Trừ Đức, Hoàng ứng)'));
    assert.ok(t.includes('Cộng 230.333'));
    assert.ok(!t.includes('làm tròn'));
  });

  it('tên file không dấu', () => {
    assert.equal(rep.fileBase, 'Tong-ket-Da-Lat-3N2D');
    assert.equal(slugify('  '), 'chuyen-di');
  });
});

describe('làm tròn riêng cho báo cáo xuất', () => {
  const expenses = [
    { id: 1, title: 'Ăn', amount: 284_000, paidBy: null, at: Date.now(), sharerIds: [1, 2, 3, 4] },
    { id: 2, title: 'Vé', amount: 320_000, paidBy: null, at: Date.now(), sharerIds: [1, 2, 3, 4] },
    { id: 3, title: 'Cà phê', amount: 238_000, paidBy: null, at: Date.now(), sharerIds: [1, 2, 4] },
    { id: 4, title: 'Ăn tối', amount: 595_000, paidBy: null, at: Date.now(), sharerIds: [1, 3] },
  ];
  const summary = computeSummary(MEMBERS, expenses, [dep(2), dep(3), dep(4)]);
  const report = buildReport({ tripName: 'Kiểm tra', startDate: '2026-11-14', members: MEMBERS, expenses, deposits: [], summary });
  it('ví dụ thật: nửa bước nghiêng về bạn bè, người cầm quỹ nhận chênh lệch', () => {
    const out = applyExportRounding(report, 1000);
    assert.deepEqual(out.rows.filter((r) => !r.isTreasurer).map((r) => r.balance), [1_770_000, 1_552_000, 1_770_000]);
    assert.equal(out.rounding?.difference, -1166);
    assert.equal(out.summary.holderNet, summary.holderNet - 1166);
    assert.equal(out.summary.fundCash, out.summary.totalRefund - out.summary.totalCollect + out.summary.holderNet);
    assert.equal(summary.holderNet, -527_834);
    assert.equal(buildSheets(out)[0].rows[2][1]?.v, 1000);
    assert.match(buildSheets(out)[0].rows[4][6]?.f ?? '', /INT\(/);
    assert.match(reportText(out), /chính xác 1\.769\.667/);
    assert.equal(report.rounding, undefined);
  });
  it('số âm đúng nửa bước về 0; các bước khác; số 0', () => {
    assert.equal(roundFriendBalance(-1500, 1000), -1000);
    assert.equal(roundFriendBalance(1500, 1000), 2000);
    assert.equal(roundFriendBalance(0, 5000), 0);
    assert.equal(roundFriendBalance(12_500, 5000), 15_000);
    assert.equal(roundFriendBalance(-12_500, 5000), -10_000);
    assert.equal(roundFriendBalance(15_000, 10000), 20_000);
    assert.equal(roundFriendBalance(-15_000, 10000), -10_000);
    for (const step of [5000, 10000] as const) {
      const out = applyExportRounding(report, step);
      assert.equal(out.summary.fundCash, out.summary.totalRefund - out.summary.totalCollect + out.summary.holderNet);
    }
  });
});

it('Excel không tự tham chiếu khi chuyến chưa có cọc hay khoản chi', () => {
  const summary = computeSummary([T], [], []);
  const rep = buildReport({ tripName: 'Một người', startDate: '2026-11-14', members: [T], expenses: [], deposits: [], summary });
  const [sum, exp, dep] = buildSheets(rep);
  assert.equal(exp.rows[2][4]?.f, 'SUM(E2:E2)');
  assert.equal(dep.rows[2][2]?.f, 'SUM(C2:C2)');
  assert.equal(sum.rows[4][4]?.v, 0);
  const rounded = buildSheets(applyExportRounding(rep, 1000))[0];
  assert.equal(rounded.rows[4][6]?.v, 0);
});

import { categoryOf } from './category';

describe('loại khoản chi tự nhận', () => {
  it('nhận đúng các ví dụ thường gặp', () => {
    const cases: [string, string][] = [
      ['Ăn sáng', 'food'],
      ['Cơm Nhật', 'food'],
      ['Highland', 'drink'],
      ['Cà phê', 'drink'],
      ['Trà sữa', 'drink'],
      ['Vé sở thú', 'ticket'],
      ['Vé máy bay', 'car'],
      ['Grab', 'car'],
      ['Gửi xe', 'car'],
      ['Homestay', 'stay'],
      ['Khách sạn', 'stay'],
      ['Mua quà', 'shop'],
      ['Đặc sản', 'shop'],
      ['Quán nướng', 'food'],
      ['Lẩu gà', 'food'],
      ['Bia', 'drink'],
      ['', 'other'],
      ['Linh tinh', 'other'],
    ];
    for (const [t, c] of cases) assert.equal(categoryOf(t), c, t);
  });
});
