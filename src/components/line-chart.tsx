import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtShort } from '@/lib/dates';
import { fmtNum } from '@/lib/progress';

/** Minimal single-series line chart; y axis from data min..max with padding. */
export function LineChart({ points, unit }: { points: { x: number; y: number }[]; unit: string }) {
  const c = useTheme();
  const [w, setW] = useState(0);
  const h = 160;
  const pad = { l: 40, r: 12, t: 12, b: 22 };
  if (points.length < 2) return <Txt v="secondary">Necesitas al menos dos sesiones para ver la gráfica.</Txt>;

  const ys = points.map((p) => p.y);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  const sx = (i: number) => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - lo) / (hi - lo)) * (h - pad.t - pad.b);
  const ticks = [lo, (lo + hi) / 2, hi];

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Gráfica: de ${fmtNum(points[0].y)} a ${fmtNum(points[points.length - 1].y)} ${unit}`}>
      {w > 0 && (
        <Svg width={w} height={h}>
          {ticks.map((t) => (
            <Line key={t} x1={pad.l} x2={w - pad.r} y1={sy(t)} y2={sy(t)} stroke={c.separator} strokeWidth={1} />
          ))}
          {ticks.map((t) => (
            <SvgText key={`l${t}`} x={pad.l - 6} y={sy(t) + 4} fontSize={11} fill={c.textSecondary} textAnchor="end">
              {fmtNum(Math.round(t * 10) / 10)}
            </SvgText>
          ))}
          <Polyline points={points.map((p, i) => `${sx(i)},${sy(p.y)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
          {points.map((p, i) => <Circle key={i} cx={sx(i)} cy={sy(p.y)} r={3.5} fill={c.accent} />)}
          <SvgText x={pad.l} y={h - 4} fontSize={11} fill={c.textSecondary}>{fmtShort(points[0].x)}</SvgText>
          <SvgText x={w - pad.r} y={h - 4} fontSize={11} fill={c.textSecondary} textAnchor="end">{fmtShort(points[points.length - 1].x)}</SvgText>
        </Svg>
      )}
    </View>
  );
}
