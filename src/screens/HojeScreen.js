import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

const WORKOUT_STORAGE_KEY = '@ginasio_dados_v1';
const PROFILE_STORAGE_KEY = '@ginasio_perfil_v1';
const DIARY_STORAGE_KEY = '@ginasio_nutricao_diario_v1';

const COUNTRY_LABELS = {
  pt: 'Portugal',
  br: 'Brasil',
  es: 'Espanha',
  gb: 'Reino Unido',
  fr: 'França',
  world: 'Mundial',
};

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function HojeScreen({ navigation }) {
  const [todayCount, setTodayCount] = useState(0);
  const [todayVolume, setTodayVolume] = useState(0);
  const [consumed, setConsumed] = useState({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const [profile, setProfile] = useState(null);
  const todayKey = getLocalDateKey();

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([
        AsyncStorage.getItem(WORKOUT_STORAGE_KEY),
        AsyncStorage.getItem(PROFILE_STORAGE_KEY),
        AsyncStorage.getItem(DIARY_STORAGE_KEY),
      ])
        .then(([rawWorkout, rawProfile, rawDiary]) => {
          if (!active) return;

          if (rawWorkout) {
            try {
              const parsed = JSON.parse(rawWorkout);
              const todaySets = Array.isArray(parsed.sets)
                ? parsed.sets.filter((s) => s.dateKey === todayKey)
                : [];
              setTodayCount(todaySets.length);
              setTodayVolume(todaySets.reduce((sum, s) => sum + s.weight * s.reps, 0));
            } catch (e) {
              setTodayCount(0);
              setTodayVolume(0);
            }
          }

          if (rawProfile) {
            try {
              setProfile(JSON.parse(rawProfile));
            } catch (e) {
              setProfile(null);
            }
          }

          if (rawDiary) {
            try {
              const entries = JSON.parse(rawDiary);
              const todayFoods = Array.isArray(entries)
                ? entries.filter((item) => item.dateKey === todayKey)
                : [];
              setConsumed(
                todayFoods.reduce(
                  (acc, e) => ({
                    kcal: acc.kcal + (Number(e.kcal) || 0),
                    protein: acc.protein + (Number(e.protein) || 0),
                    carbs: acc.carbs + (Number(e.carbs) || 0),
                    fat: acc.fat + (Number(e.fat) || 0),
                  }),
                  { kcal: 0, protein: 0, carbs: 0, fat: 0 }
                )
              );
            } catch (e) {
              setConsumed({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
            }
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [todayKey])
  );

  const greeting = profile?.name ? `Olá, ${profile.name}` : 'Hoje';
  const countryLabel = profile?.country
    ? COUNTRY_LABELS[profile.country] || profile.country
    : null;
  const storesList = Array.isArray(profile?.supermarkets)
    ? profile.supermarkets.join(', ')
    : profile?.supermarket || '';
  const subtitleParts = [todayKey];
  if (countryLabel) subtitleParts.push(countryLabel);
  if (storesList) subtitleParts.push(storesList);

  const protLeft = profile ? Math.max(0, Math.round((profile.protein - consumed.protein) * 10) / 10) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{greeting}</Text>
        <Text style={styles.subtitle}>{subtitleParts.join(' · ')}</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Resumo alimentar</Text>
          {profile ? (
            <>
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>
                    {Math.round(consumed.kcal)} / {profile.calories}
                  </Text>
                  <Text style={styles.statLabel}>kcal</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>
                    {Math.round(consumed.protein * 10) / 10} / {profile.protein} g
                  </Text>
                  <Text style={styles.statLabel}>Proteína</Text>
                </View>
              </View>
              <Text style={styles.macroLine}>
                Faltam {protLeft} g de proteína · Hidratos: {Math.round(consumed.carbs * 10) / 10} g · Gordura: {Math.round(consumed.fat * 10) / 10} g
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.text}>
                Configura o teu país, supermercados e metas diárias no Perfil.
              </Text>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.buttonSpaced]}
                onPress={() => navigation.navigate('Perfil')}
              >
                <Text style={styles.secondaryButtonText}>Configurar Perfil</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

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
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statValue: { color: '#22C55E', fontSize: 19, fontWeight: '700' },
  statLabel: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 10 },
  text: { color: '#CBD5E1', fontSize: 14, lineHeight: 20 },
  macroLine: { color: '#CBD5E1', fontSize: 13 },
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
  buttonSpaced: { marginTop: 12 },
  secondaryButtonText: { color: '#F8FAFC', fontWeight: '600', fontSize: 15 },
});
