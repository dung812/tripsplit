/** 9_800_000 -> "9,3 MB"; 52_000 -> "51 KB". Dấu phẩy thập phân kiểu Việt. */
export function formatBytes(n: number): string {
  const v = Math.max(0, n);
  if (v < 1024) return `${Math.round(v)} B`;
  if (v < 1024 * 1024) return `${Math.max(1, Math.round(v / 1024))} KB`;
  const mb = v / (1024 * 1024);
  return `${(mb >= 100 ? Math.round(mb) : Math.round(mb * 10) / 10).toString().replace('.', ',')} MB`;
}
