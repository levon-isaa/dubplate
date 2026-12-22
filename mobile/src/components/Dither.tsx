import React, { useEffect, useMemo } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Canvas, Fill, ImageShader, Shader, Skia, useClock, useFont } from '@shopify/react-native-skia';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from './motion';

// The Scan screen's halftone (the owner picked it, Dec 2026): a grid of lime dots, like a printed techno flyer.
// Tiny dots cover the whole screen and grow toward a slow cloud in the middle.
// - Rest: the cloud drifts and swirls, the dots swell on every beat (130 BPM), and a soft ring rolls out once a bar.
// - Listening: a ring of big dots rolls out from the middle on every beat (130 BPM), bigger when the room is louder.
// - Match: the dots form the letters ID, in the result's color. No match: they shrink and go grey.
// - Not techno (audio/techno.ts): the same change as a match, but the dots spell NOT TECHNO, in grey.
// - It runs unbroken under everything. Text on top sits on Liquid Glass (components/Glass.tsx), so it stays readable.
// It is one shader on the graphics chip: every pixel finds its dot, the noise there and the dot's size.
// Reduce Motion: a still frame, no rings, the result shows without the change.

const BEAT = 60 / 130;
export const PITCH = 9; // points between dots

const SKSL = `
uniform float2 size;
uniform float pitch;
uniform float time;
uniform float listen;
uniform float beat;
uniform float level;
uniform float form;
uniform float around;
uniform float dim;
uniform float2 mid;
uniform float press;
uniform half4 color;
uniform shader word;

float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float vn(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  float2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + float2(1, 0)), c = hash(i + float2(0, 1)), d = hash(i + float2(1, 1));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}

half4 main(float2 pos) {
  float2 cp = (floor(pos / pitch) + 0.5) * pitch;

  // Two layers of drifting noise, in points so the cloud keeps its size on every phone.
  // The second layer turns slowly around the middle, so the cloud swirls as it drifts.
  float a = time * 0.05;
  float2 q = float2(cp.x * cos(a) - cp.y * sin(a), cp.x * sin(a) + cp.y * cos(a));
  float v = vn(cp * 0.023 + float2(time * 0.2, -time * 0.13)) * 0.6
          + vn(q * 0.057 + float2(-time * 0.34, time * 0.17)) * 0.4;
  float2 d = cp - mid;
  float r = length(float2(d.x, d.y * 0.9)) / (size.y * 0.5);
  v = v * 0.62 - r * 0.95 + 0.33 + press * 0.08;

  // Rest: the dots swell a little on every beat (130 BPM) and breathe every 4 beats,
  // and once a bar a soft ring rolls out from the middle.
  float bar = mod(time, ${(BEAT * 4).toFixed(4)}) / ${(BEAT * 4).toFixed(4)};
  float br = (r - bar * 1.1) / 0.06;
  v += (1.0 - listen) * (0.05 * sin(bar * 6.2832) + 0.06 * exp(-beat * 5.0) + exp(-br * br) * 0.16 * (1.0 - bar));
  // Listening: a ring rolls out on every beat, and the whole cloud kicks a little.
  float rr = (r - beat * 0.8) / 0.035;
  v += listen * (exp(-rr * rr) * 0.5 * (1.0 - beat) * (0.6 + level) + exp(-beat * 6.0) * 0.1);

  // Match: the dots form the letters ID (or NOT TECHNO), and the cloud around them gets quieter.
  float m = word.eval(cp).a;
  v = mix(v, m > 0.5 ? 0.95 : v * around, form);
  // No match: smaller and quieter.
  v = mix(v, v * 0.6 - 0.05, dim);

  // The dot: never smaller than a speck, so the grid covers the whole screen.
  float rad = pitch * 0.46 * sqrt(clamp(v, 0.04, 1.0));
  float on = 1.0 - smoothstep(rad - 0.5, rad + 0.5, length(pos - cp));
  return half4(color.rgb * color.a * on, color.a * on);
}
`;

const effect = Skia.RuntimeEffect.Make(SKSL);

const rgba = (hex: string): [number, number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 0.92];
};

export type DitherMode = 'rest' | 'listening' | 'hit';
export type DitherWord = 'ID' | 'NOT TECHNO';

// TECHNO in strokes one dot wide: a font falls apart at this size. 38 dots across with 2 dots between letters,
// which fits a 375 point screen. Each letter has 7 rows; TALL repeats two of them.
const DOTS: Record<string, string[]> = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  E: ['1111', '1000', '1000', '1110', '1000', '1000', '1111'],
  C: ['0111', '1000', '1000', '1000', '1000', '1000', '0111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  N: ['10001', '11001', '11101', '10111', '10011', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
};
const TALL = [0, 1, 1, 2, 3, 4, 5, 5, 6];
const COLS = 38; // dots across, both lines
const NOT_ROWS = 13;
const GAP = 3; // rows between the lines
const CAP = 0.69; // cap height of Archivo ExtraBold, as a share of its size

export function Dither({ width, height, mode, color, word, level, midY, pressed }: {
  width: number;
  height: number;
  mode: DitherMode;
  color: string;
  word: DitherWord | null; // what the dots spell on a hit: ID for a match, NOT TECHNO. null: a no-match.
  level: Animated.Value; // how loud the room is, 0 to 1
  midY: number; // the middle of the fog
  pressed: boolean; // a finger is on the button: the fog thickens a little
}) {
  const reduce = useReduceMotion();
  const clock = useClock();
  const font = useFont(require('@expo-google-fonts/archivo/800ExtraBold/Archivo_800ExtraBold.ttf'), Math.round(width * 0.62));

  const listen = useSharedValue(0);
  const form = useSharedValue(0);
  const dim = useSharedValue(0);
  const lvl = useSharedValue(0);
  const push = useSharedValue(0);

  useEffect(() => {
    push.value = withTiming(pressed ? 1 : 0, { duration: reduce ? 0 : pressed ? 90 : 260 });
  }, [pressed, reduce, push]);

  useEffect(() => {
    const ms = reduce ? 0 : 320;
    listen.value = withTiming(mode === 'listening' ? 1 : 0, { duration: ms });
    form.value = withTiming(mode === 'hit' && word ? 1 : 0, { duration: reduce ? 0 : 420, easing: Easing.out(Easing.cubic) });
    dim.value = withTiming(mode === 'hit' && !word ? 1 : 0, { duration: ms });
  }, [mode, word, reduce, listen, form, dim]);

  useEffect(() => {
    const id = level.addListener(({ value }) => { lvl.value = value; });
    return () => level.removeListener(id);
  }, [level, lvl]);

  // The letters as a picture the shader reads, centered on the fog.
  const not = word === 'NOT TECHNO';
  const letters = useMemo(() => {
    if (!font || width < 1 || height < 1) return null;
    const surface = Skia.Surface.Make(Math.ceil(width), Math.ceil(height));
    if (!surface) return null;
    const canvas = surface.getCanvas();
    const paint = Skia.Paint();
    paint.setColor(Skia.Color('white'));
    if (not) {
      // Lined up with the dots, so every stroke is a whole number of them.
      const x0 = Math.round((width / PITCH - COLS) / 2) * PITCH;
      const y0 = Math.round(midY / PITCH - (NOT_ROWS + GAP + TALL.length) / 2) * PITCH;
      const big = Skia.Font(font.getTypeface() ?? undefined, (NOT_ROWS * PITCH) / CAP);
      big.setScaleX((COLS * PITCH) / big.measureText('NOT').width);
      canvas.drawText('NOT', x0, y0 + NOT_ROWS * PITCH, paint, big);
      let col = 0;
      for (const ch of 'TECHNO') {
        TALL.forEach((from, row) => [...DOTS[ch][from]].forEach((on, i) => {
          if (on === '1') canvas.drawRect(Skia.XYWHRect(x0 + (col + i) * PITCH, y0 + (NOT_ROWS + GAP + row) * PITCH, PITCH, PITCH), paint);
        }));
        col += DOTS[ch][0].length + 2;
      }
    } else {
      const w = font.measureText('ID').width;
      const m = font.getMetrics();
      canvas.drawText('ID', (width - w) / 2, midY - (m.ascent + m.descent) / 2, paint, font);
    }
    return surface.makeImageSnapshot();
  }, [font, width, height, midY, not]);

  const col = rgba(color);
  const uniforms = useDerivedValue(() => {
    const t = reduce ? 7 : clock.value / 1000;
    return {
      size: [width, height],
      pitch: PITCH,
      time: t,
      listen: reduce ? 0 : listen.value,
      beat: (t % BEAT) / BEAT,
      level: lvl.value,
      form: form.value,
      around: not ? 0.3 : 0.55, // thin letters need a quieter cloud
      dim: dim.value,
      mid: [width / 2, midY],
      press: push.value,
      color: col,
    };
  });

  if (!effect || !letters) return null;
  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader image={letters} fit="none" rect={{ x: 0, y: 0, width, height }} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
