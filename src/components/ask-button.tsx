import { router } from 'expo-router';

import { Tap } from '@/components/tap';
import { Icon, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

/** Way in, only for those who turned it on in Ajustes. */
export function AskButton() {
  const c = useTheme();
  const on = useStore((s) => s.settings.chat);
  if (!on) return null;
  return (
    <Tap onPress={() => router.push('/ask')} accessibilityRole="button" style={{ backgroundColor: c.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon ios="bubble.left.and.text.bubble.right.fill" md="forum" size={24} color={c.accent} />
      <Txt style={{ flex: 1, fontWeight: '600' }}>Pregunta a tu entrenador</Txt>
      <Txt v="secondary">›</Txt>
    </Tap>
  );
}
