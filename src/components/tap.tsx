import * as Haptics from 'expo-haptics';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const APressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 14, stiffness: 400, mass: 0.6 };

export const buzz = (strong = false) => {
  if (Platform.OS === 'web') return;
  (strong ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.selectionAsync()).catch(() => {});
};

/** Pressable that springs down on touch and gives a light haptic tick on press. */
export function Tap({
  style,
  scaleTo = 0.95,
  strong,
  onPress,
  onPressIn,
  onPressOut,
  ...p
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; strong?: boolean }) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...p}
      onPressIn={(e) => {
        s.set(withSpring(scaleTo, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, SPRING));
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
