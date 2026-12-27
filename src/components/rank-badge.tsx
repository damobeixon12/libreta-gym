import { Text, View } from 'react-native';
import Svg, { G, Path, Polygon } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { TIERS } from '@/lib/strength';

// Three silhouettes, three tiers each: shield → hexagon → star. The chevrons inside count the step.
const SHAPES = ['50,5 90,18 86,64 50,95 14,64 10,18', '50,4 90,27 90,73 50,96 10,73 10,27', '50,3 65,24 91,22 84,47 97,69 73,76 50,97 27,76 3,69 16,47 9,22 35,24'];
const leftHalf = (points: string) => points.split(' ').filter((p) => Number(p.split(',')[0]) <= 50).join(' ');

export function RankBadge({ tier, size = 40, label }: { tier: number; size?: number; label?: boolean }) {
  const c = useTheme();
  const t = TIERS[tier];
  const shape = SHAPES[Math.floor(tier / 3)];
  const pips = (tier % 3) + 1;
  return (
    <View style={{ alignItems: 'center', gap: 5 }} accessible accessibilityLabel={`Rango ${t.name}`}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Polygon points={shape} fill={t.color} />
        <Polygon points={shape} fill="#000" opacity={0.42} />
        <G transform="translate(50 50) scale(0.84) translate(-50 -50)">
          <Polygon points={shape} fill={t.color} />
          <Polygon points={leftHalf(shape)} fill="#fff" opacity={0.2} />
        </G>
        {Array.from({ length: pips }, (_, i) => {
          const y = 52 - (pips - 1) * 8 + i * 16;
          return <Path key={i} d={`M32 ${y + 6}L50 ${y - 6}L68 ${y + 6}`} stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
        })}
      </Svg>
      {label && <Text numberOfLines={1} style={{ color: c.text, fontSize: 11, fontWeight: '800' }}>{t.name}</Text>}
    </View>
  );
}
