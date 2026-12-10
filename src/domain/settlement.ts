/**
 * Quyết toán chuyến đi.
 *
 * Mô hình: người cầm quỹ (treasurer) giữ tiền cọc của mọi người.
 *  - Mỗi khoản chi được chia ĐỀU cho những người được chọn (sharerIds).
 *  - Khoản chi có thể trả từ quỹ (paidBy = null) hoặc do một thành viên ứng trước.
 *  - Với mỗi bạn bè:  đã đóng = cọc + tiền ứng trước ; phần chi = tổng các phần chia CHÍNH XÁC
 *      kết quả = đã đóng - phần chi   (> 0: người cầm quỹ hoàn lại ; < 0: bạn bè đóng thêm)
 *  - KHÔNG làm tròn lên 1.000đ. Mỗi người tự làm tròn khi chuyển khoản nếu muốn.
 *  - Tiền Việt không có đơn vị nhỏ hơn 1 đồng, nên phần chi của bạn bè được tính tới đồng
 *    gần nhất (lệch < 1đ/người). Phần lẻ đồng còn lại thuộc về người cầm quỹ để sổ luôn khớp:
 *      tổng phần chi của mọi người = tổng chi.
 *
 * Tính bằng phân số (BigInt) để không dính sai số số thực.
 */

export interface SettlementMember {
  id: number;
  name: string;
  isTreasurer: boolean;
}

export interface SettlementExpense {
  id: number;
  amount: number;
  /** null = trả từ quỹ (người cầm quỹ). */
  paidBy: number | null;
  sharerIds: number[];
}

export interface SettlementDeposit {
  memberId: number;
  amount: number;
}

export type SettlementAction = 'refund' | 'collect' | 'even' | 'holder';

export interface MemberResult {
  memberId: number;
  name: string;
  isTreasurer: boolean;
  /** Tổng cọc đã đóng. */
  deposited: number;
  /** Tổng tiền ứng trước (trả hộ cả nhóm). */
  advanced: number;
  /** deposited + advanced */
  contributed: number;
  /** Phần chi của người này, tính tới đồng (người cầm quỹ: phần còn lại để tổng khớp tổng chi). */
  share: number;
  /**
   * Bạn bè: số dương = được hoàn, số âm = phải đóng thêm.
   * Người cầm quỹ: số tiền còn giữ lại sau quyết toán (âm = phải bù thêm từ tiền túi).
   */
  balance: number;
  action: SettlementAction;
  /** |balance| */
  amount: number;
}

export interface TripSummary {
  members: MemberResult[];
  totalExpense: number;
  totalDeposits: number;
  /** Chi từ quỹ. */
  fundPaid: number;
  /** Tổng bạn bè ứng trước. */
  advancedTotal: number;
  /** Tiền mặt còn trong quỹ = tổng cọc - chi từ quỹ. */
  fundCash: number;
  totalRefund: number;
  totalCollect: number;
  /** fundCash - totalRefund + totalCollect (âm = người cầm quỹ phải bù). */
  holderNet: number;
}

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);

function gcd(a: bigint, b: bigint): bigint {
  while (b !== ZERO) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

function lcm(a: bigint, b: bigint): bigint {
  return (a / gcd(a, b)) * b;
}

/** Làm tròn phân số a/b (a >= 0) về số nguyên gần nhất. */
function roundDiv(a: bigint, b: bigint): bigint {
  return (a * TWO + b) / (b * TWO);
}

export function computeSummary(
  members: SettlementMember[],
  expenses: SettlementExpense[],
  deposits: SettlementDeposit[],
): TripSummary {
  const treasurer = members.find((m) => m.isTreasurer);
  const treasurerId = treasurer ? treasurer.id : null;
  const memberIds = new Set(members.map((m) => m.id));

  // Chuẩn hoá người trả: người cầm quỹ tự trả = trả từ quỹ.
  const norm = expenses.map((e) => {
    const sharers = Array.from(new Set(e.sharerIds.filter((id) => memberIds.has(id))));
    const paidBy = e.paidBy !== null && e.paidBy !== treasurerId && memberIds.has(e.paidBy) ? e.paidBy : null;
    return { amount: Math.max(0, Math.round(e.amount)), paidBy, sharers };
  });

  // Mẫu số chung L = BCNN của số người chia ở từng khoản.
  let L = ONE;
  for (const e of norm) {
    if (e.sharers.length > 0) L = lcm(L, BigInt(e.sharers.length));
  }

  // Tử số phần chi: share_i = num_i / L
  const num = new Map<number, bigint>();
  for (const m of members) num.set(m.id, ZERO);
  for (const e of norm) {
    const n = e.sharers.length;
    if (n === 0) continue;
    const unit = BigInt(e.amount) * (L / BigInt(n));
    for (const id of e.sharers) num.set(id, (num.get(id) ?? ZERO) + unit);
  }

  const deposited = new Map<number, number>();
  for (const m of members) deposited.set(m.id, 0);
  for (const d of deposits) {
    if (!memberIds.has(d.memberId)) continue;
    deposited.set(d.memberId, (deposited.get(d.memberId) ?? 0) + Math.round(d.amount));
  }

  const advanced = new Map<number, number>();
  for (const m of members) advanced.set(m.id, 0);
  let fundPaid = 0;
  let advancedTotal = 0;
  let totalExpense = 0;
  for (const e of norm) {
    totalExpense += e.amount;
    if (e.paidBy === null) {
      fundPaid += e.amount;
    } else {
      advancedTotal += e.amount;
      advanced.set(e.paidBy, (advanced.get(e.paidBy) ?? 0) + e.amount);
    }
  }

  const totalDeposits = Array.from(deposited.values()).reduce((a, b) => a + b, 0);
  const fundCash = totalDeposits - fundPaid;

  // Tổng các khoản có người chia (khoản không ai chia thì không ai gánh).
  let sharedTotal = 0;
  for (const e of norm) if (e.sharers.length > 0) sharedTotal += e.amount;

  const results: MemberResult[] = [];
  let totalRefund = 0;
  let totalCollect = 0;
  let friendsShare = 0;

  for (const m of members) {
    const dep = deposited.get(m.id) ?? 0;
    const adv = advanced.get(m.id) ?? 0;
    const contributed = dep + adv;

    if (m.isTreasurer) {
      results.push({
        memberId: m.id,
        name: m.name,
        isTreasurer: true,
        deposited: dep,
        advanced: adv,
        contributed,
        share: 0, // điền sau: phần còn lại
        balance: 0,
        action: 'holder',
        amount: 0,
      });
      continue;
    }

    // Phần chi chính xác, tính tới đồng gần nhất.
    const share = Number(roundDiv(num.get(m.id) ?? ZERO, L));
    friendsShare += share;
    const balance = contributed - share;
    if (balance > 0) totalRefund += balance;
    if (balance < 0) totalCollect += -balance;

    results.push({
      memberId: m.id,
      name: m.name,
      isTreasurer: false,
      deposited: dep,
      advanced: adv,
      contributed,
      share,
      balance,
      action: balance > 0 ? 'refund' : balance < 0 ? 'collect' : 'even',
      amount: Math.abs(balance),
    });
  }

  const holderNet = fundCash - totalRefund + totalCollect;
  for (const r of results) {
    if (r.isTreasurer) {
      r.share = sharedTotal - friendsShare;
      r.balance = holderNet;
      r.amount = Math.abs(holderNet);
    }
  }

  return {
    members: results,
    totalExpense,
    totalDeposits,
    fundPaid,
    advancedTotal,
    fundCash,
    totalRefund,
    totalCollect,
    holderNet,
  };
}
