import React, { useEffect, useState } from 'react';
import { TextInput } from 'react-native';

import { font, radius, useTheme } from '../../theme/theme';
import { Button } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';

/** Tờ nhập một dòng chữ (thêm thành viên, đổi tên…). */
export function PromptSheet({
  visible,
  title,
  initial = '',
  placeholder,
  confirm = 'Lưu',
  error,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  title: string;
  initial?: string;
  placeholder?: string;
  confirm?: string;
  error?: string | null;
  onSubmit: (text: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(initial);
  // Ô không điều khiển: mỗi lần mở tờ thì mount lại ô với nội dung ban đầu (xem Field trong features/plan).
  const [seq, setSeq] = useState(0);
  useEffect(() => {
    if (visible) {
      setText(initial);
      setSeq((n) => n + 1);
    }
  }, [visible, initial]);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={<Button title={confirm} onPress={() => onSubmit(text)} disabled={!text.trim()} />}
    >
      <TextInput
        key={seq}
        defaultValue={initial}
        onChangeText={setText}
        autoComplete="off"
        importantForAutofill="no"
        placeholder={placeholder}
        placeholderTextColor={colors.dim}
        autoFocus
        onSubmitEditing={() => text.trim() && onSubmit(text)}
        returnKeyType="done"
        style={{
          height: 54,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.line2,
          backgroundColor: colors.surface,
          color: colors.text,
          paddingHorizontal: 16,
          fontFamily: font.medium,
          fontSize: 16,
        }}
      />
      {error ? (
        <T v="small" color={colors.danger} style={{ marginTop: 8 }}>
          {error}
        </T>
      ) : null}
    </Sheet>
  );
}

/** Tờ xác nhận (thay Alert hệ thống cho đồng bộ giao diện). */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirm,
  danger,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button title={confirm} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} />
          <Button title="Hủy" variant="ghost" onPress={onClose} style={{ marginTop: 10 }} />
        </>
      }
    >
      {message ? <T v="body">{message}</T> : null}
    </Sheet>
  );
}
