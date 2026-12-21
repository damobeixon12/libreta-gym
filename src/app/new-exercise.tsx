import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Chip, Input, Screen, Txt } from '@/components/ui';
import { EQUIPMENT, MODES, MUSCLES, norm } from '@/lib/labels';
import { uid, useExerciseMap, useStore } from '@/lib/store';
import type { Equipment, Muscle, TrackMode } from '@/lib/types';

export default function NewExercise() {
  const map = useExerciseMap();
  const set = useStore((s) => s.set);
  const [name, setName] = useState('');
  const [en, setEn] = useState('');
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [equipment, setEquipment] = useState<Equipment>('maquina');
  const [mode, setMode] = useState<TrackMode>('weight_reps');

  const save = () => {
    const n = name.trim();
    if (!n || muscles.length === 0) return Alert.alert('Faltan datos', 'Escribe un nombre y elige al menos un músculo principal.');
    const dup = Object.values(map).find((e) => !e.archived && norm(e.name) === norm(n));
    if (dup) return Alert.alert('Ya existe', `«${dup.name}» ya está en el catálogo. Búscalo en la lista.`);
    set((d) => ({ ...d, customExercises: [...d.customExercises, { id: `custom-${uid()}`, name: n, en: en.trim(), muscles, equipment, mode, custom: true }] }));
    router.back();
  };

  const toggle = (m: Muscle) => setMuscles((p) => (p.includes(m) ? p.filter((x) => x !== m) : p.length < 3 ? [...p, m] : p));

  return (
    <Screen>
      <Input value={name} onChangeText={setName} placeholder="Nombre (p. ej. Remo en máquina Hammer)" autoFocus />
      <Input value={en} onChangeText={setEn} placeholder="Nombre en inglés (opcional)" />
      <Txt v="section">Músculos principales (máx. 3)</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(MUSCLES) as Muscle[]).map((m) => <Chip key={m} label={MUSCLES[m]} on={muscles.includes(m)} onPress={() => toggle(m)} />)}
      </View>
      <Txt v="section">Material</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(EQUIPMENT) as Equipment[]).map((k) => <Chip key={k} label={EQUIPMENT[k]} on={equipment === k} onPress={() => setEquipment(k)} />)}
      </View>
      <Txt v="section">Cómo se registra</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(MODES) as TrackMode[]).map((k) => <Chip key={k} label={MODES[k]} on={mode === k} onPress={() => setMode(k)} />)}
      </View>
      <Button title="Guardar ejercicio" onPress={save} />
    </Screen>
  );
}
