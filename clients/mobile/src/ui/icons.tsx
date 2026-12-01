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
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d={path} />
      </Svg>
    );
  };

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
export const IncidentsIcon = icon('M12 4l9 16H3zM12 10v4M12 17h.01');
