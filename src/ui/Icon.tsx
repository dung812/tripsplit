import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Bộ icon nét mảnh 24×24 (vẽ tay theo bảng thiết kế A). Không cần tải font icon lúc mở app. */
export type IconName =
  | 'bowl'
  | 'coffee'
  | 'ticket'
  | 'car'
  | 'bed'
  | 'bag'
  | 'receipt'
  | 'plus'
  | 'check'
  | 'close'
  | 'back'
  | 'more'
  | 'share'
  | 'download'
  | 'image'
  | 'pdf'
  | 'sheet'
  | 'text'
  | 'gear'
  | 'users'
  | 'clock'
  | 'cal'
  | 'chev'
  | 'coin'
  | 'trash'
  | 'edit'
  | 'copy'
  | 'wallet'
  | 'sparkle'
  | 'help'
  | 'pin'
  | 'link'
  | 'map'
  | 'paste';

function shapes(name: IconName, c: string, sw: number) {
  const p = { stroke: c, strokeWidth: sw, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'help':
      return <><Circle {...p} cx="12" cy="12" r="9"/><Path {...p} d="M9.5 9a2.6 2.6 0 1 1 4.4 1.9c-1 .9-1.9 1.2-1.9 2.7M12 17h.01"/></>;
    case 'bowl':
      return (
        <>
          <Path {...p} d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" />
          <Path {...p} d="M8.5 7.2c0 1.4 1.2 1.4 1.2 2.8M12 5.2c0 1.6 1.2 1.6 1.2 3.2M15.5 7.2c0 1.4 1.2 1.4 1.2 2.8" />
        </>
      );
    case 'coffee':
      return (
        <>
          <Path {...p} d="M4.5 9h11v5.2a4.3 4.3 0 0 1-4.3 4.3H8.8a4.3 4.3 0 0 1-4.3-4.3z" />
          <Path {...p} d="M15.5 10h1.6a2.3 2.3 0 0 1 0 4.6h-1.6" />
          <Path {...p} d="M8 3.8v2M11.5 3.8v2" />
        </>
      );
    case 'ticket':
      return (
        <>
          <Path {...p} d="M3 9V6.2h18V9a2.5 2.5 0 0 0 0 5v2.8H3V14a2.5 2.5 0 0 0 0-5z" />
          <Path {...p} d="M14 6.2v2M14 11v2M14 15.5v1.3" />
        </>
      );
    case 'car':
      return (
        <>
          <Path {...p} d="M5 17v-4.6l1.7-4.4h10.6l1.7 4.4V17z" />
          <Path {...p} d="M5 12.6h14M7.6 17v2M16.4 17v2" />
        </>
      );
    case 'bed':
      return (
        <>
          <Path {...p} d="M3 18.5V6.5M3 14.5h18v4M21 14.5v-2.2A3.3 3.3 0 0 0 17.7 9H11v5.5" />
          <Circle {...p} cx="7" cy="11.5" r="1.7" />
        </>
      );
    case 'bag':
      return (
        <>
          <Path {...p} d="M5.2 8.2h13.6l-1 11.6H6.2z" />
          <Path {...p} d="M9 8.2V6.6a3 3 0 0 1 6 0v1.6" />
        </>
      );
    case 'receipt':
      return (
        <>
          <Path {...p} d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z" />
          <Path {...p} d="M9 8.5h6M9 12h6" />
        </>
      );
    case 'plus':
      return <Path {...p} d="M12 5v14M5 12h14" />;
    case 'check':
      return <Path {...p} d="M5 12.5l4.5 4.5L19 7.5" />;
    case 'close':
      return <Path {...p} d="M6 6l12 12M18 6L6 18" />;
    case 'back':
      return <Path {...p} d="M14.5 5.5L8 12l6.5 6.5" />;
    case 'more':
      return (
        <>
          <Circle cx="5.5" cy="12" r="1.5" fill={c} />
          <Circle cx="12" cy="12" r="1.5" fill={c} />
          <Circle cx="18.5" cy="12" r="1.5" fill={c} />
        </>
      );
    case 'share':
      return (
        <>
          <Path {...p} d="M12 15V4M8 7.5L12 3.5l4 4" />
          <Path {...p} d="M5 12.5v6.2h14v-6.2" />
        </>
      );
    case 'download':
      return (
        <>
          <Path {...p} d="M12 4v11M8 11.5l4 4 4-4" />
          <Path {...p} d="M5 19.5h14" />
        </>
      );
    case 'image':
      return (
        <>
          <Rect {...p} x="3.5" y="4.5" width="17" height="15" rx="3" />
          <Circle {...p} cx="9" cy="10" r="1.6" />
          <Path {...p} d="M4 17l5-4.5 3.5 3 3-2.5L20 17" />
        </>
      );
    case 'pdf':
      return (
        <>
          <Path {...p} d="M6.5 3.5h7.5l4.5 4.5v12.5h-12z" />
          <Path {...p} d="M14 3.5V8h4.5" />
          <Path {...p} d="M9 14h6M9 17h4" />
        </>
      );
    case 'sheet':
      return (
        <>
          <Rect {...p} x="4" y="4" width="16" height="16" rx="2.5" />
          <Path {...p} d="M4 9.5h16M4 14.5h16M10 4v16" />
        </>
      );
    case 'text':
      return <Path {...p} d="M5 6h14M5 10.5h14M5 15h9" />;
    case 'gear':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="3.2" />
          <Path
            {...p}
            d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.5 1.5M16.5 16.5L18 18M18 6l-1.5 1.5M7.5 16.5L6 18"
          />
        </>
      );
    case 'users':
      return (
        <>
          <Circle {...p} cx="9" cy="9" r="3.2" />
          <Path {...p} d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" />
          <Path {...p} d="M16 6.3a3 3 0 0 1 0 5.4M17.5 14.6c1.8.5 3 2 3.4 4.4" />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="8.5" />
          <Path {...p} d="M12 7.5V12l3 2" />
        </>
      );
    case 'cal':
      return (
        <>
          <Rect {...p} x="4" y="5.5" width="16" height="14.5" rx="3" />
          <Path {...p} d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5" />
        </>
      );
    case 'chev':
      return <Path {...p} d="M9.5 6l6 6-6 6" />;
    case 'coin':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="8.5" />
          <Path
            {...p}
            d="M12 7.5v9M9.2 10c0-1 1.2-1.8 2.8-1.8s2.8.8 2.8 1.8-1.2 1.5-2.8 1.8-2.8.8-2.8 1.8 1.2 1.8 2.8 1.8 2.8-.8 2.8-1.8"
          />
        </>
      );
    case 'trash':
      return (
        <>
          <Path {...p} d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.5h9.2L17.5 7" />
          <Path {...p} d="M10.3 11v5M13.7 11v5" />
        </>
      );
    case 'edit':
      return (
        <>
          <Path {...p} d="M5 19l1-4.2L15.7 5a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L9.2 18z" />
          <Path {...p} d="M13.8 7l3.2 3.2" />
        </>
      );
    case 'copy':
      return (
        <>
          <Rect {...p} x="8" y="8" width="12" height="12" rx="2.5" />
          <Path {...p} d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </>
      );
    case 'wallet':
      return (
        <>
          <Path {...p} d="M4 7.5a2.5 2.5 0 0 1 2.5-2.5H17v3" />
          <Rect {...p} x="4" y="7.5" width="16" height="12" rx="2.5" />
          <Path {...p} d="M15.5 13.5h1.5" />
        </>
      );
    case 'pin':
      return (
        <>
          <Path {...p} d="M12 20.5s-6-5.6-6-10.3a6 6 0 0 1 12 0c0 4.7-6 10.3-6 10.3z" />
          <Circle {...p} cx="12" cy="10.2" r="2.2" />
        </>
      );
    case 'link':
      return (
        <>
          <Path {...p} d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2" />
          <Path {...p} d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2" />
        </>
      );
    case 'map':
      return (
        <>
          <Path {...p} d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z" />
          <Path {...p} d="M9 4.5v13M15 6.5v13" />
        </>
      );
    case 'paste':
      return (
        <>
          <Rect {...p} x="5" y="5" width="14" height="15.5" rx="2.5" />
          <Path {...p} d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 11h6M9 14.5h6M9 18h3.5" />
        </>
      );
    case 'sparkle':
      return <Path {...p} d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z" />;
  }
}

export function Icon({
  name,
  size = 22,
  color = '#F3EEE4',
  strokeWidth = 1.7,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shapes(name, color, strokeWidth)}
    </Svg>
  );
}
