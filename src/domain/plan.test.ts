import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { buildPlanPdfHtml } from '../export/planPdf';
import { buildPlanSheets } from '../export/planXlsx';
import { addDaysKey } from './dates';
import {
  DEFAULT_SHARE_OPTIONS,
  buildPlanDoc,
  estimateLabel,
  filterPlanDoc,
  guessPlaceKind,
  mapsUrl,
  nextUp,
  normalizeLink,
  parsePlaceLines,
  placeStatus,
  planDayCount,
  planText,
  sortPlanItems,
  timeLabel,
  type PlaceLike,
  type PlanItemLike,
} from './plan';
import { buildReport } from './report';
import { computeSummary } from './settlement';

let seq = 0;
function item(p: Partial<PlanItemLike> & { day: number; title: string }): PlanItemLike {
  seq += 1;
  return {
    id: seq,
    startMin: null,
    endMin: null,
    slot: null,
    note: '',
    placeId: null,
    estAmount: null,
    estPerPerson: true,
    done: false,
    createdAt: seq,
    ...p,
  };
}

// Dựa trên file "Quy Nhơn 4_7.xlsx" của chủ app.
const PLACES: PlaceLike[] = [
  { id: 1, name: 'Gà chỉ bốn mùa', kind: 'food', address: 'QL1D Ghềnh Ráng', link: '', note: '', visited: false },
  { id: 2, name: 'The sound', kind: 'cafe', address: '', link: 'https://vt.tiktok.com/ZS6vpgNpt/', note: '', visited: false },
  { id: 3, name: 'Đồi cát Phương Mai', kind: 'sight', address: '', link: '', note: '', visited: false },
  { id: 4, name: 'Bánh mì 555', kind: 'food', address: '555 Trần Hưng Đạo', link: '', note: '', visited: true },
];
const ITEMS: PlanItemLike[] = [
  item({ day: 1, title: 'Lên đèo ăn gà chỉ', startMin: 12 * 60, endMin: 15 * 60, placeId: 1 }),
  item({ day: 1, title: 'Đi ăn sáng, về phòng nghỉ', startMin: 7 * 60, endMin: 12 * 60 }),
  item({ day: 1, title: 'Tham quan trung tâm khoa học', startMin: 15 * 60, endMin: 16 * 60 + 30, estAmount: 120_000 }),
  item({ day: 1, title: 'Đi cafe', startMin: 16 * 60 + 30, endMin: 19 * 60, placeId: 2, note: 'The sound / The heaven' }),
  item({ day: 2, title: 'Tour Kỳ Co – Eo Gió', startMin: 8 * 60, endMin: 14 * 60, estAmount: 400_000, note: 'Có tắm biển' }),
  item({ day: 3, title: 'Tắm biển', slot: 'afternoon' }),
  item({ day: 3, title: 'Lên xe về lại TP.HCM', startMin: 18 * 60 }),
  item({ day: 3, title: 'Mua đặc sản' }),
];

describe('kế hoạch: giờ và sắp xếp', () => {
  it('nhãn thời gian', () => {
    assert.equal(timeLabel({ startMin: 7 * 60, endMin: 12 * 60, slot: null }), '07:00 – 12:00');
    assert.equal(timeLabel({ startMin: 22 * 60, endMin: null, slot: null }), '22:00');
    assert.equal(timeLabel({ startMin: null, endMin: null, slot: 'afternoon' }), 'Chiều');
    assert.equal(timeLabel({ startMin: null, endMin: null, slot: null }), '');
  });

  it('sắp theo ngày rồi giờ; chỉ ghi buổi xếp theo mốc buổi; không giờ xuống cuối', () => {
    const titles = sortPlanItems(ITEMS).map((i) => i.title);
    assert.deepEqual(titles, [
      'Đi ăn sáng, về phòng nghỉ',
      'Lên đèo ăn gà chỉ',
      'Tham quan trung tâm khoa học',
      'Đi cafe',
      'Tour Kỳ Co – Eo Gió',
      'Tắm biển',
      'Lên xe về lại TP.HCM',
      'Mua đặc sản',
    ]);
  });

  it('số ngày ít nhất 1 và đủ chứa hoạt động', () => {
    assert.equal(planDayCount(0, []), 1);
    assert.equal(planDayCount(0, ITEMS), 3);
    assert.equal(planDayCount(5, ITEMS), 5);
    assert.equal(addDaysKey('2026-07-05', 2), '2026-07-07');
    assert.equal(addDaysKey('2026-12-31', 1), '2027-01-01');
  });
});

describe('kế hoạch: địa điểm', () => {
  it('trạng thái: đã ghé > đã xếp lịch > muốn đi', () => {
    assert.equal(placeStatus(PLACES[0], ITEMS), 'scheduled');
    assert.equal(placeStatus(PLACES[2], ITEMS), 'wish');
    assert.equal(placeStatus(PLACES[3], ITEMS), 'visited');
  });

  it('đoán nhóm theo tên', () => {
    assert.equal(guessPlaceKind('Coffee Pumbaa'), 'cafe');
    assert.equal(guessPlaceKind('Cà phê sách'), 'cafe');
    assert.equal(guessPlaceKind('Bún rạm Mỹ Hạnh'), 'food');
    assert.equal(guessPlaceKind('Nem chả Lợi'), 'food');
    assert.equal(guessPlaceKind('Đảo Cù Lao Xanh'), 'sight');
    assert.equal(guessPlaceKind('Tháp Bánh Ít'), 'sight');
    assert.equal(guessPlaceKind('Hồ Long Mỹ'), 'sight');
    assert.equal(guessPlaceKind('Abc', 'food'), 'food');
  });

  it('dán danh sách: tab từ Excel, gạch nối, link, bỏ trùng', () => {
    const rows = parsePlaceLines(
      [
        'Gỏi cá Mai Thanh Kiều\t\t69/1 Trần Hưng Đạo',
        '- Bánh xèo - 164 Bạch Đằng',
        'The sound https://vt.tiktok.com/ZS6vpgNpt/',
        '1. Đồi cát Phương Mai',
        '',
        'bánh xèo',
      ].join('\n'),
    );
    assert.deepEqual(rows, [
      { name: 'Gỏi cá Mai Thanh Kiều', kind: 'food', address: '69/1 Trần Hưng Đạo', link: '' },
      { name: 'Bánh xèo', kind: 'food', address: '164 Bạch Đằng', link: '' },
      { name: 'The sound', kind: 'other', address: '', link: 'https://vt.tiktok.com/ZS6vpgNpt/' },
      { name: 'Đồi cát Phương Mai', kind: 'sight', address: '', link: '' },
    ]);
    // tên có gạch dính chữ không bị tách
    assert.equal(parsePlaceLines('Tour Kỳ Co- Eo gió')[0].name, 'Tour Kỳ Co- Eo gió');
  });

  it('link bản đồ và link người dùng gõ', () => {
    assert.equal(mapsUrl({ name: 'Bánh mì 555', address: '555 Trần Hưng Đạo' }), 'https://www.google.com/maps/search/?api=1&query=B%C3%A1nh%20m%C3%AC%20555%2C%20555%20Tr%E1%BA%A7n%20H%C6%B0ng%20%C4%90%E1%BA%A1o');
    assert.equal(normalizeLink('vt.tiktok.com/abc'), 'https://vt.tiktok.com/abc');
    assert.equal(normalizeLink('https://x.y'), 'https://x.y');
    assert.equal(normalizeLink('quán gần chợ'), '');
  });
});

describe('kế hoạch: chi phí dự kiến chỉ để tham khảo', () => {
  it('nhãn dự kiến', () => {
    assert.equal(estimateLabel(120_000, true), '120.000 ₫/người');
    assert.equal(estimateLabel(3_600_000, false), '3.600.000 ₫ cả nhóm');
    assert.equal(estimateLabel(null, true), null);
    assert.equal(estimateLabel(0, true), null);
  });

  it('bản chia sẻ mặc định TẮT chi phí dự kiến ở mọi định dạng', () => {
    assert.equal(DEFAULT_SHARE_OPTIONS.estimates, false);
    const doc = buildPlanDoc({ tripName: 'Quy Nhơn', startDate: '2026-07-05', planDays: 0, items: ITEMS, places: PLACES });
    const shared = filterPlanDoc(doc, DEFAULT_SHARE_OPTIONS);
    assert.ok(shared.days.every((d) => d.items.every((i) => i.estimate === null)));
    const text = planText(shared);
    assert.ok(!text.includes('120.000'));
    assert.ok(!text.includes('Dự kiến'));
    const html = buildPlanPdfHtml(shared, {});
    assert.ok(!html.includes('120.000'));
    assert.ok(!html.includes('Dự kiến'));
    const sheets = buildPlanSheets(shared);
    const cells = JSON.stringify(sheets);
    assert.ok(!cells.includes('120.000'));
    assert.ok(!cells.includes('Dự kiến'));

    const withEst = filterPlanDoc(doc, { ...DEFAULT_SHARE_OPTIONS, estimates: true });
    assert.ok(planText(withEst).includes('Dự kiến 120.000 ₫/người'));
    assert.ok(planText(withEst).includes('chỉ để tham khảo'));
    assert.ok(buildPlanPdfHtml(withEst, {}).includes('120.000 ₫/người'));
    assert.ok(JSON.stringify(buildPlanSheets(withEst)).includes('Dự kiến'));
  });

  it('không có tổng chi phí dự kiến ở bất kỳ bản xuất nào', () => {
    const doc = filterPlanDoc(buildPlanDoc({ tripName: 'Quy Nhơn', startDate: '2026-07-05', planDays: 0, items: ITEMS, places: PLACES }), {
      ...DEFAULT_SHARE_OPTIONS,
      estimates: true,
    });
    assert.ok(!planText(doc).includes('520.000'));
    assert.ok(!buildPlanPdfHtml(doc, {}).includes('520.000'));
    assert.ok(!JSON.stringify(buildPlanSheets(doc)).includes('SUM('));
  });

  it('phần chia tiền không phụ thuộc kế hoạch (tách hẳn hai nguồn)', () => {
    const domainDir = __dirname;
    for (const f of ['settlement.ts', 'report.ts', 'rounding.ts', 'money.ts']) {
      const src = readFileSync(join(domainDir, f), 'utf8');
      assert.ok(!/from '\.\/plan'/.test(src), `${f} không được import plan`);
    }
    for (const f of ['../export/xlsx.ts', '../export/pdfHtml.ts', '../hooks/useTripData.ts']) {
      const src = readFileSync(join(domainDir, f), 'utf8');
      assert.ok(!/plan/i.test(src.replace(/planDays/g, '')), `${f} không được đọc dữ liệu kế hoạch`);
    }
    // Cùng dữ liệu tiền => cùng kết quả, dù có kế hoạch hay không.
    const members = [
      { id: 1, name: 'Tôi', isTreasurer: true },
      { id: 2, name: 'Hoàng', isTreasurer: false },
    ];
    const expenses = [{ id: 1, title: 'Vé Kỳ Co', amount: 800_000, paidBy: null, at: Date.UTC(2026, 6, 6, 3), sharerIds: [1, 2] }];
    const deposits = [{ id: 1, memberId: 2, amount: 500_000, note: '', at: Date.UTC(2026, 6, 5, 1) }];
    const summary = computeSummary(members, expenses, deposits);
    const before = buildReport({ tripName: 'Quy Nhơn', startDate: '2026-07-05', members, expenses, deposits, summary });
    buildPlanDoc({ tripName: 'Quy Nhơn', startDate: '2026-07-05', planDays: 0, items: ITEMS, places: PLACES });
    const after = buildReport({ tripName: 'Quy Nhơn', startDate: '2026-07-05', members, expenses, deposits, summary: computeSummary(members, expenses, deposits) });
    assert.deepEqual(after.summary, before.summary);
    assert.equal(byId(after, 2).balance, 100_000);
  });
});

function byId(rep: ReturnType<typeof buildReport>, id: number) {
  const r = rep.rows.find((x) => x.memberId === id);
  assert.ok(r);
  return r;
}

describe('kế hoạch: tài liệu chia sẻ', () => {
  const doc = buildPlanDoc({ tripName: 'Quy Nhơn 4/7', startDate: '2026-07-05', planDays: 0, items: ITEMS, places: PLACES });

  it('chia ngày, gắn địa điểm, tên file không dấu', () => {
    assert.equal(doc.days.length, 3);
    assert.equal(doc.days[0].label, 'Ngày 1 · Chủ nhật 05/07/2026');
    assert.equal(doc.days[0].items[1].place?.name, 'Gà chỉ bốn mùa');
    assert.equal(doc.rangeLabel, '05/07/2026 – 07/07/2026');
    assert.equal(doc.fileBase, 'Lich-trinh-Quy-Nhon-4-7');
    assert.deepEqual(doc.groups.map((g) => g.label), ['Ăn uống', 'Cafe', 'Tham quan']);
  });

  it('xuất một ngày và chỉ địa điểm chưa xếp lịch', () => {
    const one = filterPlanDoc(doc, { day: 2, estimates: false, places: 'unscheduled' });
    assert.equal(one.days.length, 1);
    assert.equal(one.days[0].day, 2);
    assert.equal(one.fileBase, 'Lich-trinh-Quy-Nhon-4-7-Ngay-2');
    assert.equal(one.rangeLabel, '06/07/2026');
    assert.deepEqual(one.groups.flatMap((g) => g.places.map((p) => p.name)), ['Đồi cát Phương Mai']);
    assert.equal(filterPlanDoc(doc, { day: null, estimates: false, places: 'none' }).groups.length, 0);
  });

  it('văn bản có đủ giờ, địa điểm, ghi chú', () => {
    const t = planText(filterPlanDoc(doc, DEFAULT_SHARE_OPTIONS));
    assert.ok(t.startsWith('🗺️ Lịch trình: Quy Nhơn 4/7'));
    assert.ok(t.includes('• 12:00 – 15:00  Lên đèo ăn gà chỉ'));
    assert.ok(t.includes('📍 Gà chỉ bốn mùa, QL1D Ghềnh Ráng'));
    assert.ok(t.includes('📝 Có tắm biển'));
    assert.ok(t.includes('• Chiều  Tắm biển'));
    assert.ok(t.includes('https://vt.tiktok.com/ZS6vpgNpt/'));
  });

  it('PDF thoát ký tự HTML', () => {
    const d = buildPlanDoc({ tripName: 'A <b> & B', startDate: '2026-07-05', planDays: 1, items: [], places: [] });
    const html = buildPlanPdfHtml(d, {});
    assert.ok(html.includes('A &lt;b&gt; &amp; B'));
    assert.ok(html.includes('Chưa có hoạt động'));
  });

  it('Excel: 2 sheet Lịch trình + Địa điểm', () => {
    const sheets = buildPlanSheets(filterPlanDoc(doc, DEFAULT_SHARE_OPTIONS));
    assert.deepEqual(sheets.map((s) => s.name), ['Lịch trình', 'Địa điểm']);
    assert.equal(buildPlanSheets(filterPlanDoc(doc, { day: null, estimates: false, places: 'none' })).length, 1);
  });
});

describe('kế hoạch: đang trong chuyến', () => {
  const at = (day: number, h: number, m = 0) => new Date(2026, 6, 4 + day, h, m).getTime();

  it('chưa tới hoặc đã qua chuyến thì không hiện', () => {
    assert.equal(nextUp(ITEMS, '2026-07-05', 0, at(0, 10)), null);
    assert.equal(nextUp(ITEMS, '2026-07-05', 0, at(4, 10)), null);
  });

  it('đang diễn ra / sắp tới / ngày mai', () => {
    assert.deepEqual(pick(nextUp(ITEMS, '2026-07-05', 0, at(1, 13))), ['now', 'Lên đèo ăn gà chỉ']);
    assert.deepEqual(pick(nextUp(ITEMS, '2026-07-05', 0, at(1, 6))), ['next', 'Đi ăn sáng, về phòng nghỉ']);
    assert.deepEqual(pick(nextUp(ITEMS, '2026-07-05', 0, at(1, 20))), ['tomorrow', 'Tour Kỳ Co – Eo Gió']);
    assert.deepEqual(pick(nextUp(ITEMS, '2026-07-05', 0, at(3, 19))), ['next', 'Mua đặc sản']);
  });

  it('bỏ qua hoạt động đã xong', () => {
    const items = ITEMS.map((i) => (i.title === 'Lên đèo ăn gà chỉ' ? { ...i, done: true } : i));
    assert.deepEqual(pick(nextUp(items, '2026-07-05', 0, at(1, 13))), ['next', 'Tham quan trung tâm khoa học']);
  });
});

function pick(n: ReturnType<typeof nextUp>) {
  return n ? [n.when, n.item.title] : null;
}

describe('ô nhập trong tờ trượt', () => {
  /** Lấy từng thẻ <Field …/> / <TextInput …/> (tự đóng) trong file. */
  function inputTags(src: string): string[] {
    const out: string[] = [];
    const re = /<(Field|TextInput)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const end = src.indexOf('/>', m.index);
      out.push(src.slice(m.index, end < 0 ? undefined : end));
    }
    return out;
  }

  it('không truyền value (tránh ghi đè chữ khi đang gõ tiếng Việt)', () => {
    const dir = join(__dirname, '../features');
    const files = ['plan/PlanItemSheet.tsx', 'plan/PlaceSheet.tsx', 'plan/PastePlacesSheet.tsx', 'trip/PromptSheet.tsx', 'trip/DepositSheet.tsx'];
    let n = 0;
    for (const f of files) {
      for (const tag of inputTags(readFileSync(join(dir, f), 'utf8'))) {
        n++;
        assert.ok(!/\svalue=\{/.test(tag), `${f}: ${tag.slice(0, 80)}`);
      }
    }
    assert.ok(n >= 9, `chỉ tìm thấy ${n} ô nhập`);
  });
});
