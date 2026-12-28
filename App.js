import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

const STORAGE_KEY = '@ginasio_dados_v1';

const DEFAULT_EXERCISES = [
  'Supino plano (barra)',
  'Agachamento livre',
  'Peso morto',
  'Remada curvada',
  'Press militar',
  'Puxada à frente',
];

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const calc1RM = (weight, reps) =>
  reps === 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10;

export default function App() {
  const [exercises, setExercises] = useState(DEFAULT_EXERCISES);
  const [selectedExercise, setSelectedExercise] = useState(DEFAULT_EXERCISES[0]);
  const [newExercise, setNewExercise] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [sets, setSets] = useState([]);
  const [loaded, setLoaded] = useState(false);

  // Carrega dados guardados ao abrir a app
  useEffect(() => {
    const loadData = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
            setExercises(parsed.exercises);
            setSelectedExercise(parsed.exercises[0]);
          }
          if (Array.isArray(parsed.sets)) {
            setSets(parsed.sets);
          }
        }
      } catch (e) {
        Alert.alert('Erro', 'Não foi possível carregar os treinos guardados.');
      } finally {
        setLoaded(true);
      }
    };
    loadData();
  }, []);

  // Guarda automaticamente sempre que há alterações
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ exercises, sets })
    ).catch(() => {
      Alert.alert('Erro', 'Não foi possível guardar os dados no telemóvel.');
    });
  }, [exercises, sets, loaded]);

  const todayKey = getLocalDateKey();

  const todaySets = useMemo(
    () => sets.filter((s) => s.dateKey === todayKey),
    [sets, todayKey]
  );

  const todayVolume = useMemo(
    () => todaySets.reduce((sum, s) => sum + s.weight * s.reps, 0),
    [todaySets]
  );

  const lastSetForExercise = useMemo(
    () => sets.find((s) => s.exercise === selectedExercise) || null,
    [sets, selectedExercise]
  );

  const bestSetForExercise = useMemo(() => {
    const matching = sets.filter((s) => s.exercise === selectedExercise);
    if (matching.length === 0) return null;
    return matching.reduce((best, cur) =>
      calc1RM(cur.weight, cur.reps) > calc1RM(best.weight, best.reps)
        ? cur
        : best
    );
  }, [sets, selectedExercise]);

  const handleAddExercise = () => {
    const name = newExercise.trim();
    if (!name) return;
    const exists = exercises.some(
      (ex) => ex.toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      Alert.alert('Já existe', 'Esse exercício já está na lista.');
      return;
    }
    setExercises((prev) => [...prev, name]);
    setSelectedExercise(name);
    setNewExercise('');
  };

  const handleAddSet = () => {
    const normalizedWeight = weightInput.trim().replace(',', '.');
    const normalizedReps = repsInput.trim();
    const weight = Number(normalizedWeight);
    const reps = /^\d+$/.test(normalizedReps) ? parseInt(normalizedReps, 10) : NaN;

    if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(reps) || reps <= 0) {
      Alert.alert(
        'Valores inválidos',
        'Introduz um peso (ex.: 60 ou 62,5) e repetições inteiras maiores que zero.'
      );
      return;
    }

    const now = new Date();
    const newSet = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      exercise: selectedExercise,
      weight,
      reps,
      dateKey: getLocalDateKey(now),
      time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    };

    setSets((prev) => [newSet, ...prev]);
    setRepsInput('');
  };

  const handleDeleteSet = (id) => {
    Alert.alert('Remover série?', 'Esta ação não pode ser anulada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => setSets((prev) => prev.filter((s) => s.id !== id)),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Treino</Text>
          <Text style={styles.subtitle}>Hoje · {todayKey}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{todaySets.length}</Text>
              <Text style={styles.statLabel}>Séries hoje</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>
                {Math.round(todayVolume)} kg
              </Text>
              <Text style={styles.statLabel}>Volume total</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>
                {bestSetForExercise
                  ? `${calc1RM(bestSetForExercise.weight, bestSetForExercise.reps)} kg`
                  : '—'}
              </Text>
              <Text style={styles.statLabel}>1RM est.</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>1. Escolhe o exercício</Text>
            <View style={styles.chipsWrap}>
              {exercises.map((ex) => {
                const active = ex === selectedExercise;
                return (
                  <TouchableOpacity
                    key={ex}
                    style={[styles.chip, active && styles.chipSelected]}
                    onPress={() => setSelectedExercise(ex)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextSelected,
                      ]}
                    >
                      {ex}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.addExerciseRow}>
              <TextInput
                style={styles.smallInput}
                placeholder="Novo exercício..."
                placeholderTextColor="#64748B"
                value={newExercise}
                onChangeText={setNewExercise}
              />
              <TouchableOpacity
                style={styles.smallButton}
                onPress={handleAddExercise}
              >
                <Text style={styles.smallButtonText}>Adicionar</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>2. Regista a série</Text>
            {lastSetForExercise && (
              <Text style={styles.hint}>
                Última em {selectedExercise}: {lastSetForExercise.weight} kg ×{' '}
                {lastSetForExercise.reps}
              </Text>
            )}

            <View style={styles.inputsRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Peso (kg)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="60"
                  placeholderTextColor="#64748B"
                  keyboardType="decimal-pad"
                  value={weightInput}
                  onChangeText={setWeightInput}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Repetições</Text>
                <TextInput
                  style={styles.input}
                  placeholder="8"
                  placeholderTextColor="#64748B"
                  keyboardType="number-pad"
                  value={repsInput}
                  onChangeText={setRepsInput}
                />
              </View>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleAddSet}
            >
              <Text style={styles.primaryButtonText}>Guardar série</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Séries de hoje</Text>
            {todaySets.length === 0 ? (
              <Text style={styles.emptyText}>
                Ainda não registaste nenhuma série hoje.
              </Text>
            ) : (
              todaySets.map((item) => (
                <View key={item.id} style={styles.setRow}>
                  <View style={styles.flex}>
                    <Text style={styles.setExercise}>{item.exercise}</Text>
                    <Text style={styles.setMeta}>
                      {item.weight} kg × {item.reps} ·{' '}
                      {Math.round(item.weight * item.reps)} kg vol · {item.time}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDeleteSet(item.id)}
                  >
                    <Text style={styles.deleteText}>×</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'android' ? 32 : 0,
  },
  flex: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '700',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 14,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statValue: {
    color: '#22C55E',
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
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
    marginBottom: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipSelected: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  chipText: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  chipTextSelected: {
    color: '#0F172A',
    fontWeight: '700',
  },
  addExerciseRow: {
    flexDirection: 'row',
    gap: 8,
  },
  smallInput: {
    flex: 1,
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#334155',
  },
  smallButton: {
    backgroundColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  smallButtonText: {
    color: '#F8FAFC',
    fontWeight: '600',
    fontSize: 13,
  },
  hint: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 12,
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  inputGroup: { flex: 1 },
  label: {
    color: '#CBD5E1',
    fontSize: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 15,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  setExercise: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  setMeta: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 2,
  },
  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  deleteText: {
    color: '#F87171',
    fontSize: 22,
    fontWeight: '600',
  },
});
