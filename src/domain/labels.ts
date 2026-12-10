
/** Mô tả ngắn gọn ai cùng chia khoản chi: "Tất cả", "Trừ Đức", "Hoàng, Đức"... */
export function describeSharers(
  members: { id: number; name: string }[],
  sharerIds: number[],
): string {
  const set = new Set(sharerIds);
  const included = members.filter((m) => set.has(m.id));
  const excluded = members.filter((m) => !set.has(m.id));
  if (included.length === 0) return 'Không ai';
  if (excluded.length === 0) return 'Tất cả';
  if (excluded.length <= 2 && excluded.length < included.length) {
    return `Trừ ${excluded.map((m) => m.name).join(', ')}`;
  }
  return included.map((m) => m.name).join(', ');
}
