import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

/**
 * Rest chime. descanso.m4a is 300 s of silence followed by the chime: starting it `seconds` before the end
 * makes the OS keep time, so it rings on the dot with the app in background, the phone locked or on silent.
 */
const SILENCE = 300;
let player: AudioPlayer | undefined;
let turn = 0;

/** Loads the sound ahead of time, so the first rest can seek at once. */
export function prepareAlarm() {
  if (player) return player;
  // Mixes with the user's music. Android keeps time with its notification instead when in background.
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: Platform.OS === 'ios', interruptionMode: 'mixWithOthers' }).catch(() => {});
  player = createAudioPlayer(require('@/assets/sounds/descanso.m4a'));
  return player;
}

/** `volume` 0–1: on top of the phone's own volume. */
export async function ringIn(seconds: number, volume: number) {
  const p = prepareAlarm();
  const mine = ++turn;
  p.pause();
  p.volume = volume;
  // shortcut: rests over 300 s only get the notification sound, lengthen the file if the app ever offers them.
  if (seconds > SILENCE) return;
  try {
    await p.seekTo(SILENCE - seconds, 0, 0);
    if (mine === turn) p.play();
  } catch {
    // The notification still sounds.
  }
}

export function stopAlarm() {
  turn++;
  player?.pause();
}
