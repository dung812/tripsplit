/** Thương hiệu gắn vào mọi file chia sẻ (PNG / PDF / Excel / văn bản). Không chứa số liệu tiền. */

export const BRAND_NAME = 'Chia tiền nhóm';
export const BRAND_TAGLINE = 'Ghi chi tiêu, chia tiền và lên lịch trình cho chuyến đi nhóm';

/** Dòng ký tên cuối bản văn bản. */
export const BRAND_TEXT = `— Tạo bằng ứng dụng ${BRAND_NAME} —`;

/** Dòng ghi chú cuối sheet đầu tiên của file Excel. */
export const BRAND_SHEET = `Tạo bằng ứng dụng ${BRAND_NAME} · ${BRAND_TAGLINE}`;

/**
 * Khối thương hiệu cuối trang PDF. `logoDataUri` là icon app (PNG base64);
 * thiếu thì dùng logo hai nửa đồng xu bằng CSS để PDF vẫn có logo.
 */
export function brandBlockHtml(logoDataUri?: string): string {
  const mark = logoDataUri
    ? `<img class="brand-img" src="${logoDataUri}" alt="">`
    : '<span class="logo"><i></i><i></i></span>';
  return `<div class="brand">${mark}<div class="brand-t"><b>Tạo bằng ứng dụng ${BRAND_NAME}</b><span>${BRAND_TAGLINE}</span></div></div>`;
}

export const BRAND_CSS = `
.brand { display: flex; align-items: center; gap: 10px; margin-top: 22px; padding: 10px 12px; border: 1px solid #E4DED2; border-radius: 10px; background: #FFFDF8; page-break-inside: avoid; }
.brand-img { width: 34px; height: 34px; border-radius: 8px; display: block; }
.brand-t { display: flex; flex-direction: column; gap: 2px; font-size: 8pt; color: #6B6F7A; }
.brand-t b { font-size: 9pt; color: #1A1C22; }
`;
