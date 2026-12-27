# Libreta Gym

Bloc de notas de gimnasio para iOS y Android (Expo / React Native, un solo código).
Registra series, muestra lo que hiciste la última vez y tu evolución semanal. Sin cuenta, sin conexión, sin anuncios.

<p>
  <img src="docs/sesion.png" width="240" alt="Sesión con una serie apuntada">
  <img src="docs/isla.png" width="240" alt="Descanso en la isla dinámica y aviso al terminar">
</p>

## Descargar

En [Releases](../../releases/latest):

- **Android:** instala `LibretaGym.apk` (procesadores arm64).
- **iPhone (iOS 16.4 o posterior):** `LibretaGym.ipa` va sin firmar. Instálalo con SideStore o iloader y tu propio Apple ID; con una cuenta gratis hay que renovarlo cada 7 días. La isla dinámica necesita iPhone con isla y la app instalada por sí sola, no dentro de LiveContainer.

Tus entrenos solo se guardan en tu móvil. La app hace una copia automática al día, pero si la borras se pierde todo: saca una copia desde Ajustes.

## Estructura

| Ruta | Qué hay |
|---|---|
| `src/app/(tabs)/` | Pestañas: Entrenar (`index`), Historial, Progreso |
| `src/app/workout/[id].tsx` | Libreta de la sesión (también edita entrenamientos pasados) |
| `src/app/exercise/[id].tsx` | Historial, gráficas y comparación de un ejercicio |
| `src/app/picker.tsx`, `new-exercise.tsx` | Catálogo, buscador, filtros, favoritos, ejercicios propios |
| `src/app/new-routine.tsx` | Rutina nueva: días, división y ejercicios propuestos |
| `src/app/routine/[id].tsx` | Editor de rutinas: semana, sesiones y series por músculo |
| `src/app/ask.tsx`, `src/lib/ask.ts` | Tu entrenador: preguntas contestadas en el móvil con tus datos |
| `src/data/help.ts` | Ayuda sobre la propia app; actualízala al cambiar una pantalla |
| `src/lib/plan.ts` | Divisiones, reparto por días, propuestas y qué toca hoy |
| `src/data/exercises.ts` | Catálogo (415 ejercicios, ES + EN + nombres de gimnasio en `aliases`) |
| `src/data/matrix.ts` | Máquinas de Matrix Fitness y los ejercicios que se hacen en cada una |
| `src/lib/method.ts`, `insights.ts` | Modo Focus (objetivos de series, reps y RIR) y análisis automático del historial |
| `src/lib/search.ts` | Buscador que entiende jerga («press militar», «contractora», «peck deck») |
| `src/lib/coach.ts` | Resultados de la sesión (exigencia 0-100, récords) y nota semanal según objetivo |
| `src/lib/notify.ts` | Notificaciones locales: fin de descanso y recap 10-20 min tras entrenar |
| `src/lib/training.ts` | Modo de carga (total/lado/mano), descanso por ejercicio, orden real de la sesión, doble progresión, balance izq./der. y simulador de semanas (admin) |
| `src/components/tutorial.tsx` | Tutorial de primer uso (repetible desde Ajustes) |
| `src/components/body-weight.tsx` | Registro y gráfica de peso corporal; el último peso alimenta los rangos |
| `src/components/set-timer.tsx` | Contador de descanso (cuenta hacia arriba; al límite suena y vibra) |
| `src/lib/alarm.ts` | Timbre del descanso: audio con 5 min de silencio delante, por eso suena en segundo plano y en silencio |
| `modules/rest-island/` | Contador en la isla dinámica (módulo nativo + extensión de iOS, sin App Group para que SideStore pueda firmarla) |
| `src/components/intro.tsx` | Registro inicial (nombre, sexo, peso), entrada animada, toasts |
| `src/lib/progress.ts` | Lógica pura: resúmenes, comparaciones, resumen semanal |
| `src/lib/apply.ts` | «Aplicar»: convierte un consejo en cambios de la rutina; semana suave |
| `src/components/measures.tsx`, `photos.tsx`, `src/lib/body.ts`, `photos.ts` | Medidas y fotos de progreso (archivos en `Documents/fotos`, fuera de las copias) |
| `src/lib/strength.ts` | Rangos de fuerza (Hierro → Top 1 %) e índice de hipertrofia |
| `src/components/body-map.tsx` | Mapa muscular frontal/posterior coloreado por rango |
| `src/lib/store.ts` | Estado + guardado automático (SQLite key-value en el móvil) y una copia diaria en `Documents/copias` (las 7 últimas) |
| `src/components/when-editor.tsx` | Corregir la fecha y la duración de un entreno terminado |
| `src/lib/demo.ts` | Datos de demostración: solo en memoria, nunca se guardan |
| `src/lib/export.ts` | CSV y copia de seguridad JSON |

## Desarrollo

```bash
npm install
npx expo start          # escanea el QR con Expo Go o abre en web con "w"
npx tsc --noEmit        # tipos
npm test                # tests de catálogo, buscador, rangos, coach y training
```

## APK para Android

Para compilar en la nube con tu cuenta de Expo, quita antes `owner`, `updates` y `extra.eas` de `app.json` y ejecuta `npx eas-cli@latest init`.

En la nube (no necesita Android Studio):

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview   # genera un .apk descargable
```

En local (necesita JDK 17 y Android SDK):

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease   # android/app/build/outputs/apk/release/app-release.apk
```

## iOS

Requiere una cuenta de Apple Developer. Desde cualquier sistema operativo:

```bash
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios
```

Sin cuenta de Apple Developer, para SideStore o LiveContainer (sale un `.ipa` sin firmar):

```bash
npx eas-cli@latest build -p ios --profile sideload
```

Dentro de LiveContainer no hay isla dinámica: no admite Live Activities. Con SideStore, elige «Keep App Extensions (Register App ID for Each Extension)».

Prueba completa en un simulador de iPhone, con capturas de la isla (`tests/isla.maestro.yml`):

```bash
npx eas-cli@latest build -p ios --profile isla
```

En un Mac también: `npx expo run:ios`. El identificador es `com.libretagym.app` (cámbialo en `app.json` si lo necesitas).

## Actualizaciones

La app busca actualizaciones al abrirse (EAS Update) y las pone la siguiente vez que se abre. Llegan igual a Android y a iPhone, también con la app instalada por cable. Para publicar una:

```bash
npx eas-cli@latest update --channel production --environment production --message "Qué cambia"
```

Solo sirve para cambios de JavaScript, textos, imágenes y sonidos. Si cambia la parte nativa (una librería con código nativo, permisos, iconos, `modules/` o `plugins` de `app.json`), sube `version`, compila otra vez y publica la app en Releases: quien pulse «Buscar actualizaciones» en Ajustes verá el enlace. Una actualización solo llega a las apps con su misma `version`.

## Rangos e hipertrofia

- **1RM estimado** = carga × (1 + (reps + RIR) / 30), con reps + RIR limitado a 15. Las mancuernas se cuentan por mano; dominadas y fondos suman el peso corporal (o lo restan si son asistidas).
- **Rangos**: 1RM estimado ÷ peso corporal, comparado con umbrales por movimiento y sexo (85 ejercicios del catálogo). Requiere peso y sexo en Ajustes.
- **Serie efectiva**: serie de trabajo con RIR sin indicar o ≤ 4.
- **Índice de hipertrofia**: tendencia semanal del 1RM estimado por músculo, ponderada por si llegas al volumen mínimo efectivo. Es una estimación indirecta basada en fuerza, no una medida del músculo.

## Datos

- Todo se guarda en el teléfono en cada cambio; si cierras la app, la sesión en curso sigue ahí.
- Ajustes → Exportar CSV (una fila por serie) / Crear copia de seguridad / Restaurar copia.
- Volumen = suma de kg × reps de series de trabajo completadas en ejercicios con carga (excluye calentamientos, peso corporal, asistidos, tiempo y distancia).

## Licencia

[MIT](LICENSE). Puedes usar, cambiar y compartir el código.
