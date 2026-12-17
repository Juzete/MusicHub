import React from 'react';
import Svg, {Circle, Line, Path, Rect} from 'react-native-svg';

/**
 * Собственный контурный набор. Геометрия авторская, без заимствованных путей и шрифтовых
 * иконок. Значок декоративен: подпись всегда даёт кнопка-владелец.
 */

export type IconName =
  | 'play'
  | 'pause'
  | 'next'
  | 'prev'
  | 'search'
  | 'plus'
  | 'more'
  | 'close'
  | 'chevronDown'
  | 'chevronLeft'
  | 'chevronRight'
  | 'edit'
  | 'sliders'
  | 'crop'
  | 'trash'
  | 'check'
  | 'warning'
  | 'info'
  | 'folder'
  | 'link'
  | 'cookie'
  | 'music'
  | 'clock';

const stroke = (color: string) => ({
  stroke: color,
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  fill: 'none',
});

export function Icon({name, size = 24, color}: {name: IconName; size?: number; color: string}) {
  const s = stroke(color);
  const common = {width: size, height: size, viewBox: '0 0 24 24'};
  switch (name) {
    case 'play':
      return (
        <Svg {...common}>
          <Path d="M8 5.5v13l10.5-6.5L8 5.5Z" {...s} fill={color} />
        </Svg>
      );
    case 'pause':
      return (
        <Svg {...common}>
          <Rect x="7" y="5" width="3.2" height="14" rx="1" fill={color} />
          <Rect x="13.8" y="5" width="3.2" height="14" rx="1" fill={color} />
        </Svg>
      );
    case 'next':
      return (
        <Svg {...common}>
          <Path d="M5 6.5v11l8-5.5-8-5.5Z" {...s} fill={color} />
          <Line x1="17.5" y1="6" x2="17.5" y2="18" {...s} />
        </Svg>
      );
    case 'prev':
      return (
        <Svg {...common}>
          <Path d="M19 6.5v11l-8-5.5 8-5.5Z" {...s} fill={color} />
          <Line x1="6.5" y1="6" x2="6.5" y2="18" {...s} />
        </Svg>
      );
    case 'search':
      return (
        <Svg {...common}>
          <Circle cx="11" cy="11" r="6" {...s} />
          <Line x1="15.5" y1="15.5" x2="20" y2="20" {...s} />
        </Svg>
      );
    case 'plus':
      return (
        <Svg {...common}>
          <Line x1="12" y1="5" x2="12" y2="19" {...s} />
          <Line x1="5" y1="12" x2="19" y2="12" {...s} />
        </Svg>
      );
    case 'more':
      return (
        <Svg {...common}>
          <Circle cx="5" cy="12" r="1.4" fill={color} />
          <Circle cx="12" cy="12" r="1.4" fill={color} />
          <Circle cx="19" cy="12" r="1.4" fill={color} />
        </Svg>
      );
    case 'close':
      return (
        <Svg {...common}>
          <Line x1="6" y1="6" x2="18" y2="18" {...s} />
          <Line x1="18" y1="6" x2="6" y2="18" {...s} />
        </Svg>
      );
    case 'chevronDown':
      return (
        <Svg {...common}>
          <Path d="m6 9 6 6 6-6" {...s} />
        </Svg>
      );
    case 'chevronLeft':
      return (
        <Svg {...common}>
          <Path d="m14.5 5.5-6.5 6.5 6.5 6.5" {...s} />
        </Svg>
      );
    case 'chevronRight':
      return (
        <Svg {...common}>
          <Path d="m9.5 5.5 6.5 6.5-6.5 6.5" {...s} />
        </Svg>
      );
    case 'edit':
      return (
        <Svg {...common}>
          <Path d="M4.5 19.5h4L19 9l-4-4L4.5 15.5v4Z" {...s} />
          <Line x1="13.5" y1="6.5" x2="17.5" y2="10.5" {...s} />
        </Svg>
      );
    case 'sliders':
      return (
        <Svg {...common}>
          <Line x1="6" y1="4" x2="6" y2="20" {...s} />
          <Line x1="12" y1="4" x2="12" y2="20" {...s} />
          <Line x1="18" y1="4" x2="18" y2="20" {...s} />
          <Circle cx="6" cy="9" r="2" fill={color} />
          <Circle cx="12" cy="15" r="2" fill={color} />
          <Circle cx="18" cy="8" r="2" fill={color} />
        </Svg>
      );
    case 'crop':
      return (
        <Svg {...common}>
          <Path d="M7 3v14a1 1 0 0 0 1 1h13" {...s} />
          <Path d="M3 7h13a1 1 0 0 1 1 1v13" {...s} />
        </Svg>
      );
    case 'trash':
      return (
        <Svg {...common}>
          <Path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7" {...s} />
          <Line x1="10" y1="11" x2="10.3" y2="16" {...s} />
          <Line x1="14" y1="11" x2="13.7" y2="16" {...s} />
        </Svg>
      );
    case 'check':
      return (
        <Svg {...common}>
          <Path d="m5 12.5 4.5 4.5L19 7" {...s} />
        </Svg>
      );
    case 'warning':
      return (
        <Svg {...common}>
          <Path d="M12 4 21 20H3L12 4Z" {...s} />
          <Line x1="12" y1="10" x2="12" y2="14.5" {...s} />
          <Circle cx="12" cy="17.2" r="1" fill={color} />
        </Svg>
      );
    case 'info':
      return (
        <Svg {...common}>
          <Circle cx="12" cy="12" r="8.5" {...s} />
          <Line x1="12" y1="11" x2="12" y2="16.5" {...s} />
          <Circle cx="12" cy="7.8" r="1" fill={color} />
        </Svg>
      );
    case 'folder':
      return (
        <Svg {...common}>
          <Path
            d="M3.5 7.5a1 1 0 0 1 1-1h5l2 2.2h7a1 1 0 0 1 1 1v8.8a1 1 0 0 1-1 1h-14a1 1 0 0 1-1-1V7.5Z"
            {...s}
          />
        </Svg>
      );
    case 'link':
      return (
        <Svg {...common}>
          <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8" {...s} />
          <Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" {...s} />
        </Svg>
      );
    case 'cookie':
      return (
        <Svg {...common}>
          <Path d="M20 12a8 8 0 1 1-8-8c.4 3.2 2.8 5.6 6 6a5 5 0 0 0 2 2Z" {...s} />
          <Circle cx="9.5" cy="10" r="1" fill={color} />
          <Circle cx="13" cy="15" r="1" fill={color} />
          <Circle cx="8" cy="15" r=".9" fill={color} />
        </Svg>
      );
    case 'music':
      return (
        <Svg {...common}>
          <Path d="M9 18V5l10-2v13" {...s} />
          <Circle cx="6.5" cy="18" r="2.5" {...s} />
          <Circle cx="16.5" cy="16" r="2.5" {...s} />
        </Svg>
      );
    case 'clock':
      return (
        <Svg {...common}>
          <Circle cx="12" cy="12" r="8.5" {...s} />
          <Path d="M12 7.5V12l3 2" {...s} />
        </Svg>
      );
  }
}
