/**
 * Kế hoạch chuyến đi: lịch trình theo ngày + kho địa điểm.
 *
 * NGUYÊN TẮC: phần này tách hẳn khỏi phần tiền.
 * - Chi phí dự kiến chỉ là con số tham khảo để hiển thị; không hàm nào ở đây cộng dồn nó,
 *   và settlement / report (chia tiền) không đọc gì từ module này.
 * - Bản xuất để chia sẻ mặc định TẮT chi phí dự kiến (lọc ở `filterPlanDoc`).
 */

import { BRAND_TEXT } from '../export/brand';
import { stripAccents, categoryOf } from './category';
import { addDaysKey, dateKey, diffDays, formatKey, keyToNoonMs, weekdayOf } from './dates';
import { formatVND } from './money';
import { slugify } from './report';

export type PlaceKind = 'food' | 'cafe' | 'sight' | 'other';
export type PlanSlot = 'morning' | 'noon' | 'afternoon' | 'evening';
export type PlaceStatus = 'wish' | 'scheduled' | 'visited';

export const SLOT_INFO: Record<PlanSlot, { label: string; sortMin: number }> = {
  morning: { label: 'Sáng', sortMin: 6 * 60 },
  noon: { label: 'Trưa', sortMin: 11 * 60 },
  afternoon: { label: 'Chiều', sortMin: 14 * 60 },
  evening: { label: 'Tối', sortMin: 18 * 60 },
};
export const SLOT_ORDER: PlanSlot[] = ['morning', 'noon', 'afternoon', 'evening'];

export const PLACE_KIND_INFO: Record<PlaceKind, { label: string }> = {
  food: { label: 'Ăn uống' },
  cafe: { label: 'Cafe' },
  sight: { label: 'Tham quan' },
  other: { label: 'Khác' },
};
export const PLACE_KIND_ORDER: PlaceKind[] = ['food', 'cafe', 'sight', 'other'];

export const PLACE_STATUS_LABEL: Record<PlaceStatus, string> = {
  wish: 'Muốn đi',
  scheduled: 'Đã xếp lịch',
  visited: 'Đã ghé',
};

/** Dạng tối thiểu của dữ liệu (khớp với kiểu trong db/types). */
export interface PlanItemLike {
  id: number;
  day: number;
  startMin: number | null;
  endMin: number | null;
  slot: PlanSlot | null;
  title: string;
  note: string;
  placeId: number | null;
  estAmount: number | null;
  estPerPerson: boolean;
  done: boolean;
  createdAt: number;
}

export interface PlaceLike {
  id: number;
  name: string;
  kind: PlaceKind;
  address: string;
  link: string;
  note: string;
  visited: boolean;
  createdAt?: number;
}

/* ------------------------------ giờ & ngày ------------------------------ */

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

/** 450 -> '07:30' */
export function fmtMin(m: number): string {
  const v = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(v / 60))}:${pad2(v % 60)}`;
}

/** Nhãn thời gian của hoạt động: '07:00 – 12:00', '07:00', 'Sáng' hoặc ''. */
export function timeLabel(it: Pick<PlanItemLike, 'startMin' | 'endMin' | 'slot'>): string {
  if (it.startMin !== null) {
    return it.endMin !== null && it.endMin !== it.startMin ? `${fmtMin(it.startMin)} – ${fmtMin(it.endMin)}` : fmtMin(it.startMin);
  }
  return it.slot ? SLOT_INFO[it.slot].label : '';
}

/** Khóa sắp xếp trong ngày: giờ cụ thể, hoặc mốc của buổi; không giờ thì xuống cuối. */
export function sortMinute(it: Pick<PlanItemLike, 'startMin' | 'slot'>): number {
  if (it.startMin !== null) return it.startMin;
  if (it.slot) return SLOT_INFO[it.slot].sortMin;
  return 24 * 60;
}

export function sortPlanItems<T extends PlanItemLike>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) =>
      a.day - b.day ||
      sortMinute(a) - sortMinute(b) ||
      // cùng mốc: hoạt động có giờ cụ thể trước hoạt động chỉ ghi buổi
      (a.startMin === null ? 1 : 0) - (b.startMin === null ? 1 : 0) ||
      a.createdAt - b.createdAt ||
      a.id - b.id,
  );
}

/** Số ngày của lịch trình: ít nhất 1, đủ chứa mọi hoạt động. */
export function planDayCount(planDays: number, items: readonly Pick<PlanItemLike, 'day'>[]): number {
  return Math.max(1, planDays, ...items.map((i) => i.day));
}

/** 'Thứ Bảy 05/07' */
export function dayShortLabel(startDate: string, day: number): string {
  const key = addDaysKey(startDate, day - 1);
  return `${weekdayOf(keyToNoonMs(key))} ${formatKey(key).slice(0, 5)}`;
}

/* ------------------------------ tiền dự kiến ------------------------------ */

/** Chỉ để hiển thị: '120.000 ₫/người' hoặc '3.600.000 ₫ cả nhóm'. */
export function estimateLabel(amount: number | null, perPerson: boolean): string | null {
  if (amount === null || amount <= 0) return null;
  return perPerson ? `${formatVND(amount)}/người` : `${formatVND(amount)} cả nhóm`;
}

/* ------------------------------ địa điểm ------------------------------ */

export function placeStatus(p: Pick<PlaceLike, 'id' | 'visited'>, items: readonly Pick<PlanItemLike, 'placeId'>[]): PlaceStatus {
  if (p.visited) return 'visited';
  return items.some((i) => i.placeId === p.id) ? 'scheduled' : 'wish';
}

const CAFE_KEYS = ['cafe', 'caffe', 'caffee', 'ca phe', 'coffee', 'cf ', 'tra sua', 'tra chanh', 'bar ', 'surfbar', 'pub ', 'tiem banh'];
/** Từ chỉ loại cảnh quan, thường đứng ĐẦU tên ("Tháp Bánh Ít", "Đồi cát…", "Hồ Long Mỹ"). */
const SIGHT_HEAD = [
  'dao ', 'cu lao', 'thap ', 'doi ', 'ghenh', 'bai ', 'ho ', 'khu du lich', 'cua bien', 'chua ', 'nui ', 'thac ',
  'cong vien', 'lang ', 'cau ', 'bao tang', 'eo gio', 'ky co', 'mui ', 'den ', 'dinh ', 'pho co', 'cho dem', 'dong ', 'suoi ',
];
/** Món ăn hay gặp trong tên quán mà bộ nhận loại khoản chi chưa có. */
const FOOD_KEYS = ['nem ', 'goi ', 'cha ', 'ca ', 'che ', 'kem ', 'vit ', 'chim ', 'muc ', 'tom ', 'cua ', 'ghe ', 'so ', 'am thuc', 'food'];
const SIGHT_ANY =['cu lao', 'ghenh', 'khu du lich', 'cua bien', 'bai bien', 'eo gio', 'ky co', 'check in', 'ngam canh'];

function norm(text: string) {
  return ` ${stripAccents(text).replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

function hasKey(text: string, keys: string[]): boolean {
  const t = norm(text);
  return keys.some((k) => t.includes(` ${k}`));
}

function startsWithKey(text: string, keys: string[]): boolean {
  const t = norm(text);
  return keys.some((k) => t.startsWith(` ${k}`));
}

/** Đoán nhóm địa điểm từ tên (không dấu, theo từ khóa). */
export function guessPlaceKind(name: string, fallback: PlaceKind = 'other'): PlaceKind {
  if (!name.trim()) return fallback;
  if (hasKey(name, CAFE_KEYS)) return 'cafe';
  if (startsWithKey(name, SIGHT_HEAD)) return 'sight';
  const cat = categoryOf(name);
  if (cat === 'drink') return 'cafe';
  if (cat === 'food' || hasKey(name, FOOD_KEYS)) return 'food';
  if (hasKey(name, SIGHT_ANY) || cat === 'ticket') return 'sight';
  return fallback;
}

const URL_RE = /(https?:\/\/[^\s]+)/i;

/**
 * Tách danh sách dán vào (mỗi dòng một địa điểm). Hỗ trợ:
 *  - "Tên<TAB>…<TAB>Địa chỉ" (chép từ Excel/Google Sheets),
 *  - "Tên - Địa chỉ", "Tên | Địa chỉ",
 *  - link http(s) ở bất kỳ đâu trong dòng.
 */
export function parsePlaceLines(text: string, fallback: PlaceKind = 'other'): { name: string; kind: PlaceKind; address: string; link: string }[] {
  const out: { name: string; kind: PlaceKind; address: string; link: string }[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    let link = '';
    const m = line.match(URL_RE);
    if (m) {
      link = m[1];
      line = line.replace(m[1], ' ');
    }
    line = line.replace(/^(?:[-•*·]+|\d+[.)])\s*/, '');
    let parts: string[];
    if (line.includes('\t')) parts = line.split('\t');
    else if (/\s[-–|]\s/.test(line)) parts = line.split(/\s[-–|]\s/);
    else parts = [line];
    parts = parts.map((p) => p.trim().replace(/^[,;:]+|[,;:]+$/g, '').trim()).filter(Boolean);
    const name = parts[0] ?? '';
    if (!name) continue;
    const key = stripAccents(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, kind: guessPlaceKind(name, fallback), address: parts.slice(1).join(', '), link });
  }
  return out;
}

/** Link mở Google Maps tìm theo tên + địa chỉ. */
export function mapsUrl(p: Pick<PlaceLike, 'name' | 'address'>): string {
  const q = [p.name.trim(), p.address.trim()].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Thêm https:// nếu người dùng gõ thiếu. Trả '' nếu không giống link. */
export function normalizeLink(s: string): string {
  const t = s.trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return `https://${t}`;
  return '';
}

/* --------------------------- tài liệu để xuất --------------------------- */

export interface PlanDocItem {
  id: number;
  time: string;
  title: string;
  note: string;
  place: { name: string; address: string; link: string } | null;
  /** null khi không có hoặc bản xuất đã tắt chi phí dự kiến. */
  estimate: string | null;
  done: boolean;
}

export interface PlanDocDay {
  day: number;
  dateKey: string;
  /** 'Ngày 1 · Thứ Bảy 05/07/2026' */
  label: string;
  items: PlanDocItem[];
}

export interface PlanDocPlace {
  id: number;
  name: string;
  address: string;
  link: string;
  note: string;
  status: PlaceStatus;
}

export interface PlanDocGroup {
  kind: PlaceKind;
  label: string;
  places: PlanDocPlace[];
}

export interface PlanDoc {
  tripName: string;
  /** '05/07/2026 – 07/07/2026' */
  rangeLabel: string;
  days: PlanDocDay[];
  groups: PlanDocGroup[];
  fileBase: string;
  /** Bản này có hiện chi phí dự kiến không. */
  withEstimates: boolean;
}

export interface PlanInput {
  tripName: string;
  startDate: string;
  planDays: number;
  items: readonly PlanItemLike[];
  places: readonly PlaceLike[];
}

export function buildPlanDoc(input: PlanInput): PlanDoc {
  const count = planDayCount(input.planDays, input.items);
  const placeById = new Map(input.places.map((p) => [p.id, p]));
  const sorted = sortPlanItems(input.items);
  const days: PlanDocDay[] = [];
  for (let d = 1; d <= count; d++) {
    const key = addDaysKey(input.startDate, d - 1);
    days.push({
      day: d,
      dateKey: key,
      label: `Ngày ${d} · ${weekdayOf(keyToNoonMs(key))} ${formatKey(key)}`,
      items: sorted
        .filter((i) => i.day === d)
        .map((i) => {
          const p = i.placeId !== null ? placeById.get(i.placeId) : undefined;
          return {
            id: i.id,
            time: timeLabel(i),
            title: i.title,
            note: i.note,
            place: p ? { name: p.name, address: p.address, link: p.link } : null,
            estimate: estimateLabel(i.estAmount, i.estPerPerson),
            done: i.done,
          };
        }),
    });
  }
  const groups: PlanDocGroup[] = PLACE_KIND_ORDER.map((kind) => ({
    kind,
    label: PLACE_KIND_INFO[kind].label,
    places: input.places
      .filter((p) => p.kind === kind)
      .map((p) => ({ id: p.id, name: p.name, address: p.address, link: p.link, note: p.note, status: placeStatus(p, input.items) })),
  })).filter((g) => g.places.length > 0);
  const lastKey = addDaysKey(input.startDate, count - 1);
  return {
    tripName: input.tripName,
    rangeLabel: count > 1 ? `${formatKey(input.startDate)} – ${formatKey(lastKey)}` : formatKey(input.startDate),
    days,
    groups,
    fileBase: `Lich-trinh-${slugify(input.tripName)}`,
    withEstimates: true,
  };
}

export type PlacesScope = 'all' | 'unscheduled' | 'none';

export interface PlanShareOptions {
  /** null = cả chuyến */
  day: number | null;
  /** Mặc định TẮT khi chia sẻ. */
  estimates: boolean;
  places: PlacesScope;
}

export const DEFAULT_SHARE_OPTIONS: PlanShareOptions = { day: null, estimates: false, places: 'all' };

/** Áp tùy chọn chia sẻ. Mọi định dạng xuất đều đi qua đây nên tắt chi phí là tắt ở mọi nơi. */
export function filterPlanDoc(doc: PlanDoc, opts: PlanShareOptions): PlanDoc {
  const days = (opts.day === null ? doc.days : doc.days.filter((d) => d.day === opts.day)).map((d) => ({
    ...d,
    items: d.items.map((it) => ({ ...it, estimate: opts.estimates ? it.estimate : null })),
  }));
  const groups =
    opts.places === 'none'
      ? []
      : doc.groups
          .map((g) => ({ ...g, places: opts.places === 'unscheduled' ? g.places.filter((p) => p.status === 'wish') : g.places }))
          .filter((g) => g.places.length > 0);
  const one = opts.day !== null ? days[0] : undefined;
  return {
    ...doc,
    days,
    groups,
    rangeLabel: one ? formatKey(one.dateKey) : doc.rangeLabel,
    fileBase: one ? `${doc.fileBase}-Ngay-${one.day}` : doc.fileBase,
    withEstimates: opts.estimates,
  };
}

/** Bản văn bản để dán vào tin nhắn nhóm. */
export function planText(doc: PlanDoc): string {
  const out: string[] = [`🗺️ Lịch trình: ${doc.tripName}`, `📅 ${doc.rangeLabel}`];
  for (const d of doc.days) {
    out.push('', `— ${d.label} —`);
    if (d.items.length === 0) out.push('(chưa có hoạt động)');
    for (const it of d.items) {
      out.push(`• ${it.time ? `${it.time}  ` : ''}${it.title}`);
      if (it.place) out.push(`   📍 ${it.place.name}${it.place.address ? `, ${it.place.address}` : ''}`);
      if (it.note) out.push(`   📝 ${it.note}`);
      if (it.estimate) out.push(`   💰 Dự kiến ${it.estimate}`);
    }
  }
  if (doc.groups.length) {
    out.push('', '— Địa điểm gợi ý —');
    for (const g of doc.groups) {
      out.push(`${g.label}:`);
      for (const p of g.places) {
        out.push(`• ${p.name}${p.address ? ` – ${p.address}` : ''}${p.status === 'visited' ? ' ✓' : ''}`);
        if (p.link) out.push(`   ${p.link}`);
      }
    }
  }
  if (doc.withEstimates && doc.days.some((d) => d.items.some((i) => i.estimate))) {
    out.push('', '(Chi phí dự kiến chỉ để tham khảo, số thực tế tính riêng.)');
  }
  out.push('', BRAND_TEXT);
  return out.join('\n');
}

/* --------------------------- đang trong chuyến --------------------------- */

export interface NextUp<T extends PlanItemLike = PlanItemLike> {
  item: T;
  day: number;
  when: 'now' | 'next' | 'tomorrow';
}

/**
 * Hoạt động sắp tới khi hôm nay nằm trong chuyến. Bỏ qua hoạt động đã đánh dấu xong.
 * Trả null nếu chưa tới / đã qua chuyến hoặc không còn gì.
 */
export function nextUp<T extends PlanItemLike>(items: readonly T[], startDate: string, planDays: number, nowMs: number): NextUp<T> | null {
  const count = planDayCount(planDays, items);
  const today = diffDays(startDate, dateKey(nowMs)) + 1;
  if (today < 1 || today > count) return null;
  const d = new Date(nowMs);
  const nowMin = d.getHours() * 60 + d.getMinutes();
  const sorted = sortPlanItems(items).filter((i) => !i.done);
  const todays = sorted.filter((i) => i.day === today);
  const current = todays.find((i) => i.startMin !== null && i.endMin !== null && i.startMin <= nowMin && nowMin < i.endMin);
  if (current) return { item: current, day: today, when: 'now' };
  const next = todays.find((i) => sortMinute(i) >= nowMin && sortMinute(i) < 24 * 60) ?? todays.find((i) => sortMinute(i) === 24 * 60);
  if (next) return { item: next, day: today, when: 'next' };
  const tmr = sorted.find((i) => i.day === today + 1);
  if (tmr) return { item: tmr, day: today + 1, when: 'tomorrow' };
  return null;
}
