import { router } from 'expo-router';
import { useState } from 'react';

import { GroupPicker } from '@/components/group-picker';
import { Button, Screen, Txt } from '@/components/ui';
import { groupLabels } from '@/lib/labels';
import { startWorkout } from '@/lib/store';
import type { Muscle } from '@/lib/types';

/** Free session: pick what you'll train, then the catalogue opens filtered to it. */
export default function StartScreen() {
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const labels = groupLabels(muscles);

  const go = () => {
    const id = startWorkout(labels.length ? labels.join(' + ') : 'Entrenamiento libre', [], undefined, muscles);
    router.replace({ pathname: '/workout/[id]', params: { id } });
    // the session asks how you feel first, then opens the catalogue filtered to these groups
  };

  return (
    <Screen>
      <Txt v="large">¿Qué vas a entrenar?</Txt>
      <GroupPicker value={muscles} onChange={setMuscles} />
      <Button title={labels.length ? `Empezar · ${labels.join(' + ')}` : 'Empezar sin elegir'} onPress={go} />
    </Screen>
  );
}
