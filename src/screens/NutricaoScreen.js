import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';

const PROFILE_STORAGE_KEY = '@ginasio_perfil_v1';
const CUSTOM_FOODS_KEY = '@ginasio_alimentos_custom_v1';
const DIARY_STORAGE_KEY = '@ginasio_nutricao_diario_v1';

const MEALS = ['Pequeno-almoço', 'Almoço', 'Jantar', 'Snacks'];

const COUNTRY_LABELS = {
  pt: 'Portugal',
  br: 'Brasil',
  es: 'Espanha',
  gb: 'Reino Unido',
  fr: 'França',
  world: 'Mundial',
};

const COUNTRY_OFF_SUBDOMAIN = {
  pt: 'pt',
  br: 'br',
  es: 'es',
  gb: 'uk',
  fr: 'fr',
  world: 'world',
};

const COUNTRY_SUPERMARKETS = {
  pt: ['Lidl', 'Continente', 'Pingo Doce', 'Mercadona', 'Aldi', 'Auchan', 'Intermarché', 'Minipreço'],
  br: ['Carrefour', 'Pão de Açúcar', 'Assaí', 'Atacadão', 'Extra'],
  es: ['Mercadona', 'Lidl', 'Carrefour', 'Dia', 'Aldi', 'Alcampo'],
  gb: ['Tesco', "Sainsbury's", 'Lidl', 'Aldi', 'Asda', 'Morrisons'],
  fr: ['Carrefour', 'E.Leclerc', 'Lidl', 'Auchan', 'Intermarché', 'Aldi'],
  world: ['Lidl', 'Aldi', 'Carrefour'],
};

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const makeId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const parseNum = (val) => {
  const clean = String(val ?? '').trim().replace(',', '.');
  if (!clean) return NaN;
  const num = Number(clean);
  return Number.isFinite(num) ? num : NaN;
};

const numOrZero = (val) => {
  const n = parseNum(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const round1 = (val) => Math.round(val * 10) / 10;

const mapOffProduct = (p, fallbackBarcode = '') => {
  const nut = p?.nutriments || {};
  let kcal = parseNum(nut['energy-kcal_100g']);
  if (!Number.isFinite(kcal) || kcal <= 0) {
    const kj = parseNum(nut.energy_100g);
    kcal = Number.isFinite(kj) && kj > 0 ? Math.round(kj / 4.184) : 0;
  }

  const barcode = String(p?.code || fallbackBarcode || '').trim();
  const name = (
    p?.product_name_pt ||
    p?.product_name ||
    p?.generic_name_pt ||
    p?.generic_name ||
    ''
  ).trim();

  if (!name) return null;

  return {
    id: barcode ? `off-${barcode}` : makeId('off'),
    barcode,
    name,
    brand: String(p?.brands || '').split(',')[0].trim(),
    kcal_100g: Math.round(kcal),
    protein_100g: round1(numOrZero(nut.proteins_100g)),
    carbs_100g: round1(numOrZero(nut.carbohydrates_100g)),
    fat_100g: round1(numOrZero(nut.fat_100g)),
    storesHint: String(p?.stores || ''),
    supermarkets: [],
    prices: {},
    source: 'off',
  };
};

export default function NutricaoScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);

  const [profile, setProfile] = useState(null);
  const [customFoods, setCustomFoods] = useState([]);
  const [diary, setDiary] = useState([]);

  const [selectedMeal, setSelectedMeal] = useState(MEALS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchNote, setSearchNote] = useState('');

  const [scannerVisible, setScannerVisible] = useState(false);
  const [lookingUpBarcode, setLookingUpBarcode] = useState(false);

  // Modal de registo do produto encontrado
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [pickedStore, setPickedStore] = useState('');
  const [priceInput, setPriceInput] = useState('');

  // Modal "Adicionar pelo rótulo"
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualNotice, setManualNotice] = useState('');
  const [mBarcode, setMBarcode] = useState('');
  const [mName, setMName] = useState('');
  const [mBrand, setMBrand] = useState('');
  const [mKcal, setMKcal] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');
  const [mStore, setMStore] = useState('');
  const [mPrice, setMPrice] = useState('');
  const [mGrams, setMGrams] = useState('100');

  const todayKey = getLocalDateKey();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        AsyncStorage.getItem(PROFILE_STORAGE_KEY),
        AsyncStorage.getItem(CUSTOM_FOODS_KEY),
        AsyncStorage.getItem(DIARY_STORAGE_KEY),
      ])
        .then(([rawProfile, rawFoods, rawDiary]) => {
          if (!active) return;
          if (rawProfile) {
            try {
              setProfile(JSON.parse(rawProfile));
            } catch (e) {}
          }
          if (rawFoods) {
            try {
              const parsed = JSON.parse(rawFoods);
              if (Array.isArray(parsed)) setCustomFoods(parsed);
            } catch (e) {}
          }
          if (rawDiary) {
            try {
              const parsed = JSON.parse(rawDiary);
              if (Array.isArray(parsed)) setDiary(parsed);
            } catch (e) {}
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [])
  );

  const countryCode = profile?.country || 'pt';
  const favoriteStores = useMemo(() => {
    if (Array.isArray(profile?.supermarkets)) return profile.supermarkets;
    if (typeof profile?.supermarket === 'string' && profile.supermarket) {
      return [profile.supermarket];
    }
    return [];
  }, [profile]);

  const allStoreOptions = useMemo(() => {
    const base = COUNTRY_SUPERMARKETS[countryCode] || COUNTRY_SUPERMARKETS.world;
    return Array.from(new Set([...favoriteStores, ...base]));
  }, [favoriteStores, countryCode]);

  const todayEntries = useMemo(
    () => diary.filter((entry) => entry.dateKey === todayKey),
    [diary, todayKey]
  );

  const totals = useMemo(
    () =>
      todayEntries.reduce(
        (acc, e) => ({
          kcal: acc.kcal + (Number(e.kcal) || 0),
          protein: acc.protein + (Number(e.protein) || 0),
          carbs: acc.carbs + (Number(e.carbs) || 0),
          fat: acc.fat + (Number(e.fat) || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [todayEntries]
  );

  const kcalGoal = profile?.calories || 2200;
  const proteinGoal = profile?.protein || 150;
  const kcalPct = Math.min(100, Math.round((totals.kcal / kcalGoal) * 100));
  const proteinPct = Math.min(100, Math.round((totals.protein / proteinGoal) * 100));

  const saveCustomFoodsList = async (foodObj) => {
    const idx = customFoods.findIndex((item) =>
      foodObj.barcode && item.barcode
        ? item.barcode === foodObj.barcode
        : item.id === foodObj.id
    );

    let next;
    if (idx >= 0) {
      const existing = customFoods[idx];
      const mergedStores = Array.from(
        new Set([
          ...(Array.isArray(existing.supermarkets) ? existing.supermarkets : []),
          ...(Array.isArray(foodObj.supermarkets) ? foodObj.supermarkets : []),
        ])
      );
      const mergedPrices = {
        ...(existing.prices && typeof existing.prices === 'object' ? existing.prices : {}),
        ...(foodObj.prices && typeof foodObj.prices === 'object' ? foodObj.prices : {}),
      };
      next = [...customFoods];
      next[idx] = {
        ...existing,
        ...foodObj,
        id: existing.id,
        supermarkets: mergedStores,
        prices: mergedPrices,
        updatedAt: getLocalDateKey(),
      };
    } else {
      next = [{ ...foodObj, updatedAt: getLocalDateKey() }, ...customFoods];
    }

    setCustomFoods(next);
    await AsyncStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(next));
    return idx >= 0 ? next[idx] : next[0];
  };

  const addDiaryEntry = async (food, grams, supermarket, mealName) => {
    const factor = grams / 100;
    const now = new Date();
    const entry = {
      id: makeId('log'),
      dateKey: getLocalDateKey(now),
      meal: mealName,
      foodId: food.id,
      barcode: food.barcode || '',
      name: food.name,
      brand: food.brand || '',
      grams: round1(grams),
      kcal: Math.round(food.kcal_100g * factor),
      protein: round1(food.protein_100g * factor),
      carbs: round1(food.carbs_100g * factor),
      fat: round1(food.fat_100g * factor),
      supermarket: supermarket || '',
      source: food.source || 'user',
      time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextDiary = [entry, ...diary];
    setDiary(nextDiary);
    await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(nextDiary));
  };

  const openProductModal = (product) => {
    setActiveProduct(product);
    setGramsInput('100');
    const savedStores = Array.isArray(product.supermarkets) ? product.supermarkets : [];
    const preferred =
      savedStores.find((s) => favoriteStores.includes(s)) || savedStores[0] || '';
    setPickedStore(preferred);
    const existingPrice =
      preferred && product.prices && product.prices[preferred] != null
        ? String(product.prices[preferred])
        : '';
    setPriceInput(existingPrice);
    setProductModalVisible(true);
  };

  const openManualModal = (prefillBarcode = '', notice = '') => {
    setManualNotice(notice);
    setMBarcode(prefillBarcode);
    setMName('');
    setMBrand('');
    setMKcal('');
    setMProtein('');
    setMCarbs('');
    setMFat('');
    setMStore(favoriteStores[0] || '');
    setMPrice('');
    setMGrams('100');
    setManualModalVisible(true);
  };

  const handleSelectStoreInModal = (store) => {
    if (pickedStore === store) {
      setPickedStore('');
      setPriceInput('');
      return;
    }
    setPickedStore(store);
    const existingPrice =
      activeProduct?.prices && activeProduct.prices[store] != null
        ? String(activeProduct.prices[store])
        : '';
    setPriceInput(existingPrice);
  };

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchNote('');
      return;
    }

    const qLower = q.toLowerCase();
    const localMatches = customFoods
      .filter(
        (f) =>
          f.name.toLowerCase().includes(qLower) ||
          (f.brand && f.brand.toLowerCase().includes(qLower)) ||
          (f.barcode && f.barcode === q)
      )
      .sort((a, b) => {
        const aFav = (a.supermarkets || []).some((s) => favoriteStores.includes(s)) ? 1 : 0;
        const bFav = (b.supermarkets || []).some((s) => favoriteStores.includes(s)) ? 1 : 0;
        return bFav - aFav;
      });

    setSearching(true);
    setSearchNote('');

    try {
      const sub = COUNTRY_OFF_SUBDOMAIN[countryCode] || 'world';
      const fetchOff = async (subdomain) => {
        const url =
          `https://${subdomain}.openfoodfacts.org/cgi/search.pl` +
          `?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'KhepriAthleticsApp/1.0' },
        });
        if (!res.ok) throw new Error('Falha na pesquisa');
        const data = await res.json();
        return Array.isArray(data.products) ? data.products : [];
      };

      let rawProducts = await fetchOff(sub);
      let usedWorldFallback = false;

      if (rawProducts.length === 0 && sub !== 'world') {
        rawProducts = await fetchOff('world');
        usedWorldFallback = rawProducts.length > 0;
      }

      const localBarcodes = new Set(
        localMatches.map((m) => m.barcode).filter(Boolean)
      );

      const offMatches = rawProducts
        .map((p) => mapOffProduct(p))
        .filter((p) => p && (!p.barcode || !localBarcodes.has(p.barcode)))
        .sort((a, b) => {
          const hintA = (a.storesHint || '').toLowerCase();
          const hintB = (b.storesHint || '').toLowerCase();
          const aFav = favoriteStores.some((s) => hintA.includes(s.toLowerCase())) ? 1 : 0;
          const bFav = favoriteStores.some((s) => hintB.includes(s.toLowerCase())) ? 1 : 0;
          return bFav - aFav;
        });

      const combined = [...localMatches, ...offMatches];
      setSearchResults(combined);

      if (combined.length === 0) {
        setSearchNote('Sem resultados. Podes adicionar o produto pelo rótulo.');
      } else if (usedWorldFallback) {
        setSearchNote('Sem resultados só neste país — a mostrar base mundial.');
      }
    } catch (e) {
      setSearchResults(localMatches);
      setSearchNote(
        localMatches.length > 0
          ? 'Sem ligação à Open Food Facts — a mostrar só os teus produtos guardados.'
          : 'Sem ligação à internet. Podes adicionar o produto pelo rótulo.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          'Permissão necessária',
          'Ativa o acesso à câmara nas definições do iPhone para ler códigos de barras.'
        );
        return;
      }
    }
    scannedRef.current = false;
    setScannerVisible(true);
  };

  const handleBarcodeScanned = async ({ data }) => {
    if (scannedRef.current) return;
    const code = String(data || '').trim();
    if (!code) return;

    scannedRef.current = true;
    setScannerVisible(false);

    // 1. Procurar primeiro nos produtos guardados no telemóvel
    const localHit = customFoods.find((f) => f.barcode === code);
    if (localHit) {
      setTimeout(() => openProductModal(localHit), 250);
      return;
    }

    // 2. Procurar na Open Food Facts pelo código EAN
    setLookingUpBarcode(true);
    try {
      const url = `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(code)}.json`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'KhepriAthleticsApp/1.0' },
      });
      if (!res.ok) throw new Error('HTTP');
      const json = await res.json();

      if (json.status === 1 && json.product) {
        const mapped = mapOffProduct(json.product, code);
        if (mapped) {
          setTimeout(() => openProductModal(mapped), 200);
          return;
        }
      }

      setTimeout(
        () =>
          openManualModal(
            code,
            'Produto não encontrado. Preenche pelo rótulo — da próxima vez já o reconhece!'
          ),
        200
      );
    } catch (e) {
      Alert.alert(
        'Não foi possível consultar',
        `Código lido: ${code}. Verifica a internet ou adiciona pelo rótulo.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Adicionar pelo rótulo',
            onPress: () => openManualModal(code, 'Adição manual a partir do código lido.'),
          },
        ]
      );
    } finally {
      setLookingUpBarcode(false);
    }
  };

  const handleLogActiveProduct = async () => {
    if (!activeProduct) return;
    const grams = parseNum(gramsInput);
    if (!Number.isFinite(grams) || grams <= 0) {
      Alert.alert('Quantidade inválida', 'Indica uma quantidade em gramas maior que zero.');
      return;
    }

    let foodToLog = activeProduct;

    if (pickedStore) {
      const prices = { ...(activeProduct.prices || {}) };
      const parsedPrice = parseNum(priceInput);
      if (priceInput.trim() !== '') {
        if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
          Alert.alert('Preço inválido', 'Indica um preço maior que zero ou deixa em branco.');
          return;
        }
        prices[pickedStore] = Math.round(parsedPrice * 100) / 100;
      }

      const updatedStores = Array.from(
        new Set([...(activeProduct.supermarkets || []), pickedStore])
      );

      foodToLog = {
        ...activeProduct,
        supermarkets: updatedStores,
        prices,
        country: activeProduct.country || countryCode,
      };

      try {
        await saveCustomFoodsList(foodToLog);
      } catch (e) {
        Alert.alert('Aviso', 'Não foi possível guardar a loja deste produto.');
      }
    }

    try {
      await addDiaryEntry(foodToLog, grams, pickedStore, selectedMeal);
      setProductModalVisible(false);
      setActiveProduct(null);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível registar a refeição.');
    }
  };

  const handleSaveManual = async (alsoLogToday) => {
    const cleanName = mName.trim();
    const kcal = parseNum(mKcal);
    const prot = parseNum(mProtein);
    const carbs = parseNum(mCarbs);
    const fat = parseNum(mFat);

    if (!cleanName) {
      Alert.alert('Nome em falta', 'Escreve o nome do produto.');
      return;
    }
    if (
      !Number.isFinite(kcal) || kcal < 0 ||
      !Number.isFinite(prot) || prot < 0 ||
      !Number.isFinite(carbs) || carbs < 0 ||
      !Number.isFinite(fat) || fat < 0
    ) {
      Alert.alert('Valores inválidos', 'Preenche kcal, proteína, hidratos e gordura por 100g.');
      return;
    }

    const prices = {};
    if (mStore && mPrice.trim() !== '') {
      const p = parseNum(mPrice);
      if (!Number.isFinite(p) || p <= 0) {
        Alert.alert('Preço inválido', 'Indica um preço válido ou deixa em branco.');
        return;
      }
      prices[mStore] = Math.round(p * 100) / 100;
    }

    let grams = 100;
    if (alsoLogToday) {
      grams = parseNum(mGrams);
      if (!Number.isFinite(grams) || grams <= 0) {
        Alert.alert('Quantidade inválida', 'Indica os gramas consumidos.');
        return;
      }
    }

    const cleanBarcode = mBarcode.trim();
    const newFood = {
      id: cleanBarcode ? `user-${cleanBarcode}` : makeId('user'),
      barcode: cleanBarcode,
      name: cleanName,
      brand: mBrand.trim(),
      kcal_100g: Math.round(kcal),
      protein_100g: round1(prot),
      carbs_100g: round1(carbs),
      fat_100g: round1(fat),
      country: countryCode,
      supermarkets: mStore ? [mStore] : [],
      prices,
      source: 'user',
    };

    try {
      const saved = await saveCustomFoodsList(newFood);
      if (alsoLogToday) {
        await addDiaryEntry(saved, grams, mStore, selectedMeal);
      }
      setManualModalVisible(false);
      Alert.alert(
        alsoLogToday ? 'Guardado e registado' : 'Produto guardado',
        alsoLogToday
          ? 'Adicionado à refeição de hoje e aos teus produtos.'
          : 'Da próxima vez já aparece na pesquisa e no código de barras.'
      );
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar o produto.');
    }
  };

  const handleDeleteEntry = (id) => {
    Alert.alert('Remover alimento?', 'Esta ação não pode ser anulada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          const next = diary.filter((e) => e.id !== id);
          setDiary(next);
          await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        },
      },
    ]);
  };

  const previewFactor = Math.max(0, numOrZero(gramsInput)) / 100;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Nutrição</Text>
        <Text style={styles.subtitle}>
          {COUNTRY_LABELS[countryCode] || countryCode}
          {favoriteStores.length > 0 ? ` · ${favoriteStores.join(', ')}` : ''}
        </Text>

        {/* Resumo diário */}
        <View style={styles.card}>
          <View style={styles.summaryRow}>
            <View style={styles.flex}>
              <Text style={styles.summaryLabel}>Calorias</Text>
              <Text style={styles.summaryValue}>
                {Math.round(totals.kcal)} / {kcalGoal} kcal
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${kcalPct}%` }]} />
              </View>
            </View>
            <View style={styles.flex}>
              <Text style={styles.summaryLabel}>Proteína</Text>
              <Text style={styles.summaryValue}>
                {round1(totals.protein)} / {proteinGoal} g
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillAlt, { width: `${proteinPct}%` }]} />
              </View>
            </View>
          </View>
          <Text style={styles.macroMeta}>
            Hidratos: {round1(totals.carbs)} g · Gordura: {round1(totals.fat)} g
          </Text>
        </View>

        {/* Seletor de refeição */}
        <View style={styles.chipsWrap}>
          {MEALS.map((meal) => {
            const active = selectedMeal === meal;
            return (
              <TouchableOpacity
                key={meal}
                style={[styles.chip, active && styles.chipSelected]}
                onPress={() => setSelectedMeal(meal)}
              >
                <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                  {meal}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Pesquisa e código de barras */}
        <View style={[styles.card, styles.cardSpacedTop]}>
          <Text style={styles.sectionTitle}>Adicionar a {selectedMeal}</Text>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Pesquisar alimento ou código..."
              placeholderTextColor="#64748B"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
              <Ionicons name="search-outline" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleOpenScanner}>
              <Ionicons name="barcode-outline" size={18} color="#22C55E" />
              <Text style={styles.actionBtnText}>Ler código</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openManualModal('', '')}
            >
              <Ionicons name="add-circle-outline" size={18} color="#22C55E" />
              <Text style={styles.actionBtnText}>Pelo rótulo</Text>
            </TouchableOpacity>
          </View>

          {(searching || lookingUpBarcode) && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#22C55E" />
              <Text style={styles.loadingText}>
                {lookingUpBarcode ? 'A procurar código de barras...' : 'A pesquisar...'}
              </Text>
            </View>
          )}

          {searchNote !== '' && <Text style={styles.hint}>{searchNote}</Text>}

          {searchResults.length > 0 && (
            <View style={styles.resultsBox}>
              {searchResults.map((item) => {
                const stores = Array.isArray(item.supermarkets) ? item.supermarkets : [];
                const storeBadges = stores
                  .map((s) =>
                    item.prices && item.prices[s] != null
                      ? `${s} (${item.prices[s]} €)`
                      : s
                  )
                  .join(' · ');

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.resultRow}
                    onPress={() => openProductModal(item)}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.resultName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.resultMeta}>
                        {item.kcal_100g} kcal · P {item.protein_100g}g · H {item.carbs_100g}g · G {item.fat_100g}g (100g)
                      </Text>
                      {(item.brand || storeBadges || item.storesHint) ? (
                        <Text style={styles.resultSub} numberOfLines={1}>
                          {[
                            item.source === 'user' ? 'Guardado' : 'Open Food Facts',
                            item.brand,
                            storeBadges || item.storesHint,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      ) : (
                        <Text style={styles.resultSub}>
                          {item.source === 'user' ? 'Guardado' : 'Open Food Facts'}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="add" size={22} color="#22C55E" />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Diário de hoje por refeição */}
        <Text style={styles.diaryHeading}>Registo de hoje ({todayKey})</Text>
        {MEALS.map((meal) => {
          const items = todayEntries.filter((e) => e.meal === meal);
          const mealKcal = items.reduce((s, e) => s + (Number(e.kcal) || 0), 0);
          return (
            <View key={meal} style={styles.card}>
              <View style={styles.mealHeader}>
                <Text style={styles.sectionTitleNoMargin}>{meal}</Text>
                <Text style={styles.mealKcal}>{Math.round(mealKcal)} kcal</Text>
              </View>
              {items.length === 0 ? (
                <Text style={styles.emptyText}>Sem alimentos registados.</Text>
              ) : (
                items.map((item) => (
                  <View key={item.id} style={styles.entryRow}>
                    <View style={styles.flex}>
                      <Text style={styles.resultName}>{item.name}</Text>
                      <Text style={styles.resultMeta}>
                        {item.grams} g · {item.kcal} kcal · P {item.protein}g
                        {item.supermarket ? ` · ${item.supermarket}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteEntry(item.id)}
                    >
                      <Ionicons name="trash-outline" size={18} color="#F87171" />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Modal: Câmara para ler código de barras */}
      <Modal
        visible={scannerVisible}
        animationType="slide"
        onRequestClose={() => setScannerVisible(false)}
      >
        <View style={styles.cameraContainer}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'],
            }}
            onBarcodeScanned={handleBarcodeScanned}
          />
          <View style={[styles.cameraOverlay, { paddingTop: Math.max(insets.top, 20) }]}>
            <TouchableOpacity
              style={styles.closeCameraBtn}
              onPress={() => setScannerVisible(false)}
            >
              <Ionicons name="close" size={26} color="#F8FAFC" />
            </TouchableOpacity>
            <View style={styles.scanFrame} />
            <Text style={styles.scanHint}>Aponta para o código de barras do produto</Text>
          </View>
        </View>
      </Modal>

      {/* Modal: Registar produto + Escolher supermercado */}
      <Modal
        visible={productModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setProductModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} numberOfLines={2}>
                  {activeProduct?.name}
                </Text>
                <TouchableOpacity onPress={() => setProductModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {activeProduct && (
                <>
                  <Text style={styles.modalSub}>
                    {activeProduct.brand ? `${activeProduct.brand} · ` : ''}
                    {activeProduct.source === 'user' ? 'Guardado no telemóvel' : 'Open Food Facts'}
                    {activeProduct.barcode ? ` · ${activeProduct.barcode}` : ''}
                  </Text>

                  <View style={styles.previewBox}>
                    <Text style={styles.previewTitle}>
                      Para {numOrZero(gramsInput)} g em {selectedMeal}:
                    </Text>
                    <Text style={styles.previewValues}>
                      {Math.round(activeProduct.kcal_100g * previewFactor)} kcal · P{' '}
                      {round1(activeProduct.protein_100g * previewFactor)}g · H{' '}
                      {round1(activeProduct.carbs_100g * previewFactor)}g · G{' '}
                      {round1(activeProduct.fat_100g * previewFactor)}g
                    </Text>
                  </View>

                  <Text style={styles.label}>Quantidade (g)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={gramsInput}
                    onChangeText={setGramsInput}
                  />

                  <Text style={[styles.label, styles.labelSpaced]}>
                    Escolher supermercado (opcional — guarda para a próxima vez)
                  </Text>
                  <View style={styles.chipsWrap}>
                    {allStoreOptions.map((store) => {
                      const active = pickedStore === store;
                      return (
                        <TouchableOpacity
                          key={store}
                          style={[styles.chip, active && styles.chipSelected]}
                          onPress={() => handleSelectStoreInModal(store)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                            {store}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {pickedStore !== '' && (
                    <>
                      <Text style={[styles.label, styles.labelSpaced]}>
                        Preço em {pickedStore} (€, opcional)
                      </Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Ex.: 1,29"
                        placeholderTextColor="#64748B"
                        keyboardType="decimal-pad"
                        value={priceInput}
                        onChangeText={setPriceInput}
                      />
                    </>
                  )}

                  <TouchableOpacity
                    style={[styles.primaryButton, styles.modalActionSpaced]}
                    onPress={handleLogActiveProduct}
                  >
                    <Text style={styles.primaryButtonText}>
                      Registar em {selectedMeal}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal: Adicionar pelo rótulo */}
      <Modal
        visible={manualModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setManualModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Adicionar pelo rótulo</Text>
                <TouchableOpacity onPress={() => setManualModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {manualNotice !== '' && (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>{manualNotice}</Text>
                </View>
              )}

              <Text style={styles.label}>Nome do produto *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex.: Iogurte Skyr Natural"
                placeholderTextColor="#64748B"
                value={mName}
                onChangeText={setMName}
              />

              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, styles.labelSpaced]}>Marca</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: Milbona"
                    placeholderTextColor="#64748B"
                    value={mBrand}
                    onChangeText={setMBrand}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, styles.labelSpaced]}>Código de barras</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Opcional"
                    placeholderTextColor="#64748B"
                    keyboardType="number-pad"
                    value={mBarcode}
                    onChangeText={setMBarcode}
                  />
                </View>
              </View>

              <Text style={[styles.sectionTitle, styles.labelSpaced]}>
                Valores nutricionais por 100 g
              </Text>
              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Calorias (kcal) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={mKcal}
                    onChangeText={setMKcal}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Proteína (g) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={mProtein}
                    onChangeText={setMProtein}
                  />
                </View>
              </View>

              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Hidratos (g) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={mCarbs}
                    onChangeText={setMCarbs}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Gordura (g) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={mFat}
                    onChangeText={setMFat}
                  />
                </View>
              </View>

              <Text style={[styles.label, styles.labelSpaced]}>
                Escolher supermercado (opcional)
              </Text>
              <View style={styles.chipsWrap}>
                {allStoreOptions.map((store) => {
                  const active = mStore === store;
                  return (
                    <TouchableOpacity
                      key={store}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => setMStore(active ? '' : store)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                        {store}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.inputsRow}>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, styles.labelSpaced]}>Preço (€, opcional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: 0,89"
                    placeholderTextColor="#64748B"
                    keyboardType="decimal-pad"
                    value={mPrice}
                    onChangeText={setMPrice}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, styles.labelSpaced]}>Gramas hoje</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={mGrams}
                    onChangeText={setMGrams}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionSpaced]}
                onPress={() => handleSaveManual(true)}
              >
                <Text style={styles.primaryButtonText}>
                  Guardar e registar em {selectedMeal}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryButton, styles.secondarySpaced]}
                onPress={() => handleSaveManual(false)}
              >
                <Text style={styles.secondaryButtonText}>Só guardar produto</Text>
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
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  cardSpacedTop: { marginTop: 12 },
  summaryRow: { flexDirection: 'row', gap: 14, marginBottom: 10 },
  summaryLabel: { color: '#94A3B8', fontSize: 12 },
  summaryValue: { color: '#F8FAFC', fontSize: 15, fontWeight: '700', marginTop: 2 },
  barTrack: {
    height: 7,
    backgroundColor: '#0F172A',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 6,
  },
  barFill: { height: '100%', backgroundColor: '#22C55E' },
  barFillAlt: { height: '100%', backgroundColor: '#38BDF8' },
  macroMeta: { color: '#CBD5E1', fontSize: 13 },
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
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 10 },
  sectionTitleNoMargin: { color: '#F8FAFC', fontSize: 16, fontWeight: '600' },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  searchInput: {
    flex: 1,
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 10,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  actionBtnText: { color: '#F8FAFC', fontSize: 14, fontWeight: '600' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  loadingText: { color: '#94A3B8', fontSize: 13 },
  hint: { color: '#94A3B8', fontSize: 12, marginTop: 10 },
  resultsBox: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 8,
  },
  resultName: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  resultMeta: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  resultSub: { color: '#22C55E', fontSize: 12, marginTop: 2 },
  diaryHeading: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mealKcal: { color: '#22C55E', fontSize: 14, fontWeight: '700' },
  emptyText: { color: '#64748B', fontSize: 13 },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  deleteBtn: { padding: 6 },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 60,
  },
  closeCameraBtn: {
    alignSelf: 'flex-end',
    marginRight: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    padding: 10,
    borderRadius: 24,
  },
  scanFrame: {
    width: 260,
    height: 150,
    borderWidth: 2,
    borderColor: '#22C55E',
    borderRadius: 16,
  },
  scanHint: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  modalSafe: { flex: 1, backgroundColor: '#0F172A' },
  modalContent: { padding: 18, paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  modalTitle: { flex: 1, color: '#F8FAFC', fontSize: 22, fontWeight: '700' },
  modalSub: { color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 14 },
  previewBox: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  previewTitle: { color: '#94A3B8', fontSize: 12, marginBottom: 4 },
  previewValues: { color: '#22C55E', fontSize: 15, fontWeight: '700' },
  label: { color: '#CBD5E1', fontSize: 12, marginBottom: 6 },
  labelSpaced: { marginTop: 12 },
  input: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  inputsRow: { flexDirection: 'row', gap: 10 },
  inputGroup: { flex: 1 },
  noticeBox: {
    backgroundColor: '#1E293B',
    borderLeftWidth: 3,
    borderLeftColor: '#22C55E',
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
    marginBottom: 14,
  },
  noticeText: { color: '#CBD5E1', fontSize: 13, lineHeight: 18 },
  primaryButton: {
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalActionSpaced: { marginTop: 18 },
  primaryButtonText: { color: '#0F172A', fontWeight: '700', fontSize: 16 },
  secondaryButton: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondarySpaced: { marginTop: 10 },
  secondaryButtonText: { color: '#F8FAFC', fontWeight: '600', fontSize: 15 },
});
