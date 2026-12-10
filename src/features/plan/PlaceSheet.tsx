import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { deletePlace, savePlace } from '../../db/repo';
import type { Place, PlaceKind } from '../../db/types';
import { guessPlaceKind, mapsUrl, normalizeLink, PLACE_KIND_INFO, PLACE_KIND_ORDER } from '../../domain/plan';
import { useTheme } from '../../theme/theme';
import { Button, Chip, Section, Toggle } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { Field } from './fields';

export function openUrl(url: string) {
  Linking.openURL(url).catch(() => haptic.warn());
}

/** Thêm / sửa một địa điểm trong kho. Mount lại mỗi lần mở. */
export function PlaceSheet({
  visible,
  onClose,
  onClosed,
  tripId,
  place,
  scheduledCount,
  onSchedule,
}: {
  visible: boolean;
  onClose: () => void;
  onClosed?: () => void;
  tripId: number;
  place?: Place | null;
  /** Số hoạt động đang gắn địa điểm này. */
  scheduledCount: number;
  onSchedule: (p: Place) => void;
}) {
  const { colors } = useTheme();
  const [name, setName] = useState(place?.name ?? '');
  const [kind, setKind] = useState<PlaceKind>(place?.kind ?? 'other');
  const [kindTouched, setKindTouched] = useState(!!place);
  const [address, setAddress] = useState(place?.address ?? '');
  const [link, setLink] = useState(place?.link ?? '');
  const [note, setNote] = useState(place?.note ?? '');
  const [visited, setVisited] = useState(place?.visited ?? false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const linkOk = !link.trim() || normalizeLink(link) !== '';

  const save = () => {
    try {
      savePlace({ id: place?.id, tripId, name, kind: kindTouched ? kind : guessPlaceKind(name, kind), address, link: normalizeLink(link), note, visited });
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
        Xóa “{place?.name}” khỏi kho?{scheduledCount > 0 ? ` ${scheduledCount} hoạt động đang gắn địa điểm này vẫn giữ nguyên, chỉ bỏ liên kết.` : ''}
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Giữ lại" variant="ghost" onPress={() => setConfirmDel(false)} style={{ flex: 1 }} />
        <Button
          title="Xóa"
          variant="danger"
          onPress={() => {
            if (place) deletePlace(place.id);
            onClose();
          }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {place ? <Button title="Xóa" icon="trash" variant="ghost" onPress={() => setConfirmDel(true)} style={{ flex: 1 }} /> : null}
      <Button title={place ? 'Lưu thay đổi' : 'Thêm vào kho'} onPress={save} disabled={!name.trim() || !linkOk} style={{ flex: 2 }} />
    </View>
  );

  return (
    <Sheet visible={visible} onClose={onClose} onClosed={onClosed} title={place ? 'Địa điểm' : 'Địa điểm mới'} scroll footer={footer}>
      {place ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <Chip label="Bản đồ" icon="map" onPress={() => openUrl(mapsUrl({ name, address }))} />
          {place.link ? <Chip label="Mở link" icon="link" onPress={() => openUrl(place.link)} /> : null}
          <Chip label="Xếp vào lịch trình" icon="cal" onPress={() => onSchedule(place)} />
        </View>
      ) : null}

      <Field
        defaultValue={place?.name ?? ''}
        onChangeText={(t) => {
          setName(t);
          if (error) setError(null);
        }}
        // Đoán nhóm khi gõ xong (rời ô), không đổi gì trong lúc đang gõ.
        onEndEditing={() => {
          if (!kindTouched && name.trim()) setKind(guessPlaceKind(name, kind));
        }}
        placeholder="VD: Bánh xèo Gia Vỹ, Eo Gió…"
        autoFocus={!place}
      />
      {error ? <T v="small" color={colors.danger} style={{ marginTop: 6 }}>{error}</T> : null}

      <Section title="Nhóm" style={{ marginTop: 16 }} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {PLACE_KIND_ORDER.map((k) => (
          <Chip key={k} label={PLACE_KIND_INFO[k].label} selected={kind === k} onPress={() => { setKind(k); setKindTouched(true); }} />
        ))}
      </View>

      <Field label="Địa chỉ" defaultValue={place?.address ?? ''} onChangeText={setAddress} placeholder="VD: 69/1 Trần Hưng Đạo" />
      <Field label="Link (TikTok, Google Maps…)" defaultValue={place?.link ?? ''} onChangeText={setLink} placeholder="https://…" autoCapitalize="none" keyboardType="url" />
      {!linkOk ? <T v="small" color={colors.danger} style={{ marginTop: 6 }}>Link chưa đúng dạng, ví dụ https://vt.tiktok.com/…</T> : null}
      <Field label="Ghi chú" defaultValue={place?.note ?? ''} onChangeText={setNote} placeholder="VD: view đẹp lúc hoàng hôn" multiline />

      <View style={{ marginTop: 6 }}>
        <Toggle label="Đã ghé" value={visited} onChange={setVisited} />
      </View>
      {place ? (
        <T v="small">
          {scheduledCount > 0 ? `Đang gắn với ${scheduledCount} hoạt động trong lịch trình.` : 'Chưa xếp vào lịch trình.'}
        </T>
      ) : null}
    </Sheet>
  );
}
