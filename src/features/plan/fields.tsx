import React, { forwardRef } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { font, radius, useTheme } from '../../theme/theme';
import { T } from '../../ui/Text';

/**
 * Ô nhập chữ dùng trong các tờ kế hoạch.
 *
 * Luôn là ô KHÔNG điều khiển (chỉ `defaultValue`): app không bao giờ ghi ngược chữ vào ô khi đang gõ.
 * Ô nằm trong <SheetHost/> nên mỗi lần gõ, giá trị phải đi vòng qua hai lượt render; nếu truyền
 * `value`, bàn phím tiếng Việt (Telex/VNI đang ghép dấu) có thể bị ghi đè bằng chữ cũ => "TắTắm".
 * Muốn đặt lại nội dung thì mount lại (đổi `key`).
 */
export const Field = forwardRef<TextInput, Omit<TextInputProps, 'value'> & { label?: string; multiline?: boolean }>(function Field({ label, multiline, style, ...rest }, ref) {
  const { colors } = useTheme();
  return (
    <View style={{ marginTop: label ? 14 : 0 }}>
      {label ? (
        <T v="cap" style={{ marginBottom: 8 }}>
          {label}
        </T>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.dim}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        autoComplete="off"
        importantForAutofill="no"
        {...rest}
        style={[
          {
            minHeight: multiline ? 84 : 50,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.line2,
            backgroundColor: colors.surface,
            color: colors.text,
            paddingHorizontal: 14,
            paddingVertical: multiline ? 12 : 0,
            fontFamily: font.medium,
            fontSize: 15.5,
          },
          style,
        ]}
      />
    </View>
  );
});

/** Nhãn nhỏ "Dự kiến" viền nét đứt — để chi phí dự kiến không bao giờ trông như số thật. */
export function EstimateTag({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line2, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
      <T style={{ fontFamily: font.medium, fontSize: 11, color: colors.mist }}>Dự kiến {text}</T>
    </View>
  );
}
