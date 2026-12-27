import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Local notifications only (no push server). Web has no scheduler, so everything is a no-op there.
const native = Platform.OS !== 'web';

/** True while the workout screen shows the rest contador (it rings and buzzes itself, so no banner then). */
export const restOnScreen = { current: false };

if (native)
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const show = !(n.request.content.data?.kind === 'rest' && restOnScreen.current);
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show && !!n.request.content.sound, shouldSetBadge: false };
    },
  });

let channel: Promise<unknown> | undefined;
let asked = false;
// Re-read on every call: the user may enable notifications in system settings while the app is alive.
async function permission() {
  try {
    if (Platform.OS === 'android')
      // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported via `export *`; the rule misses it
      channel ??= Notifications.setNotificationChannelAsync('gym', { name: 'Entreno', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 120, 120, 120] });
    await channel;
    if ((await Notifications.getPermissionsAsync()).granted) return true;
    if (asked) return false;
    asked = true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Schedules a local notification `seconds` from now under a fixed `id`: scheduling the same id again
 * replaces it, and it can be cancelled even after the app was killed.
 */
export async function notifyIn(id: string, seconds: number, title: string, body: string, data?: Record<string, string>, sound = true) {
  if (!native || !(await permission())) return false;
  return Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data, sound },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), channelId: 'gym' },
  }).then(() => true, () => false);
}

export function cancelNotify(id: string) {
  if (native) Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

export const REST_ID = 'rest';
/** Wake-up calls when the rest runs to twice its time: three, two seconds apart. */
export const NAGS: { id: string; after: number; title: string; body: string }[] = [
  { id: 'rest-nag-1', after: 0, title: '¡Espabila! 👀', body: 'Llevas el doble de descanso.' },
  { id: 'rest-nag-2', after: 2, title: 'Que te enfrías 🥶', body: 'Venga, la siguiente serie.' },
  { id: 'rest-nag-3', after: 4, title: 'Última llamada 📣', body: 'O sigues o terminas la sesión.' },
];
export const recapId = (workoutId: string) => `recap-${workoutId}`;

/** Calls fn with the data of a tapped notification (including the one that opened the app). */
export function onNotificationTap(fn: (data: Record<string, unknown>) => void) {
  if (!native) return () => {};
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    Notifications.clearLastNotificationResponse(); // handled once, not on every mount
    fn(last.notification.request.content.data ?? {});
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) => fn(r.notification.request.content.data ?? {}));
  return () => sub.remove();
}

export const askNotifications = () => (native ? permission() : Promise.resolve(false));
