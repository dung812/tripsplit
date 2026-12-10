import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLiveQuery } from '../../../db/live';
import { createExpenses, deleteExpense, deleteTemplate, getExpense, listMembers, listReceipts, listTemplates, saveExpense, saveTemplate, topTitles, updateExpenseReceipts } from '../../../db/repo';
import type { ExpenseTemplate, Member, Receipt } from '../../../db/types';
import { categoryOf } from '../../../domain/category';
import { dateKey, formatTime, repeatDaily, todayKey, weekdayOf, withDateKey, withTimeOf } from '../../../domain/dates';
import { amountToDigits, digitsToAmount, formatVND, groupDigits } from '../../../domain/money';
import { deleteReceiptFiles, type StoredPhoto } from '../../../features/receipts/receiptStorage';
import { ReceiptsSection } from '../../../features/receipts/ReceiptsSection';
import { ConfirmSheet } from '../../../features/trip/PromptSheet';
import { announceExpenseSaved } from '../../../features/trip/savedSignal';
import { font, memberHue, motion, radius, useTheme } from '../../../theme/theme';
import { AmountField, type AmountFieldHandle } from '../../../ui/AmountField';
import { Avatar } from '../../../ui/Avatar';
import { CATEGORY, CategoryTile } from '../../../ui/CategoryTile';
import { Button, Chip, IconButton, Section } from '../../../ui/controls';
import { haptic } from '../../../ui/haptics';
import { Icon } from '../../../ui/Icon';
import { Appear } from '../../../ui/motion';
import { T } from '../../../ui/Text';

/** Avatar bật/tắt: nảy lò xo 0.9 → 1 khi chạm, có dấu tích khi được chọn. */
function SharerToggle({ m, index, on, onPress }: { m: Member; index: number; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        if (!reduce) s.value = withSequence(withTiming(0.88, { duration: motion.press }), withSpring(1, { damping: 9, stiffness: 300 }));
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={m.name}
      style={{ alignItems: 'center', width: 70 }}
    >
      <Animated.View style={a}>
        <Avatar name={m.name} index={index} isTreasurer={m.isTreasurer} size={52} off={!on} dot={false} />
        {on ? (
          <View
            style={{
              position: 'absolute',
              right: -3,
              bottom: -3,
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.accent,
              borderWidth: 2,
              borderColor: colors.bg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="check" size={12} color={colors.accentInk} strokeWidth={3} />
          </View>
        ) : null}
      </Animated.View>
      <T v="small" numberOfLines={1} color={on ? colors.text : colors.dim} style={{ marginTop: 6, fontFamily: font.medium, textDecorationLine: on ? 'none' : 'line-through' }}>
        {m.name}
      </T>
    </Pressable>
  );
}

export default function ExpenseScreen() {
  const { id, expenseId, fromId } = useLocalSearchParams<{ id: string; expenseId?: string; fromId?: string }>();
  const tripId = Number(id);
  const editingId = expenseId ? Number(expenseId) : null;
  /** Nhân bản: mở màn "khoản chi mới" với dữ liệu điền sẵn từ khoản này, giờ là bây giờ. */
  const dupId = !editingId && fromId ? Number(fromId) : null;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const members = useLiveQuery(() => listMembers(tripId), [tripId]);
  const suggestionsAll = useLiveQuery(() => topTitles(12));
  const templates = useLiveQuery(() => listTemplates(tripId), [tripId]);
  const existing = useMemo(() => {
    const src = editingId ?? dupId;
    return src ? getExpense(src) : null;
  }, [editingId, dupId]);

  const init = existing ? amountToDigits(existing.amount) : { digits: '', thousands: true };
  const [digits, setDigits] = useState(init.digits);
  const [thousands, setThousands] = useState(init.thousands);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [sharerIds, setSharerIds] = useState<number[]>(() => (existing ? existing.sharerIds : members.map((m) => m.id)));
  const [paidBy, setPaidBy] = useState<number | null>(existing?.paidBy ?? null);
  const [at, setAt] = useState<number>(existing && !dupId ? existing.at : Date.now());
  const [atTouched, setAtTouched] = useState(false);
  const [flash, setFlash] = useState<{ k: number; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [repeat, setRepeat] = useState(1);
  const [tplDel, setTplDel] = useState<ExpenseTemplate | null>(null);

  // Ảnh hóa đơn: ảnh mới là file tạm cho tới khi bấm Lưu; rời màn hình mà không lưu thì xóa file tạm.
  const [keptReceipts, setKeptReceipts] = useState<Receipt[]>(() => (editingId ? listReceipts(editingId) : []));
  const [removeIds, setRemoveIds] = useState<number[]>([]);
  const [newPhotos, setNewPhotos] = useState<StoredPhoto[]>([]);
  const pendingFiles = useRef<string[]>([]);
  pendingFiles.current = newPhotos.map((p) => p.file);
  useEffect(() => () => deleteReceiptFiles(pendingFiles.current), []);
  const visibleKept = keptReceipts.filter((r) => !removeIds.includes(r.id));
  const amountRef = useRef<AmountFieldHandle>(null);
  const titleRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);

  const amount = digitsToAmount(digits, thousands);
  const n = sharerIds.length;
  const valid = amount > 0 && n > 0;
  const friends = members.filter((m) => !m.isTreasurer);
  const allSelected = members.length > 0 && n === members.length;

  const suggestions = useMemo(() => {
    const t = title.trim().toLowerCase();
    return suggestionsAll.filter((s) => s.toLowerCase() !== t && (t === '' || s.toLowerCase().includes(t))).slice(0, 8);
  }, [suggestionsAll, title]);

  const toggle = (mid: number) => setSharerIds((cur) => (cur.includes(mid) ? cur.filter((x) => x !== mid) : [...cur, mid]));

  const pick = (mode: 'date' | 'time') => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: new Date(at),
      mode,
      is24Hour: true,
      onChange: (ev, date) => {
        if (ev.type !== 'set' || !date) return;
        setAt((current) => mode === 'date' ? withDateKey(current, dateKey(date.getTime())) : withTimeOf(current, date.getTime()));
        setAtTouched(true);
      },
    });
  };

  const applyTemplate = (t: ExpenseTemplate) => {
    const ids = new Set(members.map((m) => m.id));
    const d = amountToDigits(t.amount);
    setDigits(d.digits);
    setThousands(d.thousands);
    setTitle(t.title);
    const picked = t.shareAll ? members.map((m) => m.id) : t.sharerIds.filter((x) => ids.has(x));
    setSharerIds(picked.length > 0 ? picked : members.map((m) => m.id));
    setPaidBy(t.paidBy !== null && ids.has(t.paidBy) ? t.paidBy : null);
    haptic.select();
  };

  const saveAsTemplate = () => {
    if (!valid || !title.trim()) return;
    saveTemplate({ tripId, title, amount, paidBy, shareAll: allSelected, sharerIds });
    haptic.success();
    setFlash({ k: Date.now(), text: `Đã lưu mẫu “${title.trim()}”` });
  };

  const dayLabelOf = (ms: number) => `${dateKey(ms).slice(8)}/${dateKey(ms).slice(5, 7)}`;
  const times = !editingId && repeat > 1 ? repeatDaily(at, repeat) : [at];

  const save = (again: boolean) => {
    if (!valid) return;
    let savedId: number;
    if (!editingId && times.length > 1) {
      savedId = createExpenses(times.map((t) => ({ tripId, title, amount, paidBy, at: t, sharerIds })))[0];
    } else {
      savedId = saveExpense({ id: editingId ?? undefined, tripId, title, amount, paidBy, at, sharerIds });
    }
    if (newPhotos.length > 0 || removeIds.length > 0) {
      // Ảnh gắn vào khoản đầu tiên (khi lặp nhiều ngày). File đã thuộc DB nên bỏ khỏi danh sách dọn khi rời màn.
      updateExpenseReceipts(savedId, newPhotos, removeIds);
      pendingFiles.current = [];
      setNewPhotos([]);
      setRemoveIds([]);
      setKeptReceipts(again && !editingId ? [] : listReceipts(savedId));
    }
    haptic.success();
    if (again && !editingId) {
      const many = times.length > 1 ? ` × ${times.length} ngày` : '';
      setFlash({ k: Date.now(), text: `Đã lưu ${formatVND(amount)}${many}${title.trim() ? ` · ${title.trim()}` : ''}` });
      setRepeat(1);
      setDigits('');
      setThousands(true);
      setTitle('');
      if (!atTouched) setAt(Date.now());
      amountRef.current?.focus();
    } else {
      router.back();
      setTimeout(() => announceExpenseSaved(tripId), 260);
    }
  };

  const dayLabel = dateKey(at) === todayKey() ? `Hôm nay, ${dateKey(at).slice(8)}/${dateKey(at).slice(5, 7)}` : `${weekdayOf(at)}, ${dateKey(at).slice(8)}/${dateKey(at).slice(5, 7)}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T v="title" style={{ flex: 1, fontSize: 18 }}>
          {editingId ? 'Sửa khoản chi' : dupId ? 'Nhân bản khoản chi' : 'Khoản chi mới'}
        </T>
        {editingId ? (
          <IconButton
            name="copy"
            label="Nhân bản khoản chi"
            onPress={() => router.replace({ pathname: '/trip/[id]/expense', params: { id: String(tripId), fromId: String(editingId) } })}
          />
        ) : null}
        {editingId ? <IconButton name="trash" label="Xóa khoản chi" color={colors.danger} onPress={() => setConfirmDel(true)} /> : null}
        <IconButton name="close" label="Đóng" onPress={() => router.back()} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {flash ? (
          <Appear key={flash.k} rise={-10}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.positiveSoft, marginBottom: 12 }}>
              <Icon name="check" size={18} color={colors.positive} strokeWidth={2.6} />
              <T v="label" color={colors.positive} style={{ flex: 1 }} numberOfLines={1}>
                {flash.text}
              </T>
            </View>
          </Appear>
        ) : null}

        {!editingId && templates.length > 0 ? (
          <View style={{ marginBottom: 18 }}>
            <Section title="Mẫu có sẵn" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {templates.map((t) => (
                <Chip key={t.id} label={`${t.title} · ${groupDigits(t.amount)}`} icon={CATEGORY[categoryOf(t.title)].icon} onPress={() => applyTemplate(t)} onLongPress={() => setTplDel(t)} />
              ))}
            </ScrollView>
            <T v="small" style={{ marginTop: 6 }} color={colors.dim}>
              Chạm để điền sẵn, giữ để xóa mẫu.
            </T>
          </View>
        ) : null}

        <AmountField
          ref={amountRef}
          digits={digits}
          onChangeDigits={setDigits}
          thousands={thousands}
          onChangeThousands={setThousands}
          autoFocus={!editingId}
          onSubmit={() => titleRef.current?.focus()}
        />

        <Section title="Chi cho việc gì" style={{ marginTop: 22 }} />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            height: 58,
            paddingLeft: 8,
            paddingRight: 14,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.line2,
          }}
        >
          <CategoryTile title={title} size={40} />
          <TextInput
            ref={titleRef}
            value={title}
            onChangeText={setTitle}
            placeholder="VD: ăn sáng, vé, highland…"
            placeholderTextColor={colors.dim}
            returnKeyType="done"
            style={{ flex: 1, color: colors.text, fontFamily: font.semibold, fontSize: 16.5, paddingVertical: 0 }}
          />
          {title ? (
            <Pressable onPress={() => setTitle('')} hitSlop={14} accessibilityRole="button" accessibilityLabel="Xóa tên khoản chi">
              <Icon name="close" size={16} color={colors.mist} />
            </Pressable>
          ) : null}
        </View>
        {suggestions.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginTop: 10, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            {suggestions.map((s) => (
              <Chip key={s} label={s} icon={CATEGORY[categoryOf(s)].icon} onPress={() => setTitle(s)} />
            ))}
          </ScrollView>
        ) : null}

        <Section
          title="Ai cùng chia"
          style={{ marginTop: 24 }}
          right={
            <Pressable onPress={() => setSharerIds(members.map((m) => m.id))} hitSlop={10} disabled={allSelected}>
              <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: allSelected ? colors.dim : colors.accent }}>Chọn tất cả</T>
            </Pressable>
          }
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: members.length <= 4 ? 'space-between' : 'flex-start', rowGap: 14 }}>
          {members.map((m, i) => (
            <SharerToggle key={m.id} m={m} index={i} on={sharerIds.includes(m.id)} onPress={() => toggle(m.id)} />
          ))}
        </View>
        <View
          style={{
            marginTop: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            paddingHorizontal: 14,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 3, width: 76 }}>
            {members
              .map((m, i) => ({ m, i }))
              .filter(({ m }) => sharerIds.includes(m.id))
              .map(({ m, i }) => (
                <View key={m.id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: memberHue(colors, i, m.isTreasurer) }} />
              ))}
            {n === 0 ? <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line2 }} /> : null}
          </View>
          {n === 0 ? (
            <T v="small" color={colors.danger}>
              Chọn ít nhất 1 người.
            </T>
          ) : (
            <T v="small" style={{ flex: 1 }}>
              Mỗi người{' '}
              <T v="num" size={15} color={colors.text}>
                {amount > 0 ? groupDigits(Math.round(amount / n)) : '—'}
              </T>
              {amount > 0 ? ' ₫' : ''} · {n} người
            </T>
          )}
        </View>

        {friends.length > 0 ? (
          <>
            <Section title="Ai trả tiền" style={{ marginTop: 24 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Quỹ" icon="wallet" selected={paidBy === null} onPress={() => setPaidBy(null)} />
              {friends.map((m) => (
                <Chip key={m.id} label={`${m.name} ứng`} selected={paidBy === m.id} onPress={() => setPaidBy(m.id)} />
              ))}
            </View>
            {paidBy !== null ? (
              <T v="small" style={{ marginTop: 8 }}>
                Khoản này không trừ vào quỹ; {friends.find((f) => f.id === paidBy)?.name} sẽ được tính là đã đóng thêm.
              </T>
            ) : null}
          </>
        ) : null}

        <Section title="Thời gian" style={{ marginTop: 24 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label={dayLabel} icon="cal" onPress={() => pick('date')} />
          <Chip label={formatTime(at)} icon="clock" onPress={() => pick('time')} />
        </View>

        <ReceiptsSection
          kept={visibleKept}
          added={newPhotos}
          cleared={!!existing?.receiptsCleared && !dupId}
          onAdd={(p) => setNewPhotos((cur) => [...cur, p])}
          onRemoveKept={(rid) => setRemoveIds((cur) => [...cur, rid])}
          onRemoveAdded={(file) => {
            deleteReceiptFiles([file]);
            setNewPhotos((cur) => cur.filter((p) => p.file !== file));
          }}
          onError={(msg) => setFlash({ k: Date.now(), text: msg })}
        />

        {!editingId ? (
          <>
            <Section title="Lặp lại hằng ngày" style={{ marginTop: 24 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Chip label="−" onPress={() => setRepeat((r) => Math.max(1, r - 1))} />
              <T v="label" style={{ flex: 1, textAlign: 'center' }}>
                {repeat === 1 ? 'Không lặp' : `${repeat} ngày liên tiếp`}
              </T>
              <Chip label="+" onPress={() => setRepeat((r) => Math.min(31, r + 1))} />
            </View>
            {times.length > 1 ? (
              <T v="small" style={{ marginTop: 8 }}>
                Tạo {times.length} khoản, từ {dayLabelOf(times[0])} đến {dayLabelOf(times[times.length - 1])}
                {amount > 0 ? ` · tổng ${formatVND(amount * times.length)}` : ''}. Mỗi khoản sửa riêng được sau.
              </T>
            ) : (
              <T v="small" style={{ marginTop: 8 }} color={colors.dim}>
                Dùng cho tiền phòng, thuê xe… tính nhiều ngày: tạo sẵn mỗi ngày một khoản cùng giờ.
              </T>
            )}
          </>
        ) : null}

        <View style={{ marginTop: 24 }}>
          <Button title="Lưu thành mẫu" icon="copy" variant="ghost" small onPress={saveAsTemplate} disabled={!valid || !title.trim()} />
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        {!editingId ? <Button title="Lưu & tiếp" variant="ghost" onPress={() => save(true)} disabled={!valid} style={{ flex: 1 }} /> : null}
        <Button
          title={editingId ? 'Lưu thay đổi' : amount > 0 ? `Lưu · ${formatVND(amount * times.length)}` : 'Lưu'}
          onPress={() => save(false)}
          disabled={!valid}
          style={{ flex: 1.5 }}
        />
      </View>

      <ConfirmSheet
        visible={tplDel !== null}
        title="Xóa mẫu này?"
        message={tplDel ? `${tplDel.title} · ${formatVND(tplDel.amount)}. Các khoản chi đã tạo từ mẫu không bị ảnh hưởng.` : ''}
        confirm="Xóa mẫu"
        danger
        onClose={() => setTplDel(null)}
        onConfirm={() => {
          if (tplDel) deleteTemplate(tplDel.id);
          setTplDel(null);
        }}
      />
      <ConfirmSheet
        visible={confirmDel}
        title="Xóa khoản chi này?"
        message={`${title || 'Khoản chi'} · ${formatVND(amount)}`}
        confirm="Xóa"
        danger
        onClose={() => setConfirmDel(false)}
        onConfirm={() => {
          if (editingId) deleteExpense(editingId);
          setConfirmDel(false);
          router.back();
        }}
      />
    </View>
  );
}
