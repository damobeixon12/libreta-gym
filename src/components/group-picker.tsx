import { Text, View } from 'react-native';

import { Tap } from '@/components/tap';
import { useTheme } from '@/hooks/use-theme';
import { GROUPS } from '@/lib/labels';
import type { Muscle } from '@/lib/types';

/** Grid of big toggle tiles; value is the flat list of catalogue muscles of the chosen groups. */
export function GroupPicker({ value, onChange, compact }: { value: Muscle[]; onChange: (m: Muscle[]) => void; compact?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {GROUPS.map((g) => {
        const on = g.muscles.every((m) => value.includes(m));
        const toggle = () => onChange(on ? value.filter((m) => !g.muscles.includes(m)) : [...new Set([...value, ...g.muscles])]);
        return (
          <Tap
            key={g.key}
            onPress={toggle}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={{
              width: compact ? undefined : '31.5%',
              paddingHorizontal: compact ? 14 : 8,
              height: compact ? 36 : 58,
              borderRadius: compact ? 18 : 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? c.accent : c.fill,
              borderWidth: 2,
              borderColor: on ? c.accent : 'transparent',
            }}>
            <Text style={{ color: on ? c.onAccent : c.text, fontSize: compact ? 15 : 16, fontWeight: '700' }}>{g.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}
