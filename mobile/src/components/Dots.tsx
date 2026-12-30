import React, { useEffect, useMemo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { Canvas, Fill, ImageShader, Shader, Skia, useClock, useImage } from '@shopify/react-native-skia';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from './motion';
import { C } from '../theme';

// Art in halftone dots, like Scan and the logo (Dec 30 2026, the owner picked it with big posters and index lists).
// An ID that is not out has no cover, so it gets its own shape in dots, in the color of what fans see. The shape
// comes from the track's number, so one track always looks the same.
// - DotArt: a still picture, for grids and rows. Drawn once, then kept.
// - DotHero: the same shape, big and slowly turning, on top of a page.
// - PhotoDots: a photo printed in dots, for artist and label pages.

export const SECRET = -1; // a ring: something is there, but not what
export const UNKNOWN = -2; // only specks: nothing found yet

type Form = { kind: number; turn: number; a: number; b: number };
const KINDS = 5; // sphere, planet, record, crescent, pair

export function formOf(seed: number): Form {
  if (seed === SECRET) return { kind: 5, turn: 0.7, a: 0, b: 0 };
  if (seed === UNKNOWN) return { kind: 6, turn: 0, a: 0, b: 0 };
  let h = Math.imul(Math.floor(Math.abs(seed)) + 11, 2654435761) >>> 0;
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h / 4294967296; };
  return { kind: Math.abs(Math.floor(seed)) % KINDS, turn: -2.6 + next() * 1.4, a: next(), b: next() };
}

export const seedOf = (name: string) => [...name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 99991, 7);

// How big the dot at x, y is, 0 to 1. The shape has a radius of 1. The shader below is the same, line by line.
function field(x: number, y: number, f: Form, t: number): number {
  const r = Math.hypot(x, y);
  const lx = Math.cos(f.turn + t);
  const ly = Math.sin(f.turn + t);
  const z = Math.sqrt(Math.max(0, 1 - r * r));
  const light = Math.max(0, x * lx * 0.62 + y * ly * 0.62 + z * 0.62);
  const wave = Math.sin(x * (3 + f.a * 4) + f.b * 6 + t) * Math.cos(y * (3 + f.b * 4) - f.a * 6);
  if (f.kind === 0) return r < 1 ? 0.06 + light * (0.82 + 0.3 * wave) : 0;
  if (f.kind === 1) return r < 1 ? 0.05 + light * (0.62 + 0.45 * Math.sin((x * ly - y * lx) * (7 + f.a * 5) + z * 2 + f.b * 6)) : 0;
  if (f.kind === 2) return r < 1 ? 0.05 + (0.5 + 0.5 * Math.sin(r * (15 + f.a * 9) - t * 3)) * (0.35 + 0.65 * Math.pow(Math.abs(Math.cos((Math.atan2(y, x) - f.turn - t) * 1)), 3)) * (r < 0.2 ? 0 : 1) : 0;
  if (f.kind === 3) {
    const d = Math.hypot(x + lx * (0.38 + f.a * 0.2), y + ly * (0.38 + f.a * 0.2));
    return r < 1 ? 0.05 + 0.95 * Math.min(1, Math.max(0, (d - 0.86) * 3.2)) : 0;
  }
  if (f.kind === 4) {
    const px = lx * 0.42;
    const py = ly * 0.42;
    const g = 0.2 / (Math.hypot(x - px, y - py) ** 2 + 0.05) + (0.09 + f.a * 0.06) / (Math.hypot(x + px * 1.2, y + py * 1.2) ** 2 + 0.03);
    return Math.min(1, Math.max(0, (g - 0.62) * 0.75));
  }
  if (f.kind === 5) {
    const e = (r - 0.78) / 0.2;
    return Math.exp(-e * e) * (0.4 + 0.6 * (0.5 + 0.5 * (r > 0 ? (x * lx + y * ly) / r : 0)));
  }
  return 0.3 * Math.exp(-r * r * 6) * (0.75 + 0.25 * wave);
}

// Pictures already drawn, by shape, color and size.
const drawn = new Map<string, string>();

function draw(seed: number, color: string, size: number): string | undefined {
  const scale = Math.min(2, PixelRatio.get());
  const key = `${seed}|${color}|${size}`;
  const had = drawn.get(key);
  if (had) return had;
  const px = Math.round(size * scale);
  const surface = Skia.Surface.Make(px, px);
  if (!surface) return undefined;
  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  // Small pictures get fewer dots, so each one still reads as a dot.
  const n = size <= 30 ? 8 : size <= 64 ? 14 : size <= 110 ? 18 : 24;
  const step = px / n;
  const f = formOf(seed);
  const speck = size <= 64 ? 0.02 : 0.012;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const v = field(((i + 0.5) / n - 0.5) / 0.38, ((j + 0.5) / n - 0.5) / 0.38, f, 0);
      canvas.drawCircle((i + 0.5) * step, (j + 0.5) * step, step * 0.47 * Math.sqrt(Math.min(1, Math.max(speck, v))), paint);
    }
  }
  const uri = `data:image/png;base64,${surface.makeImageSnapshot().encodeToBase64()}`;
  drawn.set(key, uri);
  return uri;
}

export function DotArt({ seed, color, size, radius }: { seed: number; color: string; size: number; radius: number }) {
  const uri = useMemo(() => draw(seed, color, size), [seed, color, size]);
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: C.art, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} fadeDuration={0} /> : null}
    </View>
  );
}

const HERO = Skia.RuntimeEffect.Make(`
uniform float2 mid;
uniform float radius;
uniform float pitch;
uniform float t;
uniform float grow;
uniform float4 form;
uniform half4 color;

float field(float2 p) {
  float x = p.x, y = p.y, r = length(p);
  float lx = cos(form.y + t), ly = sin(form.y + t);
  float z = sqrt(max(0.0, 1.0 - r * r));
  float light = max(0.0, x * lx * 0.62 + y * ly * 0.62 + z * 0.62);
  float wave = sin(x * (3.0 + form.z * 4.0) + form.w * 6.0 + t) * cos(y * (3.0 + form.w * 4.0) - form.z * 6.0);
  float in1 = r < 1.0 ? 1.0 : 0.0;
  if (form.x < 0.5) return in1 * (0.06 + light * (0.82 + 0.3 * wave));
  if (form.x < 1.5) return in1 * (0.05 + light * (0.62 + 0.45 * sin((x * ly - y * lx) * (7.0 + form.z * 5.0) + z * 2.0 + form.w * 6.0)));
  if (form.x < 2.5) return in1 * (0.05 + (0.5 + 0.5 * sin(r * (15.0 + form.z * 9.0) - t * 3.0)) * (0.35 + 0.65 * pow(abs(r > 0.0 ? (x * lx + y * ly) / r : 0.0), 3.0)) * (r < 0.2 ? 0.0 : 1.0));
  if (form.x < 3.5) {
    float d = length(p + float2(lx, ly) * (0.38 + form.z * 0.2));
    return in1 * (0.05 + 0.95 * clamp((d - 0.86) * 3.2, 0.0, 1.0));
  }
  if (form.x < 4.5) {
    float2 q = float2(lx, ly) * 0.42;
    float d1 = length(p - q), d2 = length(p + q * 1.2);
    return clamp((0.2 / (d1 * d1 + 0.05) + (0.09 + form.z * 0.06) / (d2 * d2 + 0.03) - 0.62) * 0.75, 0.0, 1.0);
  }
  if (form.x < 5.5) {
    float e = (r - 0.78) / 0.2;
    return exp(-e * e) * (0.4 + 0.6 * (0.5 + 0.5 * (r > 0.0 ? (x * lx + y * ly) / r : 0.0)));
  }
  return 0.3 * exp(-r * r * 6.0) * (0.75 + 0.25 * wave);
}

half4 main(float2 pos) {
  float2 cp = (floor(pos / pitch) + 0.5) * pitch;
  float v = field((cp - mid) / radius) * grow;
  float rad = pitch * 0.47 * sqrt(clamp(v, 0.012, 1.0));
  float on = 1.0 - smoothstep(rad - 0.4, rad + 0.4, length(pos - cp));
  return half4(color.rgb * on, on);
}
`);

const rgb = (hex: string): [number, number, number, number] => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
};

export function DotHero({ seed, color, width, height, midY, radius }: { seed: number; color: string; width: number; height: number; midY: number; radius: number }) {
  const reduce = useReduceMotion();
  const clock = useClock();
  const grow = useSharedValue(0);
  useEffect(() => { grow.value = withTiming(1, { duration: reduce ? 0 : 700 }); }, [reduce, grow]);
  const f = useMemo(() => formOf(seed), [seed]);
  const col = useMemo(() => rgb(color), [color]);
  const uniforms = useDerivedValue(() => ({
    mid: [width / 2, midY],
    radius,
    pitch: 9,
    t: reduce ? 0 : (clock.value / 1000) * 0.22, // a full turn in about half a minute
    grow: grow.value,
    form: [f.kind, f.turn, f.a, f.b],
    color: col,
  }));
  if (!HERO) return null;
  return (
    <Canvas style={{ position: 'absolute', top: 0, left: 0, width, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Fill><Shader source={HERO} uniforms={uniforms} /></Fill>
    </Canvas>
  );
}

const PHOTO = Skia.RuntimeEffect.Make(`
uniform float pitch;
uniform float grow;
uniform half4 color;
uniform shader photo;

half4 main(float2 pos) {
  float2 cp = (floor(pos / pitch) + 0.5) * pitch;
  half3 c = (photo.eval(cp).rgb * 2.0 + photo.eval(cp + float2(pitch * 0.3, 0)).rgb + photo.eval(cp - float2(pitch * 0.3, 0)).rgb
           + photo.eval(cp + float2(0, pitch * 0.3)).rgb + photo.eval(cp - float2(0, pitch * 0.3)).rgb) / 6.0;
  float v = clamp((dot(float3(c), float3(0.3, 0.55, 0.15)) - 0.05) * 1.2, 0.0, 1.0) * grow;
  float rad = pitch * 0.52 * sqrt(clamp(v, 0.012, 1.0));
  float on = 1.0 - smoothstep(rad - 0.4, rad + 0.4, length(pos - cp));
  return half4(color.rgb * on, on);
}
`);

export function PhotoDots({ uri, color, width, height, seed }: { uri?: string; color: string; width: number; height: number; seed: number }) {
  const [broken, setBroken] = useState(false);
  const photo = useImage(uri && !broken ? uri : null, () => setBroken(true));
  const reduce = useReduceMotion();
  const grow = useSharedValue(0);
  useEffect(() => { if (photo) grow.value = withTiming(1, { duration: reduce ? 0 : 700 }); }, [photo, reduce, grow]);
  const col = useMemo(() => rgb(color), [color]);
  const uniforms = useDerivedValue(() => ({ pitch: 4, grow: grow.value, color: col }));
  if (!uri || broken || !PHOTO) return <DotHero seed={seed} color={color} width={width} height={height} midY={height * 0.48} radius={width * 0.36} />;
  return (
    <Canvas style={{ position: 'absolute', top: 0, left: 0, width, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {photo ? (
        <Fill>
          <Shader source={PHOTO} uniforms={uniforms}>
            <ImageShader image={photo} fit="cover" rect={{ x: 0, y: 0, width, height }} />
          </Shader>
        </Fill>
      ) : null}
    </Canvas>
  );
}

// A picture melting into the background at the bottom, so the title on it always reads. `from` is where it starts.
let fades = 0;
export function Fade({ from = 0.4, solid = 0.92, color = C.bg }: { from?: number; solid?: number; color?: string }) {
  const id = useMemo(() => `fade${fades++}`, []);
  return (
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={from} stopColor={color} stopOpacity={0} />
          <Stop offset={from + (solid - from) * 0.55} stopColor={color} stopOpacity={0.82} />
          <Stop offset={solid} stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
