/**
 * Xuất Excel (.xlsx) có CÔNG THỨC THẬT: sửa số ở sheet "Khoản chi" / "Cọc" thì
 * "Từng người" và "Tổng kết" tự tính lại. Mỗi ô công thức kèm sẵn giá trị đã tính
 * để app xem trước (không tự tính) vẫn hiện đúng số.
 */

import type { Report } from '../domain/report';
import { BRAND_SHEET } from './brand';
import { zipStore } from './zip';

export type Style =
  | 'title'
  | 'sub'
  | 'head'
  | 'text'
  | 'bold'
  | 'num'
  | 'exact'
  | 'totalLabel'
  | 'totalNum'
  | 'pos'
  | 'neg'
  | 'note'
  | 'section';

const STYLE_ID: Record<Style, number> = {
  title: 1,
  sub: 2,
  head: 3,
  text: 4,
  bold: 5,
  num: 6,
  exact: 7,
  totalLabel: 8,
  totalNum: 9,
  pos: 10,
  neg: 11,
  note: 12,
  section: 13,
};

export interface Cell {
  v?: string | number;
  f?: string;
  s?: Style;
}

export interface Sheet {
  name: string;
  widths: number[];
  rows: (Cell | null)[][];
  freeze?: number;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function colName(i: number): string {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function cellXml(c: Cell, ref: string): string {
  const s = c.s ? ` s="${STYLE_ID[c.s]}"` : '';
  if (c.f) {
    const isNum = typeof c.v === 'number';
    const t = isNum ? '' : ' t="str"';
    const v = c.v === undefined ? '' : `<v>${isNum ? c.v : esc(String(c.v))}</v>`;
    return `<c r="${ref}"${s}${t}><f>${esc(c.f)}</f>${v}</c>`;
  }
  if (typeof c.v === 'number') return `<c r="${ref}"${s}><v>${c.v}</v></c>`;
  if (c.v === undefined || c.v === '') return `<c r="${ref}"${s}/>`;
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
}

function sheetXml(sh: Sheet): string {
  const cols = sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const rows = sh.rows
    .map((r, ri) => {
      const cells = r
        .map((c, ci) => (c ? cellXml(c, `${colName(ci)}${ri + 1}`) : ''))
        .join('');
      return `<row r="${ri + 1}">${cells}</row>`;
    })
    .join('');
  const pane = sh.freeze
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `${pane}<sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${rows}</sheetData>` +
    '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/></worksheet>'
  );
}

const STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="8">' +
  '<font><sz val="11"/><name val="Calibri"/></font>' + // 0
  '<font><b/><sz val="15"/><color rgb="FF1A1C22"/><name val="Calibri"/></font>' + // 1 title
  '<font><sz val="10"/><color rgb="FF6B6F7A"/><name val="Calibri"/></font>' + // 2 sub
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' + // 3 head
  '<font><b/><sz val="11"/><name val="Calibri"/></font>' + // 4 bold
  '<font><b/><sz val="11"/><color rgb="FF1F7A4D"/><name val="Calibri"/></font>' + // 5 pos
  '<font><b/><sz val="11"/><color rgb="FFC4492B"/><name val="Calibri"/></font>' + // 6 neg
  '<font><i/><sz val="9"/><color rgb="FF6B6F7A"/><name val="Calibri"/></font>' + // 7 note
  '</fonts>' +
  '<fills count="4">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF1F7A4D"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFF4F1E8"/><bgColor indexed="64"/></patternFill></fill>' +
  '</fills>' +
  '<borders count="2">' +
  '<border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFDCDCD4"/></left><right style="thin"><color rgb="FFDCDCD4"/></right>' +
  '<top style="thin"><color rgb="FFDCDCD4"/></top><bottom style="thin"><color rgb="FFDCDCD4"/></bottom><diagonal/></border>' +
  '</borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="14">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + // 0
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 1 title
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 2 sub
  '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' + // 3 head
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>' + // 4 text
  '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>' + // 5 bold
  '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' + // 6 num
  '<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' + // 7 exact
  '<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' + // 8 totalLabel
  '<xf numFmtId="3" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' + // 9 totalNum
  '<xf numFmtId="3" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' + // 10 pos
  '<xf numFmtId="3" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' + // 11 neg
  '<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 12 note
  '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 13 section
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

function workbookFiles(sheets: Sheet[]) {
  const ct =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join('') +
    '</Types>';
  const rels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';
  const wb =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
  const wbRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>';
  return [
    { name: '[Content_Types].xml', content: ct },
    { name: '_rels/.rels', content: rels },
    { name: 'xl/workbook.xml', content: wb },
    { name: 'xl/_rels/workbook.xml.rels', content: wbRels },
    { name: 'xl/styles.xml', content: STYLES_XML },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, content: sheetXml(s) })),
  ];
}

const S_SUM = 'Tổng kết';
const S_EXP = 'Khoản chi';
const S_DEP = 'Cọc';
const S_PER = 'Từng người';
const q = (name: string) => `'${name}'`;

/** Dựng 4 sheet từ báo cáo. Trả về danh sách sheet (để test) */
export function buildSheets(rep: Report): Sheet[] {
  const s = rep.summary;
  const rounded = !!rep.rounding;

  // ---------- Khoản chi
  const exp: Sheet = {
    name: S_EXP,
    widths: [12, 8, 26, 22, 14, 14, 10],
    freeze: 1,
    rows: [
      ['Ngày', 'Giờ', 'Khoản chi', 'Ai chia', 'Số tiền', 'Trả bởi', 'Số người'].map((v) => ({ v, s: 'head' as Style })),
    ],
  };
  const expRowOf = new Map<number, number>(); // expenseId -> số dòng excel
  for (const d of rep.days) {
    for (const it of d.items) {
      exp.rows.push([
        { v: d.label.replace(/^.* (\d{2}\/\d{2}\/\d{4})$/, '$1'), s: 'text' },
        { v: it.time, s: 'text' },
        { v: it.title, s: 'text' },
        { v: it.sharersLabel, s: 'text' },
        { v: it.amount, s: 'num' },
        { v: it.payerName || 'Quỹ', s: 'text' },
        { v: it.sharerCount, s: 'num' },
      ]);
      expRowOf.set(it.expenseId, exp.rows.length);
    }
  }
  // Dòng dữ liệu rỗng giữ công thức tổng ở dòng kế tiếp, tránh tự tham chiếu E2.
  if (exp.rows.length === 1) exp.rows.push([]);
  const expLast = Math.max(exp.rows.length, 2);
  exp.rows.push([
    { v: 'Tổng', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
    { f: `SUM(E2:E${expLast})`, v: s.totalExpense, s: 'totalNum' },
    { v: '', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
  ]);

  // ---------- Cọc
  const dep: Sheet = {
    name: S_DEP,
    widths: [12, 18, 14, 28],
    freeze: 1,
    rows: [['Ngày', 'Thành viên', 'Số tiền', 'Ghi chú'].map((v) => ({ v, s: 'head' as Style }))],
  };
  for (const d of rep.deposits) {
    dep.rows.push([
      { v: d.date, s: 'text' },
      { v: d.name, s: 'text' },
      { v: d.amount, s: 'num' },
      { v: d.note, s: 'text' },
    ]);
  }
  if (dep.rows.length === 1) dep.rows.push([]);
  const depLast = Math.max(dep.rows.length, 2);
  dep.rows.push([
    { v: 'Tổng', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
    { f: `SUM(C2:C${depLast})`, v: s.totalDeposits, s: 'totalNum' },
    { v: '', s: 'totalLabel' },
  ]);

  // ---------- Từng người (tham chiếu sang Khoản chi)
  const per: Sheet = {
    name: S_PER,
    widths: [16, 12, 26, 14, 10, 16],
    freeze: 1,
    rows: [['Thành viên', 'Ngày', 'Khoản chi', 'Số tiền', 'Số người', 'Phần chia'].map((v) => ({ v, s: 'head' as Style }))],
  };
  for (const p of rep.people) {
    const myItems = rep.days.flatMap((d) => d.items).filter((it) => it.sharerCount > 0 && isSharer(rep, p.memberId, it.expenseId));
    for (const it of myItems) {
      const er = expRowOf.get(it.expenseId)!;
      const r = per.rows.length + 1;
      per.rows.push([
        { v: p.name, s: 'text' },
        { v: it.at ? fmtDate(it.at) : '', s: 'text' },
        { v: it.title, s: 'text' },
        { f: `${q(S_EXP)}!E${er}`, v: it.amount, s: 'num' },
        { f: `${q(S_EXP)}!G${er}`, v: it.sharerCount, s: 'num' },
        { f: `IF(E${r}>0,D${r}/E${r},0)`, v: it.amount / it.sharerCount, s: 'exact' },
      ]);
    }
  }
  const perLast = Math.max(per.rows.length, 2);

  // ---------- Tổng kết
  const HEAD_ROW = 4;
  const sum: Sheet = {
    name: S_SUM,
    widths: rounded ? [44, 14, 13, 15, 16, 16, 16] : [20, 14, 13, 15, 16, 16],
    freeze: HEAD_ROW,
    rows: [
      [{ v: `Tổng kết chuyến: ${rep.tripName}`, s: 'title' }],
      [{ v: `Từ ${rep.startLabel} · ${rep.memberCount} người · Người cầm quỹ: ${rep.holderName}`, s: 'sub' }],
      rounded ? [{ v: 'Bước làm tròn (₫)', s: 'bold' }, { v: rep.rounding!.step, s: 'num' }] : [],
      (rounded ? ['Thành viên', 'Đã cọc', 'Đã ứng', 'Phần chi', 'Kết quả', 'Ghi chú', 'Làm tròn'] : ['Thành viên', 'Đã cọc', 'Đã ứng', 'Phần chi', 'Kết quả', 'Ghi chú']).map((v) => ({ v, s: 'head' as Style })),
    ],
  };
  const friends = rep.rows.filter((r) => !r.isTreasurer);
  const holder = rep.rows.find((r) => r.isTreasurer);
  const first = HEAD_ROW + 1;
  const depSum = (r: number) => `SUMIF(${q(S_DEP)}!B$2:B$${depLast},A${r},${q(S_DEP)}!C$2:C$${depLast})`;
  const advSum = (r: number) => `SUMIF(${q(S_EXP)}!F$2:F$${expLast},A${r},${q(S_EXP)}!E$2:E$${expLast})`;
  const shareSum = (r: number) => `SUMIF(${q(S_PER)}!A$2:A$${perLast},A${r},${q(S_PER)}!F$2:F$${perLast})`;

  friends.forEach((m) => {
    const r = sum.rows.length + 1;
    sum.rows.push([
      { v: m.name, s: 'bold' },
      { f: depSum(r), v: m.deposited, s: 'num' },
      { f: advSum(r), v: m.advanced, s: 'num' },
      // Phần chi chính xác, tính tới đồng (không làm tròn lên 1.000)
      { f: `ROUND(ROUND(${shareSum(r)},6),0)`, v: m.share, s: 'num' },
      { f: `B${r}+C${r}-D${r}`, v: m.exactBalance ?? m.balance, s: m.balance < 0 ? 'neg' : 'pos' },
      { f: `IF(${rounded ? 'G' : 'E'}${r}>0,"Hoàn lại",IF(${rounded ? 'G' : 'E'}${r}<0,"Đóng thêm","Đã đều"))`, v: cap(m.caption), s: 'text' },
      ...(rounded ? [{ f: `IF(E${r}>=0,INT((E${r}+$B$3/2)/$B$3)*$B$3,-INT((-E${r}+$B$3/2-1)/$B$3)*$B$3)`, v: m.balance, s: (m.balance < 0 ? 'neg' : 'pos') as Style }] : []),
    ]);
  });
  const lastFriend = sum.rows.length;
  const fundCashF = `SUM(${q(S_DEP)}!C2:C${depLast})-SUMIF(${q(S_EXP)}!F2:F${expLast},"Quỹ",${q(S_EXP)}!E2:E${expLast})`;
  const sharedTotalF = `SUMIF(${q(S_EXP)}!G2:G${expLast},">0",${q(S_EXP)}!E2:E${expLast})`;
  const hasFriends = lastFriend >= first;
  const friendRes = hasFriends ? `SUM(E${first}:E${lastFriend})` : '0';
  const friendShares = hasFriends ? `SUM(D${first}:D${lastFriend})` : '0';
  let holderRow = 0;
  if (holder) {
    const r = sum.rows.length + 1;
    holderRow = r;
    sum.rows.push([
      { v: `${holder.name} (cầm quỹ)`, s: 'bold' },
      { f: depSum(r).replace(`A${r}`, `"${esc2(holder.name)}"`), v: holder.deposited, s: 'num' },
      { v: 0, s: 'num' },
      // Phần còn lại để tổng phần chi = tổng chi
      { f: `${sharedTotalF}-${friendShares}`, v: holder.share, s: 'num' },
      { f: `(${fundCashF})-${friendRes}`, v: rounded ? rep.rounding!.exactHolderNet : holder.balance, s: holder.balance < 0 ? 'neg' : 'pos' },
      { f: `IF(${rounded ? 'G' : 'E'}${r}<0,"Bù thêm","Còn giữ")`, v: cap(holder.caption), s: 'text' },
      ...(rounded ? [{ f: `(${fundCashF})-${hasFriends ? `SUM(G${first}:G${lastFriend})` : '0'}`, v: holder.balance, s: (holder.balance < 0 ? 'neg' : 'pos') as Style }] : []),
    ]);
  }
  const lastRow = sum.rows.length;
  sum.rows.push([
    { v: 'Tổng', s: 'totalLabel' },
    { f: `SUM(B${first}:B${lastRow})`, v: s.totalDeposits, s: 'totalNum' },
    { f: `SUM(C${first}:C${lastRow})`, v: s.advancedTotal, s: 'totalNum' },
    { f: `SUM(D${first}:D${lastRow})`, v: rep.rows.reduce((a, r) => a + r.share, 0), s: 'totalNum' },
    { v: '', s: 'totalLabel' },
    { v: '', s: 'totalLabel' },
    ...(rounded ? [{ v: '', s: 'totalLabel' as Style }] : []),
  ]);

  sum.rows.push([]);
  sum.rows.push([{ v: 'Đối chiếu quỹ', s: 'section' }]);
  const recStart = sum.rows.length + 1;
  const resultColumn = rounded ? 'G' : 'E';
  const roundedRange = `${resultColumn}${first}:${resultColumn}${lastFriend}`;
  const rec: [string, string, number, Style][] = [
    ['Tổng cọc đã thu', `SUM(${q(S_DEP)}!C2:C${depLast})`, s.totalDeposits, 'num'],
    ['Chi từ quỹ', `SUMIF(${q(S_EXP)}!F2:F${expLast},"Quỹ",${q(S_EXP)}!E2:E${expLast})`, s.fundPaid, 'num'],
    ['Tiền mặt còn trong quỹ', `B${recStart}-B${recStart + 1}`, s.fundCash, 'totalNum'],
    ['Hoàn lại cho bạn bè', hasFriends ? `SUMIF(${roundedRange},">0")` : '0', s.totalRefund, 'pos'],
    ['Thu thêm từ bạn bè', hasFriends ? `-SUMIF(${roundedRange},"<0")` : '0', s.totalCollect, 'neg'],
    ...(rounded ? [['Chênh lệch do làm tròn (người cầm quỹ)', `${resultColumn}${holderRow}-E${holderRow}`, rep.rounding!.difference, 'num'] as [string, string, number, Style]] : []),
    [
      'Người cầm quỹ còn giữ (âm = bù thêm)',
      holderRow ? `${resultColumn}${holderRow}` : `B${recStart + 2}-B${recStart + 3}+B${recStart + 4}`,
      s.holderNet,
      'totalNum',
    ],
  ];
  for (const [label, f, v, st] of rec) {
    sum.rows.push([{ v: label, s: st === 'totalNum' ? 'totalLabel' : 'text' }, { f, v, s: st }]);
  }
  sum.rows.push([]);
  sum.rows.push([
    {
      v: rounded ? 'Kết quả làm tròn gần nhất; đúng nửa bước nghiêng về phía bạn bè. Phần chi giữ nguyên. Sửa bước ở B3 để tính lại.' : 'Phần chi = tổng các phần chia đều, tính tới đồng. Sửa số ở sheet Khoản chi / Cọc, bảng này tự tính lại.',
      s: 'note',
    },
  ]);
  sum.rows.push([]);
  sum.rows.push([{ v: BRAND_SHEET, s: 'note' }]);

  return [sum, exp, dep, per];
}

function isSharer(rep: Report, memberId: number, expenseId: number): boolean {
  return rep.sharerMap.get(expenseId)?.includes(memberId) ?? false;
}

function fmtDate(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function esc2(s: string) {
  return s.replace(/"/g, '""');
}

/** Trả về nội dung file .xlsx (bytes). */
export function buildXlsx(rep: Report): Uint8Array {
  return buildWorkbook(buildSheets(rep));
}

/** Ghép các sheet bất kỳ thành file .xlsx (dùng chung cho các bản xuất khác). */
export function buildWorkbook(sheets: Sheet[]): Uint8Array {
  return zipStore(workbookFiles(sheets));
}
