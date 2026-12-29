import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

const INACTIVE_FILL = '#2A364B';
const NEUTRAL_BODY = '#1A2436';
const STROKE_COLOR = '#0F172A';

const getMuscleColor = (muscle, { mode, scores, primary, secondary }) => {
  if (mode === 'exercise') {
    if (primary.includes(muscle)) return '#22C55E';
    if (secondary.includes(muscle)) return '#F59E0B';
    return INACTIVE_FILL;
  }

  const values = Object.values(scores).map((v) => Number(v) || 0);
  const max = values.length > 0 ? Math.max(...values) : 0;
  const val = Number(scores[muscle]) || 0;

  if (val <= 0 || max <= 0) return INACTIVE_FILL;
  const ratio = val / max;

  if (ratio <= 0.35) return '#0284C7'; // estímulo leve / secundário
  if (ratio <= 0.65) return '#22C55E'; // moderado
  if (ratio <= 0.85) return '#F59E0B'; // alto
  return '#EF4444'; // máximo do dia
};

export default function MuscleMap({
  scores = {},
  primary = [],
  secondary = [],
  mode = 'heatmap', // 'heatmap' | 'exercise'
  onPressMuscle,
  scale = 1,
  showLegend = true,
}) {
  const width = Math.round(136 * scale);
  const height = Math.round(272 * scale);

  const fillOf = (muscle) =>
    getMuscleColor(muscle, { mode, scores, primary, secondary });

  const handlePress = (muscle) => {
    if (onPressMuscle) onPressMuscle(muscle);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.figuresRow}>
        {/* FRENTE */}
        <View style={styles.figureCol}>
          <Text style={styles.sideLabel}>FRENTE</Text>
          <Svg width={width} height={height} viewBox="0 0 180 360">
            {/* Cabeça e pescoço */}
            <Ellipse cx="90" cy="28" rx="15" ry="19" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.2" />
            <Rect x="81" y="45" width="18" height="16" rx="6" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.2" />
            <Path d="M 81 56 L 99 56 L 122 68 L 58 68 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Antebraços e mãos */}
            <Path d="M 38 137 L 50 140 L 42 184 L 32 182 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="36" cy="195" rx="6" ry="10" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 142 137 L 130 140 L 138 184 L 148 182 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="144" cy="195" rx="6" ry="10" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Pélvis */}
            <Path d="M 63 163 L 117 163 L 122 181 L 90 193 L 58 181 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Joelhos, canelas e pés */}
            <Ellipse cx="72" cy="271" rx="8" ry="6" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="108" cy="271" rx="8" ry="6" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 64 278 L 80 278 C 81 298, 78 320, 75 336 L 67 336 C 62 318, 61 296, 64 278 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 116 278 L 100 278 C 99 298, 102 320, 105 336 L 113 336 C 118 318, 119 296, 116 278 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 66 338 L 76 338 L 78 350 L 59 350 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 104 338 L 114 338 L 121 350 L 102 350 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Ombros */}
            <G onPress={() => handlePress('Ombros')}>
              <Path d="M 58 67 C 46 69, 40 80, 41 94 L 55 96 C 56 85, 59 75, 62 68 Z" fill={fillOf('Ombros')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 122 67 C 134 69, 140 80, 139 94 L 125 96 C 124 85, 121 75, 118 68 Z" fill={fillOf('Ombros')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Peito */}
            <G onPress={() => handlePress('Peito')}>
              <Path d="M 63 71 L 88 71 L 88 102 C 77 104, 67 102, 60 95 C 59 86, 61 78, 63 71 Z" fill={fillOf('Peito')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 117 71 L 92 71 L 92 102 C 103 104, 113 102, 120 95 C 121 86, 119 78, 117 71 Z" fill={fillOf('Peito')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Bíceps */}
            <G onPress={() => handlePress('Bíceps')}>
              <Path d="M 42 97 L 55 99 C 56 112, 54 126, 50 137 L 38 134 C 36 121, 38 108, 42 97 Z" fill={fillOf('Bíceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 138 97 L 125 99 C 124 112, 126 126, 130 137 L 142 134 C 144 121, 142 108, 138 97 Z" fill={fillOf('Bíceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Core (abdominais + oblíquos) */}
            <G onPress={() => handlePress('Core')}>
              <Path d="M 61 101 L 71 106 L 72 162 L 64 159 C 60 140, 59 120, 61 101 Z" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Path d="M 119 101 L 109 106 L 108 162 L 116 159 C 120 140, 121 120, 119 101 Z" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="73" y="106" width="15" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="92" y="106" width="15" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="74" y="125" width="14" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="92" y="125" width="14" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="75" y="144" width="13" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
              <Rect x="92" y="144" width="13" height="16" rx="4" fill={fillOf('Core')} stroke={STROKE_COLOR} strokeWidth="1.1" />
            </G>

            {/* Quadríceps */}
            <G onPress={() => handlePress('Quadríceps')}>
              <Path d="M 58 185 L 87 196 C 88 220, 85 246, 80 264 L 64 264 C 58 238, 55 211, 58 185 Z" fill={fillOf('Quadríceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 122 185 L 93 196 C 92 220, 95 246, 100 264 L 116 264 C 122 238, 125 211, 122 185 Z" fill={fillOf('Quadríceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>
          </Svg>
        </View>

        {/* COSTAS */}
        <View style={styles.figureCol}>
          <Text style={styles.sideLabel}>COSTAS</Text>
          <Svg width={width} height={height} viewBox="0 0 180 360">
            {/* Cabeça e pescoço */}
            <Ellipse cx="90" cy="28" rx="15" ry="19" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.2" />
            <Rect x="81" y="45" width="18" height="12" rx="5" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.2" />

            {/* Antebraços e mãos */}
            <Path d="M 38 137 L 50 140 L 42 184 L 32 182 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="36" cy="195" rx="6" ry="10" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 142 137 L 130 140 L 138 184 L 148 182 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="144" cy="195" rx="6" ry="10" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Joelhos, tornozelos e pés */}
            <Ellipse cx="72" cy="271" rx="8" ry="6" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Ellipse cx="108" cy="271" rx="8" ry="6" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 69 324 L 75 324 L 75 337 L 68 337 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 105 324 L 111 324 L 112 337 L 105 337 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 66 338 L 76 338 L 78 350 L 59 350 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />
            <Path d="M 104 338 L 114 338 L 121 350 L 102 350 Z" fill={NEUTRAL_BODY} stroke={STROKE_COLOR} strokeWidth="1.1" />

            {/* Ombros (posterior) */}
            <G onPress={() => handlePress('Ombros')}>
              <Path d="M 58 67 C 46 69, 40 80, 41 94 L 55 96 C 56 85, 59 75, 62 68 Z" fill={fillOf('Ombros')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 122 67 C 134 69, 140 80, 139 94 L 125 96 C 124 85, 121 75, 118 68 Z" fill={fillOf('Ombros')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Costas (trapézio + romboides + dorsais) */}
            <G onPress={() => handlePress('Costas')}>
              <Path d="M 78 55 L 102 55 L 117 71 L 106 105 L 90 119 L 74 105 L 63 71 Z" fill={fillOf('Costas')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 60 76 L 72 106 L 87 122 L 87 159 L 68 159 C 62 137, 58 106, 60 76 Z" fill={fillOf('Costas')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 120 76 L 108 106 L 93 122 L 93 159 L 112 159 C 118 137, 122 106, 120 76 Z" fill={fillOf('Costas')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Tríceps */}
            <G onPress={() => handlePress('Tríceps')}>
              <Path d="M 42 97 L 55 99 C 56 112, 54 126, 50 137 L 38 134 C 36 121, 38 108, 42 97 Z" fill={fillOf('Tríceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 138 97 L 125 99 C 124 112, 126 126, 130 137 L 142 134 C 144 121, 142 108, 138 97 Z" fill={fillOf('Tríceps')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Glúteos */}
            <G onPress={() => handlePress('Glúteos')}>
              <Path d="M 64 162 L 88 162 L 88 199 C 76 204, 62 199, 57 187 C 57 177, 60 168, 64 162 Z" fill={fillOf('Glúteos')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 116 162 L 92 162 L 92 199 C 104 204, 118 199, 123 187 C 123 177, 120 168, 116 162 Z" fill={fillOf('Glúteos')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Isquiotibiais */}
            <G onPress={() => handlePress('Isquiotibiais')}>
              <Path d="M 59 202 C 66 208, 78 210, 87 206 C 87 228, 84 248, 80 264 L 64 264 C 58 242, 56 220, 59 202 Z" fill={fillOf('Isquiotibiais')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 121 202 C 114 208, 102 210, 93 206 C 93 228, 96 248, 100 264 L 116 264 C 122 242, 124 220, 121 202 Z" fill={fillOf('Isquiotibiais')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>

            {/* Gémeos */}
            <G onPress={() => handlePress('Gémeos')}>
              <Path d="M 64 278 L 80 278 C 83 292, 81 312, 75 322 L 69 322 C 62 310, 60 292, 64 278 Z" fill={fillOf('Gémeos')} stroke={STROKE_COLOR} strokeWidth="1.2" />
              <Path d="M 116 278 L 100 278 C 97 292, 99 312, 105 322 L 111 322 C 118 310, 120 292, 116 278 Z" fill={fillOf('Gémeos')} stroke={STROKE_COLOR} strokeWidth="1.2" />
            </G>
          </Svg>
        </View>
      </View>

      {showLegend && (
        <View style={styles.legendRow}>
          {mode === 'exercise' ? (
            <>
              <LegendDot color="#22C55E" label="Primário" />
              <LegendDot color="#F59E0B" label="Secundário" />
              <LegendDot color={INACTIVE_FILL} label="Outro" />
            </>
          ) : (
            <>
              <LegendDot color="#0284C7" label="Leve" />
              <LegendDot color="#22C55E" label="Moderado" />
              <LegendDot color="#F59E0B" label="Alto" />
              <LegendDot color="#EF4444" label="Máximo" />
            </>
          )}
        </View>
      )}
    </View>
  );
}

function LegendDot({ color, label }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', marginVertical: 6 },
  figuresRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 14,
  },
  figureCol: { alignItems: 'center' },
  sideLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: '#CBD5E1', fontSize: 11 },
});
