import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLiveQuery } from '../../../db/live';
import { clearTripReceipts, deleteTrip, getReceiptStats, listPlaces, listPlanItems, renameTrip } from '../../../db/repo';
import type { Place, PlanItem } from '../../../db/types';
import { formatBytes } from '../../../domain/bytes';
import { diffDays, todayKey } from '../../../domain/dates';
import { groupDigits } from '../../../domain/money';
import { buildPlanDoc, nextUp, planDayCount, type PlanDoc } from '../../../domain/plan';
import { buildReport } from '../../../domain/report';
import { NextUpCard } from '../../../features/plan/NextUpCard';
import { PastePlacesSheet } from '../../../features/plan/PastePlacesSheet';
import { PlaceSheet } from '../../../features/plan/PlaceSheet';
import { PlanCard } from '../../../features/plan/PlanCard';
import { PlanExportSheet } from '../../../features/plan/PlanExportSheet';
import { PlanItemSheet, type PlanItemPreset } from '../../../features/plan/PlanItemSheet';
import { PlanTab, type PlanView } from '../../../features/plan/PlanTab';
import { ExpensesTab } from '../../../features/trip/ExpensesTab';
import { ExportSheet } from '../../../features/trip/ExportSheet';
import { MembersTab } from '../../../features/trip/MembersTab';
import { ConfirmSheet, PromptSheet } from '../../../features/trip/PromptSheet';
import { ShareCard } from '../../../features/trip/ShareCard';
import { onExpenseSaved } from '../../../features/trip/savedSignal';
import { SummaryTab } from '../../../features/trip/SummaryTab';
import { useTripData } from '../../../hooks/useTripData';
import { radius, useTheme } from '../../../theme/theme';
import { AvatarStack } from '../../../ui/Avatar';
import { Button, IconButton } from '../../../ui/controls';
import { Fab } from '../../../ui/Fab';
import { Header } from '../../../ui/Header';
import { Icon } from '../../../ui/Icon';
import { Money } from '../../../ui/Money';
import { Appear, useCountUp } from '../../../ui/motion';
import { Ring } from '../../../ui/Ring';
import { Segmented } from '../../../ui/Segmented';
import { Sheet, SheetAction } from '../../../ui/Sheet';
import { T } from '../../../ui/Text';

type Tab = 'expenses' | 'summary' | 'members' | 'plan';

export default function TripScreen() {
  const { id, quick } = useLocalSearchParams<{ id: string; quick?: string }>();
  const tripId = Number(id);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { trip, members, expenses, deposits, summary } = useTripData(tripId);
  const [tab, setTab] = useState<Tab>('expenses');
  const [menu, setMenu] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmFree, setConfirmFree] = useState(false);
  const receiptStats = useLiveQuery(() => getReceiptStats(tripId), [tripId]);
  const [cardReport, setCardReport] = useState<ReturnType<typeof buildReport> | null>(null);
  const [coinTick, setCoinTick] = useState(0);
  const cashBeforeEntry = useRef(summary.fundCash);
  useFocusEffect(useCallback(() => () => { cashBeforeEntry.current = summary.fundCash; }, [summary.fundCash]));
  useEffect(() => onExpenseSaved((savedTripId) => { if (savedTripId === tripId) setCoinTick((n) => n + 1); }), [tripId]);
  const cardRef = useRef<View>(null);
  const afterMenu = useRef<(() => void) | null>(null);
  const closeMenuThen = (next: () => void) => { afterMenu.current = next; setMenu(false); };

  // ---- Kế hoạch: nguồn dữ liệu riêng, không đi vào phần tính tiền ----
  const planItems = useLiveQuery(() => listPlanItems(tripId), [tripId]);
  const places = useLiveQuery(() => listPlaces(tripId), [tripId]);
  const [planView, setPlanView] = useState<PlanView>('schedule');
  const [itemEditor, setItemEditor] = useState<{ open: boolean; seq: number; item: PlanItem | null; preset?: PlanItemPreset }>({ open: false, seq: 0, item: null });
  const [placeEditor, setPlaceEditor] = useState<{ open: boolean; seq: number; place: Place | null }>({ open: false, seq: 0, place: null });
  const [paste, setPaste] = useState({ open: false, seq: 0 });
  const [planSharing, setPlanSharing] = useState(false);
  const [planCardDoc, setPlanCardDoc] = useState<PlanDoc | null>(null);
  const planCardRef = useRef<View>(null);
  const afterPlace = useRef<(() => void) | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const planDays = trip?.planDays ?? 0;
  const planDoc = useMemo(
    () => buildPlanDoc({ tripName: trip?.name ?? '', startDate: trip?.startDate ?? '2026-01-01', planDays, items: planItems, places }),
    [trip?.name, trip?.startDate, planDays, planItems, places],
  );
  const next = useMemo(() => (trip ? nextUp(planItems, trip.startDate, planDays, now) : null), [trip, planItems, planDays, now]);
  const openItem = (item: PlanItem | null, preset?: PlanItemPreset) => setItemEditor((s) => ({ open: true, seq: s.seq + 1, item, preset }));
  const openPlace = (place: Place | null) => setPlaceEditor((s) => ({ open: true, seq: s.seq + 1, place }));
  const todayDay = trip ? diffDays(trip.startDate, todayKey()) + 1 : 0;
  const dayCount = planDayCount(planDays, planItems);

  const report = useMemo(
    () =>
      buildReport({
        tripName: trip?.name ?? '',
        startDate: trip?.startDate ?? '2026-01-01',
        members: members.map((m) => ({ id: m.id, name: m.name, isTreasurer: m.isTreasurer })),
        expenses,
        deposits,
        summary,
      }),
    [trip, members, expenses, deposits, summary],
  );

  if (!trip) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const indexOf = (mid: number) => members.findIndex((m) => m.id === mid);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        left={<IconButton name="back" label="Quay lại" onPress={() => router.back()} />}
        title={trip.name}
        right={<IconButton name="more" label="Tùy chọn chuyến đi" onPress={() => setMenu(true)} />}
      />

      <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
          <Appear>
            <FundHero key={coinTick} summary={summary} members={members} fromCash={coinTick > 0 ? cashBeforeEntry.current : undefined} />
          </Appear>
          {next && tab !== 'plan' ? (
            <Appear index={1}>
              <NextUpCard
                next={next}
                place={next.item.placeId !== null ? places.find((p) => p.id === next.item.placeId) : undefined}
                onPress={() => {
                  setPlanView('schedule');
                  setTab('plan');
                }}
              />
            </Appear>
          ) : null}
        </View>
        <View style={{ backgroundColor: colors.bg, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 }}>
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'expenses', label: 'Khoản chi' },
              { value: 'summary', label: 'Tổng kết' },
              { value: 'members', label: 'Thành viên' },
              { value: 'plan', label: 'Kế hoạch' },
            ]}
          />
        </View>
        <View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
          <Appear key={tab} rise={12}>
            {tab === 'expenses' ? <ExpensesTab tripId={tripId} startDate={trip.startDate} members={members} expenses={expenses} autoFocusQuick={quick === '1'} /> : null}
            {tab === 'summary' ? <SummaryTab summary={summary} members={members} report={report} /> : null}
            {tab === 'members' ? (
              <MembersTab tripId={tripId} defaultDeposit={trip.defaultDeposit} members={members} deposits={deposits} summary={summary} />
            ) : null}
            {tab === 'plan' ? (
              <PlanTab
                tripId={tripId}
                startDate={trip.startDate}
                planDays={planDays}
                items={planItems}
                places={places}
                view={planView}
                onViewChange={setPlanView}
                onEditItem={openItem}
                onEditPlace={openPlace}
                onPaste={() => setPaste((s) => ({ open: true, seq: s.seq + 1 }))}
                onShare={() => setPlanSharing(true)}
              />
            ) : null}
          </Appear>
        </View>
      </ScrollView>
      {coinTick > 0 ? <FlyingCoin key={coinTick} /> : null}

      {tab === 'expenses' ? <Fab label="Khoản chi" onPress={() => router.push({ pathname: '/trip/[id]/expense', params: { id: String(tripId) } })} /> : null}
      {tab === 'plan' ? (
        <Fab
          key={planView}
          label={planView === 'schedule' ? 'Hoạt động' : 'Địa điểm'}
          onPress={() => (planView === 'schedule' ? openItem(null, { day: todayDay >= 1 && todayDay <= dayCount ? todayDay : 1 }) : openPlace(null))}
        />
      ) : null}
      {tab === 'summary' ? (
        <LinearGradient
          colors={[`${colors.bg}00`, colors.bg]}
          locations={[0, 0.35]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 30, paddingBottom: 16 + insets.bottom }}
          pointerEvents="box-none"
        >
          <Button title="Xuất báo cáo" icon="share" onPress={() => setExporting(true)} />
        </LinearGradient>
      ) : null}

      {/* Ảnh bảng để chụp khi xuất PNG – đặt ngoài màn hình. */}
      <View style={{ position: 'absolute', left: -5000, top: 0 }} pointerEvents="none">
        <ShareCard ref={cardRef} report={cardReport ?? report} indexOf={indexOf} />
      </View>

      {planSharing ? (
        <View style={{ position: 'absolute', left: -5000, top: 0 }} pointerEvents="none">
          <PlanCard ref={planCardRef} doc={planCardDoc ?? planDoc} />
        </View>
      ) : null}

      <PlanItemSheet
        key={`item-${itemEditor.seq}`}
        visible={itemEditor.open}
        onClose={() => setItemEditor((s) => ({ ...s, open: false }))}
        tripId={tripId}
        startDate={trip.startDate}
        dayCount={dayCount}
        places={places}
        item={itemEditor.item}
        preset={itemEditor.preset}
      />
      <PlaceSheet
        key={`place-${placeEditor.seq}`}
        visible={placeEditor.open}
        onClose={() => setPlaceEditor((s) => ({ ...s, open: false }))}
        onClosed={() => {
          const then = afterPlace.current;
          afterPlace.current = null;
          then?.();
        }}
        tripId={tripId}
        place={placeEditor.place}
        scheduledCount={placeEditor.place ? planItems.filter((i) => i.placeId === placeEditor.place?.id).length : 0}
        onSchedule={(p) => {
          afterPlace.current = () => openItem(null, { title: p.name, placeId: p.id, day: todayDay >= 1 && todayDay <= dayCount ? todayDay : 1 });
          setPlaceEditor((s) => ({ ...s, open: false }));
        }}
      />
      <PastePlacesSheet
        key={`paste-${paste.seq}`}
        visible={paste.open}
        onClose={() => setPaste((s) => ({ ...s, open: false }))}
        tripId={tripId}
        existingNames={places.map((p) => p.name)}
      />
      <PlanExportSheet visible={planSharing} onClose={() => setPlanSharing(false)} doc={planDoc} cardRef={planCardRef} onCardDoc={setPlanCardDoc} />

      <ExportSheet visible={exporting} onClose={() => setExporting(false)} report={report} cardRef={cardRef} onCardReport={setCardReport} />

      <Sheet visible={menu} onClose={() => setMenu(false)} onClosed={() => { const next = afterMenu.current; afterMenu.current = null; next?.(); }} title={trip.name}>
        <SheetAction
          label="Xuất báo cáo"
          icon={<Icon name="share" size={20} color={colors.text} />}
          onPress={() => {
            closeMenuThen(() => setExporting(true));
          }}
        />
        <SheetAction
          label="Chia sẻ kế hoạch"
          icon={<Icon name="cal" size={20} color={colors.text} />}
          onPress={() => {
            closeMenuThen(() => setPlanSharing(true));
          }}
        />
        <SheetAction
          label="Đổi tên chuyến"
          icon={<Icon name="edit" size={20} color={colors.text} />}
          onPress={() => {
            closeMenuThen(() => setRenaming(true));
          }}
        />
        {receiptStats.count > 0 ? (
          <SheetAction
            label={`Giải phóng ảnh hóa đơn · ${receiptStats.count} ảnh · ${formatBytes(receiptStats.bytes)}`}
            icon={<Icon name="image" size={20} color={colors.text} />}
            onPress={() => {
              closeMenuThen(() => setConfirmFree(true));
            }}
          />
        ) : null}
        <SheetAction
          label="Xóa chuyến đi"
          danger
          icon={<Icon name="trash" size={20} color={colors.danger} />}
          onPress={() => {
            closeMenuThen(() => setConfirmDelete(true));
          }}
        />
      </Sheet>

      <PromptSheet
        visible={renaming}
        title="Đổi tên chuyến"
        initial={trip.name}
        onClose={() => setRenaming(false)}
        onSubmit={(t) => {
          renameTrip(tripId, t);
          setRenaming(false);
        }}
      />
      <ConfirmSheet
        visible={confirmFree}
        title="Giải phóng ảnh hóa đơn?"
        message={`Xóa ${receiptStats.count} ảnh (${formatBytes(receiptStats.bytes)}) của “${trip.name}” khỏi máy. Khoản chi, số tiền, cọc và tổng kết vẫn giữ nguyên. Không thể hoàn tác: xuất PDF trước nếu muốn giữ ảnh.`}
        confirm="Xóa ảnh"
        danger
        onClose={() => setConfirmFree(false)}
        onConfirm={() => {
          clearTripReceipts(tripId);
          setConfirmFree(false);
        }}
      />
      <ConfirmSheet
        visible={confirmDelete}
        title="Xóa chuyến đi?"
        message={`“${trip.name}” cùng toàn bộ khoản chi, cọc, kế hoạch và ảnh hóa đơn sẽ bị xóa vĩnh viễn.`}
        confirm="Xóa chuyến"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteTrip(tripId);
          router.replace('/');
        }}
      />
    </View>
  );
}

function FlyingCoin() {
  const { colors } = useTheme();
  const { height, width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: reduce ? 120 : 600 }); }, [p, reduce]);
  const a = useAnimatedStyle(() => ({
    opacity: p.value < 0.85 ? 1 : (1 - p.value) / 0.15,
    transform: [{ translateX: reduce ? 0 : -p.value * (width - 160) }, { translateY: reduce ? 0 : -p.value * (height - 280) }, { scale: reduce ? 1 : 1 - p.value * 0.35 }],
  }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 36, bottom: 120, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 5 }, a]}><Icon name="coin" color={colors.accentInk} size={20} /></Animated.View>;
}

function FundHero({ summary, members, fromCash }: { summary: ReturnType<typeof useTripData>['summary']; members: ReturnType<typeof useTripData>['members']; fromCash?: number }) {
  const { colors } = useTheme();
  const cash = useCountUp(summary.fundCash, { fromValue: fromCash });
  const used = summary.totalDeposits > 0 ? summary.fundPaid / summary.totalDeposits : 0;
  const neg = summary.fundCash < 0;
  return (
    <LinearGradient colors={colors.heroGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.line2, padding: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T v="cap" style={{ fontSize: 10 }} color={neg ? colors.negative : colors.mist}>
            {neg ? 'Quỹ đang âm' : 'Quỹ còn trong tay'}
          </T>
          <Money value={summary.fundCash} text={cash.text} size={Math.abs(summary.fundCash) >= 100_000_000 ? 28 : 38} color={neg ? colors.negative : colors.text} style={{ marginTop: 6 }} />
        </View>
        <Ring pct={used} empty={summary.totalDeposits === 0} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line }}>
        <View style={{ flex: 1 }}>
          <T v="cap" style={{ fontSize: 9 }}>
            Đã thu cọc
          </T>
          <T v="num" size={16} style={{ marginTop: 4 }}>
            {groupDigits(summary.totalDeposits)}
          </T>
          {summary.totalDeposits === 0 ? <T v="small">Chưa có cọc</T> : null}
        </View>
        <View style={{ flex: 1 }}>
          <T v="cap" style={{ fontSize: 9 }}>
            Tổng chi
          </T>
          <T v="num" size={16} style={{ marginTop: 4 }}>
            {groupDigits(summary.totalExpense)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T v="cap" style={{ fontSize: 9 }}>
            Thành viên
          </T>
          <View style={{ marginTop: 4 }}>
            <AvatarStack ids={members.map((m) => m.id)} all={members} size={22} />
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}
