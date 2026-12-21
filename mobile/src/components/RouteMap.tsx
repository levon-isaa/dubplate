import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { usePal } from './ui';
import { C, F, NEUTRAL, P, T, TILE } from '../theme';

// Where an ID gets scanned, drawn like a transit map: each city is a station, and its size is the number of scans.
// The places are schematic, not geographic.
const CITIES: Record<string, [number, number]> = {
  Berlin: [0.1, 0.22],
  Istanbul: [0.3, 0.74],
  Tbilisi: [0.6, 0.3],
  Yerevan: [0.6, 0.74],
  Almaty: [0.9, 0.3],
};
const LINES: string[][] = [['Berlin', 'Tbilisi', 'Almaty'], ['Istanbul', 'Yerevan', 'Tbilisi']];
const H = 190;

export function RouteMap({ data }: { data: Record<string, number> }) {
  const [w, setW] = useState(0);
  const pal = usePal();
  const second = pal.accent === NEUTRAL || pal.accent === P.white ? P.lilac : pal.accent;
  const max = Math.max(1, ...Object.values(data));
  const xy = (c: string) => [16 + CITIES[c][0] * (w - 32), 20 + CITIES[c][1] * (H - 40)];
  const other = Object.entries(data).filter(([c, n]) => !CITIES[c] && n > 0);
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  const said = Object.entries(data).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ');

  // Transit-style lines: horizontal or vertical, then a 45 degree turn.
  const path = (names: string[]) => names.map((c, i) => {
    const [x, y] = xy(c);
    if (i === 0) return `M${x} ${y}`;
    const [px, py] = xy(names[i - 1]);
    const dx = x - px, dy = y - py;
    const d = Math.min(Math.abs(dx), Math.abs(dy));
    const mx = px + Math.sign(dx) * (Math.abs(dx) - d);
    return `L${mx} ${py} L${x} ${y}`;
  }).join(' ');

  return (
    <View
      style={st.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={total ? `Scan map. ${said}.` : 'Scan map. No scans yet.'}
    >
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={H}>
            {LINES.map((l, i) => (
              <Path key={i} d={path(l)} stroke={i === 0 ? C.text : second} strokeOpacity={i === 0 ? 0.85 : 1} strokeWidth={7} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {Object.keys(CITIES).map((c) => {
              const [x, y] = xy(c);
              const n = data[c] ?? 0;
              const r = n ? 9 + Math.sqrt(n / max) * 13 : 6;
              const below = y < H / 2 ? -r - 8 : r + 16;
              return (
                <React.Fragment key={c}>
                  <Circle cx={x} cy={y} r={r} fill={n ? P.white : '#1b1b1f'} stroke={n ? '#101012' : C.text} strokeOpacity={n ? 1 : 0.5} strokeWidth={n ? 4 : 2} />
                  {n > 0 && <SvgText x={x} y={y + 4} textAnchor="middle" fontFamily={F.xb} fontSize={r > 14 ? 12 : 10} fill={P.ink}>{n > 999 ? '999+' : String(n)}</SvgText>}
                  <SvgText x={x} y={y + below} textAnchor="middle" fontFamily={F.b} fontSize={12} fill={C.text} fillOpacity={n ? 1 : 0.6}>{c}</SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        )}
      </View>
      {other.length > 0 && <Text style={[T.small, { marginTop: 6 }]}>{`Also: ${other.map(([c, n]) => `${c} ${n}`).join(', ')}`}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: TILE, borderRadius: 22, padding: 12, borderWidth: 1, borderColor: C.line },
});
