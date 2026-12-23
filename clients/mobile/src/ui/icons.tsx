import Svg, { Path } from 'react-native-svg';

type IconProps = { color: string; size: number; filled?: boolean };

const icon = (path: string) =>
  function Icon({ color, size, filled = false }: IconProps) {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d={path} />
      </Svg>
    );
  };

/** The three-facet isometric Homora node with one ember-lit face. */
export function BrandMark({
  color,
  accent,
  size = 18,
}: {
  color: string;
  accent: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Path fill={color} d="M14 3.4 22.36 8.23 14 13.05 5.64 8.23Z" />
      <Path fill={color} d="M4.82 9.65 13.18 14.48v9.65L4.82 19.3Z" />
      <Path fill={accent} d="M23.18 9.65v9.65l-8.36 4.83v-9.65Z" />
    </Svg>
  );
}

export const ServicesIcon = icon('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z');
export const SettingsIcon = icon(
  'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
);
export const RefreshIcon = icon(
  'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5',
);
export const StarIcon = icon(
  'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z',
);
export const OpenIcon = icon('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6');
export const BackIcon = icon('M19 12H5M11 18l-6-6 6-6');
export const HostsIcon = icon('M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01');
export const IncidentsIcon = icon('M3 12h4l3-7 4 14 3-7h4');
export const HomeIcon = icon('M3 11l9-7 9 7v9H3zM10 20v-5h4v5');
export const SearchIcon = icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5');
export const ListIcon = icon('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01');
export const ChevronIcon = icon('M9 6l6 6-6 6');
export const CheckIcon = icon('M5 12l5 5 9-9');
export const CrossIcon = icon('M6 6l12 12M18 6L6 18');
export const AlertIcon = icon('M12 6v8M12 18h.01');
export const QuestionIcon = icon('M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6M12 17h.01');
export const WrenchIcon = icon(
  'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
);
