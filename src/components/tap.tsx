import * as Haptics from 'expo-haptics';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const APressable = Animated.createAnimatedComponent(Pressable);

export const buzz = (strong = false) => {
  if (Platform.OS === 'web') return;
  (strong ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.selectionAsync()).catch(() => {});
};

/** Pressable that sinks a little on touch and gives a light haptic tick on press. */
export function Tap({
  style,
  strong,
  onPress,
  onPressIn,
  onPressOut,
  ...p
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; strong?: boolean }) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...p}
      onPressIn={(e) => {
        s.set(withTiming(0.98, { duration: 80 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withTiming(1, { duration: 140 }));
        onPressOut?.(e);
      }}
      onPress={
        onPress &&
        ((e) => {
          buzz(strong);
          onPress(e);
        })
      }
      style={[style, anim]}
    />
  );
}
