/**
 * Nhập nhanh một dòng: "cà phê 45", "45k cà phê", "tiền phòng 1tr2", "taxi 85.000".
 * Thuần logic (không phụ thuộc UI/DB) để test được.
 *
 * Quy ước số tiền (khớp ô nhập tiền của app):
 *  - Số trơn < 1.000  -> tính theo nghìn:  45  => 45.000 ₫
 *  - Số trơn >= 1.000 -> tính theo đồng:   45000 => 45.000 ₫
 *  - Có dấu chấm/phẩy ngăn nghìn: 45.000, 1.769.667 -> đồng
 *  - Hậu tố: k / nghìn / ngàn (x1.000), tr / triệu / m (x1.000.000; "1tr2" = 1.200.000, "1,5tr" = 1.500.000),
 *    đ / ₫ / vnd (đúng số đồng)
 *  - Lấy số cuối cùng trong dòng làm số tiền; phần còn lại là tên khoản chi.
 */

import { stripAccents } from './category';
import { MAX_DIGITS } from './money';

export interface QuickParse {
  title: string;
  amount: number;
}

const MAX_AMOUNT = 10 ** MAX_DIGITS - 1;

const UNIT_K = ['k', 'nghìn', 'nghin', 'ngàn', 'ngan'];
const UNIT_M = ['tr', 'triệu', 'trieu', 'm'];
const UNIT_D = ['đ', '₫', 'd', 'vnd', 'vnđ'];

const alt = (list: string[]) => list.join('|');
const RE_M_FRAC = new RegExp(`^(\\d+)(?:${alt(UNIT_M)})(\\d{1,3})$`); // 1tr2, 1tr25
const RE_M = new RegExp(`^(\\d+(?:[.,]\\d+)?)(?:${alt(UNIT_M)})$`); // 2tr, 1,5tr
const RE_K = new RegExp(`^(\\d+(?:[.,]\\d+)?)(?:${alt(UNIT_K)})$`); // 45k, 1,5k
const RE_D = new RegExp(`^(\\d+(?:[.,]\\d{3})*)(?:${alt(UNIT_D)})$`); // 45000đ
const RE_GROUPED = /^\d{1,3}(?:[.,]\d{3})+$/; // 45.000
const RE_PLAIN = /^\d+$/;

const isUnit = (t: string) => [...UNIT_K, ...UNIT_M].includes(t);

function dec(s: string): number {
  return Number(s.replace(',', '.'));
}

/** Một "từ" -> số đồng, hoặc null nếu không phải số tiền. */
export function parseAmountToken(raw: string): number | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  let v: number | null = null;
  let m: RegExpMatchArray | null;
  if ((m = t.match(RE_M_FRAC))) {
    v = Number(m[1]) * 1_000_000 + Number(m[2].padEnd(3, '0')) * 1000;
  } else if ((m = t.match(RE_M))) {
    v = Math.round(dec(m[1]) * 1_000_000);
  } else if ((m = t.match(RE_K))) {
    v = Math.round(dec(m[1]) * 1000);
  } else if ((m = t.match(RE_D))) {
    v = Number(m[1].replace(/[.,]/g, ''));
  } else if (RE_GROUPED.test(t)) {
    v = Number(t.replace(/[.,]/g, ''));
  } else if (RE_PLAIN.test(t)) {
    const n = Number(t);
    v = n < 1000 ? n * 1000 : n;
  }
  if (v === null || !Number.isFinite(v) || v <= 0 || v > MAX_AMOUNT) return null;
  return v;
}

/** Tách dòng nhập nhanh thành tên + số tiền. Trả null nếu không có số tiền hợp lệ. */
export function parseQuickLine(text: string): QuickParse | null {
  const raw = text.trim().split(/\s+/).filter(Boolean);
  // Gộp "45 k", "2 triệu" thành một từ.
  const tokens: string[] = [];
  for (const tk of raw) {
    const prev = tokens[tokens.length - 1];
    if (prev !== undefined && /^\d+(?:[.,]\d+)?$/.test(prev) && isUnit(tk.toLowerCase())) tokens[tokens.length - 1] = prev + tk;
    else tokens.push(tk);
  }
  for (let i = tokens.length - 1; i >= 0; i--) {
    const amount = parseAmountToken(tokens[i]);
    if (amount !== null) {
      const title = tokens.filter((_, j) => j !== i).join(' ').trim();
      return { title, amount };
    }
  }
  return null;
}

/** So khớp tên mẫu không phân biệt hoa thường / dấu. */
export function sameTitle(a: string, b: string): boolean {
  return stripAccents(a).trim() === stripAccents(b).trim();
}
