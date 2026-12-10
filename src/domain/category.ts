/**
 * Tự nhận loại khoản chi từ tên (để chọn icon + màu), không cần người dùng chọn.
 * So khớp không dấu, theo từ khóa. Thứ tự ưu tiên: di chuyển > lưu trú > vé > đồ uống > ăn > mua sắm.
 */

export type Category = 'food' | 'drink' | 'ticket' | 'car' | 'stay' | 'shop' | 'other';

export function stripAccents(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Từ khóa kết thúc bằng dấu cách = phải là nguyên từ; còn lại = khớp đầu từ. */
const RULES: [Category, string[]][] = [
  ['car', ['taxi', 'grab', 'xanh sm', 'xang', 'xe ', 'bus', 'tau', 'may bay', 'cau duong', 'cano', 'pha ', 'cap treo', 'ship']],
  ['stay', ['khach san', 'homestay', 'resort', 'villa', 'nha nghi', 'phong', 'hotel', 'motel', 'cam trai', 'luu tru']],
  ['ticket', ['ve ', 'tham quan', 'so thu', 'cong vien', 'vui choi', 'khu du lich', 'show', 'bao tang', 'tro choi', 'karaoke', 'massage', 'spa ', 'tour']],
  ['drink', ['cafe', 'ca phe', 'cf ', 'coffee', 'highland', 'phuc long', 'starbucks', 'katinat', 'tra sua', 'tra ', 'sinh to', 'nuoc', 'bia', 'ruou', 'cocktail', 'pub ', 'bar ', 'milk tea']],
  ['food', ['an ', 'com ', 'pho ', 'bun', 'banh', 'lau ', 'nuong', 'hai san', 'buffet', 'mi ', 'mien', 'chao', 'xoi', 'quan', 'nha hang', 'sang', 'trua', 'toi ', 'khuya', 'oc ', 'ga ', 'bo ', 'heo', 'pizza', 'kfc', 'sushi', 'do an', 'an vat', 'trai cay', 'lotteria', 'jollibee']],
  ['shop', ['mua', 'qua ', 'cho ', 'sieu thi', 'dac san', 'luu niem', 'shop', 'tap hoa', 'thuoc', 'kem chong nang']],
];

export function categoryOf(title: string): Category {
  const t = ` ${stripAccents(title).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  if (t.trim() === '') return 'other';
  for (const [cat, keys] of RULES) {
    for (const k of keys) {
      if (t.includes(` ${k}`)) return cat;
    }
  }
  return 'other';
}
