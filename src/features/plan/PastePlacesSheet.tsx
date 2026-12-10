import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { addPlaces } from '../../db/repo';
import type { PlaceKind } from '../../db/types';
import { stripAccents } from '../../domain/category';
import { parsePlaceLines, PLACE_KIND_INFO, PLACE_KIND_ORDER } from '../../domain/plan';
import { useTheme } from '../../theme/theme';
import { Button, Chip, Section } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { Field } from './fields';

/** Dán cả danh sách quán / điểm đến (mỗi dòng một chỗ). Mount lại mỗi lần mở. */
export function PastePlacesSheet({
  visible,
  onClose,
  tripId,
  existingNames,
}: {
  visible: boolean;
  onClose: () => void;
  tripId: number;
  existingNames: string[];
}) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [fallback, setFallback] = useState<PlaceKind>('other');
  const existing = useMemo(() => new Set(existingNames.map(stripAccents)), [existingNames]);
  const rows = useMemo(() => parsePlaceLines(text, fallback).filter((r) => !existing.has(stripAccents(r.name))), [text, fallback, existing]);
  const counts = PLACE_KIND_ORDER.map((k) => [k, rows.filter((r) => r.kind === k).length] as const).filter(([, n]) => n > 0);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Dán danh sách địa điểm"
      subtitle="Mỗi dòng một chỗ. Có thể chép thẳng từ Excel, ghi chú hay tin nhắn."
      scroll
      footer={
        <Button
          title={rows.length ? `Thêm ${rows.length} địa điểm` : 'Thêm'}
          disabled={rows.length === 0}
          onPress={() => {
            addPlaces(tripId, rows.map((r) => ({ ...r, note: '', visited: false })));
            haptic.success();
            onClose();
          }}
        />
      }
    >
      <Field
        onChangeText={setText}
        multiline
        autoFocus
        placeholder={'Gỏi cá Mai Thanh Kiều - 69/1 Trần Hưng Đạo\nThe sound https://vt.tiktok.com/…\nĐồi cát Phương Mai'}
        style={{ minHeight: 150 }}
      />
      <Section title="Không đoán được thì xếp vào" style={{ marginTop: 16 }} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {PLACE_KIND_ORDER.map((k) => (
          <Chip key={k} label={PLACE_KIND_INFO[k].label} selected={fallback === k} onPress={() => setFallback(k)} />
        ))}
      </View>
      <T v="small" style={{ marginTop: 12 }} color={rows.length ? colors.text : colors.mist}>
        {rows.length
          ? `Nhận ra ${rows.length} địa điểm: ${counts.map(([k, n]) => `${n} ${PLACE_KIND_INFO[k].label.toLowerCase()}`).join(', ')}. Nhóm được đoán theo tên, sửa lại sau nếu cần.`
          : 'Tên đứng đầu dòng; phần sau dấu “ - ” hoặc ô kế bên (khi chép từ Excel) là địa chỉ; link tự nhận. Tên đã có trong kho sẽ bỏ qua.'}
      </T>
    </Sheet>
  );
}
