import { LinearGradient } from 'expo-linear-gradient';
import { useQuickActionRouting } from 'expo-quick-actions/router';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLiveQuery } from '../db/live';
import { getSetting, listTrips, setSetting } from '../db/repo';
import type { TripListItem } from '../db/types';
import { formatKey, todayKey, tripDayNumber } from '../domain/dates';
import { formatVND } from '../domain/money';
import { Onboarding } from '../features/Onboarding';
import { font, radius, useTheme } from '../theme/theme';
import { AvatarStack } from '../ui/Avatar';
import { Button, Card, IconButton, Pressy, Section } from '../ui/controls';
import { Fab } from '../ui/Fab';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { Money } from '../ui/Money';
import { Appear, Bar, useCountUp } from '../ui/motion';
import { T } from '../ui/Text';

export default function Home() {
  // Phím tắt giữ icon app ("Thêm khoản chi") mở /quick; màn này luôn nằm dưới cùng của stack nên nhận được cả khi mở nguội.
  useQuickActionRouting();
  // Đọc cờ đồng bộ ngay lần render đầu => không nháy màn hình.
  const [onboarded, setOnboarded] = useState(() => getSetting('onboarded') === '1');

  if (!onboarded) {
    return (
      <Onboarding
        onDone={() => {
          setSetting('onboarded', '1');
          setOnboarded(true);
        }}
      />
    );
  }
  return <TripList />;
}

function TripList() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const trips = useLiveQuery(() => listTrips());
  const [current, ...rest] = trips;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Logo size={24} />
        <T v="title" style={{ fontSize: 18, flex: 1 }}>
          Chia tiền nhóm
        </T>
        <IconButton name="help" label="Hướng dẫn sử dụng" onPress={() => router.push('/guide')} />
        <IconButton name="gear" label="Cài đặt" onPress={() => router.push('/settings')} />
      </View>

      {trips.length === 0 ? (
        <Empty />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 14, paddingBottom: 120 + insets.bottom }}>
          <Appear index={0}>
            <Section title="Chuyến gần nhất" />
            <HeroTrip trip={current} />
          </Appear>
          {rest.length > 0 ? (
            <Appear index={1}>
              <Section title="Chuyến trước" style={{ marginTop: 26 }} />
            </Appear>
          ) : null}
          {rest.map((t, i) => (
            <Appear key={t.id} index={i + 2}>
              <TripRow trip={t} />
            </Appear>
          ))}
        </ScrollView>
      )}

      {trips.length > 0 ? <Fab label="Chuyến mới" onPress={() => router.push('/trip/new')} /> : null}
    </View>
  );
}

function HeroTrip({ trip }: { trip: TripListItem }) {
  const { colors } = useTheme();
  const total = useCountUp(trip.totalExpense);
  const used = trip.totalDeposits > 0 ? trip.fundPaid / trip.totalDeposits : 0;
  const dayNo = tripDayNumber(trip.startDate, Date.now());
  const ongoing = dayNo >= 1 && dayNo <= 30;
  const fundLeft = trip.totalDeposits - trip.fundPaid;
  return (
    <Pressy onPress={() => router.push(`/trip/${trip.id}`)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Mở chuyến ${trip.name}`}>
      <LinearGradient
        colors={colors.heroGrad}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.line2, padding: 20 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <T v="display" style={{ flex: 1 }} numberOfLines={2}>
            {trip.name}
          </T>
          {ongoing ? (
            <View style={{ backgroundColor: colors.accentSoft, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, marginTop: 6 }}>
              <T style={{ fontFamily: font.bold, fontSize: 11, color: colors.accent }}>{trip.startDate === todayKey() ? 'Hôm nay' : `Ngày ${dayNo}`}</T>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Icon name="cal" size={14} color={colors.mist} />
          <T v="small">
            Từ {formatKey(trip.startDate)} · {trip.memberCount} người · {trip.expenseCount} khoản
          </T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 18 }}>
          <View style={{ flex: 1 }}>
            <T v="cap" style={{ fontSize: 10 }}>
              Tổng chi
            </T>
            <Money value={trip.totalExpense} text={total.text} size={32} style={{ marginTop: 4 }} />
          </View>
          <AvatarStack ids={trip.members.map((m) => m.id)} all={trip.members} size={30} />
        </View>
        <Bar value={used} color={colors.accent} track={colors.line2} height={5} style={{ marginTop: 16 }} delay={200} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <T v="small" style={{ fontSize: 11.5 }}>
            Quỹ còn {formatVND(fundLeft)}
          </T>
          <T v="small" style={{ fontSize: 11.5 }}>
            {Math.round(used * 100)}% cọc
          </T>
        </View>
      </LinearGradient>
    </Pressy>
  );
}

function TripRow({ trip }: { trip: TripListItem }) {
  const { colors } = useTheme();
  const [y, m] = trip.startDate.split('-');
  return (
    <Pressy onPress={() => router.push(`/trip/${trip.id}`)} scaleTo={0.98} style={{ marginBottom: 10 }} accessibilityRole="button" accessibilityLabel={`Mở chuyến ${trip.name}`}>
      <Card style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="label" style={{ fontSize: 15 }} numberOfLines={1}>
            {trip.name}
          </T>
          <T v="small" style={{ marginTop: 3 }}>
            {m}/{y} · {trip.memberCount} người
          </T>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Money value={trip.totalExpense} size={17} symbol={false} />
          <AvatarStack ids={trip.members.map((x) => x.id)} all={trip.members} size={20} max={4} />
        </View>
        <Icon name="chev" size={18} color={colors.dim} />
      </Card>
    </Pressy>
  );
}

function Empty() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28 }}>
      <Appear index={0} style={{ alignItems: 'center' }}>
        <View style={{ width: 120, height: 120, borderRadius: 60, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 1, borderColor: `${colors.accent}55`, alignItems: 'center', justifyContent: 'center' }}>
            <Logo size={40} gap={4} />
          </View>
        </View>
        <T v="h1" align="center" style={{ marginTop: 26 }}>
          Chưa có chuyến nào
        </T>
        <T v="body" color={colors.mist} align="center" style={{ marginTop: 8 }}>
          Tạo chuyến, thêm bạn bè và tiền cọc.{'\n'}Mỗi lần chi tiêu chỉ cần vài chạm.
        </T>
      </Appear>
      <Appear index={2} style={{ marginTop: 30, gap: 12 }}>
        <Button title="Tạo chuyến đầu tiên" icon="plus" onPress={() => router.push('/trip/new')} />
      </Appear>
    </View>
  );
}
