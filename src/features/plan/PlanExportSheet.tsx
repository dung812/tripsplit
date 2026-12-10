import * as FileSystem from 'expo-file-system';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';

import { copyText, makePlanPdf, makePlanXlsx, makePng, saveToDevice, shareFile, type ExportFormat, type ExportedFile } from '../../export/exporter';
import { DEFAULT_SHARE_OPTIONS, filterPlanDoc, planText, type PlacesScope, type PlanDoc, type PlanShareOptions } from '../../domain/plan';
import { font, radius, useTheme } from '../../theme/theme';
import { Button, Chip, Pressy, Section, Toggle } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon, type IconName } from '../../ui/Icon';
import { Appear } from '../../ui/motion';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { ProgressMark } from '../trip/ExportSheet';

const FORMATS: { id: ExportFormat; icon: IconName; title: string; sub: string; verb: string }[] = [
  { id: 'png', icon: 'image', title: 'Ảnh', sub: 'PNG · gửi nhóm chat', verb: 'Xuất ảnh' },
  { id: 'pdf', icon: 'pdf', title: 'PDF', sub: 'A4 · xem, in', verb: 'Xuất PDF' },
  { id: 'xlsx', icon: 'sheet', title: 'Excel', sub: 'Lịch trình + Địa điểm', verb: 'Xuất Excel' },
  { id: 'text', icon: 'text', title: 'Văn bản', sub: 'Dán vào tin nhắn', verb: 'Chia sẻ' },
];

const PLACE_SCOPES: { id: PlacesScope; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unscheduled', label: 'Chưa xếp lịch' },
  { id: 'none', label: 'Không kèm' },
];

type Status = { kind: 'idle' } | { kind: 'busy'; action: 'share' | 'save' } | { kind: 'done'; msg: string } | { kind: 'error'; msg: string };

/**
 * Chia sẻ lịch trình cho cả nhóm. Không chứa số liệu chia tiền.
 * Chi phí dự kiến mặc định TẮT mỗi lần mở (dễ bị hiểu nhầm là số phải đóng).
 */
export function PlanExportSheet({
  visible,
  onClose,
  doc,
  cardRef,
  onCardDoc,
}: {
  visible: boolean;
  onClose: () => void;
  doc: PlanDoc;
  cardRef: React.RefObject<View | null>;
  onCardDoc: (d: PlanDoc) => void;
}) {
  const { colors } = useTheme();
  const [fmt, setFmt] = useState<ExportFormat>('pdf');
  const [opts, setOpts] = useState<PlanShareOptions>(DEFAULT_SHARE_OPTIONS);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [lastFile, setLastFile] = useState<{ file: ExportedFile; size: number } | null>(null);
  const meta = FORMATS.find((f) => f.id === fmt)!;
  const shared = useMemo(() => filterPlanDoc(doc, opts), [doc, opts]);
  useEffect(() => { onCardDoc(shared); }, [shared, onCardDoc]);

  useEffect(() => {
    if (visible) {
      setStatus({ kind: 'idle' });
      setLastFile(null);
      setOpts(DEFAULT_SHARE_OPTIONS);
    }
  }, [visible]);

  useEffect(() => {
    if (status.kind !== 'done') return;
    const t = setTimeout(() => setStatus({ kind: 'idle' }), 2600);
    return () => clearTimeout(t);
  }, [status]);

  const hasEstimates = doc.days.some((d) => d.items.some((i) => i.estimate));
  const hasPlaces = doc.groups.length > 0;
  const itemCount = shared.days.reduce((a, d) => a + d.items.length, 0);

  const make = async (): Promise<ExportedFile> => {
    if (fmt === 'pdf') return makePlanPdf(shared);
    if (fmt === 'xlsx') return makePlanXlsx(shared);
    if (!cardRef.current) throw new Error('Chưa dựng xong ảnh, thử lại');
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    return makePng(shared, cardRef.current);
  };

  const run = async (action: 'share' | 'save') => {
    if (status.kind === 'busy') return;
    haptic.light();
    setStatus({ kind: 'busy', action });
    setLastFile(null);
    try {
      if (fmt === 'text') {
        if (action === 'save') {
          await copyText(planText(shared));
          setStatus({ kind: 'done', msg: 'Đã sao chép, dán vào tin nhắn là xong' });
        } else {
          setStatus({ kind: 'idle' });
          await Share.share({ message: planText(shared) });
          return;
        }
      } else {
        const file = await make();
        const info = await FileSystem.getInfoAsync(file.uri).catch(() => null);
        setLastFile({ file, size: info?.exists ? info.size ?? 0 : 0 });
        if (action === 'share') {
          setStatus({ kind: 'done', msg: `${file.name} đã sẵn sàng` });
          await shareFile(file, 'Gửi lịch trình');
        } else {
          setStatus({ kind: 'done', msg: await saveToDevice(file) });
        }
      }
      haptic.success();
    } catch (e) {
      haptic.warn();
      setStatus({ kind: 'error', msg: e instanceof Error ? e.message : 'Không xuất được lịch trình' });
    }
  };

  const busy = status.kind === 'busy';

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Chia sẻ kế hoạch"
      subtitle={`${doc.tripName} · ${doc.days.length} ngày · không kèm số liệu chia tiền`}
      scroll
      footer={
        <View>
          {status.kind === 'done' || status.kind === 'error' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, marginBottom: 12, backgroundColor: status.kind === 'done' ? colors.positiveSoft : colors.negativeSoft }}>
              {status.kind === 'done' ? <ProgressMark done /> : <Icon name="close" size={18} color={colors.negative} strokeWidth={2.4} />}
              <T v="label" style={{ flex: 1, fontSize: 13.5 }} color={status.kind === 'done' ? colors.positive : colors.negative}>
                {status.msg}
              </T>
            </View>
          ) : null}
          {status.kind === 'busy' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}><ProgressMark done={false} /><T v="small">Đang tạo…</T></View> : null}
          {lastFile ? (
            <Appear rise={-18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 12 }}>
              <Icon name={lastFile.file.format === 'png' ? 'image' : lastFile.file.format === 'pdf' ? 'pdf' : 'sheet'} size={22} color={colors.accent} />
              <View style={{ flex: 1 }}><T v="label" numberOfLines={1}>{lastFile.file.name}</T><T v="small">{Math.max(1, Math.round(lastFile.size / 1024))} KB</T></View>
              <Pressy onPress={() => { shareFile(lastFile.file, 'Gửi lịch trình').catch((e) => setStatus({ kind: 'error', msg: e instanceof Error ? e.message : 'Không chia sẻ được file' })); }} accessibilityRole="button" accessibilityLabel="Chia sẻ file" style={{ padding: 8 }}><T color={colors.accent}>Chia sẻ</T></Pressy>
            </Appear>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={fmt === 'text' ? 'Sao chép' : 'Lưu máy'} icon={fmt === 'text' ? 'copy' : 'download'} variant="ghost" onPress={() => run('save')} loading={busy && status.action === 'save'} disabled={busy} style={{ flex: 1 }} />
            <Button
              title={busy ? 'Đang tạo…' : status.kind === 'done' ? 'Đã xong' : meta.verb}
              icon="share"
              onPress={() => run('share')}
              loading={busy || status.kind === 'done'}
              loadingIndicator={<ProgressMark done={status.kind === 'done'} />}
              variant={status.kind === 'done' ? 'positive' : 'primary'}
              disabled={busy || status.kind === 'done'}
              style={{ flex: 1.4 }}
            />
          </View>
        </View>
      }
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {FORMATS.map((f) => {
          const on = f.id === fmt;
          const tileColor = f.id === 'pdf' ? colors.accent : f.id === 'xlsx' ? colors.positive : f.id === 'png' ? colors.hues[0] : colors.hues[1];
          return (
            <Pressy
              key={f.id}
              hapticOnPress
              onPress={() => setFmt(f.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={{ width: '48.4%', padding: 12, borderRadius: 18, backgroundColor: colors.surface, borderWidth: on ? 1.5 : 1, borderColor: on ? tileColor : colors.line }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: `${tileColor}22`, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={f.icon} size={19} color={tileColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: font.bold, fontSize: 14.5, color: colors.text }}>{f.title}</T>
                  <T v="small" numberOfLines={1} style={{ fontSize: 11 }}>{f.sub}</T>
                </View>
              </View>
            </Pressy>
          );
        })}
      </View>

      {doc.days.length > 1 ? (
        <>
          <Section title="Phạm vi" style={{ marginTop: 18 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Cả chuyến" selected={opts.day === null} onPress={() => setOpts((o) => ({ ...o, day: null }))} />
            {doc.days.map((d) => (
              <Chip key={d.day} label={`Ngày ${d.day}`} selected={opts.day === d.day} onPress={() => setOpts((o) => ({ ...o, day: d.day }))} />
            ))}
          </ScrollView>
        </>
      ) : null}

      {hasPlaces ? (
        <>
          <Section title="Kèm kho địa điểm" style={{ marginTop: 18 }} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {PLACE_SCOPES.map((s) => (
              <Chip key={s.id} label={s.label} selected={opts.places === s.id} onPress={() => setOpts((o) => ({ ...o, places: s.id }))} />
            ))}
          </View>
        </>
      ) : null}

      <View style={{ marginTop: 8 }}>
        <Toggle label="Kèm chi phí dự kiến" value={opts.estimates} onChange={(v) => setOpts((o) => ({ ...o, estimates: v }))} />
        <T v="small" color={colors.dim}>
          {opts.estimates
            ? 'Bản chia sẻ ghi rõ “Dự kiến” và “chỉ để tham khảo”, không có dòng tổng.'
            : hasEstimates
              ? 'Đang tắt: bạn bè không thấy chi phí dự kiến, tránh hiểu nhầm là số phải đóng.'
              : 'Chưa có hoạt động nào ghi chi phí dự kiến.'}
        </T>
      </View>
      <T v="small" style={{ marginTop: 12 }}>
        {itemCount} hoạt động{shared.groups.length ? ` · ${shared.groups.reduce((a, g) => a + g.places.length, 0)} địa điểm` : ''}
        {fmt === 'xlsx' ? ' · 2 sheet: Lịch trình, Địa điểm' : ''}
      </T>
    </Sheet>
  );
}
