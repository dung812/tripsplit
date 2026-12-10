import React, { useState } from 'react';
import { TextInput, View } from 'react-native';

import { getSetting, setSetting } from '../../db/repo';
import { bankByBin, BANKS } from '../../domain/banks';
import { isValidAccount } from '../../domain/vietqr';
import { font, radius, useTheme } from '../../theme/theme';
import { Pressy, Section } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';

export interface BankInfo {
  bin: string;
  account: string;
  holder: string;
}

/** Tài khoản nhận tiền của người cầm quỹ (dùng tạo mã QR nhắc nợ). Null nếu chưa đủ. */
export function loadBankInfo(): BankInfo | null {
  const bin = getSetting('bankBin') ?? '';
  const account = getSetting('bankAccount') ?? '';
  if (!bankByBin(bin) || !isValidAccount(account)) return null;
  return { bin, account, holder: getSetting('bankHolder') ?? '' };
}

export function BankSettings() {
  const { colors } = useTheme();
  const [bin, setBin] = useState(() => getSetting('bankBin') ?? '');
  const [account, setAccount] = useState(() => getSetting('bankAccount') ?? '');
  const [holder, setHolder] = useState(() => getSetting('bankHolder') ?? '');
  const [picking, setPicking] = useState(false);
  const bank = bankByBin(bin);
  const accountBad = account.length > 0 && !isValidAccount(account);

  const input = {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    fontFamily: font.medium,
    fontSize: 16,
  } as const;

  return (
    <View>
      <Section title="Nhận tiền chuyển khoản (mã QR)" style={{ marginTop: 26 }} />
      <Pressy
        onPress={() => setPicking(true)}
        scaleTo={0.99}
        accessibilityRole="button"
        accessibilityLabel="Chọn ngân hàng"
        style={{ ...input, borderColor: colors.line2, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <T v="body" style={{ flex: 1 }} color={bank ? colors.text : colors.dim}>
          {bank ? bank.name : 'Chọn ngân hàng'}
        </T>
        <Icon name="chev" size={18} color={colors.dim} />
      </Pressy>
      <TextInput
        value={account}
        onChangeText={(t) => setAccount(t.replace(/\D/g, '').slice(0, 19))}
        onBlur={() => setSetting('bankAccount', account)}
        keyboardType="number-pad"
        placeholder="Số tài khoản"
        placeholderTextColor={colors.dim}
        style={{ ...input, marginTop: 10, borderColor: accountBad ? colors.danger : colors.line2 }}
      />
      <TextInput
        value={holder}
        onChangeText={setHolder}
        onBlur={() => setSetting('bankHolder', holder.trim())}
        placeholder="Tên chủ tài khoản (tùy chọn)"
        placeholderTextColor={colors.dim}
        style={{ ...input, marginTop: 10, borderColor: colors.line2 }}
      />
      <T v="small" style={{ marginTop: 6 }} color={accountBad ? colors.danger : colors.mist}>
        {accountBad
          ? 'Số tài khoản gồm 6 đến 19 chữ số.'
          : 'Dùng để tạo mã QR khi nhắc bạn bè đóng thêm. Mã được tạo ngay trên máy, số tài khoản không gửi đi đâu.'}
      </T>

      <Sheet visible={picking} onClose={() => setPicking(false)} title="Chọn ngân hàng" scroll>
        <View>
          {BANKS.map((b, i) => (
            <Pressy
              key={b.bin}
              onPress={() => {
                setBin(b.bin);
                setSetting('bankBin', b.bin);
                setPicking(false);
              }}
              scaleTo={0.99}
              accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
            >
              <T v="label" style={{ flex: 1 }}>
                {b.name}
              </T>
              {b.bin === bin ? <Icon name="check" size={18} color={colors.accent} strokeWidth={2.6} /> : null}
            </Pressy>
          ))}
        </View>
      </Sheet>
    </View>
  );
}
