import { type NativeColors } from '@homora/design-tokens';
import { DARK_BRAND_ICON_NAMES } from '@homora/icons';
import { LUCIDE_ICONS } from '@homora/icons/lucide';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { initial, type IconSource } from '../features/services/icon-source';
import { BRAND_ASSETS } from './brand-assets';
import { useStyles, useTheme } from './theme';

const SHAPES: Record<string, React.ElementType> = {
  circle: Circle,
  ellipse: Ellipse,
  line: Line,
  path: Path,
  polygon: Polygon,
  polyline: Polyline,
  rect: Rect,
};

function shapeKey(tag: string, attributes: Readonly<Record<string, string>>) {
  return `${tag}:${Object.entries(attributes)
    .map(([attribute, value]) => `${attribute}=${value}`)
    .join(';')}`;
}

function Lucide({ name, color, size }: { name: string; color: string; size: number }) {
  const seen = new Map<string, number>();
  const shapes = (LUCIDE_ICONS[name] ?? []).map(([tag, attributes]) => {
    const base = shapeKey(tag, attributes);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { tag, attributes, key: count === 1 ? base : `${base}#${count}` };
  });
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
      {shapes.map(({ tag, attributes, key }) => {
        const Shape = SHAPES[tag];
        return Shape ? <Shape key={key} {...attributes} /> : null;
      })}
    </Svg>
  );
}

/** The icon of a card. Decorative: the name beside it says which service it is. */
export function ServiceIcon({
  source,
  name,
  size = 36,
}: {
  source: IconSource;
  name: string;
  /** The side of the box; the picture inside grows with it. */
  size?: number;
}) {
  const { colors, dark } = useTheme();
  const styles = useStyles(makeStyles);
  const [failed, setFailed] = useState<string | null>(null);
  const image =
    source.kind === 'brand'
      ? BRAND_ASSETS[source.name]
      : source.kind === 'image' && failed !== source.url
        ? { uri: source.url }
        : undefined;
  const backed = dark && source.kind === 'brand' && DARK_BRAND_ICON_NAMES.has(source.name);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.box,
        { width: size, height: size, borderRadius: Math.round(size * 0.3) },
        backed && styles.backing,
      ]}
    >
      {source.kind === 'lucide' ? (
        <Lucide name={source.name} color={colors.ember} size={Math.round(size * 0.6)} />
      ) : image === undefined ? (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.text, { fontSize: Math.round(size * 0.44) }]}
        >
          {source.kind === 'text' ? source.text : initial(name)}
        </Text>
      ) : (
        <Image
          contentFit="contain"
          source={image}
          style={{ width: Math.round(size * 0.66), height: Math.round(size * 0.66) }}
          onError={() => setFailed(source.kind === 'image' ? source.url : null)}
        />
      )}
    </View>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    box: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    // Fixed white, which is what makes a near-black logo visible on the dark theme.
    backing: { backgroundColor: '#ffffff' },
    text: { color: colors.ink, fontWeight: '600' },
  });
