import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dateKey, repeatDaily } from './dates';
import { parseAmountToken, parseQuickLine, sameTitle } from './quickAdd';
import { formatBytes } from './bytes';
import { ongoingTrips } from './quickTrip';
import { isTripFinished } from './tripStatus';

describe('nhập nhanh: số tiền', () => {
  it('số trơn < 1.000 tính theo nghìn, >= 1.000 tính theo đồng', () => {
    assert.equal(parseAmountToken('45'), 45_000);
    assert.equal(parseAmountToken('999'), 999_000);
    assert.equal(parseAmountToken('1000'), 1000);
    assert.equal(parseAmountToken('45000'), 45_000);
  });
  it('dấu ngăn nghìn', () => {
    assert.equal(parseAmountToken('45.000'), 45_000);
    assert.equal(parseAmountToken('1.769.667'), 1_769_667);
    assert.equal(parseAmountToken('1,200,000'), 1_200_000);
  });
  it('hậu tố k / nghìn / tr / triệu', () => {
    assert.equal(parseAmountToken('45k'), 45_000);
    assert.equal(parseAmountToken('45K'), 45_000);
    assert.equal(parseAmountToken('1,5k'), 1500);
    assert.equal(parseAmountToken('2tr'), 2_000_000);
    assert.equal(parseAmountToken('1tr2'), 1_200_000);
    assert.equal(parseAmountToken('1tr25'), 1_250_000);
    assert.equal(parseAmountToken('1,5tr'), 1_500_000);
    assert.equal(parseAmountToken('2triệu'), 2_000_000);
  });
  it('hậu tố đ: đúng số đồng', () => {
    assert.equal(parseAmountToken('45000đ'), 45_000);
    assert.equal(parseAmountToken('500₫'), 500);
  });
  it('không phải số tiền', () => {
    for (const t of ['', 'abc', '0', '12.5', '1tr2k', '99999999999']) assert.equal(parseAmountToken(t), null, t);
  });
  it('luôn là số nguyên đồng', () => {
    for (const t of ['1,5k', '1,25k', '0,5tr', '1tr2']) assert.ok(Number.isInteger(parseAmountToken(t)), t);
  });
});

describe('nhập nhanh: cả dòng', () => {
  it('tên rồi số, hoặc số rồi tên', () => {
    assert.deepEqual(parseQuickLine('cà phê 45'), { title: 'cà phê', amount: 45_000 });
    assert.deepEqual(parseQuickLine('45k cà phê'), { title: 'cà phê', amount: 45_000 });
    assert.deepEqual(parseQuickLine('  Tiền phòng   1tr2 '), { title: 'Tiền phòng', amount: 1_200_000 });
  });
  it('lấy số cuối làm số tiền, số trong tên giữ nguyên', () => {
    assert.deepEqual(parseQuickLine('vé 2 người 300'), { title: 'vé 2 người', amount: 300_000 });
  });
  it('đơn vị tách rời: "45 k", "2 triệu"', () => {
    assert.deepEqual(parseQuickLine('taxi 85 k'), { title: 'taxi', amount: 85_000 });
    assert.deepEqual(parseQuickLine('thuê xe 2 triệu'), { title: 'thuê xe', amount: 2_000_000 });
  });
  it('chỉ có số: tên rỗng', () => {
    assert.deepEqual(parseQuickLine('120'), { title: '', amount: 120_000 });
  });
  it('không có số tiền => null', () => {
    assert.equal(parseQuickLine('cà phê'), null);
    assert.equal(parseQuickLine('   '), null);
  });
  it('so khớp tên mẫu không dấu, không phân biệt hoa thường', () => {
    assert.ok(sameTitle('Tiền phòng', 'tien phong'));
    assert.ok(sameTitle('Đi chợ', 'di cho '));
    assert.ok(!sameTitle('Tiền phòng', 'tiền xe'));
  });
});

describe('dung lượng', () => {
  it('định dạng B / KB / MB kiểu Việt', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(52_000), '51 KB');
    assert.equal(formatBytes(1), '1 B');
    assert.equal(formatBytes(9_800_000), '9,3 MB');
    assert.equal(formatBytes(250 * 1024 * 1024), '250 MB');
  });
});

describe('chuyến đã xong', () => {
  const at = (k: string) => new Date(`${k}T12:00:00`).getTime();
  it('tính từ ngày cuối (bắt đầu, kế hoạch, khoản chi cuối) cộng 3 ngày', () => {
    const t = { startDate: '2026-11-10', planDays: 0 };
    assert.equal(isTripFinished(t, null, '2026-11-13'), false);
    assert.equal(isTripFinished(t, null, '2026-11-14'), true);
    // khoản chi muộn hơn kéo dài chuyến
    assert.equal(isTripFinished(t, at('2026-11-12'), '2026-11-15'), false);
    assert.equal(isTripFinished(t, at('2026-11-12'), '2026-11-16'), true);
    // lịch trình 5 ngày: kết thúc 14/11
    const p = { startDate: '2026-11-10', planDays: 5 };
    assert.equal(isTripFinished(p, null, '2026-11-17'), false);
    assert.equal(isTripFinished(p, null, '2026-11-18'), true);
  });
});

describe('chuyến đang đi (phím tắt / widget)', () => {
  const trips = [
    { id: 3, startDate: '2026-12-01', planDays: 0 }, // chưa bắt đầu
    { id: 2, startDate: '2026-11-20', planDays: 0 }, // đang đi
    { id: 1, startDate: '2026-10-01', planDays: 0 }, // đã xong
  ];
  it('chỉ lấy chuyến đã bắt đầu và chưa xong, giữ thứ tự', () => {
    assert.deepEqual(ongoingTrips(trips, () => null, '2026-11-23').map((t) => t.id), [2]);
  });
  it('khoản chi gần đây giữ chuyến cũ còn "đang đi"', () => {
    const last = (id: number) => (id === 1 ? new Date('2026-11-22T12:00:00').getTime() : null);
    assert.deepEqual(ongoingTrips(trips, last, '2026-11-23').map((t) => t.id), [2, 1]);
  });
  it('không có chuyến nào đang đi', () => {
    assert.deepEqual(ongoingTrips(trips, () => null, '2027-03-01'), []);
  });
});

describe('lặp theo ngày', () => {
  it('giữ giờ:phút, mỗi ngày một mốc, mốc đầu là chính nó', () => {
    const at = new Date(2026, 10, 29, 14, 30).getTime(); // 29/11/2026 14:30, qua cuối tháng
    const out = repeatDaily(at, 4);
    assert.equal(out.length, 4);
    assert.equal(out[0], at);
    assert.deepEqual(out.map(dateKey), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    for (const t of out) {
      const d = new Date(t);
      assert.equal(d.getHours(), 14);
      assert.equal(d.getMinutes(), 30);
    }
  });
  it('count < 1 vẫn trả 1 mốc', () => {
    assert.equal(repeatDaily(Date.now(), 0).length, 1);
  });
});
