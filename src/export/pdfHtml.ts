/**
 * HTML cho file PDF A4 (expo-print). Nền giấy sáng để in và lưu trữ.
 * Trang 1: tổng kết. Trang sau (tùy chọn): khoản chi theo ngày, lịch sử cọc, chi tiết từng người.
 */

import { groupDigits } from '../domain/money';
import type { Report } from '../domain/report';
import { BRAND_CSS, brandBlockHtml } from './brand';

export interface PdfOptions {
  expenses: boolean;
  people: boolean;
  /** @font-face nhúng sẵn (base64). Rỗng => dùng font hệ thống. */
  fontCss?: string;
  generatedAt?: string;
  /** Icon app dạng data URI (PNG base64) cho khối thương hiệu. */
  logoDataUri?: string;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const n = (v: number) => groupDigits(v);
const signed = (v: number) => (v < 0 ? `-${n(v)}` : n(v));

const CSS = `
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #FFFFFF; }
body { font-family: 'BVP', 'Be Vietnam Pro', Roboto, 'Noto Sans', sans-serif; color: #1A1C22; font-size: 10.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.serif { font-family: 'FRA', Fraunces, 'Noto Serif', Georgia, serif; font-weight: 500; }
.page { page-break-after: always; }
.page:last-child { page-break-after: auto; }
.eyebrow { font-size: 7.5pt; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #B07A16; }
.top { display: flex; justify-content: space-between; align-items: flex-start; }
.logo { display: inline-flex; gap: 2px; }
.logo i { display: block; width: 8px; height: 16px; background: #EFAE35; border-radius: 16px 0 0 16px; }
.logo i + i { background: #1A1C22; border-radius: 0 16px 16px 0; }
h1 { font-size: 27pt; line-height: 1.1; margin-top: 6px; letter-spacing: -.01em; }
h2 { font-size: 17pt; margin-top: 4px; }
.sub { color: #6B6F7A; font-size: 9pt; margin-top: 6px; }
.stats { display: flex; gap: 10px; margin-top: 18px; }
.stat { flex: 1; border: 1px solid #E4DED2; border-radius: 10px; padding: 10px 12px; background: #FFFDF8; }
.stat .cap { font-size: 6.8pt; font-weight: 700; letter-spacing: .12em; color: #8A8E98; text-transform: uppercase; }
.stat .v { font-size: 15pt; margin-top: 4px; }
.sec { margin-top: 22px; }
.sec .eyebrow { color: #6B6F7A; margin-bottom: 8px; }
table { width: 100%; border-collapse: collapse; }
th { background: #1A1C22; color: #fff; font-size: 7.5pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 7px 9px; text-align: left; }
th.r, td.r { text-align: right; }
td { padding: 7px 9px; border-bottom: 1px solid #ECE6DA; font-size: 9.5pt; vertical-align: top; }
tr:nth-child(even) td { background: #F8F5EE; }
td.num { font-variant-numeric: tabular-nums; }
.pos { color: #1F7A4D; font-weight: 700; }
.neg { color: #C4492B; font-weight: 700; }
.mut { color: #8A8E98; }
.small { font-size: 7.5pt; color: #8A8E98; }
.tot td { font-weight: 700; background: #EFE9DC !important; }
.rec { width: 100%; }
.rec div { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px dashed #E4DED2; font-size: 9.5pt; }
.rec div.b { font-weight: 700; border-bottom: 1px solid #1A1C22; }
.note { font-size: 7.5pt; color: #8A8E98; margin-top: 14px; line-height: 1.5; }
.day { margin-top: 14px; }
.day h3 { font-size: 8.5pt; font-weight: 700; margin-bottom: 6px; }
.person { margin-top: 14px; page-break-inside: avoid; }
.foot { margin-top: 22px; padding-top: 8px; border-top: 1px solid #E4DED2; display: flex; justify-content: space-between; font-size: 7pt; color: #8A8E98; }
`;

function resultCell(r: Report['rows'][number]): string {
  const cls = r.kind === 'refund' || r.kind === 'holder-keep' ? 'pos' : r.kind === 'even' ? 'mut' : 'neg';
  const label = r.kind === 'even' ? 'Đã đều' : `${r.caption.charAt(0).toUpperCase()}${r.caption.slice(1)} ${n(r.amount)}`;
  return `<td class="r num ${cls}">${esc(label)}</td>`;
}

export function buildPdfHtml(rep: Report, opts: PdfOptions): string {
  const s = rep.summary;
  const friends = rep.rows.filter((r) => !r.isTreasurer);
  const holder = rep.rows.find((r) => r.isTreasurer);
  const foot = (page: string) =>
    `<div class="foot"><span>Chia tiền nhóm · Tổng kết chuyến đi${opts.generatedAt ? ` · ${esc(opts.generatedAt)}` : ''}</span><span>${page}</span></div>`;

  const summaryRows = [...friends, ...(holder ? [holder] : [])]
    .map(
      (r) => `<tr><td><b>${esc(r.name)}</b>${r.isTreasurer ? ' <span class="small">(cầm quỹ)</span>' : ''}</td>
      <td class="r num">${r.isTreasurer && r.contributed === 0 ? '—' : n(r.contributed)}</td>
      <td class="r num">${n(r.share)}</td>${rep.rounding ? `<td class="r num">${signed(r.exactBalance ?? r.balance)}</td>` : ''}${resultCell(r)}</tr>`,
    )
    .join('');

  const rec = [
    ['Tổng cọc đã thu', n(s.totalDeposits), ''],
    ['Chi từ quỹ', `- ${n(s.fundPaid)}`, ''],
    ['Tiền mặt còn trong quỹ', n(s.fundCash), 'b'],
    ...(s.advancedTotal > 0 ? [['Bạn bè ứng trước (ngoài quỹ)', n(s.advancedTotal), '']] : []),
    ['Hoàn lại cho bạn bè', `- ${n(s.totalRefund)}`, ''],
    ...(s.totalCollect > 0 ? [['Thu thêm từ bạn bè', `+ ${n(s.totalCollect)}`, '']] : []),
    ...(rep.rounding ? [['Chênh lệch do làm tròn (người cầm quỹ)', `${rep.rounding.difference >= 0 ? '+' : '−'} ${n(Math.abs(rep.rounding.difference))}`, '']] : []),
    [s.holderNet < 0 ? 'Người cầm quỹ bù thêm (phần chi của mình)' : 'Người cầm quỹ còn giữ', n(Math.abs(s.holderNet)), 'b'],
  ]
    .map(([a, b, c]) => `<div class="${c}"><span>${esc(a)}</span><span class="num">${b}</span></div>`)
    .join('');

  const page1 = `<section class="page">
    <div class="top"><div><div class="eyebrow">Tổng kết chuyến đi</div><h1 class="serif">${esc(rep.tripName)}</h1>
    <div class="sub">Từ ${rep.startLabel} · ${rep.memberCount} người · Người cầm quỹ: ${esc(rep.holderName)}</div></div>
    <span class="logo"><i></i><i></i></span></div>
    <div class="stats">
      <div class="stat"><div class="cap">Tổng chi</div><div class="v serif">${n(s.totalExpense)}</div></div>
      <div class="stat"><div class="cap">Cọc đã thu</div><div class="v serif">${n(s.totalDeposits)}</div></div>
      <div class="stat"><div class="cap">Quỹ còn</div><div class="v serif">${signed(s.fundCash)}</div></div>
    </div>
    <div class="sec"><div class="eyebrow">Tổng kết từng người</div>
      <table><thead><tr><th>Thành viên</th><th class="r">Đã đóng</th><th class="r">Phần chi</th>${rep.rounding ? '<th class="r">Kết quả</th><th class="r">Làm tròn</th>' : '<th class="r">Kết quả</th>'}</tr></thead>
      <tbody>${summaryRows}</tbody></table></div>
    <div class="sec"><div class="eyebrow">Đối chiếu quỹ</div><div class="rec">${rec}</div></div>
    <div class="note">Đơn vị: đồng. Mỗi khoản chi chia đều cho những người tham gia, tính tới từng đồng.
    “Đã đóng” = cọc + tiền ứng trả hộ nhóm.${rep.rounding ? ` Kết quả làm tròn gần nhất tới ${n(rep.rounding.step)} ₫; đúng nửa bước nghiêng về phía bạn bè. Phần chi giữ nguyên; người cầm quỹ nhận chênh lệch công khai.` : ''}</div>
    ${brandBlockHtml(opts.logoDataUri)}
    ${foot('Trang 1')}
  </section>`;

  let page2 = '';
  if (opts.expenses || opts.people) {
    const parts: string[] = [];
    if (opts.expenses) {
      const days = rep.days
        .map((d) => {
          const rows = d.items
            .map(
              (it) => `<tr><td class="num mut">${it.time}</td><td>${esc(it.title)}</td><td>${esc(it.sharersLabel)}</td>
              <td>${esc(it.payerLabel)}</td><td class="r num">${n(it.amount)}</td></tr>`,
            )
            .join('');
          return `<div class="day"><h3>${esc(d.label)}</h3><table><thead><tr><th>Giờ</th><th>Khoản chi</th><th>Ai chia</th><th>Trả bởi</th><th class="r">Số tiền</th></tr></thead>
          <tbody>${rows}<tr class="tot"><td colspan="4">Tổng ngày</td><td class="r num">${n(d.total)}</td></tr></tbody></table></div>`;
        })
        .join('');
      const deps = rep.deposits.length
        ? `<div class="day"><h3>Lịch sử cọc</h3><table><thead><tr><th>Ngày</th><th>Thành viên</th><th>Ghi chú</th><th class="r">Số tiền</th></tr></thead><tbody>${rep.deposits
            .map(
              (d) =>
                `<tr><td class="num mut">${d.date}</td><td>${esc(d.name)}</td><td class="mut">${esc(d.note)}</td><td class="r num">${n(d.amount)}</td></tr>`,
            )
            .join('')}</tbody></table></div>`
        : '';
      parts.push(`<div class="eyebrow">Chi tiết</div><h2 class="serif">Khoản chi theo ngày</h2>${days || '<p class="sub">Chưa có khoản chi.</p>'}${deps}`);
    }
    if (opts.people) {
      const ppl = rep.people
        .filter((p) => p.lines.length > 0)
        .map((p) => {
          const rows = p.lines
            .map(
              (l) =>
                `<tr><td>${esc(l.title)} <span class="small">${l.date}</span></td><td class="r num mut">${n(l.amount)} ÷ ${l.sharerCount}</td><td class="r num">${n(l.part)}</td></tr>`,
            )
            .join('');
          const total = p.isTreasurer && p.share !== p.exactTotal ? 'Cộng (gồm phần lẻ đồng khi chia)' : 'Cộng';
          return `<div class="person"><h3 style="font-size:9.5pt;margin-bottom:6px">${esc(p.name)}${p.isTreasurer ? ' <span class="small">(cầm quỹ)</span>' : ''}</h3>
          <table><thead><tr><th>Khoản chi</th><th class="r">Chia</th><th class="r">Phần của ${esc(p.name)}</th></tr></thead>
          <tbody>${rows}<tr class="tot"><td colspan="2">${total}</td><td class="r num">${n(p.share)}</td></tr></tbody></table></div>`;
        })
        .join('');
      parts.push(`<div class="sec" style="margin-top:${opts.expenses ? 26 : 0}px"><div class="eyebrow">Chi tiết</div><h2 class="serif">Từng người</h2>${ppl}</div>`);
    }
    page2 = `<section class="page">${parts.join('')}${foot('Trang 2')}</section>`;
  }

  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <style>${opts.fontCss ?? ''}${CSS}${BRAND_CSS}</style></head><body>${page1}${page2}</body></html>`;
}
