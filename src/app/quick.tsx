import { router } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { listExpenses, listTrips } from '../db/repo';
import { formatKey, todayKey } from '../domain/dates';
import { ongoingTrips } from '../domain/quickTrip';
import { useTheme } from '../theme/theme';
import { Card, IconButton, Pressy } from '../ui/controls';
import { Header } from '../ui/Header';
import { Icon } from '../ui/Icon';
import { T } from '../ui/Text';

function openTrip(id: number) {
  router.replace({ pathname: '/trip/[id]', params: { id: String(id), quick: '1' } });
}

/**
 * Đích của phím tắt giữ icon và widget "Thêm khoản chi".
 * Có đúng một chuyến đang đi thì mở thẳng chuyến đó với ô Nhập nhanh đã bật bàn phím.
 * Nhiều chuyến (hoặc chưa có chuyến nào đang đi) thì cho chọn.
 */
export default function QuickRoute() {
  const { colors } = useTheme();
  const { trips, candidates } = useMemo(() => {
    const all = listTrips();
    const last = (id: number) => listExpenses(id).reduce<number | null>((m, e) => (m === null || e.at > m ? e.at : m), null);
    return { trips: all, candidates: ongoingTrips(all, last, todayKey()) };
  }, []);

  const only = candidates.length === 1 ? candidates[0] : trips.length === 1 ? trips[0] : null;
  useEffect(() => {
    if (trips.length === 0) router.replace('/');
    else if (only) openTrip(only.id);
  }, [trips.length, only]);

  if (trips.length === 0 || only) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const list = candidates.length > 0 ? candidates : trips.slice(0, 6);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header left={<IconButton name="back" label="Về trang chủ" onPress={() => router.replace('/')} />} title="Thêm khoản chi cho chuyến nào?" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8 }}>
        <Card style={{ paddingHorizontal: 14 }}>
          {list.map((t, i) => (
            <Pressy
              key={t.id}
              onPress={() => openTrip(t.id)}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={`Thêm khoản chi cho ${t.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="label" style={{ fontSize: 16 }} numberOfLines={1}>
                  {t.name}
                </T>
                <T v="small" style={{ marginTop: 2 }}>
                  Từ {formatKey(t.startDate)} · {t.memberCount} người
                </T>
              </View>
              <Icon name="chev" size={18} color={colors.dim} />
            </Pressy>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
