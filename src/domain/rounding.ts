import { RESULT_CAPTION, resultKind, type Report } from './report';

export type ExportStep = 1000 | 5000 | 10000;

/** Chỉ dùng cho bản xuất. Nửa bước luôn nghiêng về phía người bạn. */
export function roundFriendBalance(balance: number, step: ExportStep): number {
  if (!Number.isSafeInteger(balance)) throw new Error('Số tiền không hợp lệ');
  const half = step / 2;
  return balance >= 0
    ? Math.floor((balance + half) / step) * step
    : -Math.floor((-balance + half - 1) / step) * step;
}

export function applyExportRounding(report: Report, step: ExportStep | null): Report {
  if (step === null) return report;
  let totalRefund = 0;
  let totalCollect = 0;
  const rows = report.rows.map((row) => {
    if (row.isTreasurer) return { ...row, exactBalance: row.balance, exactAmount: row.amount };
    const balance = roundFriendBalance(row.balance, step);
    if (balance > 0) totalRefund += balance;
    if (balance < 0) totalCollect -= balance;
    const changed = { ...row, exactBalance: row.balance, exactAmount: row.amount, balance, amount: Math.abs(balance), action: balance > 0 ? 'refund' as const : balance < 0 ? 'collect' as const : 'even' as const };
    const kind = resultKind(changed);
    return { ...changed, kind, caption: RESULT_CAPTION[kind] };
  });
  const holderNet = report.summary.fundCash - totalRefund + totalCollect;
  const roundedRows = rows.map((row) => {
    if (!row.isTreasurer) return row;
    const updated = { ...row, balance: holderNet, amount: Math.abs(holderNet) };
    const kind = resultKind(updated);
    return { ...updated, kind, caption: RESULT_CAPTION[kind] };
  });
  return {
    ...report,
    rows: roundedRows,
    summary: { ...report.summary, totalRefund, totalCollect, holderNet },
    rounding: { step, difference: holderNet - report.summary.holderNet, exactHolderNet: report.summary.holderNet },
  };
}
