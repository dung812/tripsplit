import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, View } from 'react-native';
import * as FileSystem from 'expo-file-system';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { copyText, makePdf, makePng, makeXlsx, saveToDevice, shareFile, type ExportFormat, type ExportedFile } from '../../export/exporter';
import { formatVND } from '../../domain/money';
import { reportText, type Report } from '../../domain/report';
import { applyExportRounding, type ExportStep } from '../../domain/rounding';
import { getSetting, setSetting } from '../../db/repo';
import { font, radius, useTheme } from '../../theme/theme';
import { Button, Chip, Pressy, Toggle } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon, type IconName } from '../../ui/Icon';
import { Appear } from '../../ui/motion';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';

const FORMATS: { id: ExportFormat; icon: IconName; title: string; sub: string; verb: string }[] = [
  { id: 'png', icon: 'image', title: 'Ảnh bảng', sub: 'PNG · gửi nhóm chat', verb: 'Xuất ảnh' },
  { id: 'pdf', icon: 'pdf', title: 'PDF', sub: 'A4 · in hoặc lưu trữ', verb: 'Xuất PDF' },
  { id: 'xlsx', icon: 'sheet', title: 'Excel', sub: 'XLSX · có công thức', verb: 'Xuất Excel' },
  { id: 'text', icon: 'text', title: 'Văn bản', sub: 'Dán vào tin nhắn', verb: 'Chia sẻ' },
];

type Status = { kind: 'idle' } | { kind: 'busy'; action: 'share' | 'save' } | { kind: 'done'; msg: string } | { kind: 'error'; msg: string };
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function ProgressMark({ done }: { done: boolean }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = withTiming(done ? 1 : 0.8, { duration: reduce ? 120 : done ? 220 : 1100 }); }, [done, reduce, progress]);
  const fade = useAnimatedStyle(() => ({ opacity: progress.value }));
  const circle = useAnimatedProps(() => ({ strokeDashoffset: 51 * (1 - progress.value) }));
  const check = useAnimatedProps(() => ({ strokeDashoffset: 17 * (1 - progress.value) }));
  return <Animated.View style={[{ width: 22, height: 22 }, fade]}>
    <Svg width={22} height={22} viewBox="0 0 22 22">
      <AnimatedCircle cx={11} cy={11} r={8} fill="none" stroke={done ? colors.positive : colors.accent} strokeWidth={2.5} strokeDasharray="51 51" animatedProps={circle} strokeLinecap="round" />
      {done ? <AnimatedPath d="M6.5 11l3 3 6-6" fill="none" stroke={colors.positive} strokeWidth={2.5} strokeDasharray="17 17" animatedProps={check} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  </Animated.View>;
}

export function ExportSheet({
  visible,
  onClose,
  report,
  cardRef,
  onCardReport,
}: {
  visible: boolean;
  onClose: () => void;
  report: Report;
  cardRef: React.RefObject<View | null>;
  onCardReport: (report: Report) => void;
}) {
  const { colors } = useTheme();
  const [fmt, setFmt] = useState<ExportFormat>('pdf');
  const [withExpenses, setWithExpenses] = useState(true);
  const [withPeople, setWithPeople] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [rounding, setRounding] = useState<ExportStep | null>(() => {
    const saved = Number(getSetting('exportRounding'));
    return saved === 1000 || saved === 5000 || saved === 10000 ? saved : null;
  });
  const [lastFile, setLastFile] = useState<{ file: ExportedFile; size: number } | null>(null);
  const exportReport = useMemo(() => applyExportRounding(report, rounding), [report, rounding]);
  useEffect(() => { onCardReport(exportReport); }, [exportReport, onCardReport]);
  const meta = FORMATS.find((f) => f.id === fmt)!;

  useEffect(() => {
    if (visible) setStatus({ kind: 'idle' });
  }, [visible]);

  useEffect(() => {
    if (status.kind !== 'done') return;
    const t = setTimeout(() => setStatus({ kind: 'idle' }), 2600);
    return () => clearTimeout(t);
  }, [status]);

  const make = async (): Promise<ExportedFile> => {
    let file: ExportedFile;
    if (fmt === 'pdf') file = await makePdf(exportReport, { expenses: withExpenses, people: withPeople });
    else if (fmt === 'xlsx') file = await makeXlsx(exportReport);
    else {
      if (!cardRef.current) throw new Error('Chưa dựng xong ảnh, thử lại');
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      file = await makePng(exportReport, cardRef.current);
    }
    return file;
  };

  const text = () => reportText(exportReport, { expenses: withExpenses, people: withPeople });

  const run = async (action: 'share' | 'save') => {
    if (status.kind === 'busy') return;
    haptic.light();
    setStatus({ kind: 'busy', action });
    setLastFile(null);
    try {
      if (fmt === 'text') {
        if (action === 'save') {
          await copyText(text());
          setStatus({ kind: 'done', msg: 'Đã sao chép, dán vào tin nhắn là xong' });
        } else {
          setStatus({ kind: 'idle' });
          await Share.share({ message: text() });
          return;
        }
      } else {
        const file = await make();
        const info = await FileSystem.getInfoAsync(file.uri).catch(() => null);
        setLastFile({ file, size: info?.exists ? info.size ?? 0 : 0 });
        if (action === 'share') {
          setStatus({ kind: 'done', msg: `${file.name} đã sẵn sàng` });
          await shareFile(file);
        } else {
          const where = await saveToDevice(file);
          setStatus({ kind: 'done', msg: where });
        }
      }
      haptic.success();
    } catch (e) {
      haptic.warn();
      setStatus({ kind: 'error', msg: e instanceof Error ? e.message : 'Không xuất được báo cáo' });
    }
  };

  const busy = status.kind === 'busy';
  const showOpts = fmt !== 'png' && fmt !== 'xlsx';
  const setStep = (step: ExportStep | null) => { setRounding(step); setSetting('exportRounding', step === null ? 'off' : String(step)); };
  const preview = exportReport.rows.find((r) => !r.isTreasurer && r.exactBalance !== undefined && r.exactBalance !== r.balance);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Xuất báo cáo"
      subtitle={`${report.tripName} · ${report.memberCount} người · ${formatVND(report.summary.totalExpense)}`}
      footer={
        <View>
          {status.kind === 'done' || status.kind === 'error' ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                padding: 12,
                borderRadius: radius.md,
                marginBottom: 12,
                backgroundColor: status.kind === 'done' ? colors.positiveSoft : colors.negativeSoft,
              }}
            >
              {status.kind === 'done' ? <ProgressMark done /> : <Icon name="close" size={18} color={colors.negative} strokeWidth={2.4} />}
              <T v="label" style={{ flex: 1, fontSize: 13.5 }} color={status.kind === 'done' ? colors.positive : colors.negative}>
                {status.msg}
              </T>
            </View>
          ) : null}
          {status.kind === 'busy' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}><ProgressMark done={false} /><T v="small">Đang tạo…</T></View> : null}
          {lastFile ? <Appear rise={-18} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 12 }}>
            <Icon name={lastFile.file.format === 'png' ? 'image' : lastFile.file.format === 'pdf' ? 'pdf' : 'sheet'} size={22} color={colors.accent} />
            <View style={{ flex: 1 }}><T v="label" numberOfLines={1}>{lastFile.file.name}</T><T v="small">{Math.max(1, Math.round(lastFile.size / 1024))} KB</T></View>
            <Pressy onPress={() => { shareFile(lastFile.file).catch((e) => setStatus({ kind: 'error', msg: e instanceof Error ? e.message : 'Không chia sẻ được file' })); }} accessibilityRole="button" accessibilityLabel="Chia sẻ file" style={{ padding: 8 }}><T color={colors.accent}>Chia sẻ</T></Pressy>
          </Appear> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title={fmt === 'text' ? 'Sao chép' : 'Lưu máy'}
              icon={fmt === 'text' ? 'copy' : 'download'}
              variant="ghost"
              onPress={() => run('save')}
              loading={busy && status.action === 'save'}
              disabled={busy}
              style={{ flex: 1 }}
            />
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
              style={{
                width: '48.4%',
                padding: 14,
                borderRadius: 20,
                backgroundColor: colors.surface,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? tileColor : colors.line,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: `${tileColor}22`, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={f.icon} size={21} color={tileColor} />
                </View>
                {on ? (
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: tileColor, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="check" size={14} color={colors.accentInk} strokeWidth={2.8} />
                  </View>
                ) : null}
              </View>
              <T style={{ fontFamily: font.bold, fontSize: 15, color: colors.text, marginTop: 12 }}>{f.title}</T>
              <T v="small" style={{ marginTop: 2, fontSize: 11.5 }}>
                {f.sub}
              </T>
            </Pressy>
          );
        })}
      </View>
      <View style={{ marginTop: 6 }}>
        <Toggle label="Làm tròn kết quả" value={rounding !== null} onChange={(on) => setStep(on ? 1000 : null)} />
        {rounding !== null ? <View style={{ gap: 8, paddingBottom: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {([1000, 5000, 10000] as const).map((step) => <Chip key={step} label={formatVND(step)} selected={rounding === step} onPress={() => setStep(step)} />)}
          </View>
          <T v="small" numberOfLines={2}>{preview ? `${preview.name} ${preview.exactBalance! >= 0 ? 'hoàn' : 'đóng'} ${formatVND(preview.exactAmount ?? 0)} → ${formatVND(preview.amount)}` : 'Kết quả đã tròn theo bước chọn'} · Chênh lệch người cầm quỹ: {exportReport.rounding!.difference >= 0 ? '+' : '−'}{formatVND(Math.abs(exportReport.rounding!.difference))}</T>
        </View> : null}
        <View style={{ height: 1, backgroundColor: colors.line }} />
        {showOpts ? (
          <>
            <Toggle label="Kèm chi tiết từng khoản chi" value={withExpenses} onChange={setWithExpenses} />
            <View style={{ height: 1, backgroundColor: colors.line }} />
            <Toggle label="Kèm chi tiết từng người" value={withPeople} onChange={setWithPeople} />
          </>
        ) : (
          <T v="small" style={{ marginTop: 10 }}>
            {fmt === 'png'
              ? 'Ảnh bảng tổng kết từng người, giống trên app.'
              : 'Gồm 4 sheet: Tổng kết, Khoản chi, Cọc, Từng người. Sửa số ở Khoản chi / Cọc thì bảng Tổng kết tự tính lại.'}
          </T>
        )}
      </View>
    </Sheet>
  );
}
