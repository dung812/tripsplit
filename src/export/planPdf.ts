/**
 * HTML cho PDF lịch trình (expo-print, A4, nền giấy sáng). Cùng phong cách bản Tổng kết.
 * Không có số liệu chia tiền. Chi phí dự kiến chỉ hiện khi người dùng bật (doc.withEstimates).
 */

import { PLACE_STATUS_LABEL, type PlanDoc } from '../domain/plan';
import { BRAND_CSS, brandBlockHtml } from './brand';

export interface PlanPdfOptions {
  fontCss?: string;
  generatedAt?: string;
  logoDataUri?: string;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CSS = `
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #FFFFFF; }
body { font-family: 'BVP', 'Be Vietnam Pro', Roboto, 'Noto Sans', sans-serif; color: #1A1C22; font-size: 10.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.serif { font-family: 'FRA', Fraunces, 'Noto Serif', Georgia, serif; font-weight: 500; }
.eyebrow { font-size: 7.5pt; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #B07A16; }
.top { display: flex; justify-content: space-between; align-items: flex-start; }
.logo { display: inline-flex; gap: 2px; }
.logo i { display: block; width: 8px; height: 16px; background: #EFAE35; border-radius: 16px 0 0 16px; }
.logo i + i { background: #1A1C22; border-radius: 0 16px 16px 0; }
h1 { font-size: 27pt; line-height: 1.1; margin-top: 6px; letter-spacing: -.01em; }
h2 { font-size: 17pt; margin-top: 4px; }
.sub { color: #6B6F7A; font-size: 9pt; margin-top: 6px; }
.day { margin-top: 20px; page-break-inside: avoid; }
.day h3 { font-size: 10pt; font-weight: 700; margin-bottom: 8px; padding-bottom: 5px; border-bottom: 1.5px solid #1A1C22; }
.it { display: flex; gap: 12px; padding: 7px 0; border-bottom: 1px solid #ECE6DA; }
.it .t { width: 92px; flex: none; font-size: 9pt; color: #6B6F7A; font-variant-numeric: tabular-nums; padding-top: 1px; }
.it .b { flex: 1; }
.it .ti { font-weight: 700; font-size: 10pt; }
.it.done .ti { color: #8A8E98; text-decoration: line-through; }
.it .pl { font-size: 8.5pt; color: #6B6F7A; margin-top: 2px; }
.it .no { font-size: 8.5pt; color: #45484F; margin-top: 2px; }
.it .es { flex: none; font-size: 8.5pt; color: #8A6A1F; border: 1px dashed #D8B66A; border-radius: 6px; padding: 2px 6px; height: fit-content; white-space: nowrap; }
.empty { font-size: 9pt; color: #8A8E98; padding: 6px 0; }
.sec { margin-top: 26px; }
.sec .eyebrow { color: #6B6F7A; }
.grp { margin-top: 12px; page-break-inside: avoid; }
.grp h3 { font-size: 9pt; font-weight: 700; margin-bottom: 6px; }
table { width: 100%; border-collapse: collapse; }
th { background: #1A1C22; color: #fff; font-size: 7.5pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 6px 9px; text-align: left; }
td { padding: 6px 9px; border-bottom: 1px solid #ECE6DA; font-size: 9pt; vertical-align: top; }
tr:nth-child(even) td { background: #F8F5EE; }
td a { color: #2F5E9E; text-decoration: none; word-break: break-all; font-size: 8pt; }
.st { font-size: 8pt; color: #6B6F7A; white-space: nowrap; }
.st.visited { color: #1F7A4D; font-weight: 700; }
.note { font-size: 7.5pt; color: #8A8E98; margin-top: 14px; line-height: 1.5; }
.foot { margin-top: 22px; padding-top: 8px; border-top: 1px solid #E4DED2; display: flex; justify-content: space-between; font-size: 7pt; color: #8A8E98; }
`;

export function buildPlanPdfHtml(doc: PlanDoc, opts: PlanPdfOptions): string {
  const days = doc.days
    .map((d) => {
      const rows = d.items.length
        ? d.items
            .map((it) => {
              const place = it.place ? `<div class="pl">Địa điểm: ${esc([it.place.name, it.place.address].filter(Boolean).join(', '))}</div>` : '';
              const note = it.note ? `<div class="no">${esc(it.note)}</div>` : '';
              const est = doc.withEstimates && it.estimate ? `<div class="es">Dự kiến ${esc(it.estimate)}</div>` : '';
              return `<div class="it${it.done ? ' done' : ''}"><div class="t">${esc(it.time || '—')}</div><div class="b"><div class="ti">${esc(it.title)}</div>${place}${note}</div>${est}</div>`;
            })
            .join('')
        : '<div class="empty">Chưa có hoạt động.</div>';
      return `<div class="day"><h3>${esc(d.label)}</h3>${rows}</div>`;
    })
    .join('');

  const groups = doc.groups
    .map((g) => {
      const rows = g.places
        .map((p) => {
          const link = p.link ? `<br><a href="${esc(p.link)}">${esc(p.link)}</a>` : '';
          const note = p.note ? `<br><span class="st">${esc(p.note)}</span>` : '';
          return `<tr><td><b>${esc(p.name)}</b>${note}</td><td>${esc(p.address)}${link}</td><td class="st ${p.status}">${PLACE_STATUS_LABEL[p.status]}</td></tr>`;
        })
        .join('');
      return `<div class="grp"><h3>${esc(g.label)}</h3><table><thead><tr><th style="width:34%">Tên</th><th>Địa chỉ / link</th><th style="width:16%">Trạng thái</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    })
    .join('');

  const hasEst = doc.withEstimates && doc.days.some((d) => d.items.some((i) => i.estimate));
  const n = doc.days.length;
  const body = `
    <div class="top"><div><div class="eyebrow">Lịch trình chuyến đi</div><h1 class="serif">${esc(doc.tripName)}</h1>
    <div class="sub">${esc(doc.rangeLabel)}${n > 1 ? ` · ${n} ngày` : ''}</div></div>
    <span class="logo"><i></i><i></i></span></div>
    ${days}
    ${groups ? `<div class="sec"><div class="eyebrow">Gợi ý</div><h2 class="serif">Địa điểm</h2>${groups}</div>` : ''}
    ${hasEst ? '<div class="note">Chi phí dự kiến chỉ để tham khảo; số tiền thực tế được ghi và chia riêng.</div>' : ''}
    ${brandBlockHtml(opts.logoDataUri)}
    <div class="foot"><span>Chia tiền nhóm · Lịch trình${opts.generatedAt ? ` · ${esc(opts.generatedAt)}` : ''}</span><span></span></div>`;

  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <style>${opts.fontCss ?? ''}${CSS}${BRAND_CSS}</style></head><body>${body}</body></html>`;
}
