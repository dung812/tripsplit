/**
 * Mô hình báo cáo dùng CHUNG cho 4 định dạng xuất (ảnh, PDF, Excel, văn bản)
 * => mọi định dạng luôn khớp số với màn hình Tổng kết.
 */

import { BRAND_TEXT } from '../export/brand';
import { dateKey, formatDate, formatKey, formatTime, tripDayNumber, weekdayOf } from './dates';
import { describeSharers } from './labels';
import { formatVND, groupDigits } from './money';
import type { MemberResult, TripSummary } from './settlement';

export interface ReportMember {
  id: number;
  name: string;
  isTreasurer: boolean;
}

export interface ReportExpense {
  id: number;
  title: string;
  amount: number;
  paidBy: number | null;
  at: number;
  sharerIds: number[];
}

export interface ReportDeposit {
  memberId: number;
  amount: number;
  note: string;
  at: number;
}

export interface ReportInput {
  tripName: string;
  startDate: string;
  members: ReportMember[];
  expenses: ReportExpense[];
  deposits: ReportDeposit[];
  summary: TripSummary;
}

export interface ReportItem {
  expenseId: number;
  at: number;
  time: string;
  title: string;
  amount: number;
  sharersLabel: string;
  payerLabel: string;
  /** Tên người ứng trước, rỗng nếu trả từ quỹ. */
  payerName: string;
  sharerCount: number;
}

export interface ReportDay {
  key: string;
  dayNo: number;
  label: string;
  total: number;
  items: ReportItem[];
}

export interface PersonLine {
  title: string;
  date: string;
  amount: number;
  sharerCount: number;
  /** amount / sharerCount, làm tròn tới đồng để HIỂN THỊ. */
  part: number;
}

export interface PersonDetail {
  memberId: number;
  name: string;
  isTreasurer: boolean;
  lines: PersonLine[];
  /** Tổng các phần chia (tính tới đồng gần nhất). */
  exactTotal: number;
  /** Phần chi dùng để quyết toán. Bạn bè = exactTotal; người cầm quỹ có thể +/- vài đồng lẻ. */
  share: number;
}

export type ResultKind = 'refund' | 'collect' | 'even' | 'holder-keep' | 'holder-topup';

export interface ReportRow extends MemberResult {
  exactBalance?: number;
  exactAmount?: number;
  kind: ResultKind;
  /** "hoàn lại", "đóng thêm", "đã đều", "còn giữ", "bù thêm" */
  caption: string;
  /** % cọc đã dùng (bạn bè), 0..100+ */
  usedPct: number;
}

export interface Report {
  rounding?: { step: number; difference: number; exactHolderNet: number };
  tripName: string;
  startLabel: string;
  memberCount: number;
  holderName: string;
  rows: ReportRow[];
  days: ReportDay[];
  deposits: { date: string; name: string; amount: number; note: string }[];
  people: PersonDetail[];
  summary: TripSummary;
  /** expenseId -> danh sách người chia */
  sharerMap: Map<number, number[]>;
  /** Tên file gợi ý, không dấu: "Tong-ket-Da-Lat-3N2D" */
  fileBase: string;
}

export function resultKind(r: MemberResult): ResultKind {
  if (r.isTreasurer) return r.balance < 0 ? 'holder-topup' : 'holder-keep';
  return r.action === 'refund' ? 'refund' : r.action === 'collect' ? 'collect' : 'even';
}

export const RESULT_CAPTION: Record<ResultKind, string> = {
  refund: 'hoàn lại',
  collect: 'đóng thêm',
  even: 'đã đều',
  'holder-keep': 'còn giữ',
  'holder-topup': 'bù thêm',
};

export function slugify(s: string): string {
  const base = s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'chuyen-di';
}

function capFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function buildReport(input: ReportInput): Report {
  const { members, expenses, deposits, summary } = input;
  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const holder = members.find((m) => m.isTreasurer);

  const rows: ReportRow[] = summary.members.map((r) => {
    const kind = resultKind(r);
    return {
      ...r,
      kind,
      caption: RESULT_CAPTION[kind],
      usedPct: r.contributed > 0 ? Math.round((r.share / r.contributed) * 100) : 0,
    };
  });

  // Theo ngày, cũ trước (dễ đọc khi in).
  const sorted = [...expenses].sort((a, b) => a.at - b.at || a.id - b.id);
  const dayMap = new Map<string, ReportDay>();
  const days: ReportDay[] = [];
  for (const e of sorted) {
    const key = dateKey(e.at);
    let d = dayMap.get(key);
    if (!d) {
      const dayNo = tripDayNumber(input.startDate, e.at);
      const prefix = dayNo >= 1 ? `Ngày ${dayNo} · ` : '';
      d = { key, dayNo, label: `${prefix}${capFirst(weekdayOf(e.at))} ${formatDate(e.at)}`, total: 0, items: [] };
      dayMap.set(key, d);
      days.push(d);
    }
    const payerName = e.paidBy !== null && nameOf.get(e.paidBy) && e.paidBy !== holder?.id ? nameOf.get(e.paidBy)! : '';
    d.total += e.amount;
    d.items.push({
      expenseId: e.id,
      at: e.at,
      time: formatTime(e.at),
      title: e.title.trim() || 'Khoản chi',
      amount: e.amount,
      sharersLabel: describeSharers(members, e.sharerIds),
      payerLabel: payerName ? `${payerName} ứng` : 'Quỹ',
      payerName,
      sharerCount: e.sharerIds.filter((id) => nameOf.has(id)).length,
    });
  }

  const people: PersonDetail[] = members.map((m) => {
    const lines: PersonLine[] = [];
    let exact = 0;
    for (const day of days) {
      for (const it of day.items) {
        const e = sorted.find((x) => x.id === it.expenseId)!;
        if (!e.sharerIds.includes(m.id) || it.sharerCount === 0) continue;
        const part = it.amount / it.sharerCount;
        exact += part;
        lines.push({
          title: it.title,
          date: formatDate(it.at),
          amount: it.amount,
          sharerCount: it.sharerCount,
          part: Math.round(part),
        });
      }
    }
    const r = summary.members.find((x) => x.memberId === m.id);
    return {
      memberId: m.id,
      name: m.name,
      isTreasurer: m.isTreasurer,
      lines,
      exactTotal: Math.round(exact),
      share: r?.share ?? 0,
    };
  });

  return {
    tripName: input.tripName,
    startLabel: formatKey(input.startDate),
    memberCount: members.length,
    holderName: holder?.name ?? '',
    rows,
    days,
    deposits: [...deposits]
      .sort((a, b) => a.at - b.at)
      .map((d) => ({ date: formatDate(d.at), name: nameOf.get(d.memberId) ?? '?', amount: d.amount, note: d.note })),
    people,
    summary,
    sharerMap: new Map(expenses.map((e) => [e.id, e.sharerIds])),
    fileBase: `Tong-ket-${slugify(input.tripName)}`,
  };
}

export interface TextOptions {
  expenses?: boolean;
  people?: boolean;
}

/** Văn bản tổng kết để dán vào Zalo / Messenger. */
export function reportText(rep: Report, opts: TextOptions = {}): string {
  const s = rep.summary;
  const L: string[] = [];
  L.push(`TỔNG KẾT CHUYẾN: ${rep.tripName}`);
  L.push(`Bắt đầu: ${rep.startLabel} · Tổng chi: ${formatVND(s.totalExpense)}`);
  L.push('');
  for (const r of rep.rows) {
    if (r.isTreasurer) continue;
    const head = `${r.name}: đóng ${groupDigits(r.contributed)}, chi ${groupDigits(r.share)}`;
    const exact = rep.rounding ? ` (chính xác ${groupDigits(r.exactAmount ?? 0)})` : '';
    if (r.kind === 'refund') L.push(`${head} → HOÀN ${formatVND(r.amount)}${exact}`);
    else if (r.kind === 'collect') L.push(`${head} → ĐÓNG THÊM ${formatVND(r.amount)}${exact}`);
    else L.push(`${head} → ĐÃ ĐỀU${exact}`);
  }
  if (rep.rounding) {
    L.push(`Đã làm tròn tới ${formatVND(rep.rounding.step)}. Chênh lệch do làm tròn (người cầm quỹ): ${rep.rounding.difference >= 0 ? '+' : '−'}${formatVND(Math.abs(rep.rounding.difference))}.`);
    L.push('Kết quả mỗi bạn làm tròn gần nhất; đúng nửa bước nghiêng về phía bạn bè. Phần chi giữ nguyên.');
  }

  if (opts.expenses && rep.days.length > 0) {
    L.push('');
    L.push('— KHOẢN CHI —');
    for (const d of rep.days) {
      L.push(`${d.label}: ${formatVND(d.total)}`);
      for (const it of d.items) {
        const payer = it.payerName ? `, ${it.payerName} ứng` : '';
        L.push(`  ${it.time} ${it.title}: ${groupDigits(it.amount)} (${it.sharersLabel}${payer})`);
      }
    }
  }

  if (opts.people) {
    L.push('');
    L.push('— TỪNG NGƯỜI —');
    for (const p of rep.people) {
      if (p.isTreasurer) continue;
      L.push(`${p.name}:`);
      for (const ln of p.lines) {
        L.push(`  ${ln.title} ${groupDigits(ln.amount)} ÷ ${ln.sharerCount} = ${groupDigits(ln.part)}`);
      }
      L.push(`  Cộng ${groupDigits(p.share)}`);
    }
  }
  L.push('', BRAND_TEXT);
  return L.join('\n');
}
