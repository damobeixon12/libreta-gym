import type { JSX } from 'react';
import { useColorScheme } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import type { Muscle } from '@/lib/types';

type Region = readonly [muscle: Exclude<Muscle, 'cardio'> | 'skin', path: string];

const VIEW_WIDTH = 328;
const VIEW_HEIGHT = 320;

const HEAD_AND_NECK =
  'M0 8 C9 8 14 14 14 24 C17 23 17 33 14 34 C12 43 7 49 0 49 C-7 49 -12 43 -14 34 C-17 33 -17 23 -14 24 C-14 14 -9 8 0 8 Z ' +
  'M-8 49 C-12 55 -14 56 -17 58 Q-8 56 0 60 Q8 56 17 58 C14 56 12 55 8 49 Q0 53 -8 49 Z';

const FEMALE_HEAD_AND_NECK =
  'M0 3 C5 3 8 7 6 13 C11 16 13 22 12 27 C15 27 15 34 12 35 C10 43 5 48 0 48 C-5 48 -10 43 -12 35 C-15 34 -15 27 -12 27 C-13 22 -11 16 -6 13 C-8 7 -5 3 0 3 Z ' +
  'M-6 48 C-7 54 -10 56 -14 58 Q-7 57 0 60 Q7 57 14 58 C10 56 7 54 6 48 Q0 52 -6 48 Z';

// Each path below covers one side. The other side uses the exact same geometry.
const LEG_SKIN: readonly Region[] = [
  ['skin', 'M17 228 Q22 230 28 227 C30 229 30 235 28 239 Q23 242 17 240 C15 237 15 232 17 228 Z'],
  ['skin', 'M16 296 Q20 298 26 295 C26 300 27 303 30 306 Q34 311 28 312 Q19 312 13 311 Q10 310 12 306 Q15 300 16 296 Z'],
];

const MALE_LIMBS: readonly Region[] = [
  ['skin', 'M43 121 Q49 122 54 116 Q55 122 57 128 Q50 127 44 131 Q43 126 43 121 Z'],
  ['antebrazos', 'M45 134 C47 131 53 130 57 131 C61 140 61 153 61 164 Q58 166 53 166 C51 155 45 147 45 134 Z'],
  ['skin', 'M54 169 Q58 169 62 167 C66 171 68 177 68 183 Q67 189 62 190 Q59 191 58 186 L56 179 Q55 183 53 181 Q51 179 54 169 Z'],
  ...LEG_SKIN,
];

const FEMALE_LIMBS: readonly Region[] = [
  ['skin', 'M39 121 Q44 122 48 117 L51 128 Q46 128 41 131 Q40 126 39 121 Z'],
  ['antebrazos', 'M41 134 Q46 131 51 131 C55 141 56 153 55 164 Q52 166 48 166 C47 154 42 147 41 134 Z'],
  ['skin', 'M48 169 Q52 169 56 167 C60 172 62 178 61 184 Q60 189 56 191 Q53 191 52 187 L50 180 Q48 183 46 181 Q45 178 48 169 Z'],
  ...LEG_SKIN,
];

const MALE_FRONT: readonly Region[] = [
  ['pecho', 'M2 66 C11 62 22 60 29 62 C29 69 30 79 34 85 C34 93 26 98 18 98 C11 98 6 96 2 94 Q1 82 2 66 Z'],
  ['hombros', 'M32 62 C43 63 48 69 50 80 Q51 85 48 89 C44 87 40 85 36 87 C32 82 30 68 32 62 Z'],
  ['biceps', 'M38 91 C42 88 47 90 49 94 C54 102 55 112 51 117 C48 120 44 120 42 116 C38 108 36 98 38 91 Z'],
  ['abdominales', 'M2 98 Q6 99 11 100 Q14 101 14 105 L13 112 Q12 114 9 114 H4 Q2 114 2 112 Z'],
  ['abdominales', 'M4 117 H10 Q13 117 12 120 L11 127 Q11 130 8 130 H4 Q2 130 2 128 V119 Q2 117 4 117 Z'],
  ['abdominales', 'M4 133 H8 Q11 133 11 136 C12 146 9 156 5 163 Q2 166 2 161 V136 Q2 133 4 133 Z'],
  ['oblicuos', 'M16 102 Q24 102 30 98 C26 108 23 119 24 129 Q24 137 27 144 C24 150 17 153 12 155 C16 145 13 136 14 128 Q16 116 16 102 Z'],
  ['abductores', 'M27 148 C30 150 32 157 33 164 Q34 171 32 176 C29 169 28 160 23 152 Z'],
  ['cuadriceps', 'M19 157 C23 153 26 159 27 166 C30 175 34 186 31 200 C30 208 29 217 27 224 Q24 228 18 225 C15 221 15 213 13 206 C10 192 14 169 19 157 Z'],
  ['aductores', 'M13 158 Q16 155 16 158 C11 170 9 185 9 198 Q9 205 11 211 C6 209 6 202 5 195 C3 180 5 166 13 158 Z'],
  ['gemelos', 'M18 243 Q24 245 28 242 C31 249 32 258 30 268 C28 279 27 289 25 292 Q22 296 17 293 C17 283 15 271 15 259 Q15 248 18 243 Z'],
];

const MALE_BACK: readonly Region[] = [
  ['trapecio', 'M2 62 C6 60 12 58 18 59 Q25 60 30 63 C30 70 27 77 21 81 C15 84 9 87 4 95 Q2 98 2 94 Z'],
  ['hombros', 'M33 62 C44 63 49 71 50 81 Q50 86 47 88 C41 85 36 85 32 89 Q28 90 27 81 C31 75 32 70 33 62 Z'],
  ['espalda', 'M6 97 C11 89 18 85 24 83 Q25 87 28 90 C22 94 17 100 14 107 C10 114 6 118 3 117 Q1 111 2 104 Q3 100 6 97 Z'],
  ['dorsales', 'M29 93 Q33 90 34 94 C29 104 26 114 25 126 Q23 136 15 137 C11 135 11 126 12 117 C17 105 22 98 29 93 Z'],
  ['triceps', 'M37 91 C41 87 46 90 48 93 C53 101 56 110 52 115 Q49 119 43 118 C39 112 35 98 37 91 Z'],
  ['lumbares', 'M3 121 Q6 120 9 117 C8 128 9 137 15 140 Q18 142 19 144 C13 144 7 147 3 151 Q1 148 2 141 Z'],
  ['gluteos', 'M3 155 C7 149 17 145 23 147 C29 149 32 156 32 164 C33 171 27 176 20 177 C12 179 5 177 3 172 Q1 166 3 155 Z'],
  ['isquiotibiales', 'M7 179 C13 182 24 181 30 176 C34 180 34 192 32 201 C31 210 29 220 27 224 Q23 228 18 225 C14 221 12 211 9 202 C6 194 5 186 7 179 Z'],
  ['gemelos', 'M18 243 Q21 244 22 247 C24 254 22 269 20 279 Q18 286 16 279 C12 267 13 252 18 243 Z'],
  ['gemelos', 'M25 245 Q27 242 29 242 C34 249 34 260 30 272 C28 280 27 288 25 293 Q22 295 19 293 C20 286 23 279 24 269 Q27 253 25 245 Z'],
];

const FEMALE_FRONT: readonly Region[] = [
  ['pecho', 'M3 81 C4 76 9 73 15 71 Q19 70 23 67 Q25 66 25 70 C26 77 30 82 30 89 C30 96 24 101 17 101 C11 101 6 98 4 94 Q2 90 3 81 Z'],
  ['hombros', 'M27 62 C35 62 41 67 44 76 Q46 82 43 87 C39 85 35 85 32 87 C29 82 26 70 27 62 Z'],
  ['biceps', 'M34 91 Q39 87 43 91 C47 97 50 108 47 115 Q44 120 39 117 C37 113 37 108 35 103 Q33 96 34 91 Z'],
  ['abdominales', 'M2 101 Q6 102 10 103 Q13 104 13 107 L12 113 Q11 115 8 115 H4 Q2 115 2 113 Z'],
  ['abdominales', 'M4 118 H9 Q12 118 11 121 L10 128 Q10 131 7 131 H4 Q2 131 2 129 V120 Q2 118 4 118 Z'],
  ['abdominales', 'M4 134 H8 Q10 134 10 137 C11 147 8 157 5 163 Q2 166 2 161 V137 Q2 134 4 134 Z'],
  ['oblicuos', 'M15 105 Q22 105 27 102 C24 113 19 121 20 130 C21 136 26 139 28 142 Q30 144 26 146 Q20 151 12 154 C15 146 12 138 13 131 Q15 118 15 105 Z'],
  ['abductores', 'M30 146 C36 150 38 160 37 171 Q37 175 35 178 C32 168 29 158 24 151 Z'],
  ['cuadriceps', 'M19 157 C23 153 27 156 29 162 C33 171 37 184 34 196 C32 207 30 217 27 224 Q24 228 18 225 C15 221 15 213 13 206 C10 191 13 169 19 157 Z'],
  ['aductores', 'M13 158 Q16 155 16 158 C10 173 9 188 9 201 Q9 209 11 214 C6 211 5 203 4 195 C2 180 5 166 13 158 Z'],
  ['gemelos', 'M18 243 Q24 245 28 242 C31 249 31 258 29 268 C27 279 27 289 25 292 Q22 296 17 293 C17 283 15 271 15 259 Q15 249 18 243 Z'],
];

const FEMALE_BACK: readonly Region[] = [
  ['trapecio', 'M2 62 Q9 59 15 60 Q22 60 25 63 C25 70 23 76 17 80 C12 84 7 88 4 95 Q2 98 2 94 Z'],
  ['hombros', 'M28 62 C36 62 42 69 44 77 Q46 82 43 87 C37 85 32 85 28 89 Q24 89 23 81 C27 75 28 68 28 62 Z'],
  ['espalda', 'M6 97 C10 90 15 86 21 83 Q22 88 25 90 C20 94 16 100 13 107 C9 113 6 117 3 116 Q1 110 2 104 Q3 100 6 97 Z'],
  ['dorsales', 'M26 94 Q29 91 31 94 C26 103 22 113 20 123 Q19 132 14 136 C10 133 10 124 11 117 C15 106 21 98 26 94 Z'],
  ['triceps', 'M33 91 Q38 87 43 91 C47 97 50 107 47 114 Q44 119 39 117 C35 111 32 99 33 91 Z'],
  ['lumbares', 'M3 120 Q6 119 8 117 C8 128 9 135 14 139 Q18 142 19 144 C13 145 7 148 3 152 Q1 148 2 140 Z'],
  ['gluteos', 'M3 156 C8 150 18 144 25 145 C33 146 38 155 37 164 C37 172 30 178 21 179 C12 180 5 177 3 173 Q1 167 3 156 Z'],
  ['isquiotibiales', 'M7 180 C15 184 27 183 34 175 C38 180 36 192 34 201 C32 210 30 220 27 224 Q23 228 18 225 C14 221 12 211 9 202 C6 194 5 186 7 180 Z'],
  ['gemelos', 'M18 243 Q21 244 22 247 C24 254 22 269 20 279 Q18 285 16 278 C13 267 14 252 18 243 Z'],
  ['gemelos', 'M25 245 Q27 242 29 242 C33 249 33 260 30 271 C28 279 27 288 25 293 Q22 295 19 293 C20 286 23 279 24 269 Q27 253 25 245 Z'],
];

const FIGURES = {
  hombre: [
    { center: 82, regions: [...MALE_LIMBS, ...MALE_FRONT] },
    { center: 246, regions: [...MALE_LIMBS, ...MALE_BACK] },
  ],
  mujer: [
    { center: 82, regions: [...FEMALE_LIMBS, ...FEMALE_FRONT] },
    { center: 246, regions: [...FEMALE_LIMBS, ...FEMALE_BACK] },
  ],
};

/** Which way the fibres of each muscle run, in degrees from vertical (right half of the body). */
const FIBRES: Partial<Record<Muscle, number>> = {
  pecho: 68, hombros: 16, biceps: -8, triceps: -8, antebrazos: -10, abdominales: 90, oblicuos: 40, trapecio: 48, espalda: 52, dorsales: 32,
  lumbares: 0, gluteos: 55, cuadriceps: -6, isquiotibiales: -4, aductores: 14, abductores: -10, gemelos: 2,
};
/** Parallel lines across the whole half body; each muscle shows only the part inside its outline. */
const lines = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  const [dx, dy, cx, cy] = [Math.sin(a) * 200, Math.cos(a) * 200, 34, 180];
  let d = '';
  for (let o = -170; o <= 170; o += 2.7) {
    const [x, y] = [cx + Math.cos(a) * o, cy - Math.sin(a) * o];
    d += `M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
  }
  return d;
};
const FIBRE_PATHS = Object.fromEntries(Object.entries(FIBRES).map(([m, deg]) => [m, lines(deg)]));

/** `a` with a share `t` of `b`: takes the toy shine off the rank colours. */
const mix = (a: string, b: string, t: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

const TONES = {
  dark: { body: '#33373E', muscle: '#565C66', shade: '#14161A', light: '#FFFFFF' },
  light: { body: '#C3C8D0', muscle: '#9BA2AD', shade: '#2B3038', light: '#FFFFFF' },
};

/** `plain`: flat colours only, for small copies in lists (fibres would not be seen and cost a lot to draw). */
export function BodyMap({ fill, height = 260, onPress, selected, sex = 'hombre', plain }: {
  plain?: boolean;
  fill: Partial<Record<Muscle, string>>;
  height?: number;
  onPress?: (muscle: Muscle) => void;
  selected?: Muscle;
  sex?: 'hombre' | 'mujer';
}): JSX.Element {
  const tone = TONES[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <Svg
      width={height * (VIEW_WIDTH / VIEW_HEIGHT)}
      height={height}
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      accessibilityLabel="Mapa muscular"
    >
      {!plain && <Defs>
        {FIGURES[sex].flatMap(({ center, regions }) => regions.map(([, path], i) => (
          <ClipPath key={`${center}-${i}`} id={`m${sex}${center}-${i}`}><Path d={path} /></ClipPath>
        )))}
      </Defs>}
      {FIGURES[sex].map(({ center, regions }) => (
        <G key={center} transform={`translate(${center}, 0)`}>
          {/* A slightly smaller head gives the figure adult proportions. */}
          <G transform="translate(0 58) scale(0.88) translate(0 -58)">
            <Path d={sex === 'mujer' ? FEMALE_HEAD_AND_NECK : HEAD_AND_NECK} fill={tone.body} />
          </G>
          {[1, -1].map((scaleX) => (
            <G key={scaleX} transform={`scale(${scaleX}, 1)`}>
              {regions.map(([muscle, path], i) => {
                if (muscle === 'skin') return <Path key={path} d={path} fill={tone.body} />;
                const rank = fill[muscle];
                if (plain) return <Path key={path} d={path} fill={rank ?? tone.muscle} />;
                return (
                  <G key={path}>
                    <G clipPath={`url(#m${sex}${center}-${i})`}>
                      <Path d={path} fill={rank ? mix(rank, tone.shade, 0.16) : tone.muscle} />
                      <Path d={FIBRE_PATHS[muscle]} stroke={tone.shade} strokeWidth={0.7} opacity={0.3} />
                      {/* Edge in shadow, then a rim of light from the top: volume without gradients. */}
                      <Path d={path} fill="none" stroke={tone.shade} strokeWidth={5} opacity={0.28} />
                      <Path d={path} fill="none" stroke={tone.light} strokeWidth={1.6} opacity={0.3} transform="translate(0.4 1.5)" />
                    </G>
                    <Path
                      d={path}
                      fill="transparent"
                      stroke={selected === muscle ? tone.light : tone.shade}
                      strokeWidth={selected === muscle ? 1.8 : 0.6}
                      onPress={onPress && (() => onPress(muscle))}
                    />
                  </G>
                );
              })}
            </G>
          ))}
        </G>
      ))}
    </Svg>
  );
}
