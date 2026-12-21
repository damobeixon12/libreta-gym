import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useTheme } from '@/hooks/use-theme';

export interface MenuOption { text: string; onPress: () => void; destructive?: boolean }
const useMenu = create<{ title?: string; options?: MenuOption[] }>(() => ({}));

/** Action sheet with any number of options (Android's Alert caps at 3 buttons). */
export function showMenu(title: string | undefined, options: MenuOption[]) {
  useMenu.setState({ title, options });
}

export function MenuHost() {
  const c = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  const { title, options } = useMenu();
  const close = () => useMenu.setState({ options: undefined });
  return (
    <Modal visible={!!options} transparent animationType="fade" onRequestClose={close}>
      {/* Not accessible itself: otherwise iOS reads the whole menu as one element and no option can be picked. */}
      <Pressable accessible={false} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 10, paddingBottom: bottom + 10 }} onPress={close}>
        <View style={{ backgroundColor: c.card, borderRadius: 14, overflow: 'hidden' }}>
          {title ? <Text style={{ color: c.textSecondary, fontSize: 13, textAlign: 'center', padding: 12 }}>{title}</Text> : null}
          {options?.map((o) => (
            <Pressable
              key={o.text}
              onPress={() => { close(); o.onPress(); }}
              style={({ pressed }) => ({ height: 56, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.separator, backgroundColor: pressed ? c.fill : undefined })}>
              <Text style={{ color: o.destructive ? c.danger : c.accent, fontSize: 18, textAlign: 'center' }}>{o.text}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={close} style={{ marginTop: 8, height: 56, borderRadius: 14, backgroundColor: c.card, justifyContent: 'center' }}>
          <Text style={{ color: c.accent, fontSize: 18, fontWeight: '600', textAlign: 'center' }}>Cancelar</Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
