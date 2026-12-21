import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { C, F, P, T, TILE } from '../theme';

const H = 96;
const GAP = 8;

// Scans per week as chunky bars. This week is lime, earlier weeks a faint white.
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
              const h = Math.max(4, (v / m) * H);
              return (
                <Rect
                  key={i}
                  x={i * (bw + GAP)}
                  y={H - h}
                  width={bw}
                  height={h}
                  rx={Math.min(6, bw / 2)}
                  fill={i === values.length - 1 ? P.lime : C.text}
                  fillOpacity={i === values.length - 1 ? 1 : 0.2}
                />
              );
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
  box: { backgroundColor: TILE, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: C.line },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 10 },
  big: { fontFamily: F.xb, fontSize: 30, letterSpacing: -1, color: C.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  hb: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  hbK: { width: 76, fontFamily: F.sb, fontSize: 14, color: C.text },
  hbTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.glassHi, overflow: 'hidden' },
  hbBar: { height: 10, borderRadius: 5, backgroundColor: P.lime },
  hbV: { width: 40, textAlign: 'right', fontFamily: F.b, fontSize: 14, color: C.text },
});
