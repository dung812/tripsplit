import { useMemo } from 'react';

import { useLiveQuery } from '../db/live';
import { getTrip, listDeposits, listExpenses, listMembers } from '../db/repo';
import { computeSummary } from '../domain/settlement';

/** Gom toàn bộ dữ liệu của một chuyến + tính tổng kết. */
export function useTripData(tripId: number) {
  const trip = useLiveQuery(() => getTrip(tripId), [tripId]);
  const members = useLiveQuery(() => listMembers(tripId), [tripId]);
  const expenses = useLiveQuery(() => listExpenses(tripId), [tripId]);
  const deposits = useLiveQuery(() => listDeposits(tripId), [tripId]);

  const summary = useMemo(
    () =>
      computeSummary(
        members.map((m) => ({ id: m.id, name: m.name, isTreasurer: m.isTreasurer })),
        expenses.map((e) => ({ id: e.id, amount: e.amount, paidBy: e.paidBy, sharerIds: e.sharerIds })),
        deposits.map((d) => ({ memberId: d.memberId, amount: d.amount })),
      ),
    [members, expenses, deposits],
  );

  return { trip, members, expenses, deposits, summary };
}
