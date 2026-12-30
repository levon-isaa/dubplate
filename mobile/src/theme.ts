import { StyleSheet } from 'react-native';

// Dark and glassy: a near-black background, light type, frosted glass bars and see-through glass cards.
// The signal colors are accents. On the fan side and on track pages, the color of what fans see glows
// behind the screen (green scanning, coral unreleased, lilac protected, yellow out, grey no match).
export const P = {
  ink: '#0b0b0b', // dark type on a colored fill
  white: '#ffffff',
  green: '#1db863', // scanning
  coral: '#f26a4b', // unreleased ID, shown to fans
  lilac: '#b7a6f6', // protected, a "secret ID"
  yellow: '#ffd23f', // released
  grey: '#d9d9d3', // no match, or hidden from fans
  orange: '#ff9f1c',
  lime: '#e3f53d',
  pink: '#f4b6e6',
  mint: '#5fe3a1',
};

// The dark surfaces and light type.
export const C = {
  bg: '#060607',
  art: '#111113', // under dot art and pictures that are still loading
  text: '#f4f3ee',
  sub: 'rgba(244,243,238,0.68)', // small secondary text, at least 4.5:1 on the background and on glass
  faint: 'rgba(244,243,238,0.46)', // second title lines on overview screens, at least 3:1
  dim: 'rgba(244,243,238,0.52)', // filters that are not picked, at least 4.5:1
  glass: 'rgba(255,255,255,0.075)', // cards and tiles
  glassHi: 'rgba(255,255,255,0.12)', // pressed, selected, or a tile on a card
  line: 'rgba(255,255,255,0.09)',
  lineHi: 'rgba(255,255,255,0.16)',
  bar: 'rgba(16,16,18,0.55)', // over the blur of the header, tab bar and toast
};

// Overview screens have no fan-facing color. Their glow is a quiet graphite.
export const NEUTRAL = '#5a5a6e';

// Old names, kept so every screen reads the same.
export const SUB = C.sub;
export const TILE = C.glass;
export const LINE = C.line;

// The second line of a two-tone title: the screen's accent color, or faint white on overview screens.
// Every accent is at least 3:1 on the background with its own glow behind it.
export function tone(accent: string) {
  return accent === NEUTRAL || accent === P.white ? C.faint : accent;
}

// Archivo, loaded in App.tsx through @expo-google-fonts/archivo.
export const F = {
  r: 'Archivo_400Regular',
  sb: 'Archivo_600SemiBold',
  b: 'Archivo_700Bold',
  xb: 'Archivo_800ExtraBold',
};

export const T = StyleSheet.create({
  title: { fontFamily: F.xb, fontSize: 34, lineHeight: 37, letterSpacing: -1, color: C.text },
  body: { fontFamily: F.r, fontSize: 16, lineHeight: 22, color: C.text },
  sub: { fontFamily: F.r, fontSize: 15, lineHeight: 21, color: C.sub },
  small: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: C.sub },
  lbl: { fontFamily: F.xb, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, color: C.text, marginTop: 40, marginBottom: 12 },
  empty: { fontFamily: F.r, fontSize: 15, lineHeight: 21, color: C.sub, paddingVertical: 20 },
});

// A color with an alpha, as #rrggbbaa.
export const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
