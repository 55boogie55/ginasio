import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const WORKOUT_STORAGE_KEY = '@ginasio_dados_v1';
const PROGRESS_STORAGE_KEY = '@ginasio_progresso_v1';

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const shiftDateKey = (dateKey, deltaDays) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateKey(dt);
};

const formatDateShort = (dateKey) => {
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
};

const formatDateFull = (dateKey, todayKey) => {
  if (dateKey === todayKey) return 'Hoje';
  if (dateKey === shiftDateKey(todayKey, -1)) return 'Ontem';
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
};

const getWeekStartKey = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0 = dom, 1 = seg
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return getLocalDateKey(dt);
};

const makeId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const parseNum = (val) => {
  const clean = String(val ?? '').trim().replace(',', '.');
  if (!clean) return NaN;
  const num = Number(clean);
  return Number.isFinite(num) ? num : NaN;
};

const round1 = (val) => Math.round(val * 10) / 10;

const calcEpley1RM = (weight, reps) => {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) return round1(weight);
  return round1(weight * (1 + reps / 30));
};

function MiniBarChart({ data, unit = '', baseColor = '#38BDF8', highlightColor = '#22C55E' }) {
  if (!data || data.length === 0) return null;
  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chartScroll}
    >
      {data.map((item, idx) => {
        const pct =
          maxVal === minVal
            ? 70
            : Math.round(24 + ((item.value - minVal) / (maxVal - minVal)) * 76);
        const isHighlight = item.highlight;
        return (
          <View key={`${item.key}-${idx}`} style={styles.chartCol}>
            <Text style={styles.chartValue} numberOfLines={1}>
              {item.value}{unit}
            </Text>
            <View style={styles.chartTrack}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height: `${pct}%`,
                    backgroundColor: isHighlight ? highlightColor : baseColor,
                  },
                ]}
              />
            </View>
            <Text style={styles.chartLabel} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

export default function ProgressoScreen({ navigation }) {
  const todayKey = getLocalDateKey();

  const [tab, setTab] = useState('peso'); // 'peso' | 'forca'
  const [weights, setWeights] = useState([]);
  const [sets, setSets] = useState([]);

  // Novo registo de peso
  const [wDateKey, setWDateKey] = useState(todayKey);
  const [wValue, setWValue] = useState('');
  const [wWaist, setWWaist] = useState('');
  const [wChest, setWChest] = useState('');
  const [wArm, setWArm] = useState('');
  const [wThigh, setWThigh] = useState('');
  const [wNote, setWNote] = useState('');
  const [showMeasurements, setShowMeasurements] = useState(false);

  // Editar registo de peso
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [editWeight, setEditWeight] = useState('');
  const [editWaist, setEditWaist] = useState('');
  const [editChest, setEditChest] = useState('');
  const [editArm, setEditArm] = useState('');
  const [editThigh, setEditThigh] = useState('');
  const [editNote, setEditNote] = useState('');

  // Força
  const [selectedExercise, setSelectedExercise] = useState('');
  const [metric, setMetric] = useState('1rm'); // '1rm' | 'volume' | 'max'

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        AsyncStorage.getItem(PROGRESS_STORAGE_KEY),
        AsyncStorage.getItem(WORKOUT_STORAGE_KEY),
      ])
        .then(([rawProg, rawWorkout]) => {
          if (!active) return;

          if (rawProg) {
            try {
              const parsed = JSON.parse(rawProg);
              if (Array.isArray(parsed.weights)) {
                setWeights(parsed.weights);
              } else {
                setWeights([]);
              }
            } catch (e) {
              setWeights([]);
            }
          }

          if (rawWorkout) {
            try {
              const parsed = JSON.parse(rawWorkout);
              const normalized = Array.isArray(parsed.sets)
                ? parsed.sets
                    .filter((s) => s && typeof s === 'object')
                    .map((s) => ({
                      ...s,
                      dateKey: s.dateKey || todayKey,
                      exercise: String(s.exercise || s.exerciseName || s.name || 'Exercício').trim(),
                      weight: Number(s.weight) || 0,
                      reps: Number(s.reps) || 0,
                    }))
                : [];
              setSets(normalized);
            } catch (e) {
              setSets([]);
            }
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [todayKey])
  );

  const persistWeights = async (nextWeights) => {
    setWeights(nextWeights);
    await AsyncStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({ weights: nextWeights })
    );
  };

  // Ordenado do mais recente para o mais antigo
  const sortedWeightsDesc = useMemo(
    () =>
      [...weights].sort((a, b) => {
        if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? 1 : -1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      }),
    [weights]
  );

  const weightChartData = useMemo(() => {
    const asc = [...sortedWeightsDesc].reverse().slice(-12);
    return asc.map((item, idx) => ({
      key: item.id,
      label: formatDateShort(item.dateKey),
      value: round1(item.weight),
      highlight: idx === asc.length - 1,
    }));
  }, [sortedWeightsDesc]);

  const weightSummary = useMemo(() => {
    if (sortedWeightsDesc.length === 0) return null;
    const latest = sortedWeightsDesc[0];
    const oldest = sortedWeightsDesc[sortedWeightsDesc.length - 1];
    const diff = round1(latest.weight - oldest.weight);
    return {
      latest: round1(latest.weight),
      latestDate: latest.dateKey,
      diff,
      count: sortedWeightsDesc.length,
    };
  }, [sortedWeightsDesc]);

  const parseOptionalMeasure = (raw) => {
    if (!String(raw ?? '').trim()) return null;
    const n = parseNum(raw);
    if (!Number.isFinite(n) || n <= 0) return NaN;
    return round1(n);
  };

  const handleSaveWeight = async () => {
    const w = parseNum(wValue);
    if (!Number.isFinite(w) || w <= 0 || w > 400) {
      Alert.alert('Peso inválido', 'Indica um peso válido em kg (ex.: 76,4).');
      return;
    }

    const waist = parseOptionalMeasure(wWaist);
    const chest = parseOptionalMeasure(wChest);
    const arm = parseOptionalMeasure(wArm);
    const thigh = parseOptionalMeasure(wThigh);

    if (
      Number.isNaN(waist) ||
      Number.isNaN(chest) ||
      Number.isNaN(arm) ||
      Number.isNaN(thigh)
    ) {
      Alert.alert('Medidas inválidas', 'As medidas têm de ser números positivos ou em branco.');
      return;
    }

    const existing = weights.find((item) => item.dateKey === wDateKey);

    const doSave = async (replaceExisting) => {
      const entry = {
        id: replaceExisting && existing ? existing.id : makeId('wt'),
        dateKey: wDateKey,
        weight: round1(w),
        waist,
        chest,
        arm,
        thigh,
        note: wNote.trim(),
        createdAt: Date.now(),
      };

      const next =
        replaceExisting && existing
          ? weights.map((item) => (item.id === existing.id ? entry : item))
          : [entry, ...weights];

      try {
        await persistWeights(next);
        setWValue('');
        setWWaist('');
        setWChest('');
        setWArm('');
        setWThigh('');
        setWNote('');
      } catch (e) {
        Alert.alert('Erro', 'Não foi possível guardar o peso.');
      }
    };

    if (existing) {
      Alert.alert(
        'Registo já existe',
        `Já registaste ${existing.weight} kg em ${formatDateFull(wDateKey, todayKey)}. Queres substituir?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Substituir', onPress: () => doSave(true) },
        ]
      );
      return;
    }

    await doSave(false);
  };

  const openEditWeight = (item) => {
    setEditingEntry(item);
    setEditWeight(String(item.weight));
    setEditWaist(item.waist != null ? String(item.waist) : '');
    setEditChest(item.chest != null ? String(item.chest) : '');
    setEditArm(item.arm != null ? String(item.arm) : '');
    setEditThigh(item.thigh != null ? String(item.thigh) : '');
    setEditNote(item.note || '');
    setEditModalVisible(true);
  };

  const handleSaveEditWeight = async () => {
    if (!editingEntry) return;
    const w = parseNum(editWeight);
    if (!Number.isFinite(w) || w <= 0 || w > 400) {
      Alert.alert('Peso inválido', 'Indica um peso válido em kg.');
      return;
    }

    const waist = parseOptionalMeasure(editWaist);
    const chest = parseOptionalMeasure(editChest);
    const arm = parseOptionalMeasure(editArm);
    const thigh = parseOptionalMeasure(editThigh);

    if (
      Number.isNaN(waist) ||
      Number.isNaN(chest) ||
      Number.isNaN(arm) ||
      Number.isNaN(thigh)
    ) {
      Alert.alert('Medidas inválidas', 'As medidas têm de ser números positivos ou em branco.');
      return;
    }

    const next = weights.map((item) =>
      item.id === editingEntry.id
        ? {
            ...item,
            weight: round1(w),
            waist,
            chest,
            arm,
            thigh,
            note: editNote.trim(),
          }
        : item
    );

    try {
      await persistWeights(next);
      setEditModalVisible(false);
      setEditingEntry(null);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível atualizar o registo.');
    }
  };

  const handleDeleteWeight = (id) => {
    Alert.alert('Remover registo?', 'Esta ação não pode ser anulada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          await persistWeights(weights.filter((w) => w.id !== id)).catch(() => {});
        },
      },
    ]);
  };

  // Estatísticas globais de treino
  const workoutStats = useMemo(() => {
    const uniqueDays = new Set(sets.map((s) => s.dateKey));
    const totalVol = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
    return {
      days: uniqueDays.size,
      totalSets: sets.length,
      totalVolume: Math.round(totalVol),
    };
  }, [sets]);

  // Exercícios com registos (ordenados por frequência)
  const loggedExercises = useMemo(() => {
    const counts = new Map();
    sets.forEach((s) => {
      counts.set(s.exercise, (counts.get(s.exercise) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [sets]);

  const activeExercise = loggedExercises.includes(selectedExercise)
    ? selectedExercise
    : loggedExercises[0] || '';

  const exerciseSessions = useMemo(() => {
    if (!activeExercise) return [];
    const byDate = new Map();
    sets
      .filter((s) => s.exercise === activeExercise)
      .forEach((s) => {
        if (!byDate.has(s.dateKey)) byDate.set(s.dateKey, []);
        byDate.get(s.dateKey).push(s);
      });

    return Array.from(byDate.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([dateKey, items]) => {
        let best1RM = 0;
        let maxWeight = 0;
        let bestSet = items[0];
        let volume = 0;

        items.forEach((s) => {
          const rm = calcEpley1RM(s.weight, s.reps);
          volume += s.weight * s.reps;
          if (s.weight > maxWeight) maxWeight = s.weight;
          if (rm > best1RM) {
            best1RM = rm;
            bestSet = s;
          }
        });

        return {
          dateKey,
          count: items.length,
          best1RM: round1(best1RM),
          maxWeight: round1(maxWeight),
          volume: Math.round(volume),
          bestSet,
        };
      });
  }, [sets, activeExercise]);

  const prs = useMemo(() => {
    if (exerciseSessions.length === 0) return null;
    return {
      best1RM: Math.max(...exerciseSessions.map((s) => s.best1RM)),
      maxWeight: Math.max(...exerciseSessions.map((s) => s.maxWeight)),
      maxVolume: Math.max(...exerciseSessions.map((s) => s.volume)),
    };
  }, [exerciseSessions]);

  const strengthChartData = useMemo(() => {
    const recent = exerciseSessions.slice(-12);
    if (recent.length === 0) return [];
    const pick = (s) =>
      metric === '1rm' ? s.best1RM : metric === 'volume' ? s.volume : s.maxWeight;
    const peak = Math.max(...recent.map(pick));
    return recent.map((s) => {
      const val = pick(s);
      return {
        key: s.dateKey,
        label: formatDateShort(s.dateKey),
        value: val,
        highlight: val === peak && peak > 0,
      };
    });
  }, [exerciseSessions, metric]);

  // Volume semanal (últimas 4 semanas com treino)
  const weeklySummary = useMemo(() => {
    const map = new Map();
    sets.forEach((s) => {
      const wk = getWeekStartKey(s.dateKey);
      if (!map.has(wk)) {
        map.set(wk, { weekStart: wk, days: new Set(), sets: 0, volume: 0 });
      }
      const bucket = map.get(wk);
      bucket.days.add(s.dateKey);
      bucket.sets += 1;
      bucket.volume += s.weight * s.reps;
    });

    return Array.from(map.values())
      .sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1))
      .slice(0, 4)
      .map((wk) => ({
        weekStart: wk.weekStart,
        label: `${formatDateShort(wk.weekStart)} – ${formatDateShort(shiftDateKey(wk.weekStart, 6))}`,
        daysCount: wk.days.size,
        setsCount: wk.sets,
        volume: Math.round(wk.volume),
      }));
  }, [sets]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Progresso</Text>
          <Text style={styles.subtitle}>Peso corporal, medidas e evolução de força</Text>

          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[styles.segmentBtn, tab === 'peso' && styles.segmentBtnActive]}
              onPress={() => setTab('peso')}
            >
              <Text style={[styles.segmentText, tab === 'peso' && styles.segmentTextActive]}>
                Peso e medidas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentBtn, tab === 'forca' && styles.segmentBtnActive]}
              onPress={() => setTab('forca')}
            >
              <Text style={[styles.segmentText, tab === 'forca' && styles.segmentTextActive]}>
                Força (1RM)
              </Text>
            </TouchableOpacity>
          </View>

          {tab === 'peso' && (
            <>
              {weightSummary && (
                <View style={styles.statsRow}>
                  <View style={styles.statCard}>
                    <Text style={styles.statValue}>{weightSummary.latest} kg</Text>
                    <Text style={styles.statLabel}>Último peso</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Text
                      style={[
                        styles.statValue,
                        weightSummary.diff === 0 && styles.statNeutral,
                      ]}
                    >
                      {weightSummary.diff > 0 ? `+${weightSummary.diff}` : weightSummary.diff} kg
                    </Text>
                    <Text style={styles.statLabel}>Variação total</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Text style={styles.statValue}>{weightSummary.count}</Text>
                    <Text style={styles.statLabel}>Registos</Text>
                  </View>
                </View>
              )}

              {weightChartData.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Evolução do peso (últimos registos)</Text>
                  <MiniBarChart
                    data={weightChartData}
                    unit=""
                    baseColor="#38BDF8"
                    highlightColor="#22C55E"
                  />
                </View>
              )}

              {/* Formulário de registo de peso */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Registar peso</Text>
                <View style={styles.dateBar}>
                  <TouchableOpacity
                    style={styles.dateArrow}
                    onPress={() => setWDateKey((d) => shiftDateKey(d, -1))}
                  >
                    <Ionicons name="chevron-back" size={20} color="#F8FAFC" />
                  </TouchableOpacity>
                  <Text style={styles.dateText}>
                    {formatDateFull(wDateKey, todayKey)} ({wDateKey})
                  </Text>
                  <TouchableOpacity
                    style={styles.dateArrow}
                    onPress={() => setWDateKey((d) => shiftDateKey(d, 1))}
                  >
                    <Ionicons name="chevron-forward" size={20} color="#F8FAFC" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Peso corporal (kg) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex.: 76,5"
                  placeholderTextColor="#64748B"
                  keyboardType="decimal-pad"
                  value={wValue}
                  onChangeText={setWValue}
                />

                <TouchableOpacity
                  style={styles.extraToggle}
                  onPress={() => setShowMeasurements((v) => !v)}
                >
                  <Text style={styles.extraToggleText}>
                    {showMeasurements
                      ? 'Esconder medidas e nota'
                      : '+ Medidas (cintura, peito, braço, coxa) / nota'}
                  </Text>
                </TouchableOpacity>

                {showMeasurements && (
                  <>
                    <View style={styles.inputsRow}>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Cintura (cm)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="decimal-pad"
                          value={wWaist}
                          onChangeText={setWWaist}
                        />
                      </View>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Peito (cm)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="decimal-pad"
                          value={wChest}
                          onChangeText={setWChest}
                        />
                      </View>
                    </View>
                    <View style={styles.inputsRow}>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Braço (cm)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="decimal-pad"
                          value={wArm}
                          onChangeText={setWArm}
                        />
                      </View>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Coxa (cm)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="decimal-pad"
                          value={wThigh}
                          onChangeText={setWThigh}
                        />
                      </View>
                    </View>
                    <Text style={styles.label}>Nota (opcional)</Text>
                    <TextInput
                      style={[styles.input, styles.mb10]}
                      placeholder="Ex.: em jejum de manhã"
                      placeholderTextColor="#64748B"
                      value={wNote}
                      onChangeText={setWNote}
                    />
                  </>
                )}

                <TouchableOpacity style={styles.primaryButton} onPress={handleSaveWeight}>
                  <Text style={styles.primaryButtonText}>Guardar peso</Text>
                </TouchableOpacity>
              </View>

              {/* Histórico */}
              <Text style={styles.sectionHeading}>Histórico</Text>
              {sortedWeightsDesc.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    Ainda não tens registos de peso. Começa pelo peso de hoje acima.
                  </Text>
                </View>
              ) : (
                <View style={styles.card}>
                  {sortedWeightsDesc.map((item, idx) => {
                    const prev = sortedWeightsDesc[idx + 1];
                    const delta = prev ? round1(item.weight - prev.weight) : null;
                    const measParts = [];
                    if (item.waist != null) measParts.push(`Cintura ${item.waist}cm`);
                    if (item.chest != null) measParts.push(`Peito ${item.chest}cm`);
                    if (item.arm != null) measParts.push(`Braço ${item.arm}cm`);
                    if (item.thigh != null) measParts.push(`Coxa ${item.thigh}cm`);

                    return (
                      <View
                        key={item.id}
                        style={[styles.rowItem, idx === 0 && styles.rowItemFirst]}
                      >
                        <View style={styles.flex}>
                          <Text style={styles.rowMain}>
                            {round1(item.weight)} kg{' '}
                            {delta != null && (
                              <Text style={styles.deltaText}>
                                ({delta > 0 ? `+${delta}` : delta} kg)
                              </Text>
                            )}
                          </Text>
                          <Text style={styles.rowSub}>
                            {formatDateFull(item.dateKey, todayKey)} ({item.dateKey})
                          </Text>
                          {(measParts.length > 0 || item.note) && (
                            <Text style={styles.rowMeasures}>
                              {[measParts.join(' · '), item.note].filter(Boolean).join(' · ')}
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          style={styles.rowIconBtn}
                          onPress={() => openEditWeight(item)}
                        >
                          <Ionicons name="create-outline" size={18} color="#94A3B8" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.rowIconBtn}
                          onPress={() => handleDeleteWeight(item.id)}
                        >
                          <Ionicons name="trash-outline" size={18} color="#F87171" />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}

          {tab === 'forca' && (
            <>
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{workoutStats.days}</Text>
                  <Text style={styles.statLabel}>Dias treinados</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{workoutStats.totalSets}</Text>
                  <Text style={styles.statLabel}>Séries totais</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{workoutStats.totalVolume}</Text>
                  <Text style={styles.statLabel}>Volume (kg)</Text>
                </View>
              </View>

              {loggedExercises.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    Ainda não há séries registadas na aba Treino. Regista o primeiro treino para veres a evolução de força e 1RM estimado.
                  </Text>
                  <TouchableOpacity
                    style={[styles.primaryButton, styles.mt12]}
                    onPress={() => navigation.navigate('Treino')}
                  >
                    <Text style={styles.primaryButtonText}>Ir para Treino</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Escolher exercício</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.horizontalChips}
                    >
                      {loggedExercises.map((exName) => {
                        const active = exName === activeExercise;
                        return (
                          <TouchableOpacity
                            key={exName}
                            style={[styles.chip, active && styles.chipSelected]}
                            onPress={() => setSelectedExercise(exName)}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                              {exName}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {prs && (
                      <View style={[styles.statsRow, styles.mt12]}>
                        <View style={styles.statBox}>
                          <Text style={styles.statBoxVal}>{prs.best1RM} kg</Text>
                          <Text style={styles.statLabel}>Melhor 1RM</Text>
                        </View>
                        <View style={styles.statBox}>
                          <Text style={styles.statBoxVal}>{prs.maxWeight} kg</Text>
                          <Text style={styles.statLabel}>Carga máx.</Text>
                        </View>
                        <View style={styles.statBox}>
                          <Text style={styles.statBoxVal}>{prs.maxVolume} kg</Text>
                          <Text style={styles.statLabel}>Vol. sessão</Text>
                        </View>
                      </View>
                    )}

                    <View style={styles.metricRow}>
                      {[
                        { id: '1rm', label: '1RM est.' },
                        { id: 'volume', label: 'Volume' },
                        { id: 'max', label: 'Carga máx.' },
                      ].map((m) => {
                        const active = metric === m.id;
                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[styles.miniChip, active && styles.miniChipActive]}
                            onPress={() => setMetric(m.id)}
                          >
                            <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                              {m.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <MiniBarChart
                      data={strengthChartData}
                      unit=""
                      baseColor="#38BDF8"
                      highlightColor="#22C55E"
                    />
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Sessões — {activeExercise}</Text>
                    {[...exerciseSessions].reverse().map((s, idx) => (
                      <View
                        key={s.dateKey}
                        style={[styles.rowItem, idx === 0 && styles.rowItemFirst]}
                      >
                        <View style={styles.flex}>
                          <Text style={styles.rowMain}>
                            {s.bestSet.weight} kg × {s.bestSet.reps}
                          </Text>
                          <Text style={styles.rowSub}>
                            {formatDateFull(s.dateKey, todayKey)} ({s.dateKey}) · {s.count}{' '}
                            {s.count === 1 ? 'série' : 'séries'}
                          </Text>
                        </View>
                        <View style={styles.rightCol}>
                          <Text style={styles.greenTag}>1RM {s.best1RM} kg</Text>
                          <Text style={styles.rowSub}>Vol. {s.volume} kg</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Volume semanal (últimas semanas)</Text>
                    {weeklySummary.map((wk, idx) => (
                      <View
                        key={wk.weekStart}
                        style={[styles.rowItem, idx === 0 && styles.rowItemFirst]}
                      >
                        <View style={styles.flex}>
                          <Text style={styles.rowMain}>{wk.label}</Text>
                          <Text style={styles.rowSub}>
                            {wk.daysCount} {wk.daysCount === 1 ? 'dia' : 'dias'} · {wk.setsCount}{' '}
                            séries
                          </Text>
                        </View>
                        <Text style={styles.greenTag}>{wk.volume} kg</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal: Editar registo de peso */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Editar peso</Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSub}>{editingEntry?.dateKey}</Text>

              <Text style={styles.label}>Peso corporal (kg) *</Text>
              <TextInput
                style={[styles.input, styles.mb10]}
                keyboardType="decimal-pad"
                value={editWeight}
                onChangeText={setEditWeight}
              />

              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Cintura (cm)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editWaist}
                    onChangeText={setEditWaist}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Peito (cm)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editChest}
                    onChangeText={setEditChest}
                  />
                </View>
              </View>
              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Braço (cm)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editArm}
                    onChangeText={setEditArm}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Coxa (cm)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editThigh}
                    onChangeText={setEditThigh}
                  />
                </View>
              </View>
              <Text style={styles.label}>Nota (opcional)</Text>
              <TextInput
                style={[styles.input, styles.mb10]}
                value={editNote}
                onChangeText={setEditNote}
              />

              <TouchableOpacity
                style={[styles.primaryButton, styles.mt12]}
                onPress={handleSaveEditWeight}
              >
                <Text style={styles.primaryButtonText}>Guardar alterações</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  title: { color: '#F8FAFC', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 14 },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: '#22C55E' },
  segmentText: { color: '#CBD5E1', fontWeight: '600', fontSize: 14 },
  segmentTextActive: { color: '#0F172A', fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statValue: { color: '#22C55E', fontSize: 18, fontWeight: '700' },
  statBoxVal: { color: '#22C55E', fontSize: 15, fontWeight: '700' },
  statNeutral: { color: '#CBD5E1' },
  statLabel: { color: '#94A3B8', fontSize: 11, marginTop: 3 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
  },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 10 },
  sectionHeading: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 10,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
  },
  dateArrow: { padding: 6 },
  dateText: { color: '#F8FAFC', fontSize: 14, fontWeight: '600' },
  label: { color: '#CBD5E1', fontSize: 12, marginBottom: 5 },
  input: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  inputsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  inputGroup: { flex: 1 },
  extraToggle: { marginTop: 10, marginBottom: 10 },
  extraToggleText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#0F172A', fontWeight: '700', fontSize: 15 },
  emptyText: { color: '#64748B', fontSize: 13, lineHeight: 19 },
  chartScroll: { gap: 10, paddingTop: 6, paddingBottom: 4 },
  chartCol: { width: 48, alignItems: 'center' },
  chartValue: { color: '#CBD5E1', fontSize: 11, fontWeight: '600', marginBottom: 5 },
  chartTrack: {
    width: 24,
    height: 110,
    backgroundColor: '#0F172A',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBar: { width: '100%', borderRadius: 6 },
  chartLabel: { color: '#94A3B8', fontSize: 11, marginTop: 5 },
  horizontalChips: { gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipSelected: { backgroundColor: '#22C55E', borderColor: '#22C55E' },
  chipText: { color: '#CBD5E1', fontSize: 13 },
  chipTextSelected: { color: '#0F172A', fontWeight: '700' },
  metricRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  miniChipActive: { backgroundColor: '#38BDF8', borderColor: '#38BDF8' },
  miniChipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  miniChipTextActive: { color: '#0F172A', fontWeight: '700' },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 8,
  },
  rowItemFirst: { borderTopWidth: 0, paddingTop: 2 },
  rowMain: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  deltaText: { color: '#94A3B8', fontSize: 12, fontWeight: '400' },
  rowSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  rowMeasures: { color: '#38BDF8', fontSize: 12, marginTop: 2 },
  rowIconBtn: { padding: 6 },
  rightCol: { alignItems: 'flex-end' },
  greenTag: { color: '#22C55E', fontSize: 13, fontWeight: '700' },
  modalSafe: { flex: 1, backgroundColor: '#0F172A' },
  modalContent: { padding: 18, paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { color: '#F8FAFC', fontSize: 22, fontWeight: '700' },
  modalSub: { color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 14 },
  mt12: { marginTop: 12 },
  mb10: { marginBottom: 10 },
});
