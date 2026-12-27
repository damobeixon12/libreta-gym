import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Image, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toast } from '@/components/intro';
import { Tap } from '@/components/tap';
import { Button, Card, Chip, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { POSES } from '@/lib/body';
import { fmtDate } from '@/lib/dates';
import { addPhoto, removePhoto, usePhotos, type Photo } from '@/lib/photos';
import { fmtNum } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { Pose } from '@/lib/types';

const fail = (e: unknown) => Alert.alert('No se pudo completar', e instanceof Error ? e.message : String(e));
const NEAR = 14 * 864e5; // a weight this close still says how much you weighed in the photo

/** Two photos of the same pose side by side, the first and the last to begin with. */
export function PhotosCard() {
  const c = useTheme();
  const photos = usePhotos((s) => s.photos);
  const weights = useStore((s) => s.bodyweights);
  const [pose, setPose] = useState<Pose>('frente');
  const [picked, setPicked] = useState<[string?, string?]>([]); // file names; missing = first / last
  const [full, setFull] = useState<Photo>();
  const list = photos.filter((p) => p.pose === pose);
  const at = (name: string | undefined, or: number) => { const i = list.findIndex((p) => p.name === name); return i < 0 ? or : i; };
  const pair = list.length > 1 ? [at(picked[0], 0), at(picked[1], list.length - 1)] : [0];

  const add = (source: 'camera' | 'library') =>
    addPhoto(source, pose).then((done) => { if (done) { setPicked([]); toast('Foto guardada'); } }, fail);
  const weight = (t: number) => {
    const near = [...weights].sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    return near && Math.abs(near.t - t) <= NEAR ? `\n${fmtNum(near.kg)} kg` : '';
  };

  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <Txt style={{ fontSize: 18, fontWeight: '900' }}>Fotos de progreso</Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(Object.keys(POSES) as Pose[]).map((p) => <Chip key={p} label={POSES[p]} on={pose === p} onPress={() => { setPose(p); setPicked([]); }} />)}
      </View>
      {list.length === 0 ? (
        <Txt v="secondary">Hazte una al mes, con la misma luz, a la misma distancia y sin entrenar antes. Así se nota el cambio.</Txt>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {pair.map((i, side) => {
            const p = list[i];
            const step = (n: number, label: string) => {
              const to = list[i + n];
              return (
                <Pressable disabled={!to} onPress={() => setPicked(side ? [list[pair[0]].name, to.name] : [to.name, list[pair[1]].name])} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center', opacity: to ? 1 : 0.25 }}>
                  <Txt style={{ color: c.accent, fontSize: 22 }}>{n < 0 ? '‹' : '›'}</Txt>
                </Pressable>
              );
            };
            return (
              <View key={side} style={{ flex: 1, maxWidth: list.length > 1 ? undefined : '60%', gap: 4 }}>
                <Tap onPress={() => setFull(p)} accessibilityRole="imagebutton" accessibilityLabel={`Foto de ${POSES[pose].toLowerCase()} del ${fmtDate(p.t)}`}>
                  <Image source={{ uri: p.uri }} resizeMode="cover" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: c.fill }} />
                </Tap>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                  {list.length > 2 && step(-1, 'Foto anterior')}
                  <Txt v="small" style={{ flex: 1, textAlign: 'center' }}>{fmtDate(p.t)}{weight(p.t)}</Txt>
                  {list.length > 2 && step(1, 'Foto siguiente')}
                </View>
              </View>
            );
          })}
        </View>
      )}
      {list.length === 1 && <Txt v="small">Con otra dentro de un mes podrás compararlas.</Txt>}
      {/* Two buttons, not a menu: iOS cannot open the camera while a menu is closing. */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title="Hacer foto" kind="tinted" style={{ flex: 1 }} onPress={() => add('camera')} />
        <Button title="De la galería" kind="tinted" style={{ flex: 1 }} onPress={() => add('library')} />
      </View>
      <Txt v="small">Se quedan dentro de la app: no salen en tu galería ni van en las copias. Si borras la app, se pierden.</Txt>
      {full && <Viewer photo={full} onClose={() => setFull(undefined)} />}
    </Card>
  );
}

function Viewer({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const remove = () =>
    Alert.alert('¿Borrar la foto?', 'No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => { try { removePhoto(photo.name); onClose(); } catch (e) { fail(e); } } },
    ]);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, gap: 12 }}>
        <Txt style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>{POSES[photo.pose]} · {fmtDate(photo.t)}</Txt>
        <Image source={{ uri: photo.uri }} resizeMode="contain" style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
          <Button title="Cerrar" style={{ flex: 1 }} onPress={onClose} />
          <Button title="Compartir" kind="tinted" style={{ flex: 1 }} onPress={() => { Sharing.shareAsync(photo.uri).catch(fail); }} />
          <Button title="Borrar" kind="danger" style={{ flex: 1 }} onPress={remove} />
        </View>
      </View>
    </Modal>
  );
}
