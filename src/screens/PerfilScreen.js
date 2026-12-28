import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';

const PROFILE_STORAGE_KEY = '@ginasio_perfil_v1';

const COUNTRIES = [
  { code: 'pt', label: 'Portugal' },
  { code: 'br', label: 'Brasil' },
  { code: 'es', label: 'Espanha' },
  { code: 'gb', label: 'Reino Unido' },
  { code: 'fr', label: 'França' },
  { code: 'world', label: 'Outro' },
];

const COUNTRY_SUPERMARKETS = {
  pt: ['Lidl', 'Continente', 'Pingo Doce', 'Mercadona', 'Aldi', 'Auchan', 'Intermarché', 'Minipreço'],
  br: ['Carrefour', 'Pão de Açúcar', 'Assaí', 'Atacadão', 'Extra'],
  es: ['Mercadona', 'Lidl', 'Carrefour', 'Dia', 'Aldi', 'Alcampo'],
  gb: ['Tesco', "Sainsbury's", 'Lidl', 'Aldi', 'Asda', 'Morrisons'],
  fr: ['Carrefour', 'E.Leclerc', 'Lidl', 'Auchan', 'Intermarché', 'Aldi'],
  world: ['Lidl', 'Aldi', 'Carrefour'],
};

const DEFAULT_PROFILE = {
  name: '',
  country: 'pt',
  supermarkets: ['Lidl'],
  weeklyBudget: 40,
  calories: 2200,
  protein: 150,
  carbs: 220,
  fat: 70,
};

const parseNumber = (raw) => {
  const normalized = String(raw).trim().replace(',', '.');
  if (!normalized) return NaN;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
};

export default function PerfilScreen() {
  const [name, setName] = useState(DEFAULT_PROFILE.name);
  const [country, setCountry] = useState(DEFAULT_PROFILE.country);
  const [supermarkets, setSupermarkets] = useState(DEFAULT_PROFILE.supermarkets);
  const [customStore, setCustomStore] = useState('');
  const [weeklyBudget, setWeeklyBudget] = useState(String(DEFAULT_PROFILE.weeklyBudget));
  const [calories, setCalories] = useState(String(DEFAULT_PROFILE.calories));
  const [protein, setProtein] = useState(String(DEFAULT_PROFILE.protein));
  const [carbs, setCarbs] = useState(String(DEFAULT_PROFILE.carbs));
  const [fat, setFat] = useState(String(DEFAULT_PROFILE.fat));
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const raw = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
        if (!active) return;

        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (typeof parsed.name === 'string') setName(parsed.name);
            if (
              typeof parsed.country === 'string' &&
              COUNTRIES.some((c) => c.code === parsed.country)
            ) {
              setCountry(parsed.country);
            }
            if (Array.isArray(parsed.supermarkets)) {
              setSupermarkets(
                parsed.supermarkets.filter((s) => typeof s === 'string' && s.trim())
              );
            } else if (typeof parsed.supermarket === 'string' && parsed.supermarket.trim()) {
              setSupermarkets([parsed.supermarket.trim()]);
            }
            if (parsed.weeklyBudget === null) {
              setWeeklyBudget('');
            } else if (typeof parsed.weeklyBudget === 'number') {
              setWeeklyBudget(String(parsed.weeklyBudget));
            }
            if (typeof parsed.calories === 'number') setCalories(String(parsed.calories));
            if (typeof parsed.protein === 'number') setProtein(String(parsed.protein));
            if (typeof parsed.carbs === 'number') setCarbs(String(parsed.carbs));
            if (typeof parsed.fat === 'number') setFat(String(parsed.fat));
          }
        }
      } catch (e) {
        Alert.alert('Erro', 'Não foi possível carregar o perfil guardado.');
      } finally {
        if (active) setLoaded(true);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const availableStores = Array.from(
    new Set([...(COUNTRY_SUPERMARKETS[country] || COUNTRY_SUPERMARKETS.world), ...supermarkets])
  );

  const toggleStore = (store) => {
    setSupermarkets((prev) =>
      prev.includes(store) ? prev.filter((s) => s !== store) : [...prev, store]
    );
  };

  const handleAddCustomStore = () => {
    const clean = customStore.trim();
    if (!clean) return;
    if (!supermarkets.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSupermarkets((prev) => [...prev, clean]);
    }
    setCustomStore('');
  };

  const handleCalcCalories = () => {
    const p = parseNumber(protein);
    const c = parseNumber(carbs);
    const f = parseNumber(fat);

    if (
      !Number.isFinite(p) || p < 0 ||
      !Number.isFinite(c) || c < 0 ||
      !Number.isFinite(f) || f < 0
    ) {
      Alert.alert(
        'Macros inválidos',
        'Preenche Proteína, Hidratos e Gordura com números iguais ou maiores que zero.'
      );
      return;
    }

    const total = Math.round(p * 4 + c * 4 + f * 9);
    if (total <= 0) {
      Alert.alert('Atenção', 'O total de calorias calculado tem de ser maior que zero.');
      return;
    }
    setCalories(String(total));
  };

  const handleSave = async () => {
    const cal = parseNumber(calories);
    const p = parseNumber(protein);
    const c = parseNumber(carbs);
    const f = parseNumber(fat);

    if (!Number.isFinite(cal) || cal <= 0) {
      Alert.alert('Valor inválido', 'As calorias diárias têm de ser maiores que zero.');
      return;
    }

    if (
      !Number.isFinite(p) || p < 0 ||
      !Number.isFinite(c) || c < 0 ||
      !Number.isFinite(f) || f < 0
    ) {
      Alert.alert('Valores inválidos', 'Os macros não podem ser negativos.');
      return;
    }

    let parsedBudget = null;
    if (weeklyBudget.trim() !== '') {
      const b = parseNumber(weeklyBudget);
      if (!Number.isFinite(b) || b <= 0) {
        Alert.alert(
          'Orçamento inválido',
          'Indica um orçamento semanal maior que zero ou deixa em branco.'
        );
        return;
      }
      parsedBudget = Math.round(b * 100) / 100;
    }

    const payload = {
      name: name.trim(),
      country,
      supermarkets,
      supermarket: supermarkets[0] || '',
      weeklyBudget: parsedBudget,
      calories: Math.round(cal),
      protein: Math.round(p * 10) / 10,
      carbs: Math.round(c * 10) / 10,
      fat: Math.round(f * 10) / 10,
    };

    try {
      setSaving(true);
      await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(payload));
      Alert.alert('Perfil guardado', 'País, supermercados e metas atualizados.');
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar o perfil no telemóvel.');
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.centered}>
          <Text style={styles.loadingText}>A carregar perfil...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Perfil</Text>
          <Text style={styles.subtitle}>País, supermercados e metas diárias</Text>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Identificação e país</Text>
            <Text style={styles.label}>O teu nome (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Gonçalo"
              placeholderTextColor="#64748B"
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, styles.labelSpaced]}>País dos produtos</Text>
            <View style={styles.chipsWrap}>
              {COUNTRIES.map((item) => {
                const active = country === item.code;
                return (
                  <TouchableOpacity
                    key={item.code}
                    style={[styles.chip, active && styles.chipSelected]}
                    onPress={() => setCountry(item.code)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Os teus supermercados</Text>
            <Text style={styles.hintTop}>
              Podes escolher 1 ou mais lojas onde costumas fazer compras.
            </Text>
            <View style={styles.chipsWrap}>
              {availableStores.map((store) => {
                const active = supermarkets.includes(store);
                return (
                  <TouchableOpacity
                    key={store}
                    style={[styles.chip, active && styles.chipSelected]}
                    onPress={() => toggleStore(store)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                      {store}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.addRow}>
              <TextInput
                style={styles.smallInput}
                placeholder="Outro supermercado..."
                placeholderTextColor="#64748B"
                value={customStore}
                onChangeText={setCustomStore}
              />
              <TouchableOpacity style={styles.smallButton} onPress={handleAddCustomStore}>
                <Text style={styles.smallButtonText}>Adicionar</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, styles.labelSpaced]}>
              Orçamento semanal (€, opcional)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 40"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={weeklyBudget}
              onChangeText={setWeeklyBudget}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Metas diárias</Text>
            <View style={styles.inputsRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Calorias (kcal)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={calories}
                  onChangeText={setCalories}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Proteína (g)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={protein}
                  onChangeText={setProtein}
                />
              </View>
            </View>

            <View style={styles.inputsRow}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Hidratos (g)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={carbs}
                  onChangeText={setCarbs}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Gordura (g)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={fat}
                  onChangeText={setFat}
                />
              </View>
            </View>

            <TouchableOpacity style={styles.secondaryButton} onPress={handleCalcCalories}>
              <Text style={styles.secondaryButtonText}>Calcular kcal pelos macros</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.primaryButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.primaryButtonText}>
              {saving ? 'A guardar...' : 'Guardar perfil'}
            </Text>
          </TouchableOpacity>

          <View style={styles.cardSpaced}>
            <Text style={styles.sectionTitle}>Saúde (Apple Health)</Text>
            <Text style={styles.infoText}>
              Ligamos esta opção mais tarde, quando passarmos para EAS Build e TestFlight.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#94A3B8', fontSize: 15 },
  content: { padding: 16, paddingBottom: 36 },
  title: { color: '#F8FAFC', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 16 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  cardSpaced: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginTop: 14,
  },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 10 },
  label: { color: '#CBD5E1', fontSize: 12, marginBottom: 6 },
  labelSpaced: { marginTop: 12 },
  hintTop: { color: '#94A3B8', fontSize: 12, marginBottom: 10 },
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
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  addRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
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
  smallButtonText: { color: '#F8FAFC', fontWeight: '600', fontSize: 13 },
  inputsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  inputGroup: { flex: 1 },
  secondaryButton: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryButtonText: { color: '#CBD5E1', fontWeight: '600', fontSize: 14 },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: '#0F172A', fontWeight: '700', fontSize: 16 },
  infoText: { color: '#94A3B8', fontSize: 13, lineHeight: 19 },
});
