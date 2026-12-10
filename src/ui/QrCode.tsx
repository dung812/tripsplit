import qrcode from 'qrcode-generator';
import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * Mã QR vẽ bằng SVG, sinh hoàn toàn trên máy.
 * Màu cố định đen trên trắng (không theo theme): app ngân hàng cần độ tương phản cao và viền trắng để quét được.
 */
export function QrCode({ value, size = 200 }: { value: string; size?: number }) {
  const { d, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
      }
    }
    return { d: path, count: n + 8 }; // 4 ô viền trắng mỗi phía (chuẩn "quiet zone")
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
      <Rect x={0} y={0} width={count} height={count} fill="#FFFFFF" />
      <Path d={d} fill="#000000" />
    </Svg>
  );
}
