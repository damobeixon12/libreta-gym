import { Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { TIERS } from '@/lib/strength';

// Gem silhouettes grow in facets with the tier: triangle → shield → hexagon → star-ish.
const SHAPES = [
  '50,8 92,86 8,86',
  '50,6 88,22 82,70 50,94 18,70 12,22',
  '50,6 90,30 90,70 50,94 10,70 10,30',
  '50,4 86,22 94,58 70,92 30,92 6,58 14,22',
  '50,4 80,14 96,44 86,80 50,96 14,80 4,44 20,14',
  '50,2 64,30 96,36 72,58 80,94 50,76 20,94 28,58 4,36 36,30',
];
const shapeFor = (tier: number) => SHAPES[Math.min(SHAPES.length - 1, Math.floor((tier * SHAPES.length) / TIERS.length))];

export function RankBadge({ tier, size = 40, label }: { tier: number; size?: number; label?: boolean }) {
  const t = TIERS[tier];
  return (
    <View style={{ alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`Rango ${t.name}`}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Polygon points={shapeFor(tier)} fill={t.color} stroke={t.color} strokeWidth={4} strokeLinejoin="round" />
        {/* lighter inner facet gives depth; SVG gradients did not render reliably */}
        <Polygon points={shapeFor(tier)} fill="#ffffff" opacity={0.18} transform="translate(50 50) scale(0.72) translate(-50 -50)" />
        <Polygon points="50,28 64,50 50,72 36,50" fill="#ffffff" opacity={0.9} />
      </Svg>
      {label && <Text style={{ color: t.color, fontSize: Math.max(10, size / 4.2), fontWeight: '800', textTransform: 'uppercase' }}>{t.name}</Text>}
    </View>
  );
}
