import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';

import type { Expense, Member } from '../../db/types';
import { dateKey, formatDate, formatTime, tripDayNumber, weekdayOf } from '../../domain/dates';
import { describeSharers } from '../../domain/labels';
import { groupDigits } from '../../domain/money';
import { font, useTheme } from '../../theme/theme';
import { AvatarStack } from '../../ui/Avatar';
import { CategoryTile } from '../../ui/CategoryTile';
import { Card, Pressy } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Money } from '../../ui/Money';
import { Appear } from '../../ui/motion';
import { T } from '../../ui/Text';
import { QuickAdd } from './QuickAdd';

interface Day {
  key: string;
  ms: number;
  dayNo: number;
  total: number;
  items: Expense[];
}

export function ExpensesTab({ tripId, startDate, members, expenses, autoFocusQuick }: { tripId: number; startDate: string; members: Member[]; expenses: Expense[]; autoFocusQuick?: boolean }) {
  const { colors } = useTheme();
  const days = useMemo(() => {
    const map = new Map<string, Day>();
    const out: Day[] = [];
    for (const e of expenses) {
      const key = dateKey(e.at);
      let d = map.get(key);
      if (!d) {
        d = { key, ms: e.at, dayNo: tripDayNumber(startDate, e.at), total: 0, items: [] };
        map.set(key, d);
        out.push(d);
      }
      d.total += e.amount;
      d.items.push(e);
    }
    return out;
  }, [expenses, startDate]);
  const nameOf = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);

  const quick = <QuickAdd tripId={tripId} members={members} autoFocus={autoFocusQuick} />;

  if (expenses.length === 0) {
    return (
      <View>
      {quick}
      <Appear style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 30 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="receipt" size={28} color={colors.accent} />
        </View>
        <T v="h2" align="center" style={{ marginTop: 16 }}>
          Chưa có khoản chi
        </T>
        <T v="body" color={colors.mist} align="center" style={{ marginTop: 6 }}>
          Bấm “Khoản chi” để ghi khoản đầu tiên.{'\n'}Gõ số tiền, chọn người chia, lưu.
        </T>
      </Appear>
      </View>
    );
  }

  let n = 0;
  return (
    <View>
      {quick}
      {days.map((d) => (
        <Appear key={d.key} index={n++} style={{ marginBottom: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, paddingHorizontal: 2 }}>
            <T v="cap">
              {d.dayNo >= 1 ? `Ngày ${d.dayNo} · ` : ''}
              {weekdayOf(d.ms)} {formatDate(d.ms).slice(0, 5)}
            </T>
            <Money value={d.total} size={14} color={colors.mist} />
          </View>
          <Card style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {d.items.map((e, i) => (
              <Pressy
                key={e.id}
                scaleTo={0.98}
                onPress={() => router.push({ pathname: '/trip/[id]/expense', params: { id: String(tripId), expenseId: String(e.id) } })}
                accessibilityRole="button"
                accessibilityLabel={`Sửa ${e.title || 'khoản chi'} ${groupDigits(e.amount)} đồng`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
              >
                <CategoryTile title={e.title} size={42} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="label" style={{ fontSize: 15 }} numberOfLines={1}>
                    {e.title.trim() || 'Khoản chi'}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 }}>
                    <AvatarStack ids={e.sharerIds} all={members} size={18} max={4} />
                    <T v="small" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {describeSharers(members, e.sharerIds)}
                    </T>
                    {e.paidBy !== null && !members.find((m) => m.id === e.paidBy)?.isTreasurer ? (
                      <View style={{ backgroundColor: colors.positiveSoft, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                        <T style={{ fontFamily: font.semibold, fontSize: 10.5, color: colors.positive }}>{nameOf.get(e.paidBy) ?? '?'} ứng</T>
                      </View>
                    ) : null}
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Money value={e.amount} size={17} symbol={false} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                    {e.receiptCount > 0 ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Icon name="image" size={12} color={colors.accent} />
                        <T v="mono" style={{ fontSize: 10.5 }} color={colors.accent}>
                          {e.receiptCount}
                        </T>
                      </View>
                    ) : e.receiptsCleared ? (
                      <T v="small" style={{ fontSize: 10 }} color={colors.dim}>
                        ảnh đã dọn
                      </T>
                    ) : null}
                    <T v="mono" style={{ fontSize: 10.5 }}>
                      {formatTime(e.at)}
                    </T>
                  </View>
                </View>
              </Pressy>
            ))}
          </Card>
        </Appear>
      ))}
    </View>
  );
}
