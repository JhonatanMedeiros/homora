import Svg, { Path } from 'react-native-svg';

type IconProps = { color: string; size: number };

const icon = (path: string) =>
  function Icon({ color, size }: IconProps) {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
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
