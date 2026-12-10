import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { useLiveQuery } from '../../db/live';
import { clearTripReceipts, listExpenses, listReceiptStats, listTrips } from '../../db/repo';
import { formatBytes } from '../../domain/bytes';
import { todayKey } from '../../domain/dates';
import { isTripFinished } from '../../domain/tripStatus';
import { useTheme } from '../../theme/theme';
import { Button, Card, Section } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { T } from '../../ui/Text';
import { ConfirmSheet } from '../trip/PromptSheet';

interface Row {
  tripId: number;
  name: string;
  count: number;
  bytes: number;
  finished: boolean;
}

/** Dung lượng ảnh hóa đơn theo chuyến + nút giải phóng (chỉ xóa ảnh, giữ khoản chi và tổng kết). */
export function ReceiptStorage() {
  const { colors } = useTheme();
  const stats = useLiveQuery(() => listReceiptStats());
  const trips = useLiveQuery(() => listTrips());
  const [target, setTarget] = useState<{ ids: number[]; count: number; bytes: number; label: string } | null>(null);

  const rows = useMemo<Row[]>(() => {
    const today = todayKey();
    return stats
      .map((s) => {
        const t = trips.find((x) => x.id === s.tripId);
        if (!t) return null;
        const last = listExpenses(t.id).reduce<number | null>((m, e) => (m === null || e.at > m ? e.at : m), null);
        return { tripId: t.id, name: t.name, count: s.count, bytes: s.bytes, finished: isTripFinished(t, last, today) };
      })
      .filter((r): r is Row => r !== null);
  }, [stats, trips]);

  if (rows.length === 0) return null;
  const totalBytes = rows.reduce((s, r) => s + r.bytes, 0);
  const done = rows.filter((r) => r.finished);
  const doneBytes = done.reduce((s, r) => s + r.bytes, 0);

  return (
    <View>
      <Section title="Ảnh hóa đơn trên máy" style={{ marginTop: 26 }} right={<T v="small">{formatBytes(totalBytes)}</T>} />
      <Card style={{ paddingHorizontal: 14 }}>
        {rows.map((r, i) => (
          <View key={r.tripId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="label" numberOfLines={1}>
                {r.name}
              </T>
              <T v="small" style={{ marginTop: 2 }}>
                {r.count} ảnh · {formatBytes(r.bytes)}
                {r.finished ? ' · chuyến đã xong' : ''}
              </T>
            </View>
            <Button
              title="Dọn"
              variant="ghost"
              small
              onPress={() => setTarget({ ids: [r.tripId], count: r.count, bytes: r.bytes, label: `“${r.name}”` })}
            />
          </View>
        ))}
      </Card>
      {done.length > 0 ? (
        <View style={{ marginTop: 10 }}>
          <Button
            title={`Dọn ảnh các chuyến đã xong · ${formatBytes(doneBytes)}`}
            variant="ghost"
            small
            onPress={() => setTarget({ ids: done.map((d) => d.tripId), count: done.reduce((s, d) => s + d.count, 0), bytes: doneBytes, label: `${done.length} chuyến đã xong` })}
          />
        </View>
      ) : null}
      <T v="small" style={{ marginTop: 8, paddingHorizontal: 4 }}>
        Dọn ảnh chỉ xóa ảnh hóa đơn; khoản chi, số tiền và tổng kết vẫn giữ nguyên.
      </T>

      <ConfirmSheet
        visible={target !== null}
        title="Giải phóng ảnh hóa đơn?"
        message={target ? `Xóa ${target.count} ảnh (${formatBytes(target.bytes)}) của ${target.label} khỏi máy. Không thể hoàn tác.` : ''}
        confirm="Xóa ảnh"
        danger
        onClose={() => setTarget(null)}
        onConfirm={() => {
          if (target) for (const id of target.ids) clearTripReceipts(id);
          haptic.success();
          setTarget(null);
        }}
      />
    </View>
  );
}
