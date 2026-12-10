import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { MAX_RECEIPTS_PER_EXPENSE } from '../../db/repo';
import type { Receipt } from '../../db/types';
import { useTheme } from '../../theme/theme';
import { Chip, Section } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { pickReceipt, receiptUri, type StoredPhoto } from './receiptStorage';

/**
 * Ảnh hóa đơn của một khoản chi (tối đa 3). Ảnh mới chỉ gắn vào khoản chi khi bấm Lưu;
 * ảnh đã có chỉ bị gỡ thật khi bấm Lưu. Ảnh nén sẵn nên nhẹ (~100–300 KB).
 */
export function ReceiptsSection({
  kept,
  added,
  cleared,
  onAdd,
  onRemoveKept,
  onRemoveAdded,
  onError,
}: {
  kept: Receipt[];
  added: StoredPhoto[];
  /** Khoản chi này từng có ảnh nhưng đã được giải phóng. */
  cleared: boolean;
  onAdd: (p: StoredPhoto) => void;
  onRemoveKept: (id: number) => void;
  onRemoveAdded: (file: string) => void;
  onError: (msg: string) => void;
}) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const total = kept.length + added.length;
  const full = total >= MAX_RECEIPTS_PER_EXPENSE;

  const add = async (source: 'camera' | 'library') => {
    if (busy || full) return;
    setBusy(true);
    try {
      const p = await pickReceipt(source);
      if (p) {
        onAdd(p);
        haptic.success();
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Không lấy được ảnh');
    } finally {
      setBusy(false);
    }
  };

  const thumbs = [
    ...kept.map((r) => ({ key: `k${r.id}`, file: r.file, remove: () => onRemoveKept(r.id) })),
    ...added.map((p) => ({ key: `n${p.file}`, file: p.file, remove: () => onRemoveAdded(p.file) })),
  ];

  return (
    <View>
      <Section title="Ảnh hóa đơn" style={{ marginTop: 24 }} right={<T v="small">{total}/{MAX_RECEIPTS_PER_EXPENSE}</T>} />
      {thumbs.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          {thumbs.map((t) => (
            <View key={t.key} style={{ width: 84, height: 84 }}>
              <Pressable onPress={() => setView(receiptUri(t.file))} accessibilityRole="button" accessibilityLabel="Xem ảnh hóa đơn">
                <Image source={{ uri: receiptUri(t.file) }} style={{ width: 84, height: 84, borderRadius: 14, backgroundColor: colors.surface2 }} />
              </Pressable>
              <Pressable
                onPress={t.remove}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Gỡ ảnh hóa đơn"
                style={{ position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface3, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="close" size={13} color={colors.text} strokeWidth={2.4} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={busy ? 'Đang xử lý…' : 'Chụp ảnh'} icon="plus" onPress={() => add('camera')} />
        <Chip label="Chọn ảnh" icon="image" onPress={() => add('library')} />
      </View>
      {cleared && total === 0 ? (
        <T v="small" style={{ marginTop: 8 }} color={colors.dim}>
          Ảnh hóa đơn của khoản này đã được dọn để giải phóng bộ nhớ.
        </T>
      ) : full ? (
        <T v="small" style={{ marginTop: 8 }} color={colors.dim}>
          Tối đa {MAX_RECEIPTS_PER_EXPENSE} ảnh mỗi khoản chi.
        </T>
      ) : (
        <T v="small" style={{ marginTop: 8 }} color={colors.dim}>
          Ảnh được thu nhỏ và nén khi lưu. Có thể giải phóng ảnh cả chuyến sau khi xong.
        </T>
      )}

      <Sheet visible={view !== null} onClose={() => setView(null)} title="Ảnh hóa đơn">
        {view ? <Image source={{ uri: view }} resizeMode="contain" style={{ width: '100%', height: 460, borderRadius: 14, backgroundColor: colors.surface }} /> : null}
      </Sheet>
    </View>
  );
}
