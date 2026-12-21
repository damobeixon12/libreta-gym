// Neutral palette in the style of iOS grouped lists, one accent colour.
export const Colors = {
  light: {
    text: '#111113',
    textSecondary: '#6B6B73',
    background: '#F2F2F7',
    card: '#FFFFFF',
    fill: '#EDEDF0',
    separator: '#D9D9DE',
    accent: '#0A66E0',
    accentSoft: '#E3EDFC',
    onAccent: '#FFFFFF',
    danger: '#D93025',
    success: '#1FA855',
    warm: '#C9790A',
    warmSoft: '#FCEFD9',
  },
  dark: {
    text: '#F4F4F6',
    textSecondary: '#9A9AA3',
    background: '#000000',
    card: '#1C1C1E',
    fill: '#2A2A2E',
    separator: '#38383C',
    accent: '#3D8BFF',
    accentSoft: '#152A4A',
    onAccent: '#FFFFFF',
    danger: '#FF5A4F',
    success: '#30D158',
    warm: '#FFB340',
    warmSoft: '#3A2A10',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };
