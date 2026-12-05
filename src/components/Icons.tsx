import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'compass'
  | 'plus'
  | 'bookmark'
  | 'bookmark-filled'
  | 'user'
  | 'bell'
  | 'search'
  | 'arrow-left'
  | 'arrow-right'
  | 'chevron-right'
  | 'chevron-down'
  | 'star'
  | 'download'
  | 'upload'
  | 'sparkles'
  | 'lock'
  | 'eye'
  | 'eye-off'
  | 'mail'
  | 'check'
  | 'check-circle'
  | 'trash'
  | 'edit'
  | 'book'
  | 'brain'
  | 'zap'
  | 'sliders'
  | 'share'
  | 'zoom-in'
  | 'zoom-out'
  | 'file-text'
  | 'camera'
  | 'shield'
  | 'logout'
  | 'moon'
  | 'sun'
  | 'clock'
  | 'award'
  | 'message'
  | 'refresh'
  | 'x'
  | 'thumbs-up'
  | 'flame'
  | 'layers'
  | 'wifi-off'
  | 'folder'
  | 'phone'
  | 'globe'
  | 'maximize'
  | 'minimize';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  color = '#111827',
  strokeWidth = 2,
}) => {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && (
        <>
          <Path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z" {...common} />
        </>
      )}
      {name === 'compass' && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z" {...common} />
        </>
      )}
      {name === 'plus' && (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" {...common} />
          <Line x1="5" y1="12" x2="19" y2="12" {...common} />
        </>
      )}
      {name === 'bookmark' && (
        <Path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" {...common} />
      )}
      {name === 'bookmark-filled' && (
        <Path
          d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"
          stroke={color}
          strokeWidth={strokeWidth}
          fill={color}
        />
      )}
      {name === 'user' && (
        <>
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" {...common} />
          <Circle cx="12" cy="7" r="4" {...common} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" {...common} />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...common} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="7.5" {...common} />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" {...common} />
        </>
      )}
      {name === 'arrow-left' && (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...common} />
          <Polyline points="12 19 5 12 12 5" {...common} />
        </>
      )}
      {name === 'arrow-right' && (
        <>
          <Line x1="5" y1="12" x2="19" y2="12" {...common} />
          <Polyline points="12 5 19 12 12 19" {...common} />
        </>
      )}
      {name === 'chevron-right' && <Polyline points="9 18 15 12 9 6" {...common} />}
      {name === 'chevron-down' && <Polyline points="6 9 12 15 18 9" {...common} />}
      {name === 'star' && (
        <Path
          d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
          stroke={color}
          strokeWidth={1.8}
          fill={color}
        />
      )}
      {name === 'download' && (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...common} />
          <Polyline points="7 10 12 15 17 10" {...common} />
          <Line x1="12" y1="15" x2="12" y2="3" {...common} />
        </>
      )}
      {name === 'upload' && (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...common} />
          <Polyline points="17 8 12 3 7 8" {...common} />
          <Line x1="12" y1="3" x2="12" y2="15" {...common} />
        </>
      )}
      {name === 'sparkles' && (
        <>
          <Path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9L12 3z" {...common} />
          <Path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" {...common} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect x="4" y="11" width="16" height="10" rx="2" {...common} />
          <Path d="M7 11V7a5 5 0 0 1 10 0v4" {...common} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" {...common} />
          <Circle cx="12" cy="12" r="3" {...common} />
        </>
      )}
      {name === 'eye-off' && (
        <>
          <Path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.77 21.77 0 0 1 5.06-5.94" {...common} />
          <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a21.6 21.6 0 0 1-2.68 3.85" {...common} />
          <Line x1="1" y1="1" x2="23" y2="23" {...common} />
        </>
      )}
      {name === 'mail' && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="2" {...common} />
          <Polyline points="3 7 12 13 21 7" {...common} />
        </>
      )}
      {name === 'check' && <Polyline points="20 6 9 17 4 12" {...common} />}
      {name === 'check-circle' && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Polyline points="8.5 12.5 11 15 16 9.5" {...common} />
        </>
      )}
      {name === 'trash' && (
        <>
          <Polyline points="3 6 5 6 21 6" {...common} />
          <Path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" {...common} />
          <Path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" {...common} />
        </>
      )}
      {name === 'edit' && (
        <>
          <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" {...common} />
          <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" {...common} />
        </>
      )}
      {name === 'book' && (
        <>
          <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" {...common} />
          <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" {...common} />
        </>
      )}
      {name === 'brain' && (
        <>
          <Path d="M9.5 3a3.5 3.5 0 0 0-3.3 4.7A3.5 3.5 0 0 0 5 14a3.5 3.5 0 0 0 3.5 3.5H12V3H9.5z" {...common} />
          <Path d="M14.5 3a3.5 3.5 0 0 1 3.3 4.7A3.5 3.5 0 0 1 19 14a3.5 3.5 0 0 1-3.5 3.5H12V3h2.5z" {...common} />
        </>
      )}
      {name === 'zap' && <Path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" {...common} />}
      {name === 'sliders' && (
        <>
          <Line x1="4" y1="21" x2="4" y2="14" {...common} />
          <Line x1="4" y1="10" x2="4" y2="3" {...common} />
          <Line x1="12" y1="21" x2="12" y2="12" {...common} />
          <Line x1="12" y1="8" x2="12" y2="3" {...common} />
          <Line x1="20" y1="21" x2="20" y2="16" {...common} />
          <Line x1="20" y1="12" x2="20" y2="3" {...common} />
          <Line x1="1" y1="14" x2="7" y2="14" {...common} />
          <Line x1="9" y1="8" x2="15" y2="8" {...common} />
          <Line x1="17" y1="16" x2="23" y2="16" {...common} />
        </>
      )}
      {name === 'share' && (
        <>
          <Circle cx="18" cy="5" r="3" {...common} />
          <Circle cx="6" cy="12" r="3" {...common} />
          <Circle cx="18" cy="19" r="3" {...common} />
          <Line x1="8.59" y1="13.51" x2="15.42" y2="17.49" {...common} />
          <Line x1="15.41" y1="6.51" x2="8.59" y2="10.49" {...common} />
        </>
      )}
      {name === 'zoom-in' && (
        <>
          <Circle cx="11" cy="11" r="7.5" {...common} />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" {...common} />
          <Line x1="11" y1="8" x2="11" y2="14" {...common} />
          <Line x1="8" y1="11" x2="14" y2="11" {...common} />
        </>
      )}
      {name === 'zoom-out' && (
        <>
          <Circle cx="11" cy="11" r="7.5" {...common} />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" {...common} />
          <Line x1="8" y1="11" x2="14" y2="11" {...common} />
        </>
      )}
      {name === 'file-text' && (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...common} />
          <Polyline points="14 2 14 8 20 8" {...common} />
          <Line x1="16" y1="13" x2="8" y2="13" {...common} />
          <Line x1="16" y1="17" x2="8" y2="17" {...common} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" {...common} />
          <Circle cx="12" cy="13" r="4" {...common} />
        </>
      )}
      {name === 'shield' && (
        <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...common} />
      )}
      {name === 'logout' && (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...common} />
          <Polyline points="16 17 21 12 16 7" {...common} />
          <Line x1="21" y1="12" x2="9" y2="12" {...common} />
        </>
      )}
      {name === 'moon' && <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" {...common} />}
      {name === 'sun' && (
        <>
          <Circle cx="12" cy="12" r="4" {...common} />
          <Line x1="12" y1="2" x2="12" y2="4" {...common} />
          <Line x1="12" y1="20" x2="12" y2="22" {...common} />
          <Line x1="4.93" y1="4.93" x2="6.34" y2="6.34" {...common} />
          <Line x1="17.66" y1="17.66" x2="19.07" y2="19.07" {...common} />
          <Line x1="2" y1="12" x2="4" y2="12" {...common} />
          <Line x1="20" y1="12" x2="22" y2="12" {...common} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Polyline points="12 7 12 12 15 14" {...common} />
        </>
      )}
      {name === 'award' && (
        <>
          <Circle cx="12" cy="8" r="6" {...common} />
          <Path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" {...common} />
        </>
      )}
      {name === 'message' && (
        <Path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" {...common} />
      )}
      {name === 'refresh' && (
        <>
          <Polyline points="23 4 23 10 17 10" {...common} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...common} />
        </>
      )}
      {name === 'x' && (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...common} />
          <Line x1="6" y1="6" x2="18" y2="18" {...common} />
        </>
      )}
      {name === 'thumbs-up' && (
        <Path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" {...common} />
      )}
      {name === 'flame' && (
        <Path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-3-2-5-2-8.5 3 2 5 5.5 5 9a9 9 0 1 1-18 0c0-3.5 2-7 5-9 0 2 1 3 2 3s2-1 2-3z" {...common} />
      )}
      {name === 'layers' && (
        <>
          <Path d="M12 2L2 7l10 5 10-5-10-5z" {...common} />
          <Path d="M2 17l10 5 10-5" {...common} />
          <Path d="M2 12l10 5 10-5" {...common} />
        </>
      )}
      {name === 'wifi-off' && (
        <>
          <Line x1="1" y1="1" x2="23" y2="23" {...common} />
          <Path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" {...common} />
          <Path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" {...common} />
          <Path d="M8.53 16.11a6 6 0 0 1 6.95 0" {...common} />
          <Circle cx="12" cy="20" r="1" fill={color} />
        </>
      )}
      {name === 'folder' && (
        <Path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" {...common} />
      )}
      {name === 'phone' && (
        <Path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" {...common} />
      )}
      {name === 'globe' && (
        <>
          <Circle cx="12" cy="12" r="10" {...common} />
          <Line x1="2" y1="12" x2="22" y2="12" {...common} />
          <Path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" {...common} />
        </>
      )}
      {name === 'maximize' && (
        <>
          <Polyline points="15 3 21 3 21 9" {...common} />
          <Polyline points="9 21 3 21 3 15" {...common} />
          <Line x1="21" y1="3" x2="14" y2="10" {...common} />
          <Line x1="3" y1="21" x2="10" y2="14" {...common} />
        </>
      )}
      {name === 'minimize' && (
        <>
          <Polyline points="4 14 10 14 10 20" {...common} />
          <Polyline points="20 10 14 10 14 4" {...common} />
          <Line x1="14" y1="10" x2="21" y2="3" {...common} />
          <Line x1="3" y1="21" x2="10" y2="14" {...common} />
        </>
      )}
    </Svg>
  );
};
