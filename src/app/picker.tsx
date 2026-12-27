import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Animated, { FadeIn } from 'react-native-reanimated';

import { toast } from '@/components/intro';
import { hasData } from '@/components/set-table';
import { buzz } from '@/components/tap';
import { Button, Chip, Input, Txt } from '@/components/ui';
import { inMatrix, MATRIX } from '@/data/matrix';
import { useTheme } from '@/hooks/use-theme';
import { EQUIPMENT, groupLabels, MUSCLES } from '@/lib/labels';
import { searchExercises } from '@/lib/search';
import { newEntry, uid, useExerciseMap, useStore } from '@/lib/store';
import type { Equipment, Exercise, Muscle } from '@/lib/types';

/**
 * Exercise catalogue. Params decide what a pick does:
 * wid → add to workout (replace=entryId → substitute); rid+did → add to routine day; none → open exercise page.
 */
export default function Picker() {
  const { wid, replace, rid, did, muscles: musclesParam } = useLocalSearchParams<{ wid?: string; replace?: string; rid?: string; did?: string; muscles?: string }>();
  const dayMuscles = useMemo(() => (musclesParam ? (musclesParam.split(',').filter(Boolean) as Muscle[]) : []), [musclesParam]);
  const c = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  // shortcut: fixed iOS modal header height (no useHeaderHeight in this SDK); measure it if the header changes.
  const headerHeight = 64;
  const map = useExerciseMap();
  const favorites = useStore((s) => s.favorites);
  const store = useStore();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle>();
  const [equip, setEquip] = useState<Equipment>();
  const [favOnly, setFavOnly] = useState(false);
  const [matrixOnly, setMatrixOnly] = useState(false);
  const [dayOnly, setDayOnly] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const multi = (!!wid && !replace) || !!rid;

  // Search also matches gym slang ("press militar", "peck deck", "contractora") and says which technical name it is.
  const { list, via } = useMemo(() => {
    const fav = new Set(favorites);
    const pool = Object.values(map)
      .filter((e) => !e.archived && (!dayOnly || dayMuscles.length === 0 || e.muscles.some((m) => dayMuscles.includes(m))) && (!muscle || e.muscles.includes(muscle)) && (!equip || e.equipment === equip) && (!favOnly || fav.has(e.id)) && (!matrixOnly || inMatrix(e)))
      .sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)) || a.name.localeCompare(b.name, 'es'));
    const hits = searchExercises(pool, q);
    return { list: hits.map((h) => h.ex), via: new Map(hits.map((h) => [h.ex.id, h.via])) };
  }, [map, q, muscle, equip, favOnly, matrixOnly, favorites, dayOnly, dayMuscles]);

  const commit = (ids: string[]) => {
    if (wid && replace) {
      const entry = store.workouts.find((w) => w.id === wid)?.exercises.find((e) => e.id === replace);
      if (!entry || entry.exerciseId === ids[0]) return router.back();
      const sameMode = map[entry.exerciseId]?.mode === map[ids[0]]?.mode;
      const apply = () => {
        // Same way of logging → keep the sets; otherwise their values mean nothing for the new exercise.
        store.updateEntry(wid, replace, (e) => ({ ...e, exerciseId: ids[0], sets: sameMode ? e.sets : e.sets.map((s) => ({ id: s.id, warmup: s.warmup })) }));
        router.back();
      };
      if (sameMode || !entry.sets.some(hasData)) return apply();
      return Alert.alert('Se registra de otra forma', 'El nuevo ejercicio usa otros campos, así que se vaciarán las series ya apuntadas.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sustituir', style: 'destructive', onPress: apply },
      ]);
    } else if (wid) {
      store.updateWorkout(wid, (w) => ({ ...w, exercises: [...w.exercises, ...ids.map((id) => ({ ...newEntry(id), sets: [{ id: uid() }] }))] }));
    } else if (rid && did) {
      store.updateRoutine(rid, (r) => ({
        ...r,
        days: r.days.map((d) => (d.id === did ? { ...d, exercises: [...d.exercises, ...ids.map((exerciseId) => ({ exerciseId, sets: 3, reps: '8-12' }))] } : d)),
      }));
    }
    buzz(true);
    toast(ids.length === 1 ? `${map[ids[0]]?.name ?? 'Ejercicio'} añadido` : `${ids.length} ejercicios añadidos`);
    router.back();
  };

  const onPick = (e: Exercise) => {
    if (multi) {
      buzz();
      setPicked((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]));
    } else if (wid) commit([e.id]);
    else router.push({ pathname: '/exercise/[id]', params: { id: e.id } });
  };

  const toggleFav = (id: string) =>
    store.set((d) => ({ ...d, favorites: d.favorites.includes(id) ? d.favorites.filter((x) => x !== id) : [...d.favorites, id] }));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={headerHeight}>
      <Stack.Screen
        options={{
          title: replace ? 'Sustituir ejercicio' : 'Ejercicios',
          headerRight: () => (
            <Pressable onPress={() => router.push('/new-exercise')} hitSlop={10}>
              <Text style={{ color: c.accent, fontSize: 17 }}>Crear</Text>
            </Pressable>
          ),
        }}
      />
      <View style={{ padding: 16, paddingBottom: 8, gap: 10 }}>
        <Input value={q} onChangeText={setQ} placeholder="Buscar: press militar, peck deck, Matrix…" autoCorrect={false} clearButtonMode="while-editing" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {dayMuscles.length > 0 && <Chip label={`Hoy: ${groupLabels(dayMuscles).join(' · ') || 'grupos del día'}`} on={dayOnly} onPress={() => setDayOnly(!dayOnly)} />}
          <Chip label="★ Favoritos" on={favOnly} onPress={() => setFavOnly(!favOnly)} />
          <Chip label="Matrix" on={matrixOnly} onPress={() => setMatrixOnly(!matrixOnly)} />
          {(Object.keys(EQUIPMENT) as Equipment[]).map((k) => (
            <Chip key={k} label={EQUIPMENT[k]} on={equip === k} onPress={() => setEquip(equip === k ? undefined : k)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {(Object.keys(MUSCLES) as Muscle[]).map((k) => (
            <Chip key={k} label={MUSCLES[k]} on={muscle === k} onPress={() => setMuscle(muscle === k ? undefined : k)} />
          ))}
        </ScrollView>
        <Txt v="small">{list.length} ejercicios</Txt>
      </View>
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={<Txt v="secondary" style={{ textAlign: 'center', padding: 24 }}>Sin resultados. Puedes crear un ejercicio personalizado con «Crear».</Txt>}
        renderItem={({ item: e }) => {
          const sel = picked.includes(e.id);
          const fav = favorites.includes(e.id);
          return (
            <Pressable
              onPress={() => onPick(e)}
              accessibilityState={{ selected: sel }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 60, backgroundColor: sel ? c.accentSoft : pressed ? c.fill : c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.separator })}>
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <Txt>{e.name}{e.custom ? ' (propio)' : ''}</Txt>
                {via.get(e.id) ? <Txt v="small" style={{ color: c.accent, fontWeight: '700' }}>«{via.get(e.id)}» se llama técnicamente así ↑</Txt> : null}
                <Txt v="small" numberOfLines={2}>{e.muscles.map((m) => MUSCLES[m]).join(', ')} · {EQUIPMENT[e.equipment]}{matrixOnly && MATRIX[e.id] ? ` · ${MATRIX[e.id].map((m) => m.slice(7)).join(', ')}` : e.en ? ` · ${e.en}` : ''}</Txt>
              </View>
              {sel && (
                <Animated.View entering={FadeIn.duration(180)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                  <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '900' }}>{picked.indexOf(e.id) + 1}</Text>
                </Animated.View>
              )}
              <Pressable onPress={() => toggleFav(e.id)} hitSlop={10} accessibilityLabel={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'} style={{ padding: 6 }}>
                <Text style={{ fontSize: 22, color: fav ? c.accent : c.separator }}>{fav ? '★' : '☆'}</Text>
              </Pressable>
            </Pressable>
          );
        }}
      />
      {multi && picked.length > 0 && (
        <View style={{ padding: 16, paddingBottom: bottom + 12, backgroundColor: c.background }}>
          <Button title={`Añadir ${picked.length} ${picked.length === 1 ? 'ejercicio' : 'ejercicios'}`} onPress={() => commit(picked)} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
