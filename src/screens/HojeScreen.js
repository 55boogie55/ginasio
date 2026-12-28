import React, { useCallback, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

const STORAGE_KEY = '@ginasio_dados_v1';

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function HojeScreen({ navigation }) {
  const [todayCount, setTodayCount] = useState(0);
  const [todayVolume, setTodayVolume] = useState(0);
  const todayKey = getLocalDateKey();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (!active || !raw) return;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.sets)) {
            const todaySets = parsed.sets.filter((s) => s.dateKey === todayKey);
            setTodayCount(todaySets.length);
            setTodayVolume(
              todaySets.reduce((sum, s) => sum + s.weight * s.reps, 0)
            );
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [todayKey])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Hoje</Text>
        <Text style={styles.subtitle}>{todayKey}</Text>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{todayCount}</Text>
            <Text style={styles.statLabel}>Séries hoje</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{Math.round(todayVolume)} kg</Text>
            <Text style={styles.statLabel}>Volume hoje</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Resumo do dia</Text>
          <Text style={styles.text}>
            Quando ligarmos a Nutrição, vais ver aqui as calorias e proteína
            que faltam hoje — e sugestões de refeições baratas ajustadas ao teu
            treino.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Atalhos rápidos</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('Treino')}
          >
            <Text style={styles.primaryButtonText}>Ir para Treino</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('Nutricao')}
          >
            <Text style={styles.secondaryButtonText}>Abrir Nutrição</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, paddingBottom: 32 },
  title: { color: '#F8FAFC', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statValue: { color: '#22C55E', fontSize: 22, fontWeight: '700' },
  statLabel: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  text: { color: '#CBD5E1', fontSize: 14, lineHeight: 20 },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryButtonText: { color: '#0F172A', fontWeight: '700', fontSize: 15 },
  secondaryButton: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryButtonText: { color: '#F8FAFC', fontWeight: '600', fontSize: 15 },
});
