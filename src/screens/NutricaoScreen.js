import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const BARCODE_SETTINGS = {
  barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'],
};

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

const numOrZero = (val) => {
  const n = parseNum(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const round1 = (val) => Math.round(val * 10) / 10;
const round2 = (val) => Math.round(val * 100) / 100;

const formatEuro = (val) => `${Number(val).toFixed(2).replace('.', ',')} €`;

const computeEntryCost = (grams, unitPrice, packageSizeG) => {
  if (
    !Number.isFinite(grams) || grams <= 0 ||
    !Number.isFinite(unitPrice) || unitPrice <= 0 ||
    !Number.isFinite(packageSizeG) || packageSizeG <= 0
  ) {
    return null;
  }
  return round2((unitPrice / packageSizeG) * grams);
};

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
    packageSizes: {},
    source: 'off',
  };
};

export default function NutricaoScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);
  const mountTimerRef = useRef(null);

  const todayKey = getLocalDateKey();
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const prevDateKey = shiftDateKey(selectedDateKey, -1);

  const [profile, setProfile] = useState(null);
  const [customFoods, setCustomFoods] = useState([]);
  const [diary, setDiary] = useState([]);

  const [selectedMeal, setSelectedMeal] = useState(MEALS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchNote, setSearchNote] = useState('');

  // Estado da câmara / leitor de código de barras
  const [scannerVisible, setScannerVisible] = useState(false);
  const [cameraMounted, setCameraMounted] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraKey, setCameraKey] = useState(0);
  const [cameraFacing, setCameraFacing] = useState('back');
  const [lookingUpBarcode, setLookingUpBarcode] = useState(false);

  // Modal de registo do produto encontrado
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [pickedStore, setPickedStore] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [packageSizeInput, setPackageSizeInput] = useState('');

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
  const [mPackageSize, setMPackageSize] = useState('');
  const [mGrams, setMGrams] = useState('100');

  // Modal de edição de registo existente
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [editGrams, setEditGrams] = useState('');
  const [editMeal, setEditMeal] = useState(MEALS[0]);
  const [editStore, setEditStore] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editPackageSize, setEditPackageSize] = useState('');

  const clearMountTimer = useCallback(() => {
    if (mountTimerRef.current) {
      clearTimeout(mountTimerRef.current);
      mountTimerRef.current = null;
    }
  }, []);

  const mountCameraSoon = useCallback(
    (delay = 200) => {
      clearMountTimer();
      mountTimerRef.current = setTimeout(() => {
        setCameraMounted(true);
      }, delay);
    },
    [clearMountTimer]
  );

  useEffect(() => {
    return () => clearMountTimer();
  }, [clearMountTimer]);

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

  const dayEntries = useMemo(
    () => diary.filter((entry) => entry.dateKey === selectedDateKey),
    [diary, selectedDateKey]
  );

  const prevDayEntries = useMemo(
    () => diary.filter((entry) => entry.dateKey === prevDateKey),
    [diary, prevDateKey]
  );

  const totals = useMemo(
    () =>
      dayEntries.reduce(
        (acc, e) => ({
          kcal: acc.kcal + (Number(e.kcal) || 0),
          protein: acc.protein + (Number(e.protein) || 0),
          carbs: acc.carbs + (Number(e.carbs) || 0),
          fat: acc.fat + (Number(e.fat) || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [dayEntries]
  );

  const costStats = useMemo(() => {
    let total = 0;
    let pricedCount = 0;
    dayEntries.forEach((e) => {
      if (
        typeof e.estimatedCost === 'number' &&
        Number.isFinite(e.estimatedCost) &&
        e.estimatedCost >= 0
      ) {
        total += e.estimatedCost;
        pricedCount += 1;
      }
    });
    return { total: round2(total), pricedCount };
  }, [dayEntries]);

  const kcalGoal = profile?.calories || 2200;
  const proteinGoal = profile?.protein || 150;
  const kcalPct = Math.min(100, Math.round((totals.kcal / kcalGoal) * 100));
  const proteinPct = Math.min(100, Math.round((totals.protein / proteinGoal) * 100));
  const dailyBudgetRef =
    typeof profile?.weeklyBudget === 'number' && profile.weeklyBudget > 0
      ? round2(profile.weeklyBudget / 7)
      : null;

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
      const mergedSizes = {
        ...(existing.packageSizes && typeof existing.packageSizes === 'object'
          ? existing.packageSizes
          : {}),
        ...(foodObj.packageSizes && typeof foodObj.packageSizes === 'object'
          ? foodObj.packageSizes
          : {}),
      };
      next = [...customFoods];
      next[idx] = {
        ...existing,
        ...foodObj,
        id: existing.id,
        supermarkets: mergedStores,
        prices: mergedPrices,
        packageSizes: mergedSizes,
        updatedAt: getLocalDateKey(),
      };
    } else {
      next = [{ ...foodObj, updatedAt: getLocalDateKey() }, ...customFoods];
    }

    setCustomFoods(next);
    await AsyncStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(next));
    return idx >= 0 ? next[idx] : next[0];
  };

  const addDiaryEntry = async (
    food,
    grams,
    supermarket,
    mealName,
    dateKey = selectedDateKey,
    unitPrice = null,
    packageSizeG = null
  ) => {
    const factor = grams / 100;
    const now = new Date();
    const estimatedCost = computeEntryCost(grams, unitPrice, packageSizeG);

    const entry = {
      id: makeId('log'),
      dateKey,
      meal: mealName,
      foodId: food.id,
      barcode: food.barcode || '',
      name: food.name,
      brand: food.brand || '',
      grams: round1(grams),
      kcal_100g: food.kcal_100g,
      protein_100g: food.protein_100g,
      carbs_100g: food.carbs_100g,
      fat_100g: food.fat_100g,
      kcal: Math.round(food.kcal_100g * factor),
      protein: round1(food.protein_100g * factor),
      carbs: round1(food.carbs_100g * factor),
      fat: round1(food.fat_100g * factor),
      supermarket: supermarket || '',
      unitPrice: Number.isFinite(unitPrice) && unitPrice > 0 ? round2(unitPrice) : null,
      packageSizeG: Number.isFinite(packageSizeG) && packageSizeG > 0 ? round1(packageSizeG) : null,
      estimatedCost,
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
    const existingSize =
      preferred && product.packageSizes && product.packageSizes[preferred] != null
        ? String(product.packageSizes[preferred])
        : '';
    setPriceInput(existingPrice);
    setPackageSizeInput(existingSize);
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
    setMPackageSize('');
    setMGrams('100');
    setManualModalVisible(true);
  };

  const handleSelectStoreInModal = (store) => {
    if (pickedStore === store) {
      setPickedStore('');
      setPriceInput('');
      setPackageSizeInput('');
      return;
    }
    setPickedStore(store);
    const existingPrice =
      activeProduct?.prices && activeProduct.prices[store] != null
        ? String(activeProduct.prices[store])
        : '';
    const existingSize =
      activeProduct?.packageSizes && activeProduct.packageSizes[store] != null
        ? String(activeProduct.packageSizes[store])
        : '';
    setPriceInput(existingPrice);
    setPackageSizeInput(existingSize);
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

  const handleCloseScanner = useCallback(() => {
    clearMountTimer();
    setScannerVisible(false);
    setCameraMounted(false);
    setCameraReady(false);
    setCameraError('');
  }, [clearMountTimer]);

  const handleOpenScanner = async () => {
    clearMountTimer();
    setCameraError('');
    setCameraReady(false);
    setCameraMounted(false);

    let granted = permission?.granted;
    if (!granted) {
      const result = await requestPermission();
      granted = result?.granted;
      if (!granted) {
        Alert.alert(
          'Permissão necessária',
          'Ativa o acesso à câmara em Definições → Apps → Expo Go → Câmara.'
        );
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }

    scannedRef.current = false;
    setCameraKey((k) => k + 1);
    setScannerVisible(true);
    mountCameraSoon(450);
  };

  const handleReloadCamera = () => {
    clearMountTimer();
    setCameraReady(false);
    setCameraError('');
    setCameraMounted(false);
    setCameraKey((k) => k + 1);
    mountCameraSoon(200);
  };

  const handleToggleCameraFacing = () => {
    clearMountTimer();
    setCameraReady(false);
    setCameraError('');
    setCameraMounted(false);
    setCameraFacing((prev) => (prev === 'back' ? 'front' : 'back'));
    setCameraKey((k) => k + 1);
    mountCameraSoon(200);
  };

  const handleBarcodeScanned = async ({ data }) => {
    if (scannedRef.current) return;
    const code = String(data || '').trim();
    if (!code) return;

    scannedRef.current = true;
    handleCloseScanner();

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

    let unitPrice = null;
    let packageSizeG = null;

    if (priceInput.trim() !== '') {
      const p = parseNum(priceInput);
      if (!Number.isFinite(p) || p <= 0) {
        Alert.alert('Preço inválido', 'Indica um preço maior que zero ou deixa em branco.');
        return;
      }
      unitPrice = round2(p);
    }

    if (packageSizeInput.trim() !== '') {
      const sz = parseNum(packageSizeInput);
      if (!Number.isFinite(sz) || sz <= 0) {
        Alert.alert(
          'Peso da embalagem inválido',
          'Indica o peso total da embalagem em gramas (ex.: 500) ou deixa em branco.'
        );
        return;
      }
      packageSizeG = round1(sz);
    }

    let foodToLog = activeProduct;

    if (pickedStore) {
      const prices = { ...(activeProduct.prices || {}) };
      const packageSizes = { ...(activeProduct.packageSizes || {}) };
      if (unitPrice != null) prices[pickedStore] = unitPrice;
      if (packageSizeG != null) packageSizes[pickedStore] = packageSizeG;

      const updatedStores = Array.from(
        new Set([...(activeProduct.supermarkets || []), pickedStore])
      );

      foodToLog = {
        ...activeProduct,
        supermarkets: updatedStores,
        prices,
        packageSizes,
        country: activeProduct.country || countryCode,
      };

      try {
        await saveCustomFoodsList(foodToLog);
      } catch (e) {
        Alert.alert('Aviso', 'Não foi possível guardar a loja deste produto.');
      }
    }

    try {
      await addDiaryEntry(
        foodToLog,
        grams,
        pickedStore,
        selectedMeal,
        selectedDateKey,
        unitPrice,
        packageSizeG
      );
      setProductModalVisible(false);
      setActiveProduct(null);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível registar a refeição.');
    }
  };

  const handleSaveManual = async (alsoLog) => {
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

    let unitPrice = null;
    if (mPrice.trim() !== '') {
      const p = parseNum(mPrice);
      if (!Number.isFinite(p) || p <= 0) {
        Alert.alert('Preço inválido', 'Indica um preço válido ou deixa em branco.');
        return;
      }
      unitPrice = round2(p);
    }

    let packageSizeG = null;
    if (mPackageSize.trim() !== '') {
      const sz = parseNum(mPackageSize);
      if (!Number.isFinite(sz) || sz <= 0) {
        Alert.alert('Peso inválido', 'Indica o peso da embalagem em gramas ou deixa em branco.');
        return;
      }
      packageSizeG = round1(sz);
    }

    const prices = {};
    const packageSizes = {};
    if (mStore && unitPrice != null) prices[mStore] = unitPrice;
    if (mStore && packageSizeG != null) packageSizes[mStore] = packageSizeG;

    let grams = 100;
    if (alsoLog) {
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
      packageSizes,
      source: 'user',
    };

    try {
      const saved = await saveCustomFoodsList(newFood);
      if (alsoLog) {
        await addDiaryEntry(
          saved,
          grams,
          mStore,
          selectedMeal,
          selectedDateKey,
          unitPrice,
          packageSizeG
        );
      }
      setManualModalVisible(false);
      Alert.alert(
        alsoLog ? 'Guardado e registado' : 'Produto guardado',
        alsoLog
          ? `Adicionado a ${formatDateLabel(selectedDateKey, todayKey)} e aos teus produtos.`
          : 'Da próxima vez já aparece na pesquisa e no código de barras.'
      );
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar o produto.');
    }
  };

  // Editar entrada existente do diário
  const openEditEntryModal = (entry) => {
    setEditingEntry(entry);
    setEditGrams(String(entry.grams));
    setEditMeal(entry.meal || MEALS[0]);
    setEditStore(entry.supermarket || '');
    setEditPrice(entry.unitPrice != null ? String(entry.unitPrice) : '');
    setEditPackageSize(entry.packageSizeG != null ? String(entry.packageSizeG) : '');
    setEditModalVisible(true);
  };

  const handleSaveEditEntry = async () => {
    if (!editingEntry) return;
    const grams = parseNum(editGrams);
    if (!Number.isFinite(grams) || grams <= 0) {
      Alert.alert('Quantidade inválida', 'Indica uma quantidade em gramas maior que zero.');
      return;
    }

    let unitPrice = null;
    if (editPrice.trim() !== '') {
      const p = parseNum(editPrice);
      if (!Number.isFinite(p) || p <= 0) {
        Alert.alert('Preço inválido', 'Indica um preço válido ou deixa em branco.');
        return;
      }
      unitPrice = round2(p);
    }

    let packageSizeG = null;
    if (editPackageSize.trim() !== '') {
      const sz = parseNum(editPackageSize);
      if (!Number.isFinite(sz) || sz <= 0) {
        Alert.alert('Peso inválido', 'Indica o peso da embalagem em gramas ou deixa em branco.');
        return;
      }
      packageSizeG = round1(sz);
    }

    const oldGrams = Number(editingEntry.grams) > 0 ? Number(editingEntry.grams) : 100;
    const kcal100 =
      typeof editingEntry.kcal_100g === 'number'
        ? editingEntry.kcal_100g
        : (Number(editingEntry.kcal) / oldGrams) * 100;
    const prot100 =
      typeof editingEntry.protein_100g === 'number'
        ? editingEntry.protein_100g
        : (Number(editingEntry.protein) / oldGrams) * 100;
    const carbs100 =
      typeof editingEntry.carbs_100g === 'number'
        ? editingEntry.carbs_100g
        : (Number(editingEntry.carbs) / oldGrams) * 100;
    const fat100 =
      typeof editingEntry.fat_100g === 'number'
        ? editingEntry.fat_100g
        : (Number(editingEntry.fat) / oldGrams) * 100;

    const factor = grams / 100;
    const estimatedCost = computeEntryCost(grams, unitPrice, packageSizeG);

    const nextDiary = diary.map((item) =>
      item.id === editingEntry.id
        ? {
            ...item,
            grams: round1(grams),
            meal: editMeal,
            supermarket: editStore,
            kcal_100g: Math.round(kcal100),
            protein_100g: round1(prot100),
            carbs_100g: round1(carbs100),
            fat_100g: round1(fat100),
            kcal: Math.round(kcal100 * factor),
            protein: round1(prot100 * factor),
            carbs: round1(carbs100 * factor),
            fat: round1(fat100 * factor),
            unitPrice,
            packageSizeG,
            estimatedCost,
          }
        : item
    );

    setDiary(nextDiary);
    setEditModalVisible(false);
    setEditingEntry(null);

    try {
      await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(nextDiary));
      // Atualiza também o preço/peso guardado no produto para a próxima vez
      if (editStore && (unitPrice != null || packageSizeG != null)) {
        const matchIdx = customFoods.findIndex((f) =>
          editingEntry.barcode && f.barcode
            ? f.barcode === editingEntry.barcode
            : f.id === editingEntry.foodId
        );
        if (matchIdx >= 0) {
          const target = customFoods[matchIdx];
          await saveCustomFoodsList({
            ...target,
            supermarkets: Array.from(new Set([...(target.supermarkets || []), editStore])),
            prices: {
              ...(target.prices || {}),
              ...(unitPrice != null ? { [editStore]: unitPrice } : {}),
            },
            packageSizes: {
              ...(target.packageSizes || {}),
              ...(packageSizeG != null ? { [editStore]: packageSizeG } : {}),
            },
          });
        }
      }
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar as alterações.');
    }
  };

  const handleDuplicateEntry = (item) => {
    const buttons = [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: `Duplicar em ${selectedMeal}`,
        onPress: async () => {
          const now = new Date();
          const clone = {
            ...item,
            id: makeId('log'),
            dateKey: selectedDateKey,
            meal: selectedMeal,
            time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
          };
          const nextDiary = [clone, ...diary];
          setDiary(nextDiary);
          await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(nextDiary)).catch(() => {});
        },
      },
    ];

    if (selectedDateKey !== todayKey) {
      buttons.push({
        text: `Copiar para hoje (${item.meal})`,
        onPress: async () => {
          const now = new Date();
          const clone = {
            ...item,
            id: makeId('log'),
            dateKey: todayKey,
            meal: item.meal,
            time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
          };
          const nextDiary = [clone, ...diary];
          setDiary(nextDiary);
          await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(nextDiary)).catch(() => {});
          Alert.alert('Copiado', `Adicionado ao ${item.meal} de hoje.`);
        },
      });
    }

    Alert.alert('Duplicar alimento', item.name, buttons);
  };

  const handleCopyMeal = async (sourceItems, targetDateKey, targetMeal) => {
    if (!sourceItems || sourceItems.length === 0) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    const clones = sourceItems.map((item) => ({
      ...item,
      id: makeId('log'),
      dateKey: targetDateKey,
      meal: targetMeal,
      time: timeStr,
    }));
    const nextDiary = [...clones, ...diary];
    setDiary(nextDiary);
    await AsyncStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(nextDiary)).catch(() => {});
    Alert.alert(
      'Refeição copiada',
      `${clones.length} ${clones.length === 1 ? 'alimento copiado' : 'alimentos copiados'} para ${targetMeal} (${formatDateLabel(targetDateKey, todayKey)}).`
    );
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
  const previewCost = computeEntryCost(
    numOrZero(gramsInput),
    parseNum(priceInput),
    parseNum(packageSizeInput)
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Nutrição</Text>
        <Text style={styles.subtitle}>
          {COUNTRY_LABELS[countryCode] || countryCode}
          {favoriteStores.length > 0 ? ` · ${favoriteStores.join(', ')}` : ''}
        </Text>

        {/* Navegação de dia */}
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
            <Text style={styles.dateSub}>{selectedDateKey}</Text>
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
          <Text style={styles.costLine}>
            Gasto estimado:{' '}
            <Text style={styles.costValue}>
              {costStats.pricedCount > 0 ? formatEuro(costStats.total) : '—'}
            </Text>
            {dayEntries.length > 0
              ? ` (${costStats.pricedCount}/${dayEntries.length} itens c/ preço)`
              : ''}
            {dailyBudgetRef != null ? ` · Ref.: ${formatEuro(dailyBudgetRef)}/dia` : ''}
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
                  .map((s) => {
                    const pr = item.prices && item.prices[s] != null ? formatEuro(item.prices[s]) : '';
                    const sz =
                      item.packageSizes && item.packageSizes[s] != null
                        ? `${item.packageSizes[s]}g`
                        : '';
                    if (pr && sz) return `${s} (${pr} / ${sz})`;
                    if (pr) return `${s} (${pr})`;
                    return s;
                  })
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
                      {item.brand || storeBadges || item.storesHint ? (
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

        {/* Diário do dia selecionado por refeição */}
        <Text style={styles.diaryHeading}>
          Registo de {formatDateLabel(selectedDateKey, todayKey)}
        </Text>
        {MEALS.map((meal) => {
          const items = dayEntries.filter((e) => e.meal === meal);
          const prevItems = prevDayEntries.filter((e) => e.meal === meal);
          const mealKcal = items.reduce((s, e) => s + (Number(e.kcal) || 0), 0);
          const mealCost = items.reduce(
            (s, e) => s + (typeof e.estimatedCost === 'number' ? e.estimatedCost : 0),
            0
          );

          return (
            <View key={meal} style={styles.card}>
              <View style={styles.mealHeader}>
                <View style={styles.flex}>
                  <Text style={styles.sectionTitleNoMargin}>{meal}</Text>
                  <Text style={styles.mealKcal}>
                    {Math.round(mealKcal)} kcal
                    {mealCost > 0 ? ` · ${formatEuro(mealCost)}` : ''}
                  </Text>
                </View>

                {items.length === 0 && prevItems.length > 0 && (
                  <TouchableOpacity
                    style={styles.copyMealBtn}
                    onPress={() => handleCopyMeal(prevItems, selectedDateKey, meal)}
                  >
                    <Text style={styles.copyMealText}>
                      Copiar de ontem ({prevItems.length})
                    </Text>
                  </TouchableOpacity>
                )}

                {items.length > 0 && selectedDateKey !== todayKey && (
                  <TouchableOpacity
                    style={styles.copyMealBtn}
                    onPress={() => handleCopyMeal(items, todayKey, meal)}
                  >
                    <Text style={styles.copyMealText}>Copiar p/ hoje</Text>
                  </TouchableOpacity>
                )}
              </View>

              {items.length === 0 ? (
                <Text style={styles.emptyText}>Sem alimentos registados.</Text>
              ) : (
                items.map((item) => (
                  <View key={item.id} style={styles.entryRow}>
                    <TouchableOpacity
                      style={styles.flex}
                      onPress={() => openEditEntryModal(item)}
                    >
                      <Text style={styles.resultName}>{item.name}</Text>
                      <Text style={styles.resultMeta}>
                        {item.grams} g · {item.kcal} kcal · P {item.protein}g
                        {item.supermarket ? ` · ${item.supermarket}` : ''}
                        {typeof item.estimatedCost === 'number'
                          ? ` · ${formatEuro(item.estimatedCost)}`
                          : ''}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rowIconBtn}
                      onPress={() => openEditEntryModal(item)}
                    >
                      <Ionicons name="create-outline" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rowIconBtn}
                      onPress={() => handleDuplicateEntry(item)}
                    >
                      <Ionicons name="copy-outline" size={17} color="#38BDF8" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rowIconBtn}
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

      {/* Modal: Câmara em ecrã inteiro com sobreposição absoluta */}
      <Modal
        visible={scannerVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onShow={() => mountCameraSoon(120)}
        onRequestClose={handleCloseScanner}
      >
        <View style={styles.cameraContainer}>
          {cameraMounted && (
            <CameraView
              key={`cam-${cameraKey}-${cameraFacing}`}
              style={styles.cameraPreview}
              facing={cameraFacing}
              barcodeScannerSettings={BARCODE_SETTINGS}
              onCameraReady={() => {
                setCameraReady(true);
                setCameraError('');
              }}
              onMountError={(e) => {
                setCameraReady(false);
                setCameraError(
                  e?.message || e?.nativeEvent?.message || 'Erro ao iniciar a câmara.'
                );
              }}
              onBarcodeScanned={cameraReady ? handleBarcodeScanned : undefined}
            />
          )}

          <View
            pointerEvents="box-none"
            style={[
              styles.cameraOverlay,
              {
                paddingTop: Math.max(insets.top, 20),
                paddingBottom: Math.max(insets.bottom, 32),
              },
            ]}
          >
            <View style={styles.cameraTopBar}>
              <View style={styles.cameraLeftActions}>
                <TouchableOpacity
                  style={styles.cameraIconBtn}
                  onPress={handleReloadCamera}
                >
                  <Ionicons name="refresh" size={22} color="#F8FAFC" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cameraIconBtn}
                  onPress={handleToggleCameraFacing}
                >
                  <Ionicons name="camera-reverse-outline" size={22} color="#F8FAFC" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.cameraIconBtn}
                onPress={handleCloseScanner}
              >
                <Ionicons name="close" size={26} color="#F8FAFC" />
              </TouchableOpacity>
            </View>

            <View style={styles.scanFrame} />

            <Text style={styles.scanHint}>
              {cameraError
                ? `Erro: ${cameraError}`
                : cameraReady
                ? 'Aponta para o código de barras do produto'
                : 'A iniciar câmara...'}
            </Text>
          </View>
        </View>
      </Modal>

      {/* Modal: Registar produto + Escolher supermercado e preço */}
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
                      Para {numOrZero(gramsInput)} g em {selectedMeal} (
                      {formatDateLabel(selectedDateKey, todayKey)}):
                    </Text>
                    <Text style={styles.previewValues}>
                      {Math.round(activeProduct.kcal_100g * previewFactor)} kcal · P{' '}
                      {round1(activeProduct.protein_100g * previewFactor)}g · H{' '}
                      {round1(activeProduct.carbs_100g * previewFactor)}g · G{' '}
                      {round1(activeProduct.fat_100g * previewFactor)}g
                      {previewCost != null ? ` · ~${formatEuro(previewCost)}` : ''}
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
                    <View style={styles.inputsRow}>
                      <View style={styles.inputGroup}>
                        <Text style={[styles.label, styles.labelSpaced]}>
                          Preço embalagem (€)
                        </Text>
                        <TextInput
                          style={styles.input}
                          placeholder="Ex.: 1,29"
                          placeholderTextColor="#64748B"
                          keyboardType="decimal-pad"
                          value={priceInput}
                          onChangeText={setPriceInput}
                        />
                      </View>
                      <View style={styles.inputGroup}>
                        <Text style={[styles.label, styles.labelSpaced]}>
                          Peso embalagem (g)
                        </Text>
                        <TextInput
                          style={styles.input}
                          placeholder="Ex.: 500"
                          placeholderTextColor="#64748B"
                          keyboardType="decimal-pad"
                          value={packageSizeInput}
                          onChangeText={setPackageSizeInput}
                        />
                      </View>
                    </View>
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
                  <Text style={[styles.label, styles.labelSpaced]}>Preço embal. (€)</Text>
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
                  <Text style={[styles.label, styles.labelSpaced]}>Peso embal. (g)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: 500"
                    placeholderTextColor="#64748B"
                    keyboardType="decimal-pad"
                    value={mPackageSize}
                    onChangeText={setMPackageSize}
                  />
                </View>
              </View>

              <Text style={[styles.label, styles.labelSpaced]}>Gramas consumidos</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={mGrams}
                onChangeText={setMGrams}
              />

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

      {/* Modal: Editar alimento já registado */}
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
                <Text style={styles.modalTitle} numberOfLines={2}>
                  Editar registo
                </Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSub}>{editingEntry?.name}</Text>

              <Text style={styles.label}>Quantidade (g)</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={editGrams}
                onChangeText={setEditGrams}
              />

              <Text style={[styles.label, styles.labelSpaced]}>Refeição</Text>
              <View style={styles.chipsWrap}>
                {MEALS.map((meal) => {
                  const active = editMeal === meal;
                  return (
                    <TouchableOpacity
                      key={meal}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => setEditMeal(meal)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                        {meal}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, styles.labelSpaced]}>Supermercado (opcional)</Text>
              <View style={styles.chipsWrap}>
                {allStoreOptions.map((store) => {
                  const active = editStore === store;
                  return (
                    <TouchableOpacity
                      key={store}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => setEditStore(active ? '' : store)}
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
                  <Text style={[styles.label, styles.labelSpaced]}>Preço embal. (€)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: 1,29"
                    placeholderTextColor="#64748B"
                    keyboardType="decimal-pad"
                    value={editPrice}
                    onChangeText={setEditPrice}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, styles.labelSpaced]}>Peso embal. (g)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex.: 500"
                    placeholderTextColor="#64748B"
                    keyboardType="decimal-pad"
                    value={editPackageSize}
                    onChangeText={setEditPackageSize}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionSpaced]}
                onPress={handleSaveEditEntry}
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
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 12 },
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
  costLine: { color: '#94A3B8', fontSize: 12, marginTop: 5 },
  costValue: { color: '#22C55E', fontWeight: '700' },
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
    gap: 8,
  },
  mealKcal: { color: '#22C55E', fontSize: 13, fontWeight: '700', marginTop: 2 },
  copyMealBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  copyMealText: { color: '#38BDF8', fontSize: 11, fontWeight: '700' },
  emptyText: { color: '#64748B', fontSize: 13 },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 4,
  },
  rowIconBtn: { padding: 6 },
  cameraContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
  },
  cameraPreview: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    elevation: 10,
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  cameraTopBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cameraLeftActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cameraIconBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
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
    textAlign: 'center',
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
