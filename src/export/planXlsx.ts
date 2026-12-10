/**
 * Excel lịch trình để chia sẻ: sheet "Lịch trình" + "Địa điểm" (giống file nhóm hay tự làm).
 * Không có công thức / dòng tổng: chi phí dự kiến (nếu bật) chỉ là chữ tham khảo.
 */

import { PLACE_STATUS_LABEL, type PlanDoc } from '../domain/plan';
import { BRAND_SHEET } from './brand';
import { buildWorkbook, type Cell, type Sheet } from './xlsx';

const head = (labels: string[]): Cell[] => labels.map((v) => ({ v, s: 'head' }));
const txt = (v: string): Cell => ({ v, s: 'text' });

export function buildPlanSheets(doc: PlanDoc): Sheet[] {
  const est = doc.withEstimates;
  const plan: Sheet = {
    name: 'Lịch trình',
    widths: est ? [26, 15, 34, 26, 34, 20, 9] : [26, 15, 34, 26, 34, 9],
    freeze: 3,
    rows: [
      [{ v: `Lịch trình: ${doc.tripName}`, s: 'title' }],
      [{ v: doc.rangeLabel, s: 'sub' }],
      head(['Ngày', 'Thời gian', 'Hoạt động', 'Địa điểm', 'Ghi chú', ...(est ? ['Dự kiến (tham khảo)'] : []), 'Xong']),
    ],
  };
  for (const d of doc.days) {
    if (d.items.length === 0) {
      plan.rows.push([{ v: d.label, s: 'bold' }, txt(''), { v: '(chưa có hoạt động)', s: 'text' }, txt(''), txt(''), ...(est ? [txt('')] : []), txt('')]);
      continue;
    }
    d.items.forEach((it, i) => {
      const place = it.place ? [it.place.name, it.place.address].filter(Boolean).join(', ') : '';
      plan.rows.push([
        i === 0 ? { v: d.label, s: 'bold' } : txt(''),
        txt(it.time),
        txt(it.title),
        txt(place),
        txt(it.note),
        ...(est ? [txt(it.estimate ?? '')] : []),
        txt(it.done ? '✓' : ''),
      ]);
    });
  }
  if (est) {
    plan.rows.push([]);
    plan.rows.push([{ v: 'Chi phí dự kiến chỉ để tham khảo, số thực tế tính riêng khi chia tiền.', s: 'note' }]);
  }

  plan.rows.push([]);
  plan.rows.push([{ v: BRAND_SHEET, s: 'note' }]);

  const sheets = [plan];
  if (doc.groups.length > 0) {
    const places: Sheet = {
      name: 'Địa điểm',
      widths: [12, 30, 32, 40, 28, 14],
      freeze: 1,
      rows: [head(['Nhóm', 'Tên', 'Địa chỉ', 'Link', 'Ghi chú', 'Trạng thái'])],
    };
    for (const g of doc.groups) {
      g.places.forEach((p, i) => {
        places.rows.push([
          i === 0 ? { v: g.label, s: 'bold' } : txt(''),
          txt(p.name),
          txt(p.address),
          txt(p.link),
          txt(p.note),
          txt(PLACE_STATUS_LABEL[p.status]),
        ]);
      });
    }
    sheets.push(places);
  }
  return sheets;
}

export function buildPlanXlsx(doc: PlanDoc): Uint8Array {
  return buildWorkbook(buildPlanSheets(doc));
}
