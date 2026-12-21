import React from 'react';
import Svg, { Circle } from 'react-native-svg';
import { P } from '../theme';

// The app's mark (the owner picked it, Dec 2026): a sphere lit from the top left, drawn in lime halftone dots
// like the Scan cloud. Each dot's size follows how much light that spot catches. scripts/make-icons.mjs draws
// the app icon and splash the same way.
function sphereDots(n: number): [number, number, number][] {
  const R = 0.48; // the sphere's radius, as a share of the square
  const out: [number, number, number][] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5;
      const y = (j + 0.5) / n - 0.5;
      const r = Math.hypot(x, y) / R;
      if (r > 1) continue;
      const z = Math.sqrt(1 - r * r);
      const light = Math.max(0.06, Math.min(1, (-0.55 * (x / R) - 0.6 * (y / R) + 0.58 * z) * 1.1));
      out.push([(x + 0.5) * 24, (y + 0.5) * 24, (24 / n) * 0.52 * Math.sqrt(light)]);
    }
  }
  return out;
}
const DOTS_SMALL = sphereDots(8); // header, pills
const DOTS_BIG = sphereDots(13); // bigger uses

// color and weight (a scale for the dots) let the Scan tab icon use the mark too: grey and lighter when another
// tab is picked, lime and full when Scan is.
export function Logo({ size = 22, color = P.lime, weight = 1 }: { size?: number; color?: string; weight?: number }) {
  const dots = size <= 30 ? DOTS_SMALL : DOTS_BIG;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {dots.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r * weight} fill={color} />)}
    </Svg>
  );
}
