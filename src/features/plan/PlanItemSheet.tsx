import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, View } from 'react-native';

import { deletePlanItem, savePlanItem } from '../../db/repo';
import type { Place, PlanItem, PlanSlot } from '../../db/types';
import { amountToDigits, digitsToAmount } from '../../domain/money';
import { addDaysKey, formatKey } from '../../domain/dates';
import { fmtMin, SLOT_INFO, SLOT_ORDER } from '../../domain/plan';
import { font, useTheme } from '../../theme/theme';
import { AmountField, type AmountFieldHandle } from '../../ui/AmountField';
import { Button, Chip, Section } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { Field } from './fields';

export interface PlanItemPreset {
  day?: number;
  title?: string;
  placeId?: number | null;
}

/**
 * Thêm / sửa một hoạt động. Mount lại (đổi `key`) mỗi lần mở để trạng thái luôn mới.
 * Chi phí dự kiến ở đây chỉ để tham khảo — không đi vào phần chia tiền.
 */
export function PlanItemSheet({
  visible,
  onClose,
  onClosed,
  tripId,
  startDate,
  dayCount,
  places,
  item,
  preset,
}: {
  visible: boolean;
  onClose: () => void;
  onClosed?: () => void;
  tripId: number;
  startDate: string;
  dayCount: number;
  places: Place[];
  item?: PlanItem | null;
  preset?: PlanItemPreset;
}) {
  const { colors } = useTheme();
  const est0 = item?.estAmount ? amountToDigits(item.estAmount) : { digits: '', thousands: true };
  const [title, setTitle] = useState(item?.title ?? preset?.title ?? '');
  const [day, setDay] = useState(item?.day ?? preset?.day ?? 1);
  const [startMin, setStartMin] = useState<number | null>(item?.startMin ?? null);
  const [endMin, setEndMin] = useState<number | null>(item?.endMin ?? null);
  const [slot, setSlot] = useState<PlanSlot | null>(item?.slot ?? null);
  const [placeId, setPlaceId] = useState<number | null>(item?.placeId ?? preset?.placeId ?? null);
  const [note, setNote] = useState(item?.note ?? '');
  const [estDigits, setEstDigits] = useState(est0.digits);
  const [estThousands, setEstThousands] = useState(est0.thousands);
  const [perPerson, setPerPerson] = useState(item?.estPerPerson ?? true);
  const [showEst, setShowEst] = useState(!!item?.estAmount);
  const [confirmDel, setConfirmDel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cho phép chọn thêm 1 ngày sau ngày cuối (mở rộng lịch trình ngay khi thêm).
  const days = Array.from({ length: Math.max(dayCount, day) + 1 }, (_, i) => i + 1);

  const estRef = useRef<AmountFieldHandle>(null);
  const estOpened = useRef(false);
  // Vừa bấm "Thêm" chi phí dự kiến => đưa con trỏ vào ô tiền (tờ tự cuộn ô vào tầm nhìn).
  useEffect(() => {
    if (showEst && estOpened.current) {
      estOpened.current = false;
      const t = setTimeout(() => estRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [showEst]);

  const pickTime = (which: 'start' | 'end') => {
    if (Platform.OS !== 'android') return;
    Keyboard.dismiss();
    const base = which === 'start' ? startMin ?? 8 * 60 : endMin ?? (startMin !== null ? startMin + 60 : 9 * 60);
    const d = new Date();
    d.setHours(Math.floor(base / 60) % 24, base % 60, 0, 0);
    DateTimePickerAndroid.open({
      value: d,
      mode: 'time',
      is24Hour: true,
      onChange: (ev, date) => {
        if (ev.type !== 'set' || !date) return;
        const m = date.getHours() * 60 + date.getMinutes();
        if (which === 'start') {
          setStartMin(m);
          setSlot(null);
          if (endMin !== null && endMin <= m) setEndMin(null);
        } else {
          setEndMin(m);
        }
      },
    });
  };

  const save = () => {
    try {
      const est = showEst ? digitsToAmount(estDigits, estThousands) : 0;
      savePlanItem({
        id: item?.id,
        tripId,
        day,
        startMin,
        endMin: startMin !== null && endMin !== null && endMin > startMin ? endMin : null,
        slot: startMin === null ? slot : null,
        title,
        note,
        placeId,
        estAmount: est > 0 ? est : null,
        estPerPerson: perPerson,
      });
      haptic.success();
      onClose();
    } catch (e) {
      haptic.warn();
      setError(e instanceof Error ? e.message : 'Không lưu được');
    }
  };

  const footer = confirmDel ? (
    <View>
      <T v="body" style={{ marginBottom: 12 }}>
        Xóa “{title.trim() || 'hoạt động'}” khỏi lịch trình?
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Giữ lại" variant="ghost" onPress={() => setConfirmDel(false)} style={{ flex: 1 }} />
        <Button
          title="Xóa"
          variant="danger"
          onPress={() => {
            if (item) deletePlanItem(item.id);
            onClose();
          }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {item ? <Button title="Xóa" icon="trash" variant="ghost" onPress={() => setConfirmDel(true)} style={{ flex: 1 }} /> : null}
      <Button title={item ? 'Lưu thay đổi' : 'Thêm vào lịch trình'} onPress={save} disabled={!title.trim()} style={{ flex: 2 }} />
    </View>
  );

  return (
    <Sheet visible={visible} onClose={onClose} onClosed={onClosed} title={item ? 'Sửa hoạt động' : 'Hoạt động mới'} scroll footer={footer}>
      <Field defaultValue={item?.title ?? preset?.title ?? ''} onChangeText={(t) => { setTitle(t); if (error) setError(null); }} placeholder="VD: Tour Kỳ Co – Eo Gió, ăn tối hải sản…" autoFocus={!item && !preset?.title} returnKeyType="done" />
      {error ? <T v="small" color={colors.danger} style={{ marginTop: 6 }}>{error}</T> : null}

      <Section title="Ngày" style={{ marginTop: 18 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {days.map((d) => (
          <Chip key={d} label={`${d > dayCount ? '+ ' : ''}Ngày ${d} · ${formatKey(addDaysKey(startDate, d - 1)).slice(0, 5)}`} selected={day === d} onPress={() => setDay(d)} />
        ))}
      </ScrollView>

      <Section title="Thời gian" style={{ marginTop: 18 }} right={startMin !== null || slot ? (
        <Pressable onPress={() => { setStartMin(null); setEndMin(null); setSlot(null); }} hitSlop={10}>
          <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.accent }}>Bỏ giờ</T>
        </Pressable>
      ) : undefined} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label={startMin !== null ? `Từ ${fmtMin(startMin)}` : 'Giờ bắt đầu'} icon="clock" selected={startMin !== null} onPress={() => pickTime('start')} />
        {startMin !== null ? <Chip label={endMin !== null ? `Đến ${fmtMin(endMin)}` : 'Giờ kết thúc'} selected={endMin !== null} onPress={() => pickTime('end')} /> : null}
      </View>
      {startMin === null ? (
        <>
          <T v="small" style={{ marginTop: 10, marginBottom: 8 }}>
            Hoặc chỉ ghi buổi:
          </T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {SLOT_ORDER.map((s) => (
              <Chip key={s} label={SLOT_INFO[s].label} selected={slot === s} onPress={() => setSlot(slot === s ? null : s)} />
            ))}
          </View>
        </>
      ) : null}

      <Section title="Địa điểm" style={{ marginTop: 18 }} />
      {places.length === 0 ? (
        <T v="small">Chưa có địa điểm nào trong kho. Thêm ở thẻ “Địa điểm” để gắn vào hoạt động.</T>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          <Chip label="Không" selected={placeId === null} onPress={() => setPlaceId(null)} />
          {places.map((p) => (
            <Chip key={p.id} label={p.name} icon="pin" selected={placeId === p.id} onPress={() => setPlaceId(p.id)} />
          ))}
        </ScrollView>
      )}

      <Field label="Ghi chú" defaultValue={item?.note ?? ''} onChangeText={setNote} placeholder="VD: đi theo tour, có tắm biển" multiline />

      <Section
        title="Chi phí dự kiến"
        style={{ marginTop: 20 }}
        right={
          <Pressable onPress={() => { estOpened.current = !showEst; setShowEst((v) => !v); }} hitSlop={10}>
            <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.accent }}>{showEst ? 'Bỏ' : 'Thêm'}</T>
          </Pressable>
        }
      />
      {showEst ? (
        <View>
          <AmountField ref={estRef} size="md" label="Dự kiến · chỉ tham khảo" digits={estDigits} onChangeDigits={setEstDigits} thousands={estThousands} onChangeThousands={setEstThousands} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Chip label="Mỗi người" selected={perPerson} onPress={() => setPerPerson(true)} />
            <Chip label="Cả nhóm" selected={!perPerson} onPress={() => setPerPerson(false)} />
          </View>
        </View>
      ) : null}
      <T v="small" color={colors.dim} style={{ marginTop: 8 }}>
        Chỉ để tham khảo khi lên kế hoạch. Không dùng để chia tiền; khoản chi thật bạn tự ghi ở thẻ Khoản chi.
      </T>
    </Sheet>
  );
}
