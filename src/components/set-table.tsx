import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';

import { showMenu } from '@/components/menu';
import { Tap } from '@/components/tap';
import { numText, parseNum, TICK } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import type { SetEntry, TrackMode } from '@/lib/types';

type Key = 'kg' | 'reps' | 'seconds' | 'meters' | 'kgL' | 'repsL';
interface Field { key: Key; label: string; scale?: number; decimals?: boolean }

const REQUIRED: Record<TrackMode, Key[]> = { weight_reps: ['kg', 'reps'], assisted: ['kg', 'reps'], bodyweight: ['reps'], reps: ['reps'], duration: ['seconds'], distance: ['meters'] };
/** A set can only be marked done when the values its mode needs are filled in. */
export const isComplete = (mode: TrackMode, s: SetEntry, sides = false) =>
  REQUIRED[mode].every((k) => s[k] !== undefined) && (!sides || !REQUIRED[mode].includes('reps') || s.repsL !== undefined);
export const hasData = (s: SetEntry) => !!s.done || !!s.note || [s.kg, s.reps, s.seconds, s.meters].some((n) => n !== undefined);

/** Which inputs a set row shows, per tracking mode. `scale`: stored = shown × scale. */
export function fieldsFor(mode: TrackMode, kgLabel = 'kg'): Field[] {
  switch (mode) {
    case 'weight_reps': return [{ key: 'kg', label: kgLabel, decimals: true }, { key: 'reps', label: 'reps' }];
    case 'bodyweight': return [{ key: 'kg', label: '+kg lastre', decimals: true }, { key: 'reps', label: 'reps' }];
    case 'assisted': return [{ key: 'kg', label: 'kg asist.', decimals: true }, { key: 'reps', label: 'reps' }];
    case 'reps': return [{ key: 'reps', label: 'reps' }];
    case 'duration': return [{ key: 'kg', label: 'kg (opc.)', decimals: true }, { key: 'seconds', label: 'seg' }];
    case 'distance': return [{ key: 'meters', label: 'metros' }, { key: 'seconds', label: 'min', scale: 60, decimals: true }];
  }
}

function Cell({ value, placeholder, field, onChange, onBlur, editable }: { value?: number; placeholder?: number; field: Field; onChange: (n?: number) => void; onBlur?: () => void; editable: boolean }) {
  const c = useTheme();
  const s = field.scale ?? 1;
  const shown = (n?: number) => (n === undefined ? '' : numText(Math.round((n / s) * 1000) / 1000));
  const [text, setText] = useState(shown(value));
  // Sync when the store changes from elsewhere (fill from last time) without fighting the user's "42," typing.
  useEffect(() => {
    const p = parseNum(text);
    if ((p === undefined ? undefined : p * s) !== value) setText(shown(value)); // eslint-disable-line react-hooks/set-state-in-effect
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <TextInput
      value={text}
      editable={editable}
      onChangeText={(t) => {
        if (!(field.decimals ? /^\d*(?:[.,]\d*)?$/ : /^\d*$/).test(t)) return; // reject "42,5,7" or pasted junk
        setText(t);
        const n = parseNum(t);
        onChange(n === undefined ? undefined : field.key === 'reps' ? Math.round(n) : n * s);
      }}
      onBlur={onBlur}
      placeholder={shown(placeholder)}
      placeholderTextColor={c.textSecondary}
      keyboardType={field.decimals ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      returnKeyType="done"
      inputAccessoryViewButtonLabel={TICK}
      accessibilityLabel={field.label}
      style={{ flex: 1, minWidth: 0, width: 0, height: 44, borderRadius: 10, backgroundColor: c.fill, color: c.text, textAlign: 'center', fontSize: 18, fontWeight: '500', fontVariant: ['tabular-nums'] }}
    />
  );
}

const RIR_CYCLE = [undefined, 0, 1, 2, 3, 4, 5];
export const rirLabel = (r?: number) => (r === undefined ? 'RIR' : r >= 5 ? '5+' : String(r));

export function SetTable({
  mode,
  kgLabel,
  sides,
  sets,
  ghosts,
  editable,
  onPatch,
  onRemove,
  onFill,
  onBlur,
}: {
  mode: TrackMode;
  kgLabel?: string; // 'kg/lado', 'kg/mano'
  sides?: boolean; // two rows per set: izquierda / derecha
  sets: SetEntry[];
  ghosts: (SetEntry | undefined)[]; // last time's values shown as placeholders
  editable: boolean;
  onPatch: (id: string, patch: Partial<SetEntry>) => void;
  onRemove: (id: string) => void;
  onFill: (s: SetEntry, ghost: SetEntry) => void; // one tap: repeat last time's values
  onBlur?: () => void; // a number field lost the focus
}) {
  const c = useTheme();
  const fields = fieldsFor(mode, kgLabel);
  // Left side mirrors kg/reps into kgL/repsL; the left kg falls back to the right one (same dumbbell, usually).
  const leftOf = (f: Field): Field => (f.key === 'kg' ? { ...f, key: 'kgL' } : f.key === 'reps' ? { ...f, key: 'repsL' } : f);
  const perSide = !!sides && fields.some((f) => f.key === 'reps');
  const withRir = mode !== 'duration' && mode !== 'distance';
  const [noteOpen, setNoteOpen] = useState<string>();
  let work = 0;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 2 }}>
        <Text style={{ width: 40, color: c.textSecondary, fontSize: 11, fontWeight: '600', textAlign: 'center' }}>SERIE</Text>
        {perSide && <View style={{ width: 16 }} />}
        {fields.map((f) => (
          <Text key={f.key} style={{ flex: 1, color: c.textSecondary, fontSize: 11, fontWeight: '600', textAlign: 'center' }}>{f.label.toUpperCase()}</Text>
        ))}
        {withRir && <Text style={{ width: 52, color: c.textSecondary, fontSize: 11, fontWeight: '600', textAlign: 'center' }}>RIR</Text>}
        <View style={{ width: 36 }} />
      </View>
      {sets.map((s, i) => {
        const label = s.warmup ? 'C' : String(++work);
        const ghost = ghosts[i];
        const empty = fields.every((f) => s[f.key] === undefined) && s.repsL === undefined && s.kgL === undefined;
        const menu = () =>
          showMenu(s.warmup ? 'Serie de calentamiento' : `Serie ${label}`, [
            { text: s.warmup ? 'Cambiar a serie efectiva' : 'Cambiar a calentamiento', onPress: () => onPatch(s.id, { warmup: !s.warmup }) },
            { text: s.note ? 'Editar nota' : 'Añadir nota', onPress: () => setNoteOpen(s.id) },
            { text: 'Eliminar serie', destructive: true, onPress: () => onRemove(s.id) },
          ]);
        const nextRir = RIR_CYCLE[(RIR_CYCLE.indexOf(s.rir === undefined ? undefined : Math.min(s.rir, 5)) + 1) % RIR_CYCLE.length];
        return (
          <Animated.View key={s.id} entering={FadeInDown.duration(220)} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Tap
                onPress={editable ? () => onPatch(s.id, { warmup: !s.warmup }) : undefined}
                onLongPress={editable ? menu : undefined}
                accessibilityLabel={s.warmup ? 'Calentamiento. Toca para cambiar a efectiva, mantén para más opciones' : `Serie efectiva ${label}. Toca para cambiar a calentamiento, mantén para más opciones`}
                style={{ width: 40, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: s.warmup ? c.warmSoft : c.accentSoft }}>
                <Text style={{ color: s.warmup ? c.warm : c.accent, fontSize: 17, fontWeight: '800' }}>{label}</Text>
                {s.warmup && <Text style={{ color: c.warm, fontSize: 8, fontWeight: '800', marginTop: -2 }}>CALENT.</Text>}
              </Tap>
              {perSide ? (
                <View style={{ flex: 1, gap: 6 }}>
                  {(['I', 'D'] as const).map((side) => (
                    <View key={side} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Text accessibilityLabel={side === 'I' ? 'Izquierda' : 'Derecha'} style={{ width: 16, color: c.textSecondary, fontSize: 12, fontWeight: '900', textAlign: 'center' }}>{side}</Text>
                      {fields.map((f0) => {
                        const f = side === 'I' ? leftOf(f0) : f0;
                        const ph = side === 'I' && f.key === 'kgL' ? s.kg ?? ghost?.kgL ?? ghost?.kg : ghost?.[f.key];
                        return <Cell key={f.key} field={f} value={s[f.key]} placeholder={ph} editable={editable} onBlur={onBlur} onChange={(n) => onPatch(s.id, { [f.key]: n })} />;
                      })}
                    </View>
                  ))}
                </View>
              ) : (
                fields.map((f) => (
                  <Cell key={f.key} field={f} value={s[f.key]} placeholder={ghost?.[f.key]} editable={editable} onBlur={onBlur} onChange={(n) => onPatch(s.id, { [f.key]: n })} />
                ))
              )}
              {withRir && (
                <Tap
                  onPress={editable && !s.warmup ? () => onPatch(s.id, { rir: nextRir }) : undefined}
                  accessibilityLabel={`Repeticiones en recámara: ${s.rir === undefined ? 'sin indicar' : rirLabel(s.rir)}. Toca para cambiar`}
                  style={{ width: 52, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: s.rir === 0 ? c.danger : s.rir !== undefined ? c.accentSoft : c.fill, opacity: s.warmup ? 0.35 : 1 }}>
                  <Text style={{ color: s.rir === 0 ? '#fff' : s.rir !== undefined ? c.accent : c.textSecondary, fontSize: s.rir === undefined ? 15 : 17, fontWeight: '800' }}>{rirLabel(s.rir)}</Text>
                  {s.rir === 0 && <Text style={{ color: '#fff', fontSize: 8, fontWeight: '800', marginTop: -2 }}>FALLO</Text>}
                </Tap>
              )}
              <View style={{ width: 36, alignItems: 'center' }}>
                {s.done ? (
                  <Animated.View entering={FadeIn.duration(180)} accessibilityLabel="Serie registrada" style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: s.warmup ? c.warm : c.success, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>✓</Text>
                  </Animated.View>
                ) : ghost && empty && editable ? (
                  <Tap onPress={() => onFill(s, ghost)} accessibilityLabel="Repetir valores de la última vez" hitSlop={6} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: c.accent, fontSize: 18, fontWeight: '800' }}>↺</Text>
                  </Tap>
                ) : (
                  <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: c.separator }} />
                )}
              </View>
            </View>
            {(s.note || noteOpen === s.id) && (
              <TextInput
                value={s.note ?? ''}
                autoFocus={noteOpen === s.id && !s.note}
                editable={editable}
                onChangeText={(t) => onPatch(s.id, { note: t || undefined })}
                onBlur={() => setNoteOpen(undefined)}
                placeholder="Nota de la serie"
                placeholderTextColor={c.textSecondary}
                style={{ marginLeft: 48, marginRight: 44, color: c.textSecondary, fontSize: 15, paddingVertical: 4 }}
              />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}
