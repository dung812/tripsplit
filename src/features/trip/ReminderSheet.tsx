import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Share, View } from 'react-native';

import { getSetting } from '../../db/repo';
import { bankByBin } from '../../domain/banks';
import { formatVND } from '../../domain/money';
import { reminderMemo, reminderText } from '../../domain/reminder';
import { slugify, type Report } from '../../domain/report';
import { applyExportRounding, type ExportStep } from '../../domain/rounding';
import { buildVietQr } from '../../domain/vietqr';
import { makePng, shareFile } from '../../export/exporter';
import { font, useTheme } from '../../theme/theme';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Logo } from '../../ui/Logo';
import { QrCode } from '../../ui/QrCode';
import { T } from '../../ui/Text';
import { Sheet } from '../../ui/Sheet';
import { BrandFooter } from '../BrandFooter';
import { loadBankInfo } from '../settings/BankSettings';

function savedStep(): ExportStep | null {
  const n = Number(getSetting('exportRounding'));
  return n === 1000 || n === 5000 || n === 10000 ? n : null;
}

/**
 * Nhắc một bạn đóng thêm (kèm mã VietQR tới tài khoản người cầm quỹ) hoặc báo hoàn tiền.
 * Số tiền dùng đúng tùy chọn làm tròn khi xuất, nên khớp với ảnh/PDF đã gửi nhóm.
 */
export function ReminderSheet({
  visible,
  onClose,
  report,
  memberId,
  index,
}: {
  visible: boolean;
  onClose: () => void;
  report: Report;
  memberId: number | null;
  index: number;
}) {
  const { colors } = useTheme();
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const row = useMemo(() => {
    if (memberId === null) return null;
    return applyExportRounding(report, savedStep()).rows.find((r) => r.memberId === memberId && !r.isTreasurer) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, memberId, visible]);
  const bank = useMemo(() => (visible ? loadBankInfo() : null), [visible]);

  const kind = row?.kind === 'collect' ? 'collect' : row?.kind === 'refund' ? 'refund' : null;
  const bankName = bank ? bankByBin(bank.bin)?.name ?? '' : '';
  const qr = useMemo(() => {
    if (!row || kind !== 'collect' || !bank) return null;
    try {
      return buildVietQr({ bin: bank.bin, account: bank.account, amount: row.amount, memo: reminderMemo(row.name, report.tripName) });
    } catch {
      return null;
    }
  }, [row, kind, bank, report.tripName]);

  const text = () =>
    row && kind
      ? reminderText({
          kind,
          name: row.name,
          tripName: report.tripName,
          amount: row.amount,
          bank: bank ? { name: bankName, account: bank.account, holder: bank.holder } : null,
        })
      : '';

  const sendImage = async () => {
    if (!row || busy || !cardRef.current) return;
    setBusy(true);
    setError(null);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const file = await makePng({ fileBase: `Nhac-${slugify(row.name)}` }, cardRef.current);
      haptic.success();
      await shareFile(file, 'Gửi cho bạn');
    } catch (e) {
      haptic.warn();
      setError(e instanceof Error ? e.message : 'Không tạo được ảnh');
    } finally {
      setBusy(false);
    }
  };

  const title = kind === 'collect' ? 'Nhắc đóng thêm' : 'Báo hoàn tiền';
  const good = kind === 'refund';
  const col = good ? colors.positive : colors.negative;

  return (
    <Sheet
      visible={visible && row !== null && kind !== null}
      onClose={onClose}
      title={title}
      subtitle={row ? `${row.name} · ${formatVND(row.amount)}` : undefined}
      scroll
      footer={
        <View style={{ gap: 10 }}>
          {error ? <T v="small" color={colors.negative}>{error}</T> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Gửi tin nhắn" icon="text" variant="ghost" onPress={() => Share.share({ message: text() })} style={{ flex: 1 }} />
            <Button title={busy ? 'Đang tạo…' : 'Gửi ảnh'} icon="share" onPress={sendImage} loading={busy} style={{ flex: 1 }} />
          </View>
        </View>
      }
    >
      {row && kind ? (
        <View>
          {kind === 'collect' && !bank ? (
            <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.surface, marginBottom: 14, gap: 10 }}>
              <T v="small">Thêm tài khoản nhận tiền để tin nhắn có mã QR chuyển khoản đúng số tiền.</T>
              <Button
                title="Thêm tài khoản"
                variant="ghost"
                small
                onPress={() => {
                  onClose();
                  router.push('/settings');
                }}
              />
            </View>
          ) : null}

          <View ref={cardRef} collapsable={false} style={{ width: '100%', backgroundColor: colors.bg, padding: 14 }}>
            <LinearGradient colors={colors.heroGrad} style={{ borderRadius: 26, borderWidth: 1, borderColor: colors.line2, padding: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Logo size={18} />
                <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.mist, flex: 1 }}>Chia tiền nhóm</T>
                <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <T style={{ fontFamily: font.bold, fontSize: 10.5, color: colors.accent }}>{title}</T>
                </View>
              </View>
              <T v="display" style={{ marginTop: 14, fontSize: 24 }} numberOfLines={2}>
                {report.tripName}
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
                <Avatar name={row.name} index={index} isTreasurer={false} size={34} />
                <T v="label" style={{ fontSize: 16, flex: 1 }} numberOfLines={1}>
                  {row.name}
                </T>
              </View>
              <T v="cap" style={{ marginTop: 16, fontSize: 10 }} color={col}>
                {good ? 'Hoàn lại cho bạn' : 'Bạn đóng thêm'}
              </T>
              <T v="num" size={38} color={col} style={{ marginTop: 4 }}>
                {formatVND(row.amount)}
              </T>
              {report.rounding ? (
                <T v="small" style={{ marginTop: 2, fontSize: 10 }}>
                  chính xác {formatVND(row.exactAmount ?? 0)} · đã làm tròn tới {formatVND(report.rounding.step)}
                </T>
              ) : null}

              {qr && bank ? (
                <View style={{ marginTop: 18, alignItems: 'center' }}>
                  <View style={{ borderRadius: 16, overflow: 'hidden' }}>
                    <QrCode value={qr} size={220} />
                  </View>
                  <T v="label" style={{ marginTop: 12, fontSize: 14 }}>
                    {bankName} · {bank.account}
                  </T>
                  {bank.holder ? (
                    <T v="small" style={{ marginTop: 2 }}>
                      {bank.holder}
                    </T>
                  ) : null}
                  <T v="small" style={{ marginTop: 6, fontSize: 11 }} color={colors.dim}>
                    Nội dung: {reminderMemo(row.name, report.tripName)}
                  </T>
                </View>
              ) : null}
              <BrandFooter />
            </LinearGradient>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
