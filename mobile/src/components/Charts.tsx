import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { C, F, P, T } from '../theme';

const ROWS = 12;
const ACROSS = 3; // dots across one week
const STEP = 10; // points between rows
const H = ROWS * STEP;
const GAP = 12;

// Scans per week as columns of halftone dots. This week is lime, earlier weeks are quiet.
export function WeekBars({ values }: { values: number[] }) {
  const [w, setW] = useState(0);
  const m = Math.max(...values, 1);
  const now = values[values.length - 1] ?? 0;
  const bw = w > 0 ? (w - GAP * (values.length - 1)) / values.length : 0;
  return (
    <View
      style={st.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Scans per week over the last ${values.length} weeks: ${values.join(', ')}. ${now} this week.`}
    >
      <View style={st.head}>
        <Text style={st.big}>{now}</Text>
        <Text style={T.small}>this week</Text>
      </View>
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={H}>
            {values.map((v, i) => {
              // How many rows of dots are lit, from the bottom. The top one can be part lit, so close weeks still differ.
              const lit = (v / m) * ROWS;
              const last = i === values.length - 1;
              return Array.from({ length: ROWS * ACROSS }, (_, k) => {
                const row = Math.floor(k / ACROSS);
                const on = Math.max(0, Math.min(1, lit - row));
                return (
                  <Circle
                    key={`${i}-${k}`}
                    cx={i * (bw + GAP) + (bw * ((k % ACROSS) + 0.5)) / ACROSS}
                    cy={H - (row + 0.5) * STEP}
                    r={on > 0 ? 1.6 + 2.7 * Math.sqrt(on) : 0.8}
                    fill={last && on > 0 ? P.lime : C.text}
                    fillOpacity={on === 0 ? 0.22 : last ? 1 : 0.42}
                  />
                );
              });
            })}
          </Svg>
        )}
      </View>
      <View style={st.axis}>
        <Text style={T.small}>8 weeks ago</Text>
        <Text style={T.small}>This week</Text>
      </View>
    </View>
  );
}

// Horizontal bars, biggest first. Shows a short note when there is nothing to draw.
export function Bars({ data }: { data: Record<string, number> }) {
  const e = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (!e.length) return <Text style={[T.sub, { paddingTop: 2 }]}>No scans yet.</Text>;
  const m = Math.max(...e.map((x) => x[1]), 1);
  return (
    <View>
      {e.map(([k, v]) => (
        <View key={k} style={st.hb} accessible accessibilityLabel={`${k}: ${v} scans`}>
          <Text style={st.hbK} numberOfLines={1}>{k}</Text>
          <View style={st.hbTrack}>
            <View style={[st.hbBar, { width: `${(v / m) * 100}%` }]} />
          </View>
          <Text style={st.hbV}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  box: { paddingTop: 2 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 10 },
  big: { fontFamily: F.xb, fontSize: 44, lineHeight: 46, letterSpacing: -2, color: C.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  hb: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  hbK: { width: 76, fontFamily: F.sb, fontSize: 14, color: C.text },
  hbTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.glassHi, overflow: 'hidden' },
  hbBar: { height: 10, borderRadius: 5, backgroundColor: P.lime },
  hbV: { width: 40, textAlign: 'right', fontFamily: F.b, fontSize: 14, color: C.text },
});
