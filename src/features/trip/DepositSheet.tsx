import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { addDeposit } from '../../db/repo';
import { amountToDigits, digitsToAmount, formatVND } from '../../domain/money';
import { font, radius, useTheme } from '../../theme/theme';
import { AmountField } from '../../ui/AmountField';
import { Button, Chip } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Sheet } from '../../ui/Sheet';

/** Thu cọc cho một thành viên. */
export function DepositSheet({
  visible,
  tripId,
  member,
  defaultAmount,
  onClose,
}: {
  visible: boolean;
  tripId: number;
  member: { id: number; name: string } | null;
  defaultAmount: number;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [digits, setDigits] = useState('');
  const [thousands, setThousands] = useState(true);
  const [note, setNote] = useState('');
  const [seq, setSeq] = useState(0);

  useEffect(() => {
    if (visible) {
      const d = defaultAmount > 0 ? amountToDigits(defaultAmount) : { digits: '', thousands: true };
      setDigits(d.digits);
      setThousands(d.thousands);
      setNote('');
      setSeq((n) => n + 1);
    }
  }, [visible, defaultAmount]);

  const amount = digitsToAmount(digits, thousands);
  const presets = Array.from(new Set([defaultAmount, 500_000, 1_000_000, 2_000_000].filter((x) => x > 0))).slice(0, 4);

  const save = () => {
    if (!member || amount <= 0) return;
    addDeposit({ tripId, memberId: member.id, amount, note });
    haptic.success();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={member ? `Thu cọc · ${member.name}` : 'Thu cọc'}
      subtitle="Ghi nhận tiền bạn bè đưa cho người cầm quỹ."
      footer={<Button title={amount > 0 ? `Lưu · ${formatVND(amount)}` : 'Lưu'} onPress={save} disabled={amount <= 0} />}
    >
      <AmountField digits={digits} onChangeDigits={setDigits} thousands={thousands} onChangeThousands={setThousands} autoFocus size="md" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {presets.map((p) => (
          <Chip
            key={p}
            label={formatVND(p)}
            selected={amount === p}
            onPress={() => {
              const d = amountToDigits(p);
              setDigits(d.digits);
              setThousands(d.thousands);
            }}
          />
        ))}
      </View>
      <TextInput
        key={seq}
        defaultValue=""
        onChangeText={setNote}
        autoComplete="off"
        importantForAutofill="no"
        placeholder="Ghi chú (không bắt buộc)"
        placeholderTextColor={colors.dim}
        style={{
          marginTop: 12,
          height: 48,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.line2,
          backgroundColor: colors.surface,
          color: colors.text,
          paddingHorizontal: 14,
          fontFamily: font.regular,
          fontSize: 15,
        }}
      />
    </Sheet>
  );
}
