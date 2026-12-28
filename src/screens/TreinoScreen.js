import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Vibration,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const WORKOUT_STORAGE_KEY = '@ginasio_dados_v1';

const MUSCLE_GROUPS = ['Peito', 'Costas', 'Pernas', 'Ombros', 'Braços', 'Core', 'Outro'];

const DEFAULT_EXERCISE_LIST = [
  { name: 'Supino reto com barra', muscle: 'Peito' },
  { name: 'Supino inclinado com halteres', muscle: 'Peito' },
  { name: 'Aberturas na máquina (Peck Deck)', muscle: 'Peito' },
  { name: 'Fundos em paralelas', muscle: 'Peito' },
  { name: 'Puxada na polia (Lat Pulldown)', muscle: 'Costas' },
  { name: 'Remada com barra', muscle: 'Costas' },
  { name: 'Remada baixa na polia', muscle: 'Costas' },
  { name: 'Elevações na barra', muscle: 'Costas' },
  { name: 'Agachamento livre', muscle: 'Pernas' },
  { name: 'Prensa de pernas', muscle: 'Pernas' },
  { name: 'Peso morto romeno', muscle: 'Pernas' },
  { name: 'Cadeira extensora', muscle: 'Pernas' },
  { name: 'Cadeira flexora', muscle: 'Pernas' },
  { name: 'Gémeos em pé', muscle: 'Pernas' },
  { name: 'Desenvolvimento com halteres', muscle: 'Ombros' },
  { name: 'Elevações laterais', muscle: 'Ombros' },
  { name: 'Face pull', muscle: 'Ombros' },
  { name: 'Curl com halteres', muscle: 'Braços' },
  { name: 'Curl com barra', muscle: 'Braços' },
  { name: 'Tríceps na polia com corda', muscle: 'Braços' },
  { name: 'Tríceps francês', muscle: 'Braços' },
  { name: 'Abdominal na polia', muscle: 'Core' },
  { name: 'Prancha (kg extra)', muscle: 'Core' },
];

const DEFAULT_EXERCISES = DEFAULT_EXERCISE_LIST.map((e) => e.name);
const DEFAULT_EXERCISE_META = DEFAULT_EXERCISE_LIST.reduce((acc, item) => {
  acc[item.name] = item.muscle;
  return acc;
}, {});

const DEFAULT_ROUTINES = [
  {
    id: 'rt-push',
    name: 'Push',
    restSeconds: 90,
    exercises: [
      'Supino reto com barra',
      'Supino inclinado com halteres',
      'Desenvolvimento com halteres',
      'Elevações laterais',
      'Tríceps na polia com corda',
    ],
  },
  {
    id: 'rt-pull',
    name: 'Pull',
    restSeconds: 90,
    exercises: [
      'Puxada na polia (Lat Pulldown)',
      'Remada com barra',
      'Remada baixa na polia',
      'Face pull',
      'Curl com halteres',
    ],
  },
  {
    id: 'rt-legs',
    name: 'Legs',
    restSeconds: 120,
    exercises: [
      'Agachamento livre',
      'Prensa de pernas',
      'Peso morto romeno',
      'Cadeira extensora',
      'Cadeira flexora',
      'Gémeos em pé',
    ],
  },
];

const REST_PRESETS = [60, 90, 120, 180];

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

const formatDateLabel = (dateKey, todayKey) => {
  if (dateKey === todayKey) return 'Hoje';
  if (dateKey === shiftDateKey(todayKey, -1)) return 'Ontem';
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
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

const formatTimer = (sec) => {
  const safe = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
};

const normalizeLoadedWorkout = (raw) => {
  const fallback = {
    exercises: DEFAULT_EXERCISES,
    exerciseMeta: DEFAULT_EXERCISE_META,
    routines: DEFAULT_ROUTINES,
    sets: [],
  };

  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;

    const meta = { ...DEFAULT_EXERCISE_META };
    if (parsed.exerciseMeta && typeof parsed.exerciseMeta === 'object') {
      Object.assign(meta, parsed.exerciseMeta);
    }

    const exercisesSet = new Set();
    if (Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
      parsed.exercises.forEach((item) => {
        if (typeof item === 'string' && item.trim()) {
          exercisesSet.add(item.trim());
        } else if (item && typeof item === 'object' && typeof item.name === 'string' && item.name.trim()) {
          const cleanName = item.name.trim();
          exercisesSet.add(cleanName);
          if (typeof item.muscle === 'string' && item.muscle.trim()) {
            meta[cleanName] = item.muscle.trim();
          }
        }
      });
    } else {
      DEFAULT_EXERCISES.forEach((name) => exercisesSet.add(name));
    }

    const normalizedSets = Array.isArray(parsed.sets)
      ? parsed.sets
          .filter((s) => s && typeof s === 'object')
          .map((s) => {
            const exName = String(s.exercise || s.exerciseName || s.name || 'Exercício').trim();
            if (exName) exercisesSet.add(exName);
            return {
              ...s,
              id: s.id || makeId('set'),
              dateKey: typeof s.dateKey === 'string' && s.dateKey ? s.dateKey : getLocalDateKey(),
              exercise: exName,
              weight: Number.isFinite(Number(s.weight)) ? Number(s.weight) : 0,
              reps: Number.isFinite(Number(s.reps)) ? Number(s.reps) : 0,
            };
          })
      : [];

    const normalizedRoutines = Array.isArray(parsed.routines)
      ? parsed.routines
          .filter((r) => r && typeof r === 'object' && typeof r.name === 'string')
          .map((r) => ({
            id: r.id || makeId('rt'),
            name: r.name.trim(),
            restSeconds:
              Number.isFinite(Number(r.restSeconds)) && Number(r.restSeconds) > 0
                ? Number(r.restSeconds)
                : 90,
            exercises: Array.isArray(r.exercises)
              ? r.exercises.filter((e) => typeof e === 'string' && e.trim())
              : [],
          }))
      : DEFAULT_ROUTINES;

    return {
      exercises: Array.from(exercisesSet),
      exerciseMeta: meta,
      routines: normalizedRoutines,
      sets: normalizedSets,
    };
  } catch (e) {
    return fallback;
  }
};

export default function TreinoScreen() {
  const todayKey = getLocalDateKey();

  const [tab, setTab] = useState('treinar'); // 'treinar' | 'rotinas' | 'historico'
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const [exercises, setExercises] = useState(DEFAULT_EXERCISES);
  const [exerciseMeta, setExerciseMeta] = useState(DEFAULT_EXERCISE_META);
  const [routines, setRoutines] = useState(DEFAULT_ROUTINES);
  const [sets, setSets] = useState([]);

  const [selectedRoutineId, setSelectedRoutineId] = useState(null);
  const [selectedExercise, setSelectedExercise] = useState(DEFAULT_EXERCISES[0]);

  // Formulário de registo de série
  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [rpeInput, setRpeInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [showExtraFields, setShowExtraFields] = useState(false);

  // Temporizador de descanso
  const [restDuration, setRestDuration] = useState(90);
  const [autoRest, setAutoRest] = useState(true);
  const [timerRemaining, setTimerRemaining] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerEndRef = useRef(null);
  const timerFinishedRef = useRef(false);

  // Modal: escolher / criar exercício
  const [exerciseModalVisible, setExerciseModalVisible] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const [exMuscleFilter, setExMuscleFilter] = useState('Todos');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Peito');

  // Modal: editar série
  const [editSetModalVisible, setEditSetModalVisible] = useState(false);
  const [editingSet, setEditingSet] = useState(null);
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editRpe, setEditRpe] = useState('');
  const [editNote, setEditNote] = useState('');

  // Modal: criar / editar rotina
  const [routineModalVisible, setRoutineModalVisible] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [rtName, setRtName] = useState('');
  const [rtRest, setRtRest] = useState('90');
  const [rtExercises, setRtExercises] = useState([]);
  const [rtSearch, setRtSearch] = useState('');
  const [rtNewExName, setRtNewExName] = useState('');
  const [rtNewExMuscle, setRtNewExMuscle] = useState('Peito');

  // Histórico expandido
  const [expandedDateKey, setExpandedDateKey] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      AsyncStorage.getItem(WORKOUT_STORAGE_KEY)
        .then((raw) => {
          if (!active) return;
          const norm = normalizeLoadedWorkout(raw);
          setExercises(norm.exercises);
          setExerciseMeta(norm.exerciseMeta);
          setRoutines(norm.routines);
          setSets(norm.sets);
          setSelectedExercise((prev) =>
            norm.exercises.includes(prev) ? prev : norm.exercises[0] || ''
          );
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [])
  );

  // Tick do temporizador baseado no relógio real
  useEffect(() => {
    if (!timerRunning) return undefined;

    const id = setInterval(() => {
      if (!timerEndRef.current) return;
      const left = Math.max(0, Math.ceil((timerEndRef.current - Date.now()) / 1000));
      setTimerRemaining(left);

      if (left <= 0 && !timerFinishedRef.current) {
        timerFinishedRef.current = true;
        clearInterval(id);
        timerEndRef.current = null;
        setTimerRunning(false);
        Vibration.vibrate([0, 300, 150, 300]);
        Alert.alert('Descanso terminado', 'Hora da próxima série!');
      }
    }, 250);

    return () => clearInterval(id);
  }, [timerRunning]);

  const persistWorkout = async (nextSets, nextExercises, nextMeta, nextRoutines) => {
    const payload = {
      exercises: nextExercises,
      exerciseMeta: nextMeta,
      routines: nextRoutines,
      sets: nextSets,
    };
    await AsyncStorage.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(payload));
  };

  const startRestTimer = (seconds = restDuration) => {
    const safeSec = Math.max(5, Math.round(seconds));
    timerFinishedRef.current = false;
    timerEndRef.current = Date.now() + safeSec * 1000;
    setTimerRemaining(safeSec);
    setTimerRunning(true);
  };

  const pauseRestTimer = () => {
    if (timerRunning && timerEndRef.current) {
      const left = Math.max(0, Math.ceil((timerEndRef.current - Date.now()) / 1000));
      setTimerRemaining(left);
    }
    timerEndRef.current = null;
    setTimerRunning(false);
  };

  const resetRestTimer = (seconds = restDuration) => {
    timerEndRef.current = null;
    timerFinishedRef.current = false;
    setTimerRunning(false);
    setTimerRemaining(seconds);
  };

  const adjustRestTimer = (delta) => {
    if (timerRunning && timerEndRef.current) {
      timerEndRef.current += delta * 1000;
      const left = Math.max(0, Math.ceil((timerEndRef.current - Date.now()) / 1000));
      setTimerRemaining(left);
      if (left <= 0) {
        timerEndRef.current = null;
        setTimerRunning(false);
      }
    } else {
      setTimerRemaining((prev) => Math.max(0, prev + delta));
    }
  };

  const selectedRoutine = useMemo(
    () => routines.find((r) => r.id === selectedRoutineId) || null,
    [routines, selectedRoutineId]
  );

  const daySets = useMemo(
    () => sets.filter((s) => s.dateKey === selectedDateKey),
    [sets, selectedDateKey]
  );

  const dayVolume = useMemo(
    () => daySets.reduce((sum, s) => sum + s.weight * s.reps, 0),
    [daySets]
  );

  // Agrupamento das séries do dia por exercício (mantendo ordem de aparição)
  const dayGroups = useMemo(() => {
    const map = new Map();
    [...daySets].reverse().forEach((s) => {
      if (!map.has(s.exercise)) map.set(s.exercise, []);
      map.get(s.exercise).push(s);
    });
    return Array.from(map.entries()).map(([exercise, items]) => ({
      exercise,
      items,
      volume: items.reduce((sum, s) => sum + s.weight * s.reps, 0),
    }));
  }, [daySets]);

  // Último registo e melhor 1RM histórico do exercício selecionado
  const selectedExerciseStats = useMemo(() => {
    const matches = sets.filter((s) => s.exercise === selectedExercise);
    if (matches.length === 0) return null;
    const latest = matches[0];
    let best1RM = 0;
    let bestSet = latest;
    matches.forEach((s) => {
      const rm = calcEpley1RM(s.weight, s.reps);
      if (rm > best1RM) {
        best1RM = rm;
        bestSet = s;
      }
    });
    return { latest, best1RM, bestSet, totalSets: matches.length };
  }, [sets, selectedExercise]);

  // Prévia de 1RM ao escrever
  const preview1RM = useMemo(() => {
    const w = parseNum(weightInput);
    const r = parseNum(repsInput);
    if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) return 0;
    return calcEpley1RM(w, r);
  }, [weightInput, repsInput]);

  // Histórico agrupado por data
  const historyDays = useMemo(() => {
    const byDate = new Map();
    sets.forEach((s) => {
      if (!byDate.has(s.dateKey)) byDate.set(s.dateKey, []);
      byDate.get(s.dateKey).push(s);
    });

    return Array.from(byDate.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([dateKey, items]) => {
        const vol = items.reduce((sum, s) => sum + s.weight * s.reps, 0);
        const routineNames = Array.from(
          new Set(items.map((s) => s.routineName).filter(Boolean))
        );
        const exMap = new Map();
        items.forEach((s) => {
          if (!exMap.has(s.exercise)) exMap.set(s.exercise, []);
          exMap.get(s.exercise).push(s);
        });
        const summaryExercises = Array.from(exMap.entries()).map(([ex, exItems]) => {
          let best = exItems[0];
          exItems.forEach((item) => {
            if (calcEpley1RM(item.weight, item.reps) > calcEpley1RM(best.weight, best.reps)) {
              best = item;
            }
          });
          return { exercise: ex, count: exItems.length, best };
        });

        return {
          dateKey,
          items,
          volume: vol,
          routineNames,
          summaryExercises,
        };
      });
  }, [sets]);

  const filteredCatalog = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    return exercises.filter((name) => {
      const muscle = exerciseMeta[name] || 'Outro';
      if (exMuscleFilter !== 'Todos' && muscle !== exMuscleFilter) return false;
      if (q && !name.toLowerCase().includes(q) && !muscle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [exercises, exerciseMeta, exSearch, exMuscleFilter]);

  const filteredRoutineCatalog = useMemo(() => {
    const q = rtSearch.trim().toLowerCase();
    return exercises.filter((name) => {
      if (!q) return true;
      const muscle = (exerciseMeta[name] || 'Outro').toLowerCase();
      return name.toLowerCase().includes(q) || muscle.includes(q);
    });
  }, [exercises, exerciseMeta, rtSearch]);

  const handleSelectRoutine = (routine) => {
    if (!routine) {
      setSelectedRoutineId(null);
      return;
    }
    setSelectedRoutineId(routine.id);
    if (routine.restSeconds) {
      setRestDuration(routine.restSeconds);
      if (!timerRunning) setTimerRemaining(routine.restSeconds);
    }
    if (routine.exercises.length > 0) {
      setSelectedExercise(routine.exercises[0]);
    }
  };

  const handleCopyLastSet = () => {
    if (!selectedExerciseStats?.latest) return;
    setWeightInput(String(selectedExerciseStats.latest.weight));
    setRepsInput(String(selectedExerciseStats.latest.reps));
  };

  const handleAddSet = async () => {
    if (!selectedExercise) {
      Alert.alert('Exercício em falta', 'Escolhe primeiro um exercício.');
      return;
    }
    const w = parseNum(weightInput);
    const r = parseNum(repsInput);

    if (!Number.isFinite(w) || w < 0) {
      Alert.alert('Peso inválido', 'Indica o peso em kg (pode ser 0 para peso corporal).');
      return;
    }
    if (!Number.isFinite(r) || r <= 0) {
      Alert.alert('Repetições inválidas', 'Indica pelo menos 1 repetição.');
      return;
    }

    let parsedRpe = null;
    if (rpeInput.trim() !== '') {
      const rp = parseNum(rpeInput);
      if (!Number.isFinite(rp) || rp < 1 || rp > 10) {
        Alert.alert('RPE inválido', 'O RPE tem de estar entre 1 e 10 (ou deixa em branco).');
        return;
      }
      parsedRpe = round1(rp);
    }

    const now = new Date();
    const newSet = {
      id: makeId('set'),
      dateKey: selectedDateKey,
      exercise: selectedExercise,
      weight: round1(w),
      reps: Math.round(r),
      rpe: parsedRpe,
      note: noteInput.trim(),
      routineName: selectedRoutine?.name || '',
      time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextSets = [newSet, ...sets];
    setSets(nextSets);
    setNoteInput('');
    setRpeInput('');

    try {
      await persistWorkout(nextSets, exercises, exerciseMeta, routines);
      if (autoRest) {
        startRestTimer(selectedRoutine?.restSeconds || restDuration);
      }
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar a série.');
    }
  };

  const openEditSetModal = (item) => {
    setEditingSet(item);
    setEditWeight(String(item.weight));
    setEditReps(String(item.reps));
    setEditRpe(item.rpe != null ? String(item.rpe) : '');
    setEditNote(item.note || '');
    setEditSetModalVisible(true);
  };

  const handleSaveEditSet = async () => {
    if (!editingSet) return;
    const w = parseNum(editWeight);
    const r = parseNum(editReps);
    if (!Number.isFinite(w) || w < 0 || !Number.isFinite(r) || r <= 0) {
      Alert.alert('Valores inválidos', 'Peso ≥ 0 e repetições ≥ 1.');
      return;
    }

    let parsedRpe = null;
    if (editRpe.trim() !== '') {
      const rp = parseNum(editRpe);
      if (!Number.isFinite(rp) || rp < 1 || rp > 10) {
        Alert.alert('RPE inválido', 'O RPE tem de estar entre 1 e 10.');
        return;
      }
      parsedRpe = round1(rp);
    }

    const nextSets = sets.map((s) =>
      s.id === editingSet.id
        ? {
            ...s,
            weight: round1(w),
            reps: Math.round(r),
            rpe: parsedRpe,
            note: editNote.trim(),
          }
        : s
    );

    setSets(nextSets);
    setEditSetModalVisible(false);
    setEditingSet(null);

    try {
      await persistWorkout(nextSets, exercises, exerciseMeta, routines);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível atualizar a série.');
    }
  };

  const handleDeleteSet = (id) => {
    Alert.alert('Remover série?', 'Esta ação não pode ser anulada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          const nextSets = sets.filter((s) => s.id !== id);
          setSets(nextSets);
          await persistWorkout(nextSets, exercises, exerciseMeta, routines).catch(() => {});
        },
      },
    ]);
  };

  const addCustomExercise = async (rawName, muscle, onAdded) => {
    const clean = rawName.trim();
    if (!clean) {
      Alert.alert('Nome em falta', 'Escreve o nome do exercício.');
      return;
    }
    const existing = exercises.find((e) => e.toLowerCase() === clean.toLowerCase());
    if (existing) {
      if (onAdded) onAdded(existing);
      return;
    }
    const nextExercises = [clean, ...exercises];
    const nextMeta = { ...exerciseMeta, [clean]: muscle || 'Outro' };
    setExercises(nextExercises);
    setExerciseMeta(nextMeta);
    try {
      await persistWorkout(sets, nextExercises, nextMeta, routines);
    } catch (e) {}
    if (onAdded) onAdded(clean);
  };

  // Funções de Rotinas
  const openCreateRoutine = () => {
    setEditingRoutineId(null);
    setRtName('');
    setRtRest('90');
    setRtExercises([]);
    setRtSearch('');
    setRtNewExName('');
    setRtNewExMuscle('Peito');
    setRoutineModalVisible(true);
  };

  const openEditRoutine = (routine) => {
    setEditingRoutineId(routine.id);
    setRtName(routine.name);
    setRtRest(String(routine.restSeconds || 90));
    setRtExercises([...routine.exercises]);
    setRtSearch('');
    setRtNewExName('');
    setRtNewExMuscle('Peito');
    setRoutineModalVisible(true);
  };

  const toggleExerciseInRoutine = (name) => {
    setRtExercises((prev) =>
      prev.includes(name) ? prev.filter((e) => e !== name) : [...prev, name]
    );
  };

  const moveRoutineExercise = (index, delta) => {
    setRtExercises((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleSaveRoutine = async () => {
    const cleanName = rtName.trim();
    if (!cleanName) {
      Alert.alert('Nome em falta', 'Dá um nome à rotina (ex.: Upper A, Pernas).');
      return;
    }
    if (rtExercises.length === 0) {
      Alert.alert('Sem exercícios', 'Adiciona pelo menos 1 exercício à rotina.');
      return;
    }
    const restSec = parseNum(rtRest);
    if (!Number.isFinite(restSec) || restSec < 10) {
      Alert.alert('Descanso inválido', 'Indica um tempo de descanso de pelo menos 10 segundos.');
      return;
    }

    let nextRoutines;
    if (editingRoutineId) {
      nextRoutines = routines.map((r) =>
        r.id === editingRoutineId
          ? {
              ...r,
              name: cleanName,
              restSeconds: Math.round(restSec),
              exercises: rtExercises,
            }
          : r
      );
    } else {
      const created = {
        id: makeId('rt'),
        name: cleanName,
        restSeconds: Math.round(restSec),
        exercises: rtExercises,
      };
      nextRoutines = [...routines, created];
    }

    setRoutines(nextRoutines);
    setRoutineModalVisible(false);

    try {
      await persistWorkout(sets, exercises, exerciseMeta, nextRoutines);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar a rotina.');
    }
  };

  const handleDeleteRoutine = (routine) => {
    Alert.alert('Apagar rotina?', `"${routine.name}" será removida (o histórico mantém-se).`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          const nextRoutines = routines.filter((r) => r.id !== routine.id);
          setRoutines(nextRoutines);
          if (selectedRoutineId === routine.id) setSelectedRoutineId(null);
          await persistWorkout(sets, exercises, exerciseMeta, nextRoutines).catch(() => {});
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Treino</Text>
          <Text style={styles.subtitle}>Registo de séries, rotinas e descanso</Text>

          {/* Separadores internos */}
          <View style={styles.segmentRow}>
            {[
              { id: 'treinar', label: 'Treinar' },
              { id: 'rotinas', label: 'Rotinas' },
              { id: 'historico', label: 'Histórico' },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => setTab(item.id)}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {tab === 'treinar' && (
            <>
              {/* Navegação de data + resumo do dia */}
              <View style={styles.dateBar}>
                <TouchableOpacity
                  style={styles.dateArrow}
                  onPress={() => setSelectedDateKey((d) => shiftDateKey(d, -1))}
                >
                  <Ionicons name="chevron-back" size={20} color="#F8FAFC" />
                </TouchableOpacity>
                <View style={styles.dateCenter}>
                  <Text style={styles.dateText}>
                    {formatDateLabel(selectedDateKey, todayKey)}
                  </Text>
                  <Text style={styles.dateSub}>
                    {daySets.length} séries · {Math.round(dayVolume)} kg
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.dateArrow}
                  onPress={() => setSelectedDateKey((d) => shiftDateKey(d, 1))}
                >
                  <Ionicons name="chevron-forward" size={20} color="#F8FAFC" />
                </TouchableOpacity>
              </View>

              {selectedDateKey !== todayKey && (
                <TouchableOpacity
                  style={styles.todayPill}
                  onPress={() => setSelectedDateKey(todayKey)}
                >
                  <Text style={styles.todayPillText}>Voltar a hoje</Text>
                </TouchableOpacity>
              )}

              {/* Temporizador de descanso */}
              <View style={[styles.card, timerRunning && styles.timerCardActive]}>
                <View style={styles.timerTopRow}>
                  <View>
                    <Text style={styles.summaryLabel}>Descanso</Text>
                    <Text style={[styles.timerDigits, timerRunning && styles.timerDigitsActive]}>
                      {formatTimer(timerRemaining)}
                    </Text>
                  </View>
                  <View style={styles.timerActions}>
                    <TouchableOpacity
                      style={styles.timerIconBtn}
                      onPress={() => adjustRestTimer(-15)}
                    >
                      <Text style={styles.timerBtnSmallText}>-15s</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.timerIconBtn}
                      onPress={() => adjustRestTimer(15)}
                    >
                      <Text style={styles.timerBtnSmallText}>+15s</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.timerMainBtn,
                        timerRunning && styles.timerPauseBtn,
                      ]}
                      onPress={() =>
                        timerRunning
                          ? pauseRestTimer()
                          : startRestTimer(timerRemaining > 0 ? timerRemaining : restDuration)
                      }
                    >
                      <Ionicons
                        name={timerRunning ? 'pause' : 'play'}
                        size={18}
                        color="#0F172A"
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.timerIconBtn}
                      onPress={() => resetRestTimer(restDuration)}
                    >
                      <Ionicons name="refresh" size={16} color="#CBD5E1" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.timerBottomRow}>
                  <View style={styles.presetRow}>
                    {REST_PRESETS.map((sec) => {
                      const active = restDuration === sec;
                      return (
                        <TouchableOpacity
                          key={sec}
                          style={[styles.miniChip, active && styles.miniChipActive]}
                          onPress={() => {
                            setRestDuration(sec);
                            if (!timerRunning) setTimerRemaining(sec);
                          }}
                        >
                          <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                            {sec}s
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity
                    style={[styles.miniChip, autoRest && styles.miniChipActive]}
                    onPress={() => setAutoRest((v) => !v)}
                  >
                    <Text style={[styles.miniChipText, autoRest && styles.miniChipTextActive]}>
                      Auto: {autoRest ? 'ON' : 'OFF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Seletor rápido de rotina */}
              <View style={styles.chipsWrap}>
                <TouchableOpacity
                  style={[styles.chip, !selectedRoutineId && styles.chipSelected]}
                  onPress={() => handleSelectRoutine(null)}
                >
                  <Text style={[styles.chipText, !selectedRoutineId && styles.chipTextSelected]}>
                    Livre
                  </Text>
                </TouchableOpacity>
                {routines.map((rt) => {
                  const active = selectedRoutineId === rt.id;
                  return (
                    <TouchableOpacity
                      key={rt.id}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => handleSelectRoutine(rt)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                        {rt.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {selectedRoutine && (
                <View style={[styles.card, styles.cardSpacedTop]}>
                  <Text style={styles.label}>
                    Exercícios de {selectedRoutine.name}:
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalChips}
                  >
                    {selectedRoutine.exercises.map((exName) => {
                      const active = selectedExercise === exName;
                      return (
                        <TouchableOpacity
                          key={exName}
                          style={[styles.exChip, active && styles.exChipActive]}
                          onPress={() => setSelectedExercise(exName)}
                        >
                          <Text
                            style={[styles.exChipText, active && styles.exChipTextActive]}
                            numberOfLines={1}
                          >
                            {exName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Registar série */}
              <View style={[styles.card, styles.cardSpacedTop]}>
                <TouchableOpacity
                  style={styles.exercisePickerBtn}
                  onPress={() => {
                    setExSearch('');
                    setExerciseModalVisible(true);
                  }}
                >
                  <View style={styles.flex}>
                    <Text style={styles.label}>Exercício selecionado</Text>
                    <Text style={styles.selectedExName} numberOfLines={1}>
                      {selectedExercise || 'Escolher exercício'}
                    </Text>
                    <Text style={styles.exMuscleTag}>
                      {exerciseMeta[selectedExercise] || 'Outro'}
                    </Text>
                  </View>
                  <Ionicons name="swap-horizontal" size={22} color="#22C55E" />
                </TouchableOpacity>

                {selectedExerciseStats && (
                  <View style={styles.lastInfoRow}>
                    <Text style={styles.lastInfoText} numberOfLines={1}>
                      Última: {selectedExerciseStats.latest.weight} kg ×{' '}
                      {selectedExerciseStats.latest.reps} · PR 1RM:{' '}
                      {selectedExerciseStats.best1RM} kg
                    </Text>
                    <TouchableOpacity onPress={handleCopyLastSet}>
                      <Text style={styles.copyLastLink}>Usar última</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.inputsRow}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Peso (kg)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Ex.: 60"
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
                      placeholder="Ex.: 8"
                      placeholderTextColor="#64748B"
                      keyboardType="number-pad"
                      value={repsInput}
                      onChangeText={setRepsInput}
                    />
                  </View>
                </View>

                {preview1RM > 0 && (
                  <Text style={styles.preview1RM}>
                    1RM estimado (Epley): {preview1RM} kg
                  </Text>
                )}

                <TouchableOpacity
                  style={styles.extraToggle}
                  onPress={() => setShowExtraFields((v) => !v)}
                >
                  <Text style={styles.extraToggleText}>
                    {showExtraFields ? 'Esconder RPE e nota' : '+ RPE / nota (opcional)'}
                  </Text>
                </TouchableOpacity>

                {showExtraFields && (
                  <View style={styles.inputsRow}>
                    <View style={styles.rpeCol}>
                      <Text style={styles.label}>RPE (1–10)</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="8"
                        placeholderTextColor="#64748B"
                        keyboardType="decimal-pad"
                        value={rpeInput}
                        onChangeText={setRpeInput}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.label}>Nota</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Ex.: pausa no peito"
                        placeholderTextColor="#64748B"
                        value={noteInput}
                        onChangeText={setNoteInput}
                      />
                    </View>
                  </View>
                )}

                <TouchableOpacity style={styles.primaryButton} onPress={handleAddSet}>
                  <Text style={styles.primaryButtonText}>Registar série</Text>
                </TouchableOpacity>
              </View>

              {/* Lista das séries do dia selecionado */}
              <Text style={styles.sectionHeading}>
                Séries de {formatDateLabel(selectedDateKey, todayKey)}
              </Text>
              {dayGroups.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    Ainda não há séries registadas neste dia.
                  </Text>
                </View>
              ) : (
                dayGroups.map((group) => (
                  <View key={group.exercise} style={styles.card}>
                    <TouchableOpacity
                      style={styles.groupHeader}
                      onPress={() => setSelectedExercise(group.exercise)}
                    >
                      <View style={styles.flex}>
                        <Text style={styles.groupTitle}>{group.exercise}</Text>
                        <Text style={styles.groupSub}>
                          {group.items.length}{' '}
                          {group.items.length === 1 ? 'série' : 'séries'} ·{' '}
                          {Math.round(group.volume)} kg
                        </Text>
                      </View>
                      <Ionicons name="add-circle-outline" size={20} color="#22C55E" />
                    </TouchableOpacity>

                    {group.items.map((item, idx) => {
                      const rm = calcEpley1RM(item.weight, item.reps);
                      return (
                        <View key={item.id} style={styles.setRow}>
                          <Text style={styles.setIndex}>#{idx + 1}</Text>
                          <View style={styles.flex}>
                            <Text style={styles.setMain}>
                              {item.weight} kg × {item.reps}
                              {item.rpe != null ? ` · RPE ${item.rpe}` : ''}
                            </Text>
                            <Text style={styles.setMeta}>
                              {rm > 0 ? `1RM ~${rm} kg` : 'Peso corporal'}
                              {item.time ? ` · ${item.time}` : ''}
                              {item.note ? ` · ${item.note}` : ''}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.rowIconBtn}
                            onPress={() => openEditSetModal(item)}
                          >
                            <Ionicons name="create-outline" size={18} color="#94A3B8" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.rowIconBtn}
                            onPress={() => handleDeleteSet(item.id)}
                          >
                            <Ionicons name="trash-outline" size={18} color="#F87171" />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                ))
              )}
            </>
          )}

          {tab === 'rotinas' && (
            <>
              <TouchableOpacity
                style={[styles.primaryButton, styles.mb12]}
                onPress={openCreateRoutine}
              >
                <Text style={styles.primaryButtonText}>+ Nova rotina</Text>
              </TouchableOpacity>

              {routines.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    Ainda não tens rotinas. Cria a primeira (ex.: Push / Pull / Legs ou Full Body).
                  </Text>
                </View>
              ) : (
                routines.map((rt) => (
                  <View key={rt.id} style={styles.card}>
                    <View style={styles.routineHeader}>
                      <View style={styles.flex}>
                        <Text style={styles.groupTitle}>{rt.name}</Text>
                        <Text style={styles.groupSub}>
                          {rt.exercises.length} exercícios · descanso {rt.restSeconds || 90}s
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => openEditRoutine(rt)}
                      >
                        <Ionicons name="create-outline" size={20} color="#CBD5E1" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => handleDeleteRoutine(rt)}
                      >
                        <Ionicons name="trash-outline" size={20} color="#F87171" />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.routinePreview} numberOfLines={3}>
                      {rt.exercises.join(' · ')}
                    </Text>

                    <TouchableOpacity
                      style={[styles.secondaryButton, styles.mt10]}
                      onPress={() => {
                        handleSelectRoutine(rt);
                        setTab('treinar');
                      }}
                    >
                      <Text style={styles.secondaryButtonText}>Treinar esta rotina</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          )}

          {tab === 'historico' && (
            <>
              {historyDays.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    Ainda não tens treinos guardados no histórico.
                  </Text>
                </View>
              ) : (
                historyDays.map((day) => {
                  const expanded = expandedDateKey === day.dateKey;
                  return (
                    <View key={day.dateKey} style={styles.card}>
                      <TouchableOpacity
                        style={styles.historyHeader}
                        onPress={() =>
                          setExpandedDateKey(expanded ? null : day.dateKey)
                        }
                      >
                        <View style={styles.flex}>
                          <Text style={styles.groupTitle}>
                            {formatDateLabel(day.dateKey, todayKey)} ({day.dateKey})
                          </Text>
                          <Text style={styles.groupSub}>
                            {day.items.length} séries · {Math.round(day.volume)} kg
                            {day.routineNames.length > 0
                              ? ` · ${day.routineNames.join(', ')}`
                              : ''}
                          </Text>
                        </View>
                        <Ionicons
                          name={expanded ? 'chevron-up' : 'chevron-down'}
                          size={20}
                          color="#94A3B8"
                        />
                      </TouchableOpacity>

                      {expanded && (
                        <View style={styles.historyBody}>
                          {day.summaryExercises.map((ex) => (
                            <Text key={ex.exercise} style={styles.historyLine}>
                              • <Text style={styles.historyExName}>{ex.exercise}</Text>:{' '}
                              {ex.count} {ex.count === 1 ? 'série' : 'séries'} (melhor:{' '}
                              {ex.best.weight} kg × {ex.best.reps})
                            </Text>
                          ))}
                          <TouchableOpacity
                            style={[styles.secondaryButton, styles.mt10]}
                            onPress={() => {
                              setSelectedDateKey(day.dateKey);
                              setTab('treinar');
                            }}
                          >
                            <Text style={styles.secondaryButtonText}>Abrir este dia</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal: Escolher ou criar exercício */}
      <Modal
        visible={exerciseModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setExerciseModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Escolher exercício</Text>
                <TouchableOpacity onPress={() => setExerciseModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <TextInput
                style={[styles.input, styles.mt10]}
                placeholder="Pesquisar exercício ou músculo..."
                placeholderTextColor="#64748B"
                value={exSearch}
                onChangeText={setExSearch}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.horizontalChips, styles.mt10]}
              >
                {['Todos', ...MUSCLE_GROUPS].map((m) => {
                  const active = exMuscleFilter === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => setExMuscleFilter(m)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.listBox}>
                {filteredCatalog.map((name) => {
                  const active = selectedExercise === name;
                  return (
                    <TouchableOpacity
                      key={name}
                      style={styles.catalogRow}
                      onPress={() => {
                        setSelectedExercise(name);
                        setExerciseModalVisible(false);
                      }}
                    >
                      <View style={styles.flex}>
                        <Text style={[styles.catalogName, active && styles.catalogNameActive]}>
                          {name}
                        </Text>
                        <Text style={styles.catalogSub}>
                          {exerciseMeta[name] || 'Outro'}
                        </Text>
                      </View>
                      {active && (
                        <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.card, styles.mt14]}>
                <Text style={styles.sectionTitle}>Criar novo exercício</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex.: Hip thrust na máquina"
                  placeholderTextColor="#64748B"
                  value={newExName}
                  onChangeText={setNewExName}
                />
                <View style={[styles.chipsWrap, styles.mt10]}>
                  {MUSCLE_GROUPS.map((m) => {
                    const active = newExMuscle === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[styles.miniChip, active && styles.miniChipActive]}
                        onPress={() => setNewExMuscle(m)}
                      >
                        <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity
                  style={[styles.primaryButton, styles.mt10]}
                  onPress={() =>
                    addCustomExercise(newExName, newExMuscle, (createdName) => {
                      setSelectedExercise(createdName);
                      setNewExName('');
                      setExerciseModalVisible(false);
                    })
                  }
                >
                  <Text style={styles.primaryButtonText}>Adicionar e selecionar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal: Editar série */}
      <Modal
        visible={editSetModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditSetModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Editar série</Text>
                <TouchableOpacity onPress={() => setEditSetModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSub}>{editingSet?.exercise}</Text>

              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Peso (kg)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editWeight}
                    onChangeText={setEditWeight}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Repetições</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={editReps}
                    onChangeText={setEditReps}
                  />
                </View>
              </View>

              <View style={styles.inputsRow}>
                <View style={styles.rpeCol}>
                  <Text style={styles.label}>RPE (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={editRpe}
                    onChangeText={setEditRpe}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.label}>Nota (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    value={editNote}
                    onChangeText={setEditNote}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, styles.mt14]}
                onPress={handleSaveEditSet}
              >
                <Text style={styles.primaryButtonText}>Guardar alterações</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal: Criar / Editar Rotina */}
      <Modal
        visible={routineModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setRoutineModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {editingRoutineId ? 'Editar rotina' : 'Nova rotina'}
                </Text>
                <TouchableOpacity onPress={() => setRoutineModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <View style={[styles.inputsRow, styles.mt10]}>
                <View style={styles.flex}>
                  <Text style={styles.label}>Nome da rotina *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: Upper A"
                    placeholderTextColor="#64748B"
                    value={rtName}
                    onChangeText={setRtName}
                  />
                </View>
                <View style={styles.restCol}>
                  <Text style={styles.label}>Descanso (s)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={rtRest}
                    onChangeText={setRtRest}
                  />
                </View>
              </View>

              <Text style={[styles.sectionTitle, styles.mt14]}>
                Exercícios selecionados ({rtExercises.length})
              </Text>
              {rtExercises.length === 0 ? (
                <Text style={styles.emptyText}>Toca nos exercícios abaixo para adicionar.</Text>
              ) : (
                <View style={styles.listBox}>
                  {rtExercises.map((exName, index) => (
                    <View key={exName} style={styles.selectedRtRow}>
                      <Text style={styles.setIndex}>{index + 1}.</Text>
                      <Text style={[styles.catalogName, styles.flex]} numberOfLines={1}>
                        {exName}
                      </Text>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => moveRoutineExercise(index, -1)}
                      >
                        <Ionicons name="arrow-up" size={18} color="#94A3B8" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => moveRoutineExercise(index, 1)}
                      >
                        <Ionicons name="arrow-down" size={18} color="#94A3B8" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => toggleExerciseInRoutine(exName)}
                      >
                        <Ionicons name="close-circle" size={20} color="#F87171" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <Text style={[styles.sectionTitle, styles.mt14]}>Adicionar do catálogo</Text>
              <TextInput
                style={styles.input}
                placeholder="Filtrar exercícios..."
                placeholderTextColor="#64748B"
                value={rtSearch}
                onChangeText={setRtSearch}
              />

              <View style={[styles.chipsWrap, styles.mt10]}>
                {filteredRoutineCatalog.map((exName) => {
                  const chosen = rtExercises.includes(exName);
                  return (
                    <TouchableOpacity
                      key={exName}
                      style={[styles.chip, chosen && styles.chipSelected]}
                      onPress={() => toggleExerciseInRoutine(exName)}
                    >
                      <Text style={[styles.chipText, chosen && styles.chipTextSelected]}>
                        {chosen ? `✓ ${exName}` : `+ ${exName}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.card, styles.mt14]}>
                <Text style={styles.label}>Ou criar exercício novo e adicionar à rotina</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nome do exercício"
                  placeholderTextColor="#64748B"
                  value={rtNewExName}
                  onChangeText={setRtNewExName}
                />
                <View style={[styles.chipsWrap, styles.mt10]}>
                  {MUSCLE_GROUPS.map((m) => {
                    const active = rtNewExMuscle === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[styles.miniChip, active && styles.miniChipActive]}
                        onPress={() => setRtNewExMuscle(m)}
                      >
                        <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity
                  style={[styles.secondaryButton, styles.mt10]}
                  onPress={() =>
                    addCustomExercise(rtNewExName, rtNewExMuscle, (createdName) => {
                      setRtExercises((prev) =>
                        prev.includes(createdName) ? prev : [...prev, createdName]
                      );
                      setRtNewExName('');
                    })
                  }
                >
                  <Text style={styles.secondaryButtonText}>Criar e juntar à rotina</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, styles.mt14]}
                onPress={handleSaveRoutine}
              >
                <Text style={styles.primaryButtonText}>Guardar rotina</Text>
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
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 10,
  },
  dateArrow: { padding: 6 },
  dateCenter: { alignItems: 'center' },
  dateText: { color: '#F8FAFC', fontSize: 16, fontWeight: '700' },
  dateSub: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  todayPill: {
    alignSelf: 'center',
    marginBottom: 10,
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  todayPillText: { color: '#22C55E', fontSize: 12, fontWeight: '600' },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
  },
  cardSpacedTop: { marginTop: 12 },
  timerCardActive: { borderWidth: 1, borderColor: '#22C55E' },
  timerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: { color: '#94A3B8', fontSize: 12 },
  timerDigits: { color: '#F8FAFC', fontSize: 28, fontWeight: '700' },
  timerDigitsActive: { color: '#22C55E' },
  timerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timerIconBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  timerBtnSmallText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  timerMainBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 8,
    width: 38,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerPauseBtn: { backgroundColor: '#38BDF8' },
  timerBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  presetRow: { flexDirection: 'row', gap: 6 },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  miniChipActive: { backgroundColor: '#22C55E', borderColor: '#22C55E' },
  miniChipText: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
  miniChipTextActive: { color: '#0F172A', fontWeight: '700' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  horizontalChips: { gap: 8, paddingTop: 4 },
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
  exChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  exChipActive: { backgroundColor: '#38BDF8', borderColor: '#38BDF8' },
  exChipText: { color: '#CBD5E1', fontSize: 13 },
  exChipTextActive: { color: '#0F172A', fontWeight: '700' },
  exercisePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 10,
  },
  selectedExName: { color: '#F8FAFC', fontSize: 17, fontWeight: '700' },
  exMuscleTag: { color: '#22C55E', fontSize: 12, marginTop: 2 },
  lastInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  lastInfoText: { flex: 1, color: '#94A3B8', fontSize: 12 },
  copyLastLink: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  inputsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  inputGroup: { flex: 1 },
  rpeCol: { width: 92 },
  restCol: { width: 105 },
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
  preview1RM: { color: '#22C55E', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  extraToggle: { marginBottom: 10 },
  extraToggleText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#0F172A', fontWeight: '700', fontSize: 15 },
  secondaryButton: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryButtonText: { color: '#F8FAFC', fontWeight: '600', fontSize: 14 },
  sectionHeading: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 8 },
  emptyText: { color: '#64748B', fontSize: 13, lineHeight: 18 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  groupTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '700' },
  groupSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 8,
  },
  setIndex: { color: '#64748B', fontSize: 13, fontWeight: '700', width: 24 },
  setMain: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  setMeta: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  rowIconBtn: { padding: 6 },
  routineHeader: { flexDirection: 'row', alignItems: 'center' },
  routinePreview: { color: '#CBD5E1', fontSize: 13, lineHeight: 18, marginTop: 6 },
  historyHeader: { flexDirection: 'row', alignItems: 'center' },
  historyBody: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  historyLine: { color: '#CBD5E1', fontSize: 13, marginBottom: 4 },
  historyExName: { color: '#F8FAFC', fontWeight: '600' },
  modalSafe: { flex: 1, backgroundColor: '#0F172A' },
  modalContent: { padding: 18, paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { color: '#F8FAFC', fontSize: 22, fontWeight: '700' },
  modalSub: { color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 14 },
  listBox: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  catalogName: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  catalogNameActive: { color: '#22C55E' },
  catalogSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  selectedRtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 6,
  },
  mt10: { marginTop: 10 },
  mt14: { marginTop: 14 },
  mb12: { marginBottom: 12 },
});
