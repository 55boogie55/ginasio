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
import MuscleMap from '../components/MuscleMap';

const WORKOUT_STORAGE_KEY = '@ginasio_dados_v1';

const MUSCLE_GROUPS = [
  'Peito',
  'Costas',
  'Ombros',
  'Quadríceps',
  'Isquiotibiais',
  'Glúteos',
  'Bíceps',
  'Tríceps',
  'Gémeos',
  'Core',
];

const REST_PRESETS = [45, 60, 90, 120, 180];

const DEFAULT_EXERCISES_DATA = [
  // PEITO
  {
    name: 'Supino reto com barra',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros'],
    focus: 'Peitoral médio (esternal)',
    equipment: 'Barra',
    aliases: 'bench press barbell flat chest',
    angle: 'Banco a 0°. Cotovelos a ~45°–60° do tronco (não abertos a 90°).',
    cues: 'Retrai e baixa as escápulas, pés firmes no chão, desce até à linha média do peito.',
    mistakes: 'Ressaltar a barra no peito ou abrir demasiado os cotovelos.',
  },
  {
    name: 'Supino inclinado com halteres',
    primary: ['Peito'],
    secondary: ['Ombros', 'Tríceps'],
    focus: 'Peitoral superior (clavicular)',
    equipment: 'Halteres',
    aliases: 'incline dumbbell bench press upper chest',
    angle: 'Banco a 30° (15°–30° foca mais peito; a 45° o ombro anterior já rouba muito trabalho).',
    cues: 'Cotovelos ligeiramente à frente da barra imaginária, desce alongando bem o peito e sobe em arco suave.',
    mistakes: 'Pôr o banco a 45°–60° ou encolher os ombros para as orelhas.',
  },
  {
    name: 'Supino inclinado com barra',
    primary: ['Peito'],
    secondary: ['Ombros', 'Tríceps'],
    focus: 'Peitoral superior',
    equipment: 'Barra',
    aliases: 'incline barbell bench press',
    angle: 'Banco a 30°. Desce a barra logo abaixo das clavículas.',
    cues: 'Pega ligeiramente mais larga que os ombros e antebraços verticais em baixo.',
    mistakes: 'Tirar as escápulas do banco ao empurrar.',
  },
  {
    name: 'Supino reto com halteres',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros'],
    focus: 'Peitoral médio',
    equipment: 'Halteres',
    aliases: 'flat dumbbell press',
    angle: 'Banco a 0°. Roda os pulsos ~15°–30° para dentro (pegada neutra-inclinada).',
    cues: 'Aproveita a maior amplitude dos halteres em baixo sem perder tensão nas escápulas.',
    mistakes: 'Bater os halteres no topo e perder tensão.',
  },
  {
    name: 'Supino declinado com barra',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros'],
    focus: 'Peitoral inferior',
    equipment: 'Barra',
    aliases: 'decline bench press lower chest',
    angle: 'Banco inclinado para baixo entre -15° e -20°.',
    cues: 'Desce para a parte inferior do esterno com controlo.',
    mistakes: 'Usar declive exagerado ou perder controlo da descida.',
  },
  {
    name: 'Supino na máquina convergente',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros'],
    focus: 'Peitoral médio / estabilidade alta',
    equipment: 'Máquina',
    aliases: 'chest press machine converged',
    angle: 'Ajusta o banco para as pegas ficarem na linha média do peito (não no pescoço).',
    cues: 'Excelente para séries perto da falha com segurança.',
    mistakes: 'Banco demasiado baixo (sobrecarrega ombro anterior).',
  },
  {
    name: 'Aberturas na máquina (Peck Deck)',
    primary: ['Peito'],
    secondary: ['Ombros'],
    focus: 'Adução horizontal / pico de contração',
    equipment: 'Máquina',
    aliases: 'pec deck fly butterfly chest fly',
    angle: 'Banco ajustado com pegas à altura do meio do peito; cotovelos ligeiramente fletidos (~15°).',
    cues: 'Pensa em aproximar os bíceps um do outro, sem trancar os cotovelos.',
    mistakes: 'Deixar os ombros rolar para a frente na fase de alongamento.',
  },
  {
    name: 'Aberturas na polia (alto para baixo)',
    primary: ['Peito'],
    secondary: ['Ombros'],
    focus: 'Peitoral inferior / médio',
    equipment: 'Polia',
    aliases: 'cable crossover high to low fly',
    angle: 'Polias no topo, tronco inclinado ~15°–20° à frente, braços fecham abaixo do esterno.',
    cues: 'Mantém o arco fixo no cotovelo e cruza ligeiramente os punhos no final.',
    mistakes: 'Transformar o movimento num supino a dobrar demasiado o cotovelo.',
  },
  {
    name: 'Aberturas na polia (baixo para cima)',
    primary: ['Peito'],
    secondary: ['Ombros'],
    focus: 'Peitoral superior',
    equipment: 'Polia',
    aliases: 'low to high cable fly upper chest',
    angle: 'Polias na altura da anca/baixas; fecha os braços em diagonal até à altura do queixo.',
    cues: 'Aproxima os antebraços em arco ascendente mantendo o peito aberto.',
    mistakes: 'Puxar com o pescoço ou usar carga excessiva.',
  },
  {
    name: 'Flexões de braços',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros', 'Core'],
    focus: 'Peito e estabilidade do core',
    equipment: 'Peso corporal',
    aliases: 'push up pushup flexao',
    angle: 'Mãos à largura ligeiramente superior aos ombros; corpo em linha reta (cotovelos a ~45°).',
    cues: 'Desce quase até tocar o peito no chão e empurra afastando as escápulas no topo.',
    mistakes: 'Deixar a anca cair ou fazer meias repetições.',
  },
  {
    name: 'Fundos em paralelas (peito)',
    primary: ['Peito'],
    secondary: ['Tríceps', 'Ombros'],
    focus: 'Peitoral inferior',
    equipment: 'Peso corporal',
    aliases: 'chest dips parallel bars',
    angle: 'Inclina o tronco ~20°–30° à frente e afasta ligeiramente os cotovelos.',
    cues: 'Desce até o ombro ficar ligeiramente abaixo do cotovelo (se não doer) e sobe controlado.',
    mistakes: 'Ficar demasiado vertical (passa o foco para o tríceps) ou afundar em excesso.',
  },

  // COSTAS
  {
    name: 'Puxada na polia (agarre aberto)',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Ombros'],
    focus: 'Grande dorsal (largura)',
    equipment: 'Polia',
    aliases: 'lat pulldown wide grip',
    angle: 'Tronco ligeiramente inclinado para trás (~10°–15°). Puxa até à parte alta do peito.',
    cues: 'Inicia deprimindo as escápulas e puxa pelos cotovelos na direção das ancas.',
    mistakes: 'Balançar o tronco para trás ou puxar atrás da nuca.',
  },
  {
    name: 'Puxada na polia (agarre neutro)',
    primary: ['Costas'],
    secondary: ['Bíceps'],
    focus: 'Dorsal inferior / extensão do ombro',
    equipment: 'Polia',
    aliases: 'neutral grip close grip lat pulldown',
    angle: 'Tronco quase vertical (5°–10°), cotovelos passam bem rentes às costelas.',
    cues: 'Excelente para amplitude e alongamento do dorsal sem desconforto no ombro.',
    mistakes: 'Puxar só com os braços sem abrir o peito para a barra.',
  },
  {
    name: 'Elevações na barra (pull-up)',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Core'],
    focus: 'Grande dorsal e força relativa',
    equipment: 'Peso corporal',
    aliases: 'pull up pullup barra fixa',
    angle: 'Agarre pronado (palmas para a frente) ~1,3× a largura dos ombros.',
    cues: 'Peito na direção da barra, cotovelos descem para os lados/frente do tronco.',
    mistakes: 'Dar balanço com as pernas ou não esticar em baixo.',
  },
  {
    name: 'Chin-up (agarre supinado)',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Core'],
    focus: 'Dorsal + bíceps em grande amplitude',
    equipment: 'Peso corporal',
    aliases: 'chin up supinado barra',
    angle: 'Palmas voltadas para ti à largura dos ombros.',
    cues: 'Mantém o tronco firme e puxa o peito alto para a barra.',
    mistakes: 'Encolher os ombros no topo e perder retração escapular.',
  },
  {
    name: 'Remada com barra',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Isquiotibiais', 'Core'],
    focus: 'Espessura das costas / dorsal',
    equipment: 'Barra',
    aliases: 'barbell bent over row',
    angle: 'Tronco inclinado entre 35°–45° (mais próximo do paralelo trabalha mais a dorsal e trapézio médio).',
    cues: 'Puxa em direção ao umbigo/anca mantendo a coluna neutra e joelhos destravados.',
    mistakes: 'Ficar quase em pé e dar impulso com a lombar.',
  },
  {
    name: 'Remada com halter (unilateral)',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Ombros'],
    focus: 'Grande dorsal (unilateral)',
    equipment: 'Halteres',
    aliases: 'one arm dumbbell row serrote',
    angle: 'Tronco apoiado quase horizontal; puxa o halter em arco até ao bolso/anca (não para o ombro).',
    cues: 'Deixa alongar a escápula em baixo e traz o cotovelo junto ao tronco.',
    mistakes: 'Rodar excessivamente o tronco para levantar mais peso.',
  },
  {
    name: 'Remada baixa na polia',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Ombros'],
    focus: 'Costas médias e dorsal',
    equipment: 'Polia',
    aliases: 'seated cable row',
    angle: 'Tronco ereto (~90°). Puxa a pega ao abdómen inferior; abre mais o ângulo do cotovelo se quiseres costas superiores.',
    cues: 'Pausa 1 segundo com as escápulas unidas atrás.',
    mistakes: 'Inclinar demasiado para a frente e para trás a cada repetição.',
  },
  {
    name: 'Remada apoiada no peito',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Ombros'],
    focus: 'Romboides, trapézio médio e dorsal (sem fadiga lombar)',
    equipment: 'Máquina',
    aliases: 'chest supported row t-bar machine',
    angle: 'Peito bem colado ao apoio; usa agarre neutro para dorsal ou pronado largo (cotovelos a 45°–60°) para costas altas.',
    cues: 'Ideal para focar contração muscular pura sem roubar com a lombar.',
    mistakes: 'Levantar o peito do apoio no pico da repetição.',
  },
  {
    name: 'Remada T-Bar / cavalinho',
    primary: ['Costas'],
    secondary: ['Bíceps', 'Ombros', 'Core'],
    focus: 'Espessura geral das costas',
    equipment: 'Barra',
    aliases: 't bar row landmine row',
    angle: 'Tronco a ~30°–45° com peito alto e costas neutras.',
    cues: 'Puxa com os cotovelos perto do tronco para dorsal ou mais abertos para costas superiores.',
    mistakes: 'Arredondar a coluna lombar.',
  },
  {
    name: 'Pulldown de braços retos na polia',
    primary: ['Costas'],
    secondary: ['Core', 'Tríceps'],
    focus: 'Isolamento do grande dorsal',
    equipment: 'Polia',
    aliases: 'straight arm pulldown pullover cable',
    angle: 'Polia alta; tronco inclinado ~30°–40° à frente, braços quase esticados (~10° de flexão).',
    cues: 'Empurra a barra em arco até às coxas imaginando fechar as axilas.',
    mistakes: 'Dobrar os cotovelos como num tríceps na polia.',
  },

  // OMBROS
  {
    name: 'Desenvolvimento com halteres sentado',
    primary: ['Ombros'],
    secondary: ['Tríceps'],
    focus: 'Deltóide anterior e lateral',
    equipment: 'Halteres',
    aliases: 'seated dumbbell shoulder press overhead',
    angle: 'Banco a 75°–80° (ligeira inclinação é mais confortável que 90°). Cotovelos no plano escapular (~30°–45° à frente).',
    cues: 'Desce até às orelhas/linha do maxilar e empurra para cima sem arquear a lombar.',
    mistakes: 'Cotovelos abertos a 90° ou banco completamente reto a empurrar o pescoço.',
  },
  {
    name: 'Desenvolvimento militar com barra',
    primary: ['Ombros'],
    secondary: ['Tríceps', 'Core'],
    focus: 'Deltóide anterior + força global',
    equipment: 'Barra',
    aliases: 'overhead press ohp military press',
    angle: 'Em pé ou sentado; antebraços verticais visto de lado, cotovelos ligeiramente à frente da barra.',
    cues: 'Glúteos e abdómen contraídos; recua ligeiramente o queixo ao passar a barra.',
    mistakes: 'Hiperestender a lombar para compensar a falta de mobilidade.',
  },
  {
    name: 'Desenvolvimento na máquina',
    primary: ['Ombros'],
    secondary: ['Tríceps'],
    focus: 'Deltóide anterior e lateral',
    equipment: 'Máquina',
    aliases: 'shoulder press machine',
    angle: 'Ajusta o assento para as pegas iniciarem à altura do queixo/orelhas.',
    cues: 'Ótimo para manter tensão constante perto da falha.',
    mistakes: 'Deixar a pega cair em baixo sem controlo.',
  },
  {
    name: 'Elevações laterais com halteres',
    primary: ['Ombros'],
    secondary: ['Costas'],
    focus: 'Deltóide lateral (largura)',
    equipment: 'Halteres',
    aliases: 'dumbbell lateral raise side raise',
    angle: 'Braços no plano escapular (~20°–30° à frente da linha lateral pura) e tronco com ~5°–10° de inclinação.',
    cues: 'Empurra os halteres "para longe" das paredes até à altura dos ombros; mindinho nivelado ou ligeiramente para cima.',
    mistakes: 'Rodar o polegar demasiado para baixo (risco de pinçar o ombro) ou balançar o corpo.',
  },
  {
    name: 'Elevações laterais na polia',
    primary: ['Ombros'],
    secondary: ['Costas'],
    focus: 'Deltóide lateral (tensão no alongamento)',
    equipment: 'Polia',
    aliases: 'cable lateral raise',
    angle: 'Polia ajustada na altura do punho ou joelho (dá tensão já no início da subida!).',
    cues: 'Cruza o cabo à frente ou por trás do corpo e eleva no plano escapular até à altura do ombro.',
    mistakes: 'Subir o trapézio antes de mover o úmero.',
  },
  {
    name: 'Elevações frontais',
    primary: ['Ombros'],
    secondary: ['Peito'],
    focus: 'Deltóide anterior',
    equipment: 'Halteres',
    aliases: 'front raise',
    angle: 'Pegada neutra ou pronada; eleva até à linha dos olhos sem balanço.',
    cues: 'Controla a descida em 2–3 segundos.',
    mistakes: 'Usar demasiado impulso da anca (o ombro anterior já trabalha muito em supinos).',
  },
  {
    name: 'Face pull na polia',
    primary: ['Ombros'],
    secondary: ['Costas'],
    focus: 'Deltóide posterior e manguito rotador',
    equipment: 'Polia',
    aliases: 'cable face pull rear delt',
    angle: 'Polia à altura dos olhos ou testa; puxa para a testa rodando os punhos para trás.',
    cues: 'Termina na posição de "duplo bíceps" com os polegares apontados para trás.',
    mistakes: 'Puxar para o pescoço/peito com os ombros enrolados para dentro.',
  },
  {
    name: 'Peck Deck invertido (posterior)',
    primary: ['Ombros'],
    secondary: ['Costas'],
    focus: 'Deltóide posterior',
    equipment: 'Máquina',
    aliases: 'reverse pec deck rear delt fly',
    angle: 'Banco ajustado para os braços ficarem paralelos ao chão; pegada neutra costuma focar bem o deltóide posterior.',
    cues: 'Pensa em empurrar as costas das mãos para os lados, sem fechar demais as escápulas.',
    mistakes: 'Dar trancos e usar principalmente os trapézios.',
  },

  // QUADRÍCEPS
  {
    name: 'Agachamento livre com barra',
    primary: ['Quadríceps'],
    secondary: ['Glúteos', 'Core', 'Isquiotibiais'],
    focus: 'Quadríceps e cadeia anterior/global',
    equipment: 'Barra',
    aliases: 'barbell back squat',
    angle: 'Pés à largura dos ombros (ou ligeiramente mais), pontas rodadas 15°–30° para fora. Calcanhar elevado aumenta flexão do joelho/foco em quad.',
    cues: 'Joelho acompanha a direção da ponta do pé; inspira forte para travar o core (bracing) antes de descer.',
    mistakes: 'Joelhos colapsarem para dentro ou arredondar a lombar em baixo.',
  },
  {
    name: 'Agachamento frontal',
    primary: ['Quadríceps'],
    secondary: ['Core', 'Glúteos'],
    focus: 'Quadríceps (tronco mais vertical)',
    equipment: 'Barra',
    aliases: 'front squat',
    angle: 'Tronco o mais vertical possível; barra apoiada no deltóide anterior.',
    cues: 'Mantém os cotovelos altos e deixa os joelhos avançar naturalmente.',
    mistakes: 'Deixar os cotovelos cair e a barra deslizar para a frente.',
  },
  {
    name: 'Hack squat na máquina',
    primary: ['Quadríceps'],
    secondary: ['Glúteos'],
    focus: 'Quadríceps em alongamento profundo',
    equipment: 'Máquina',
    aliases: 'hack squat',
    angle: 'Pés mais baixos e próximos na plataforma aumentam o estímulo no quadríceps.',
    cues: 'Costas totalmente coladas ao encosto; desce com controlo até à máxima amplitude confortável.',
    mistakes: 'Tirar a lombar ou os calcanhares da base em baixo.',
  },
  {
    name: 'Prensa de pernas (leg press)',
    primary: ['Quadríceps'],
    secondary: ['Glúteos', 'Isquiotibiais'],
    focus: 'Quadríceps / Glúteos conforme altura dos pés',
    equipment: 'Máquina',
    aliases: 'leg press 45',
    angle: 'Pés baixos na plataforma = mais quadríceps. Pés altos = mais glúteos e isquiotibiais.',
    cues: 'Para a descida antes de o quadril levantar do banco.',
    mistakes: 'Trancar completamente os joelhos no topo ou deixar a bacia enrolar em baixo.',
  },
  {
    name: 'Agachamento búlgaro com halteres',
    primary: ['Quadríceps'],
    secondary: ['Glúteos', 'Isquiotibiais', 'Core'],
    focus: 'Unilateral (ajuste pelo tronco)',
    equipment: 'Halteres',
    aliases: 'bulgarian split squat bss',
    angle: 'Tronco mais ereto + passo mais curto = mais quadríceps. Tronco inclinado ~20°–30° + passo longo = mais glúteo.',
    cues: 'Pé de trás só equilibra; 80–90% do peso fica na perna da frente.',
    mistakes: 'Passo demasiado estreito (perde equilíbrio) ou empurrar com a perna de trás.',
  },
  {
    name: 'Passadas / Afundos (lunges)',
    primary: ['Quadríceps'],
    secondary: ['Glúteos', 'Isquiotibiais'],
    focus: 'Unilateral dinâmico',
    equipment: 'Halteres',
    aliases: 'walking lunges reverse lunge afundo',
    angle: 'Afundo atrás (reverso) costuma ser mais gentil para o joelho e dá mais estabilidade.',
    cues: 'Toca suavemente o joelho de trás perto do chão e empurra pelo meio do pé da frente.',
    mistakes: 'Passo na mesma linha (como corda bamba) — afasta os pés lateralmente.',
  },
  {
    name: 'Cadeira extensora',
    primary: ['Quadríceps'],
    secondary: [],
    focus: 'Isolamento completo do reto femoral',
    equipment: 'Máquina',
    aliases: 'leg extension',
    angle: 'Eixo da máquina alinhado com o joelho; encosto ligeiramente reclinado (~100°–110°) favorece o alongamento do reto femoral.',
    cues: 'Pausa 1 segundo em cima e controla bem a descida.',
    mistakes: 'Levantar a anca do banco ou chutar o peso.',
  },
  {
    name: 'Sissy squat / apoio',
    primary: ['Quadríceps'],
    secondary: ['Core'],
    focus: 'Alongamento extremo do reto femoral',
    equipment: 'Peso corporal',
    aliases: 'sissy squat',
    angle: 'Ancas estendidas (linha reta joelho-ombro) enquanto os joelhos avançam.',
    cues: 'Começa apenas com peso corporal e pouca amplitude até os tendões adaptarem.',
    mistakes: 'Dobrar a anca (tira a tensão do reto femoral).',
  },

  // ISQUIOTIBIAIS
  {
    name: 'Peso morto romeno com barra (RDL)',
    primary: ['Isquiotibiais'],
    secondary: ['Glúteos', 'Costas', 'Core'],
    focus: 'Alongamento dos posteriores e glúteos',
    equipment: 'Barra',
    aliases: 'romanian deadlift rdl stiff',
    angle: 'Joelhos ligeiramente fletidos (~15° fixo durante o movimento). Ancas empurram para trás.',
    cues: 'A barra desliza colada às coxas; desce só até onde a anca deixa de recuar (normalmente meio da canela).',
    mistakes: 'Dobrar a lombar para tocar no chão ou agachar demais.',
  },
  {
    name: 'Peso morto romeno com halteres',
    primary: ['Isquiotibiais'],
    secondary: ['Glúteos', 'Costas'],
    focus: 'Posteriores e glúteos',
    equipment: 'Halteres',
    aliases: 'dumbbell rdl romanian deadlift',
    angle: 'Mantém os halteres perto das pernas com leve flexão fixa dos joelhos.',
    cues: 'Empurra os glúteos contra uma parede imaginária atrás de ti.',
    mistakes: 'Afastar os halteres do corpo (carrega a lombar).',
  },
  {
    name: 'Cadeira flexora sentada',
    primary: ['Isquiotibiais'],
    secondary: [],
    focus: 'Isquiotibiais em maior alongamento (anca fletida)',
    equipment: 'Máquina',
    aliases: 'seated leg curl hamstring',
    angle: 'Anca fletida (~90°) e apoio firme sobre as coxas alongam mais os isquiotibiais do que deitado.',
    cues: 'Controla o retorno sem deixar a pilha de pesos bater.',
    mistakes: 'Alavanca desalinhada com o joelho ou levantar o quadril.',
  },
  {
    name: 'Mesa flexora deitada',
    primary: ['Isquiotibiais'],
    secondary: ['Gémeos'],
    focus: 'Flexão de joelho / parte distal dos posteriores',
    equipment: 'Máquina',
    aliases: 'lying leg curl',
    angle: 'Mantém a pélvis encostada ao banco em todo o movimento.',
    cues: 'Puxa o calcanhar para o glúteo sem arquear a lombar.',
    mistakes: 'Levantar a anca do colchão no início da repetição.',
  },
  {
    name: 'Flexora em pé (unilateral)',
    primary: ['Isquiotibiais'],
    secondary: ['Glúteos'],
    focus: 'Unilateral para corrigir assimetrias',
    equipment: 'Máquina',
    aliases: 'standing leg curl',
    angle: 'Apoia bem a coxa da frente no rolo e mantém tronco firme.',
    cues: 'Trabalha cada perna até à contração completa.',
    mistakes: 'Balançar a anca para ajudar.',
  },
  {
    name: 'Peso morto convencional',
    primary: ['Isquiotibiais'],
    secondary: ['Glúteos', 'Costas', 'Quadríceps', 'Core'],
    focus: 'Cadeia posterior completa / força máxima',
    equipment: 'Barra',
    aliases: 'deadlift conventional terra',
    angle: 'Barra sobre o meio do pé, canelas tocam a barra com anca entre joelho e ombro.',
    cues: 'Tira a folga da barra ("puxa o slack") e empurra o chão com as pernas.',
    mistakes: 'Deixar a barra afastar-se do corpo ou puxar de repente com a lombar arredondada.',
  },

  // GLÚTEOS
  {
    name: 'Hip thrust com barra',
    primary: ['Glúteos'],
    secondary: ['Isquiotibiais', 'Quadríceps'],
    focus: 'Contração máxima do glúteo máximo',
    equipment: 'Barra',
    aliases: 'barbell hip thrust elevacao pelvica',
    angle: 'Omoplatas no banco; canelas verticais (90° no joelho) no topo. Mais perto do corpo = mais quad; mais longe = mais posterior.',
    cues: 'Queixo recolhido, costelas baixas e retroversão pélvica (aperta glúteo) no topo.',
    mistakes: 'Hiperestender a lombar em cima ou olhar para o teto.',
  },
  {
    name: 'Hip thrust na máquina',
    primary: ['Glúteos'],
    secondary: ['Isquiotibiais'],
    focus: 'Glúteo máximo com montagem rápida',
    equipment: 'Máquina',
    aliases: 'hip thrust machine glute drive',
    angle: 'Pés firmes com joelho a ~90° na extensão máxima.',
    cues: 'Segura 1 segundo no topo contraindo forte o glúteo.',
    mistakes: 'Balançar a lombar em vez de mover a anca.',
  },
  {
    name: 'Ponte de glúteos (glute bridge)',
    primary: ['Glúteos'],
    secondary: ['Isquiotibiais', 'Core'],
    focus: 'Glúteo máximo (no chão)',
    equipment: 'Peso corporal',
    aliases: 'glute bridge',
    angle: 'Costas apoiadas no chão, pés próximos o suficiente para canela vertical no topo.',
    cues: 'Ótimo exercício de ativação ou com halter/barra.',
    mistakes: 'Empurrar com a ponta do pé.',
  },
  {
    name: 'Coice de glúteo na polia',
    primary: ['Glúteos'],
    secondary: ['Isquiotibiais'],
    focus: 'Isolamento de glúteo máximo',
    equipment: 'Polia',
    aliases: 'cable glute kickback',
    angle: 'Tronco inclinado ~30°–45° à frente; estende a perna para trás e ligeiramente para fora (~15°–30°).',
    cues: 'Movimento nasce só na anca — lombar imóvel.',
    mistakes: 'Arquear as costas para subir mais o pé.',
  },
  {
    name: 'Abdução de anca na máquina',
    primary: ['Glúteos'],
    secondary: [],
    focus: 'Glúteo médio e superior',
    equipment: 'Máquina',
    aliases: 'hip abduction machine abdutora',
    angle: 'Tronco ereto trabalha mais glúteo médio lateral; ligeiramente inclinado à frente (~20°–30°) recruta mais fibras superiores do glúteo.',
    cues: 'Abre controlado, pausa brevemente e volta sem deixar bater o peso.',
    mistakes: 'Usar impulso ou curvar a lombar.',
  },

  // BÍCEPS
  {
    name: 'Curl com halteres em pé',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Bíceps braquial (supinação)',
    equipment: 'Halteres',
    aliases: 'dumbbell bicep curl rosca direta',
    angle: 'Cotovelos fixos ligeiramente ao lado do tronco; supina a palma enquanto sobe.',
    cues: 'Mantém os ombros imóveis e aperta em cima.',
    mistakes: 'Balançar a lombar ou empurrar os cotovelos demais para a frente.',
  },
  {
    name: 'Curl inclinado com halteres',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Cabeça longa do bíceps (em alongamento)',
    equipment: 'Halteres',
    aliases: 'incline dumbbell curl',
    angle: 'Banco a 45°–60°. Os braços ficam atrás do tronco alongando bem o bíceps.',
    cues: 'Não tragas o cotovelo para a frente ao subir.',
    mistakes: 'Banco demasiado deitado se causar desconforto no ombro anterior.',
  },
  {
    name: 'Curl com barra EZ',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Força e volume geral do bíceps',
    equipment: 'Barra',
    aliases: 'ez bar curl rosca barra w',
    angle: 'Pegada curvada reduz tensão nos punhos face à barra reta.',
    cues: 'Desce até extensão quase total com controlo.',
    mistakes: 'Usar impulso do quadril.',
  },
  {
    name: 'Curl martelo com halteres',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Braquial e braquiorradial (espessura do braço)',
    equipment: 'Halteres',
    aliases: 'hammer curl rosca martelo',
    angle: 'Pegada neutra (palmas viradas uma para a outra) durante todo o movimento.',
    cues: 'Sobe até perto do ombro sem balançar o ombro.',
    mistakes: 'Abrir os cotovelos para fora.',
  },
  {
    name: 'Curl na polia baixa',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Tensão contínua (principalmente no topo)',
    equipment: 'Polia',
    aliases: 'cable curl bayesian',
    angle: 'Dando 1 passo à frente (de costas para a polia = Bayesian curl) aumenta muito a tensão no alongamento.',
    cues: 'Excelente para a fase excêntrica lenta.',
    mistakes: 'Mexer o ombro a cada repetição.',
  },
  {
    name: 'Curl Scott / preacher',
    primary: ['Bíceps'],
    secondary: [],
    focus: 'Resistência máxima na parte baixa / isolamento',
    equipment: 'Máquina',
    aliases: 'preacher curl scott',
    angle: 'Banco ajustado para as axilas encostarem no topo do apoio, sem folga.',
    cues: 'Controla especialmente os últimos graus da descida (não despenca).',
    mistakes: 'Estender rápido demais no fundo com carga alta.',
  },

  // TRÍCEPS
  {
    name: 'Tríceps na polia com corda',
    primary: ['Tríceps'],
    secondary: [],
    focus: 'Cabeça lateral e medial',
    equipment: 'Polia',
    aliases: 'tricep rope pushdown',
    angle: 'Cotovelos fixos junto ao tronco; separa as pontas da corda no fundo.',
    cues: 'Tronco ligeiramente inclinado (~10°–15°) para estabilidade.',
    mistakes: 'Usar os ombros para empurrar para baixo.',
  },
  {
    name: 'Tríceps na polia com barra reta',
    primary: ['Tríceps'],
    secondary: [],
    focus: 'Extensão pesada de tríceps',
    equipment: 'Polia',
    aliases: 'straight bar tricep pushdown',
    angle: 'Mãos à largura dos ombros, cotovelos imóveis ao lado do corpo.',
    cues: 'Sobe só até os antebraços ultrapassarem ligeiramente a horizontal e estende tudo em baixo.',
    mistakes: 'Deixar a barra subir demasiado até ao pescoço.',
  },
  {
    name: 'Tríceps francês com barra EZ',
    primary: ['Tríceps'],
    secondary: [],
    focus: 'Cabeça longa e lateral',
    equipment: 'Barra',
    aliases: 'skull crusher lying tricep extension testa',
    angle: 'Inclina os braços ligeiramente para trás (~15°–20° atrás da vertical) e desce atrás da cabeça em vez da testa — mais tensão constante e alívio nos cotovelos.',
    cues: 'Mantém os cotovelos apontados para cima sem abrir demais.',
    mistakes: 'Deixar os braços perfeitamente verticais no topo (perde tensão).',
  },
  {
    name: 'Extensão acima da cabeça na polia',
    primary: ['Tríceps'],
    secondary: [],
    focus: 'Cabeça longa do tríceps (estímulo superior de hipertrofia)',
    equipment: 'Polia',
    aliases: 'overhead cable tricep extension katana',
    angle: 'Polia na altura da anca/baixa; de costas para a máquina, tronco inclinado ~20°–30° à frente.',
    cues: 'Mantém o cotovelo alto junto à cabeça e estende por completo.',
    mistakes: 'Mover os ombros durante a repetição.',
  },
  {
    name: 'Extensão com halter (overhead)',
    primary: ['Tríceps'],
    secondary: [],
    focus: 'Cabeça longa do tríceps',
    equipment: 'Halteres',
    aliases: 'overhead dumbbell tricep extension',
    angle: 'Banco curto com apoio lombar ou em pé; desce o halter atrás do pescoço.',
    cues: 'Cotovelos relativamente fechados e abdómen contraído.',
    mistakes: 'Arquear as costas ao estender.',
  },
  {
    name: 'Fundos para tríceps',
    primary: ['Tríceps'],
    secondary: ['Peito', 'Ombros'],
    focus: 'Tríceps (força composta)',
    equipment: 'Peso corporal',
    aliases: 'tricep dips',
    angle: 'Tronco o mais vertical possível e cotovelos voltados para trás.',
    cues: 'Desce até o cotovelo dobrar ~90° mantendo ombros para baixo.',
    mistakes: 'Afundar demais se sentires dor na frente do ombro.',
  },

  // GÉMEOS
  {
    name: 'Gémeos em pé na máquina',
    primary: ['Gémeos'],
    secondary: [],
    focus: 'Gastrocnémio (joelho estendido)',
    equipment: 'Máquina',
    aliases: 'standing calf raise panturrilha',
    angle: 'Joelhos esticados; desce até o máximo alongamento e faz pausa de 1–2s em baixo.',
    cues: 'A parte alongada em baixo é a mais produtiva — não saltites.',
    mistakes: 'Quicar rápido com o tendão de Aquiles.',
  },
  {
    name: 'Gémeos sentado na máquina',
    primary: ['Gémeos'],
    secondary: [],
    focus: 'Sóleo (joelho fletido a 90°)',
    equipment: 'Máquina',
    aliases: 'seated calf raise',
    angle: 'Joelhos dobrados a 90° isolam o músculo sóleo abaixo do gémeo.',
    cues: 'Pausa 1–2s em baixo e sobe completamente na ponta do pé.',
    mistakes: 'Amplitude curta e repetições rápidas demais.',
  },
  {
    name: 'Gémeos na prensa de pernas',
    primary: ['Gémeos'],
    secondary: [],
    focus: 'Gastrocnémio (alternativa sem carga na coluna)',
    equipment: 'Máquina',
    aliases: 'leg press calf raise',
    angle: 'Só a parte frontal dos pés apoiada na base inferior, joelhos quase esticados (sem hiperestender).',
    cues: 'Desce até esticar bem e aperta no topo.',
    mistakes: 'Dobrar os joelhos para ajudar a empurrar.',
  },

  // CORE
  {
    name: 'Abdominal na polia alta',
    primary: ['Core'],
    secondary: [],
    focus: 'Reto abdominal (com carga progressiva)',
    equipment: 'Polia',
    aliases: 'cable crunch abdominal polia',
    angle: 'Ajoelhado, corda junto às orelhas/testa; anca fica fixa (não sentas nos calcanhares).',
    cues: 'Enrola a coluna ("leva as costelas à bacia"), sem puxar com os braços.',
    mistakes: 'Fazer apenas flexão da anca para baixo com costas retas.',
  },
  {
    name: 'Elevação de pernas pendurado',
    primary: ['Core'],
    secondary: [],
    focus: 'Abdómen inferior / flexão pélvica',
    equipment: 'Peso corporal',
    aliases: 'hanging leg raise',
    angle: 'Sobe os joelhos/pernas enrolando a pélvis para cima (não apenas levantar as coxas até 90°).',
    cues: 'Desce devagar para evitar balanço.',
    mistakes: 'Usar impulso para atirar as pernas para cima.',
  },
  {
    name: 'Prancha (kg extra opcional)',
    primary: ['Core'],
    secondary: ['Ombros'],
    focus: 'Estabilidade anti-extensão',
    equipment: 'Peso corporal',
    aliases: 'plank core prancha',
    angle: 'Cotovelos abaixo dos ombros; glúteos contraídos e leve retroversão pélvica.',
    cues: 'Regista os segundos no campo "Repetições" se quiseres acompanhar.',
    mistakes: 'Deixar a lombar afundar.',
  },
  {
    name: 'Roda abdominal (ab wheel)',
    primary: ['Core'],
    secondary: ['Costas', 'Ombros'],
    focus: 'Anti-extensão intensa',
    equipment: 'Peso corporal',
    aliases: 'ab wheel rollout',
    angle: 'Começa ajoelhado mantendo o abdómen travado e costas ligeiramente arredondadas.',
    cues: 'Avança só até onde consegues manter a lombar sem arquear.',
    mistakes: 'Desabar a barriga em direção ao chão.',
  },
  {
    name: 'Pallof press na polia',
    primary: ['Core'],
    secondary: ['Ombros'],
    focus: 'Oblíquos / anti-rotação',
    equipment: 'Polia',
    aliases: 'pallof press oblique',
    angle: 'De lado para a polia ajustada à altura do peito.',
    cues: 'Estica os braços à frente resistindo à torção e segura 2s.',
    mistakes: 'Rodar o tronco para ajudar.',
  },
];

const BUILTIN_MAP = DEFAULT_EXERCISES_DATA.reduce((acc, item) => {
  acc[item.name] = item;
  return acc;
}, {});

const DEFAULT_EXERCISES = DEFAULT_EXERCISES_DATA.map((e) => e.name);

const DEFAULT_ROUTINES = [
  {
    id: 'rt-push',
    name: 'Push',
    restSeconds: 90,
    exercises: [
      'Supino reto com barra',
      'Supino inclinado com halteres',
      'Desenvolvimento com halteres sentado',
      {
        type: 'superset',
        id: 'rt-ss-push1',
        a: 'Elevações laterais com halteres',
        b: 'Tríceps na polia com corda',
        restAfterRound: 90,
        restBetween: 0,
      },
    ],
  },
  {
    id: 'rt-pull',
    name: 'Pull',
    restSeconds: 90,
    exercises: [
      'Puxada na polia (agarre aberto)',
      'Remada apoiada no peito',
      'Remada baixa na polia',
      {
        type: 'superset',
        id: 'rt-ss-pull1',
        a: 'Face pull na polia',
        b: 'Curl com halteres em pé',
        restAfterRound: 90,
        restBetween: 0,
      },
    ],
  },
  {
    id: 'rt-legs',
    name: 'Legs',
    restSeconds: 120,
    exercises: [
      'Agachamento livre com barra',
      'Prensa de pernas (leg press)',
      'Peso morto romeno com barra (RDL)',
      {
        type: 'superset',
        id: 'rt-ss-legs1',
        a: 'Cadeira extensora',
        b: 'Cadeira flexora sentada',
        restAfterRound: 90,
        restBetween: 15,
      },
      'Gémeos em pé na máquina',
    ],
  },
];

const MUSCLE_GUIDES = {
  Peito: {
    volume: '10–18 séries/semana · 2× por semana · 6–15 reps',
    angles: [
      'Peitoral superior: banco a 15°–30° (a 45° o ombro anterior já rouba muito trabalho) ou polia de baixo para cima.',
      'Peitoral médio: banco reto (0°) com cotovelos a ~45°–60° do tronco — protege o ombro e aumenta o recrutamento.',
      'Peitoral inferior: supino declinado leve (-15° a -20°), fundos com tronco inclinado à frente ou cruzamento de polias de cima para baixo.',
    ],
    mistakes: 'Desligar a retração escapular em cima ou abrir demasiado os cotovelos a 90°.',
    starterRoutine: [
      'Supino reto com barra',
      'Supino inclinado com halteres',
      'Supino na máquina convergente',
      {
        type: 'superset',
        id: 'gen-ss-peito',
        a: 'Aberturas na polia (baixo para cima)',
        b: 'Aberturas na máquina (Peck Deck)',
        restAfterRound: 90,
        restBetween: 0,
      },
    ],
  },
  Costas: {
    volume: '12–20 séries/semana · 2× por semana · 6–15 reps',
    angles: [
      'Grande dorsal (largura): puxadas verticais e remadas com os cotovelos rentes ao tronco, puxando em direção às ancas.',
      'Costas superiores / trapézio médio: remadas apoiadas no peito ou polia baixa com cotovelos mais abertos (~45°–60°).',
      'Inclinação em remadas livres: 30°–45° mantém a gravidade útil sem forçar demasiado a lombar.',
    ],
    mistakes: 'Puxar só com o bíceps sem iniciar o movimento pelas escápulas.',
    starterRoutine: [
      'Puxada na polia (agarre aberto)',
      'Remada apoiada no peito',
      'Remada com halter (unilateral)',
      'Pulldown de braços retos na polia',
    ],
  },
  Ombros: {
    volume: '10–18 séries/semana · 2–3× por semana · 8–20 reps',
    angles: [
      'Deltóide anterior: banco do desenvolvimento a 75°–80° (menos stress que 90°) com cotovelos no plano escapular (~30° à frente).',
      'Deltóide lateral: eleva os braços ~20°–30° à frente do corpo (plano escapular) — na polia à altura do punho ganhas tensão logo no início.',
      'Deltóide posterior: polia à altura dos olhos no face pull ou Peck Deck invertido com braços paralelos ao chão.',
    ],
    mistakes: 'Rodar demasiado o polegar para baixo nas elevações laterais ou exagerar nas elevações frontais se já fazes muito supino.',
    starterRoutine: [
      'Desenvolvimento com halteres sentado',
      'Elevações laterais na polia',
      {
        type: 'superset',
        id: 'gen-ss-ombros',
        a: 'Elevações laterais com halteres',
        b: 'Face pull na polia',
        restAfterRound: 75,
        restBetween: 0,
      },
      'Peck Deck invertido (posterior)',
    ],
  },
  Quadríceps: {
    volume: '10–16 séries/semana · 2× por semana · 6–15 reps',
    angles: [
      'Ênfase máxima no quad: pés mais baixos na prensa/hack e maior flexão de joelho (elevar ligeiramente o calcanhar ajuda quem tem pouca mobilidade de tornozelo).',
      'No búlgaro: tronco ereto e passo mais curto carregam mais o quadríceps.',
      'Na cadeira extensora: encosto ligeiramente inclinado para trás (~100°–110°) favorece o alongamento do reto femoral.',
    ],
    mistakes: 'Encurtar a descida no agachamento ou deixar o quadril levantar do assento na prensa.',
    starterRoutine: [
      'Agachamento livre com barra',
      'Hack squat na máquina',
      'Agachamento búlgaro com halteres',
      'Cadeira extensora',
    ],
  },
  Isquiotibiais: {
    volume: '8–14 séries/semana · 2× por semana · 6–15 reps',
    angles: [
      'Flexora sentada vs. deitada: sentada coloca a anca fletida a ~90° (maior alongamento do posterior, geralmente mais eficaz para hipertrofia).',
      'No RDL: joelhos com flexão fixa de ~15°; desce apenas até a anca parar de recuar.',
    ],
    mistakes: 'Fazer apenas peso morto sem incluir uma cadeira flexora (ou vice-versa).',
    starterRoutine: [
      'Peso morto romeno com barra (RDL)',
      'Cadeira flexora sentada',
      'Mesa flexora deitada',
      'Flexora em pé (unilateral)',
    ],
  },
  Glúteos: {
    volume: '10–18 séries/semana · 2× por semana · 6–15 reps',
    angles: [
      'Extensão da anca (glúteo máximo): no hip thrust canelas verticais no topo (90° no joelho); no búlgaro tronco inclinado ~20°–30° com passo longo.',
      'Glúteo superior/médio: abdução na máquina com tronco ligeiramente inclinado à frente (~20°–30°) ou coice na polia em diagonal (~15°–30° para fora).',
    ],
    mistakes: 'Hiperestender a lombar no topo do hip thrust em vez de rodar a pélvis.',
    starterRoutine: [
      'Hip thrust com barra',
      'Peso morto romeno com halteres',
      'Agachamento búlgaro com halteres',
      {
        type: 'superset',
        id: 'gen-ss-gluteos',
        a: 'Coice de glúteo na polia',
        b: 'Abdução de anca na máquina',
        restAfterRound: 75,
        restBetween: 0,
      },
    ],
  },
  Bíceps: {
    volume: '8–14 séries/semana · 2× por semana · 8–15 reps',
    angles: [
      'Posição do ombro muda o estímulo: braço atrás do tronco (curl inclinado 45°–60° ou Bayesian na polia) alonga mais a cabeça longa.',
      'Braço à frente (curl Scott) coloca o pico de dificuldade na fase mais esticada com máxima estabilidade.',
      'Pegada neutra (martelo) enfatiza o braquial e o antebraço.',
    ],
    mistakes: 'Dar balanço com a lombar ou despencar o peso na descida.',
    starterRoutine: [
      'Curl inclinado com halteres',
      'Curl com barra EZ',
      'Curl martelo com halteres',
      'Curl na polia baixa',
    ],
  },
  Tríceps: {
    volume: '8–14 séries/semana · 2× por semana · 8–15 reps',
    angles: [
      'Cabeça longa: extensões acima da cabeça (polia baixa ou halter) geram mais hipertrofia porque esticam o tríceps ao máximo.',
      'Cabeça lateral/medial: pushdowns na polia com corda ou barra reta e cotovelos colados ao tronco.',
      'No tríceps francês: braços ligeiramente inclinados para trás (~15°–20°) mantêm tensão constante no topo.',
    ],
    mistakes: 'Fazer apenas pushdowns para baixo e nunca trabalhar o tríceps acima da cabeça.',
    starterRoutine: [
      'Extensão acima da cabeça na polia',
      'Tríceps francês com barra EZ',
      'Tríceps na polia com corda',
    ],
  },
  Gémeos: {
    volume: '8–14 séries/semana · 2–3× por semana · 10–20 reps',
    angles: [
      'Joelho esticado (em pé ou na prensa) prioriza o gastrocnémio.',
      'Joelho dobrado a 90° (sentado) isola o sóleo.',
    ],
    mistakes: 'Quicar rápido — faz pausa real de 1–2 segundos no alongamento máximo em baixo.',
    starterRoutine: [
      'Gémeos em pé na máquina',
      'Gémeos sentado na máquina',
      'Gémeos na prensa de pernas',
    ],
  },
  Core: {
    volume: '6–12 séries/semana · 2–3× por semana · 10–20 reps',
    angles: [
      'Flexão espinal com carga (abdominal na polia): mantém a anca fixa e enrola as costelas em direção à pélvis.',
      'Anti-extensão (roda abdominal / prancha) e anti-rotação (Pallof press) completam a estabilidade.',
    ],
    mistakes: 'Usar demasiado os flexores da anca ou fazer só séries infinitas sem progredir carga.',
    starterRoutine: [
      'Abdominal na polia alta',
      'Elevação de pernas pendurado',
      'Pallof press na polia',
      'Prancha (kg extra opcional)',
    ],
  },
};

const normalizeText = (str) =>
  String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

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

const isSupersetItem = (item) =>
  item && typeof item === 'object' && item.type === 'superset' && item.a && item.b;

const getExerciseInfo = (name, metaMap) => {
  const builtin = BUILTIN_MAP[name];
  const stored = metaMap?.[name];

  if (stored && typeof stored === 'object') {
    return {
      name,
      primary:
        Array.isArray(stored.primary) && stored.primary.length > 0
          ? stored.primary
          : builtin?.primary || ['Outro'],
      secondary: Array.isArray(stored.secondary)
        ? stored.secondary
        : builtin?.secondary || [],
      focus: stored.focus || builtin?.focus || 'Exercício personalizado',
      equipment: stored.equipment || builtin?.equipment || 'Personalizado',
      aliases: stored.aliases || builtin?.aliases || '',
      angle:
        stored.angle ||
        builtin?.angle ||
        'Ajusta a amplitude para não sentires desconforto articular.',
      cues:
        stored.cues ||
        builtin?.cues ||
        'Mantém controlo na descida e estabilidade no tronco.',
      mistakes:
        stored.mistakes ||
        builtin?.mistakes ||
        'Evita usar impulso ou sacrificar a técnica por carga.',
    };
  }

  if (builtin) return builtin;

  const fallbackMuscle =
    typeof stored === 'string' && stored.trim() ? stored.trim() : 'Outro';
  return {
    name,
    primary: [fallbackMuscle],
    secondary: [],
    focus: 'Exercício personalizado',
    equipment: 'Personalizado',
    aliases: '',
    angle: 'Mantém uma posição estável e amplitude confortável sem forçar articulações.',
    cues: 'Executa de forma controlada e regista o peso/reps para progredir gradualmente.',
    mistakes: 'Evita usar impulso excessivo.',
  };
};

const normalizeLoadedWorkout = (raw) => {
  const fallback = {
    exercises: DEFAULT_EXERCISES,
    exerciseMeta: {},
    routines: DEFAULT_ROUTINES,
    sets: [],
    defaultRestSeconds: 90,
    exerciseRest: {},
    activeSupersets: {},
  };

  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;

    const meta = {};
    if (parsed.exerciseMeta && typeof parsed.exerciseMeta === 'object') {
      Object.assign(meta, parsed.exerciseMeta);
    }

    const exercisesSet = new Set(DEFAULT_EXERCISES);
    if (Array.isArray(parsed.exercises)) {
      parsed.exercises.forEach((item) => {
        if (typeof item === 'string' && item.trim()) {
          exercisesSet.add(item.trim());
        } else if (
          item &&
          typeof item === 'object' &&
          typeof item.name === 'string' &&
          item.name.trim()
        ) {
          const cleanName = item.name.trim();
          exercisesSet.add(cleanName);
          if (typeof item.muscle === 'string' && item.muscle.trim() && !meta[cleanName]) {
            meta[cleanName] = item.muscle.trim();
          }
        }
      });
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
              Number.isFinite(Number(r.restSeconds)) && Number(r.restSeconds) >= 10
                ? Number(r.restSeconds)
                : 90,
            exercises: Array.isArray(r.exercises)
              ? r.exercises.filter(
                  (it) => (typeof it === 'string' && it.trim()) || isSupersetItem(it)
                )
              : [],
          }))
      : DEFAULT_ROUTINES;

    const defaultRestSeconds =
      Number.isFinite(Number(parsed.defaultRestSeconds)) &&
      Number(parsed.defaultRestSeconds) >= 5
        ? Math.round(Number(parsed.defaultRestSeconds))
        : 90;

    const exerciseRest =
      parsed.exerciseRest && typeof parsed.exerciseRest === 'object'
        ? parsed.exerciseRest
        : {};

    const activeSupersets =
      parsed.activeSupersets && typeof parsed.activeSupersets === 'object'
        ? parsed.activeSupersets
        : {};

    return {
      exercises: Array.from(exercisesSet),
      exerciseMeta: meta,
      routines: normalizedRoutines,
      sets: normalizedSets,
      defaultRestSeconds,
      exerciseRest,
      activeSupersets,
    };
  } catch (e) {
    return fallback;
  }
};

export default function TreinoScreen() {
  const todayKey = getLocalDateKey();

  const [tab, setTab] = useState('treinar'); // 'treinar' | 'rotinas' | 'historico' | 'guia'
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const [exercises, setExercises] = useState(DEFAULT_EXERCISES);
  const [exerciseMeta, setExerciseMeta] = useState({});
  const [routines, setRoutines] = useState(DEFAULT_ROUTINES);
  const [sets, setSets] = useState([]);
  const [defaultRestSeconds, setDefaultRestSeconds] = useState(90);
  const [exerciseRest, setExerciseRest] = useState({});
  const [activeSupersets, setActiveSupersets] = useState({});

  const [selectedRoutineId, setSelectedRoutineId] = useState(null);
  const [selectedExercise, setSelectedExercise] = useState(DEFAULT_EXERCISES[0]);

  // Formulário de registo de série
  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [rpeInput, setRpeInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [showExtraFields, setShowExtraFields] = useState(false);

  // Temporizador de descanso
  const [autoRest, setAutoRest] = useState(true);
  const [timerRemaining, setTimerRemaining] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerLabel, setTimerLabel] = useState('Descanso global');
  const timerEndRef = useRef(null);
  const timerFinishedRef = useRef(false);
  const hasLoadedTimerRef = useRef(false);

  // Modal: personalizar descanso
  const [restModalVisible, setRestModalVisible] = useState(false);
  const [globalRestInput, setGlobalRestInput] = useState('90');
  const [exRestInput, setExRestInput] = useState('');

  // Modal: escolher / criar exercício
  const [exerciseModalVisible, setExerciseModalVisible] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const [exMuscleFilter, setExMuscleFilter] = useState('Todos');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Peito');

  // Modal: guia de exercício (ângulos, músculos, descanso)
  const [guideModalVisible, setGuideModalVisible] = useState(false);
  const [guideExName, setGuideExName] = useState('');
  const [guideRestInput, setGuideRestInput] = useState('');

  // Modal: criar / editar superset (StrengthLog-style: 2 exercícios)
  const [supersetModalVisible, setSupersetModalVisible] = useState(false);
  const [ssContext, setSsContext] = useState('active'); // 'active' | 'routine'
  const [ssEditingId, setSsEditingId] = useState(null);
  const [ssA, setSsA] = useState('');
  const [ssB, setSsB] = useState('');
  const [ssRestRound, setSsRestRound] = useState('90');
  const [ssRestBetween, setSsRestBetween] = useState('0');
  const [ssPickSlot, setSsPickSlot] = useState(null); // null | 'a' | 'b'
  const [ssSearch, setSsSearch] = useState('');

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
  const [rtItems, setRtItems] = useState([]);
  const [rtSearch, setRtSearch] = useState('');
  const [rtNewExName, setRtNewExName] = useState('');
  const [rtNewExMuscle, setRtNewExMuscle] = useState('Peito');
  const [rtInlineSsMode, setRtInlineSsMode] = useState(false);
  const [rtSsA, setRtSsA] = useState('');
  const [rtSsB, setRtSsB] = useState('');
  const [rtSsRestRound, setRtSsRestRound] = useState('90');
  const [rtSsRestBetween, setRtSsRestBetween] = useState('0');
  const [rtSsPick, setRtSsPick] = useState(null); // null | 'a' | 'b'

  // Histórico expandido & Guia Muscular
  const [expandedDateKey, setExpandedDateKey] = useState(null);
  const [guideMuscle, setGuideMuscle] = useState('Peito');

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
          setDefaultRestSeconds(norm.defaultRestSeconds);
          setExerciseRest(norm.exerciseRest);
          setActiveSupersets(norm.activeSupersets);
          setSelectedExercise((prev) =>
            norm.exercises.includes(prev) ? prev : norm.exercises[0] || ''
          );
          if (!hasLoadedTimerRef.current) {
            hasLoadedTimerRef.current = true;
            setTimerRemaining(norm.defaultRestSeconds);
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, [])
  );

  // Tick preciso do temporizador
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

  const persistWorkout = async (overrides = {}) => {
    const payload = {
      exercises: overrides.exercises ?? exercises,
      exerciseMeta: overrides.exerciseMeta ?? exerciseMeta,
      routines: overrides.routines ?? routines,
      sets: overrides.sets ?? sets,
      defaultRestSeconds: overrides.defaultRestSeconds ?? defaultRestSeconds,
      exerciseRest: overrides.exerciseRest ?? exerciseRest,
      activeSupersets: overrides.activeSupersets ?? activeSupersets,
    };
    await AsyncStorage.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(payload));
  };

  const startRestTimer = (seconds, label = 'Descanso') => {
    const safeSec = Math.max(5, Math.round(seconds));
    timerFinishedRef.current = false;
    timerEndRef.current = Date.now() + safeSec * 1000;
    setTimerLabel(label);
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

  const resetRestTimer = (seconds = defaultRestSeconds, label = 'Descanso') => {
    timerEndRef.current = null;
    timerFinishedRef.current = false;
    setTimerRunning(false);
    setTimerLabel(label);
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

  const daySupersets = useMemo(
    () => (Array.isArray(activeSupersets[selectedDateKey]) ? activeSupersets[selectedDateKey] : []),
    [activeSupersets, selectedDateKey]
  );

  const activeSupersetForSelected = useMemo(
    () => daySupersets.find((ss) => ss.a === selectedExercise || ss.b === selectedExercise) || null,
    [daySupersets, selectedExercise]
  );

  const daySets = useMemo(
    () => sets.filter((s) => s.dateKey === selectedDateKey),
    [sets, selectedDateKey]
  );

  const dayVolume = useMemo(
    () => daySets.reduce((sum, s) => sum + s.weight * s.reps, 0),
    [daySets]
  );

  // Estímulo muscular do dia (primário = 1.0 série, secundário = 0.5 série)
  const dailyMuscleWork = useMemo(() => {
    const scores = {};
    daySets.forEach((s) => {
      const info = getExerciseInfo(s.exercise, exerciseMeta);
      (info.primary || []).forEach((m) => {
        if (m && m !== 'Outro') scores[m] = (scores[m] || 0) + 1;
      });
      (info.secondary || []).forEach((m) => {
        if (m && m !== 'Outro') scores[m] = (scores[m] || 0) + 0.5;
      });
    });

    const entries = Object.entries(scores)
      .map(([muscle, score]) => ({ muscle, score: round1(score) }))
      .sort((a, b) => b.score - a.score);
    const maxScore = entries.length > 0 ? Math.max(...entries.map((e) => e.score)) : 1;
    return entries.map((e) => ({ ...e, pct: Math.round((e.score / maxScore) * 100) }));
  }, [daySets, exerciseMeta]);

  const dailyMuscleScores = useMemo(
    () =>
      dailyMuscleWork.reduce((acc, item) => {
        acc[item.muscle] = item.score;
        return acc;
      }, {}),
    [dailyMuscleWork]
  );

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

  const selectedInfo = useMemo(
    () => getExerciseInfo(selectedExercise, exerciseMeta),
    [selectedExercise, exerciseMeta]
  );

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

  const preview1RM = useMemo(() => {
    const w = parseNum(weightInput);
    const r = parseNum(repsInput);
    if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) return 0;
    return calcEpley1RM(w, r);
  }, [weightInput, repsInput]);

  // Pesquisa inteligente sem acentos (PT + inglês + músculo + foco)
  const matchesQuery = useCallback(
    (exName, query) => {
      const q = normalizeText(query);
      if (!q) return true;
      const info = getExerciseInfo(exName, exerciseMeta);
      const haystack = normalizeText(
        [
          exName,
          info.aliases,
          info.focus,
          info.equipment,
          ...(info.primary || []),
          ...(info.secondary || []),
        ].join(' ')
      );
      return haystack.includes(q);
    },
    [exerciseMeta]
  );

  const filteredCatalog = useMemo(() => {
    return exercises.filter((name) => {
      const info = getExerciseInfo(name, exerciseMeta);
      if (
        exMuscleFilter !== 'Todos' &&
        !(info.primary || []).includes(exMuscleFilter) &&
        !(info.secondary || []).includes(exMuscleFilter)
      ) {
        return false;
      }
      return matchesQuery(name, exSearch);
    });
  }, [exercises, exerciseMeta, exMuscleFilter, exSearch, matchesQuery]);

  const filteredSsCatalog = useMemo(
    () => exercises.filter((name) => matchesQuery(name, ssSearch)),
    [exercises, ssSearch, matchesQuery]
  );

  const filteredRoutineCatalog = useMemo(
    () => exercises.filter((name) => matchesQuery(name, rtSearch)),
    [exercises, rtSearch, matchesQuery]
  );

  const muscleGuideExercises = useMemo(() => {
    const primary = [];
    const secondary = [];
    exercises.forEach((name) => {
      const info = getExerciseInfo(name, exerciseMeta);
      if ((info.primary || []).includes(guideMuscle)) primary.push(info);
      else if ((info.secondary || []).includes(guideMuscle)) secondary.push(info);
    });
    return { primary, secondary };
  }, [exercises, exerciseMeta, guideMuscle]);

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

        return { dateKey, items, volume: vol, routineNames, summaryExercises };
      });
  }, [sets]);

  const getEffectiveRestForExercise = (exName) => {
    if (exerciseRest[exName] != null && Number(exerciseRest[exName]) >= 5) {
      return { sec: Number(exerciseRest[exName]), label: `Ex.: ${exName}` };
    }
    if (selectedRoutine?.restSeconds) {
      return { sec: selectedRoutine.restSeconds, label: `Rotina: ${selectedRoutine.name}` };
    }
    return { sec: defaultRestSeconds, label: 'Descanso global' };
  };

  const handleSelectRoutine = async (routine) => {
    if (!routine) {
      setSelectedRoutineId(null);
      return;
    }
    setSelectedRoutineId(routine.id);

    // Importa automaticamente os supersets da rotina para o dia selecionado (sem duplicar)
    const routineSupersets = routine.exercises.filter(isSupersetItem);
    if (routineSupersets.length > 0) {
      const existing = Array.isArray(activeSupersets[selectedDateKey])
        ? activeSupersets[selectedDateKey]
        : [];
      const toAdd = routineSupersets
        .filter((rs) => !existing.some((ex) => ex.a === rs.a && ex.b === rs.b))
        .map((rs) => ({
          id: makeId('ss'),
          a: rs.a,
          b: rs.b,
          restAfterRound: rs.restAfterRound ?? routine.restSeconds ?? defaultRestSeconds,
          restBetween: rs.restBetween ?? 0,
        }));

      if (toAdd.length > 0) {
        const nextMap = {
          ...activeSupersets,
          [selectedDateKey]: [...existing, ...toAdd],
        };
        setActiveSupersets(nextMap);
        await persistWorkout({ activeSupersets: nextMap }).catch(() => {});
      }
    }

    const first = routine.exercises[0];
    if (typeof first === 'string') setSelectedExercise(first);
    else if (isSupersetItem(first)) setSelectedExercise(first.a);

    if (!timerRunning && routine.restSeconds) {
      setTimerRemaining(routine.restSeconds);
      setTimerLabel(`Rotina: ${routine.name}`);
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

    const ss = activeSupersetForSelected;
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
      supersetId: ss ? ss.id : null,
      supersetLabel: ss ? `${ss.a} + ${ss.b}` : '',
      time: now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
    };

    // Contagem antes de adicionar (para saber se fecha a ronda do superset)
    let countABefore = 0;
    let countBBefore = 0;
    if (ss) {
      daySets.forEach((s) => {
        if (s.supersetId === ss.id) {
          if (s.exercise === ss.a) countABefore += 1;
          else if (s.exercise === ss.b) countBBefore += 1;
        }
      });
    }

    const nextSets = [newSet, ...sets];
    setSets(nextSets);
    setNoteInput('');
    setRpeInput('');

    try {
      await persistWorkout({ sets: nextSets });

      if (ss) {
        const isA = selectedExercise === ss.a;
        const nextCountA = isA ? countABefore + 1 : countABefore;
        const nextCountB = isA ? countBBefore : countBBefore + 1;
        const partner = isA ? ss.b : ss.a;

        // Alterna automaticamente para o outro exercício do superset
        setSelectedExercise(partner);

        if (autoRest) {
          const roundComplete = nextCountA === nextCountB;
          if (roundComplete) {
            startRestTimer(ss.restAfterRound || defaultRestSeconds, 'Ronda Superset');
          } else if ((ss.restBetween || 0) > 0) {
            startRestTimer(ss.restBetween, isA ? 'Transição A→B' : 'Transição B→A');
          } else {
            resetRestTimer(0, 'Segue direto p/ o par');
          }
        }
      } else if (autoRest) {
        const eff = getEffectiveRestForExercise(selectedExercise);
        startRestTimer(eff.sec, eff.label);
      }
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível guardar a série.');
    }
  };

  // Gestão de Superset Ativo
  const openCreateActiveSuperset = () => {
    setSsContext('active');
    setSsEditingId(null);
    setSsA(selectedExercise || exercises[0] || '');
    setSsB('');
    setSsRestRound(String(defaultRestSeconds));
    setSsRestBetween('0');
    setSsSearch('');
    setSsPickSlot(null);
    setSupersetModalVisible(true);
  };

  const openEditActiveSuperset = (ss) => {
    setSsContext('active');
    setSsEditingId(ss.id);
    setSsA(ss.a);
    setSsB(ss.b);
    setSsRestRound(String(ss.restAfterRound ?? defaultRestSeconds));
    setSsRestBetween(String(ss.restBetween ?? 0));
    setSsSearch('');
    setSsPickSlot(null);
    setSupersetModalVisible(true);
  };

  const handleSaveSupersetModal = async () => {
    if (!ssA || !ssB) {
      Alert.alert('Escolhe 2 exercícios', 'Um superset junta exatamente 2 exercícios (A e B).');
      return;
    }
    if (ssA === ssB) {
      Alert.alert('Exercícios iguais', 'Escolhe dois exercícios diferentes.');
      return;
    }
    const rRound = parseNum(ssRestRound);
    const rBetween = parseNum(ssRestBetween);
    if (!Number.isFinite(rRound) || rRound < 0 || !Number.isFinite(rBetween) || rBetween < 0) {
      Alert.alert('Descanso inválido', 'Indica tempos em segundos (0 ou maior).');
      return;
    }

    if (ssContext === 'active') {
      const updated = {
        id: ssEditingId || makeId('ss'),
        a: ssA,
        b: ssB,
        restAfterRound: Math.round(rRound),
        restBetween: Math.round(rBetween),
      };

      const nextList = ssEditingId
        ? daySupersets.map((item) => (item.id === ssEditingId ? updated : item))
        : [updated, ...daySupersets];

      const nextMap = { ...activeSupersets, [selectedDateKey]: nextList };
      setActiveSupersets(nextMap);
      setSelectedExercise(ssA);
      setSupersetModalVisible(false);
      await persistWorkout({ activeSupersets: nextMap }).catch(() => {});
    }
  };

  const handleSwapSupersetOrder = async (ssId) => {
    const nextList = daySupersets.map((ss) =>
      ss.id === ssId ? { ...ss, a: ss.b, b: ss.a } : ss
    );
    const nextMap = { ...activeSupersets, [selectedDateKey]: nextList };
    setActiveSupersets(nextMap);
    await persistWorkout({ activeSupersets: nextMap }).catch(() => {});
  };

  const handleSplitSuperset = (ss) => {
    Alert.alert(
      'Separar superset?',
      'Os exercícios voltam a ficar normais (as séries já registadas mantêm-se).',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Separar',
          onPress: async () => {
            const nextList = daySupersets.filter((item) => item.id !== ss.id);
            const nextMap = { ...activeSupersets, [selectedDateKey]: nextList };
            setActiveSupersets(nextMap);
            await persistWorkout({ activeSupersets: nextMap }).catch(() => {});
          },
        },
      ]
    );
  };

  // Gestão do descanso global e por exercício
  const openRestModal = () => {
    setGlobalRestInput(String(defaultRestSeconds));
    setExRestInput(
      exerciseRest[selectedExercise] != null ? String(exerciseRest[selectedExercise]) : ''
    );
    setRestModalVisible(true);
  };

  const handleSaveRestSettings = async () => {
    const g = parseNum(globalRestInput);
    if (!Number.isFinite(g) || g < 5 || g > 900) {
      Alert.alert('Tempo inválido', 'O descanso global deve estar entre 5 e 900 segundos.');
      return;
    }

    const nextGlobal = Math.round(g);
    const nextExRest = { ...exerciseRest };

    if (exRestInput.trim() === '') {
      delete nextExRest[selectedExercise];
    } else {
      const exVal = parseNum(exRestInput);
      if (!Number.isFinite(exVal) || exVal < 5 || exVal > 900) {
        Alert.alert('Tempo inválido', 'O descanso do exercício deve estar entre 5 e 900 segundos.');
        return;
      }
      nextExRest[selectedExercise] = Math.round(exVal);
    }

    setDefaultRestSeconds(nextGlobal);
    setExerciseRest(nextExRest);
    setRestModalVisible(false);

    if (!timerRunning) {
      const effective = nextExRest[selectedExercise] ?? nextGlobal;
      setTimerRemaining(effective);
      setTimerLabel(
        nextExRest[selectedExercise] ? `Ex.: ${selectedExercise}` : 'Descanso global'
      );
    }

    await persistWorkout({
      defaultRestSeconds: nextGlobal,
      exerciseRest: nextExRest,
    }).catch(() => {});
  };

  // Guia de exercício
  const openGuideModal = (exName) => {
    setGuideExName(exName);
    setGuideRestInput(exerciseRest[exName] != null ? String(exerciseRest[exName]) : '');
    setGuideModalVisible(true);
  };

  const handleSaveGuideExerciseRest = async () => {
    const nextExRest = { ...exerciseRest };
    if (guideRestInput.trim() === '') {
      delete nextExRest[guideExName];
    } else {
      const val = parseNum(guideRestInput);
      if (!Number.isFinite(val) || val < 5 || val > 900) {
        Alert.alert('Tempo inválido', 'Indica entre 5 e 900 segundos (ou deixa em branco).');
        return;
      }
      nextExRest[guideExName] = Math.round(val);
    }
    setExerciseRest(nextExRest);
    await persistWorkout({ exerciseRest: nextExRest }).catch(() => {});
    Alert.alert('Guardado', 'Tempo de descanso deste exercício atualizado.');
  };

  // Editar / Remover séries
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
    await persistWorkout({ sets: nextSets }).catch(() => {});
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
          await persistWorkout({ sets: nextSets }).catch(() => {});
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
    const existing = exercises.find((e) => normalizeText(e) === normalizeText(clean));
    if (existing) {
      if (onAdded) onAdded(existing);
      return;
    }
    const nextExercises = [clean, ...exercises];
    const nextMeta = {
      ...exerciseMeta,
      [clean]: {
        primary: [muscle || 'Outro'],
        secondary: [],
        focus: 'Exercício personalizado',
        equipment: 'Personalizado',
      },
    };
    setExercises(nextExercises);
    setExerciseMeta(nextMeta);
    await persistWorkout({ exercises: nextExercises, exerciseMeta: nextMeta }).catch(() => {});
    if (onAdded) onAdded(clean);
  };

  // Rotinas
  const openCreateRoutine = () => {
    setEditingRoutineId(null);
    setRtName('');
    setRtRest(String(defaultRestSeconds));
    setRtItems([]);
    setRtSearch('');
    setRtNewExName('');
    setRtNewExMuscle('Peito');
    setRtInlineSsMode(false);
    setRtSsPick(null);
    setRoutineModalVisible(true);
  };

  const openEditRoutine = (routine) => {
    setEditingRoutineId(routine.id);
    setRtName(routine.name);
    setRtRest(String(routine.restSeconds || defaultRestSeconds));
    setRtItems([...routine.exercises]);
    setRtSearch('');
    setRtNewExName('');
    setRtNewExMuscle('Peito');
    setRtInlineSsMode(false);
    setRtSsPick(null);
    setRoutineModalVisible(true);
  };

  const addSingleToRoutine = (name) => {
    setRtItems((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const moveRoutineItem = (index, delta) => {
    setRtItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const tmp = copy[index];
      copy[index] = copy[target];
      copy[target] = tmp;
      return copy;
    });
  };

  const removeRoutineItem = (index) => {
    setRtItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const splitRoutineSuperset = (index) => {
    setRtItems((prev) => {
      const item = prev[index];
      if (!isSupersetItem(item)) return prev;
      const copy = [...prev];
      copy.splice(index, 1, item.a, item.b);
      return copy;
    });
  };

  const handleAddInlineRoutineSuperset = () => {
    if (!rtSsA || !rtSsB || rtSsA === rtSsB) {
      Alert.alert('Escolhe 2 exercícios diferentes', 'Define o par A e B do superset.');
      return;
    }
    const rRound = parseNum(rtSsRestRound);
    const rBet = parseNum(rtSsRestBetween);
    const newSs = {
      type: 'superset',
      id: makeId('rt-ss'),
      a: rtSsA,
      b: rtSsB,
      restAfterRound: Number.isFinite(rRound) && rRound >= 0 ? Math.round(rRound) : 90,
      restBetween: Number.isFinite(rBet) && rBet >= 0 ? Math.round(rBet) : 0,
    };
    setRtItems((prev) => [...prev, newSs]);
    setRtSsA('');
    setRtSsB('');
    setRtInlineSsMode(false);
    setRtSsPick(null);
  };

  const handleSaveRoutine = async () => {
    const cleanName = rtName.trim();
    if (!cleanName) {
      Alert.alert('Nome em falta', 'Dá um nome à rotina.');
      return;
    }
    if (rtItems.length === 0) {
      Alert.alert('Sem exercícios', 'Adiciona pelo menos 1 exercício ou superset.');
      return;
    }
    const restSec = parseNum(rtRest);
    if (!Number.isFinite(restSec) || restSec < 10) {
      Alert.alert('Descanso inválido', 'Indica pelo menos 10 segundos.');
      return;
    }

    let nextRoutines;
    if (editingRoutineId) {
      nextRoutines = routines.map((r) =>
        r.id === editingRoutineId
          ? { ...r, name: cleanName, restSeconds: Math.round(restSec), exercises: rtItems }
          : r
      );
    } else {
      nextRoutines = [
        ...routines,
        {
          id: makeId('rt'),
          name: cleanName,
          restSeconds: Math.round(restSec),
          exercises: rtItems,
        },
      ];
    }

    setRoutines(nextRoutines);
    setRoutineModalVisible(false);
    await persistWorkout({ routines: nextRoutines }).catch(() => {});
  };

  const handleDeleteRoutine = (routine) => {
    Alert.alert('Apagar rotina?', `"${routine.name}" será removida.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          const nextRoutines = routines.filter((r) => r.id !== routine.id);
          setRoutines(nextRoutines);
          if (selectedRoutineId === routine.id) setSelectedRoutineId(null);
          await persistWorkout({ routines: nextRoutines }).catch(() => {});
        },
      },
    ]);
  };

  const handleGenerateMuscleRoutine = async () => {
    const guide = MUSCLE_GUIDES[guideMuscle];
    if (!guide) return;
    const created = {
      id: makeId('rt'),
      name: `Foco ${guideMuscle}`,
      restSeconds: 90,
      exercises: guide.starterRoutine.map((it) =>
        isSupersetItem(it) ? { ...it, id: makeId('rt-ss') } : it
      ),
    };
    const nextRoutines = [created, ...routines];
    setRoutines(nextRoutines);
    await persistWorkout({ routines: nextRoutines }).catch(() => {});
    await handleSelectRoutine(created);
    setTab('treinar');
    Alert.alert(
      'Rotina criada',
      `"Foco ${guideMuscle}" foi adicionada às tuas rotinas e carregada no treino de hoje.`
    );
  };

  const guideInfo = guideExName ? getExerciseInfo(guideExName, exerciseMeta) : null;
  const activeGuideData = MUSCLE_GUIDES[guideMuscle];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Treino</Text>
          <Text style={styles.subtitle}>
            {exercises.length} exercícios · supersets, descanso e ângulos
          </Text>

          {/* Separadores internos */}
          <View style={styles.segmentRow}>
            {[
              { id: 'treinar', label: 'Treinar' },
              { id: 'rotinas', label: 'Rotinas' },
              { id: 'historico', label: 'Histórico' },
              { id: 'guia', label: 'Guia' },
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
              {/* Navegação de data */}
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

              {/* Temporizador de descanso personalizável */}
              <View style={[styles.card, timerRunning && styles.timerCardActive]}>
                <View style={styles.timerTopRow}>
                  <View style={styles.flex}>
                    <Text style={styles.summaryLabel} numberOfLines={1}>
                      {timerLabel}
                    </Text>
                    <Text style={[styles.timerDigits, timerRunning && styles.timerDigitsActive]}>
                      {formatTimer(timerRemaining)}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.iconPillBtn} onPress={openRestModal}>
                    <Ionicons name="settings-outline" size={16} color="#CBD5E1" />
                    <Text style={styles.iconPillText}>Personalizar</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.timerControlsRow}>
                  <TouchableOpacity
                    style={styles.timerIconBtn}
                    onPress={() => adjustRestTimer(-30)}
                  >
                    <Text style={styles.timerBtnSmallText}>-30s</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.timerIconBtn}
                    onPress={() => adjustRestTimer(-15)}
                  >
                    <Text style={styles.timerBtnSmallText}>-15s</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.timerMainBtn, timerRunning && styles.timerPauseBtn]}
                    onPress={() =>
                      timerRunning
                        ? pauseRestTimer()
                        : startRestTimer(
                            timerRemaining > 0
                              ? timerRemaining
                              : getEffectiveRestForExercise(selectedExercise).sec,
                            timerLabel
                          )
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
                    onPress={() => adjustRestTimer(15)}
                  >
                    <Text style={styles.timerBtnSmallText}>+15s</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.timerIconBtn}
                    onPress={() => adjustRestTimer(30)}
                  >
                    <Text style={styles.timerBtnSmallText}>+30s</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.timerIconBtn}
                    onPress={() => {
                      const eff = getEffectiveRestForExercise(selectedExercise);
                      resetRestTimer(eff.sec, eff.label);
                    }}
                  >
                    <Ionicons name="refresh" size={15} color="#CBD5E1" />
                  </TouchableOpacity>
                </View>

                <View style={styles.timerBottomRow}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.presetRow}
                  >
                    {REST_PRESETS.map((sec) => {
                      const active = defaultRestSeconds === sec;
                      return (
                        <TouchableOpacity
                          key={sec}
                          style={[styles.miniChip, active && styles.miniChipActive]}
                          onPress={async () => {
                            setDefaultRestSeconds(sec);
                            if (!timerRunning) {
                              setTimerRemaining(sec);
                              setTimerLabel('Descanso global');
                            }
                            await persistWorkout({ defaultRestSeconds: sec }).catch(() => {});
                          }}
                        >
                          <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                            {sec}s
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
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

              {/* Rotinas + botão rápido de Superset */}
              <View style={styles.routineBarRow}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalChips}
                  style={styles.flex}
                >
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
                </ScrollView>
                <TouchableOpacity
                  style={styles.addSsPill}
                  onPress={openCreateActiveSuperset}
                >
                  <Ionicons name="link-outline" size={16} color="#0F172A" />
                  <Text style={styles.addSsPillText}>+ Superset</Text>
                </TouchableOpacity>
              </View>

              {selectedRoutine && (
                <View style={[styles.card, styles.cardSpacedTop]}>
                  <Text style={styles.label}>Ficha: {selectedRoutine.name}</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalChips}
                  >
                    {selectedRoutine.exercises.map((item, idx) => {
                      if (isSupersetItem(item)) {
                        const isActive =
                          selectedExercise === item.a || selectedExercise === item.b;
                        return (
                          <TouchableOpacity
                            key={item.id || `rtss-${idx}`}
                            style={[styles.ssPillChip, isActive && styles.exChipActive]}
                            onPress={() => setSelectedExercise(item.a)}
                          >
                            <Text
                              style={[styles.exChipText, isActive && styles.exChipTextActive]}
                              numberOfLines={1}
                            >
                              SS: {item.a.split(' ')[0]} + {item.b.split(' ')[0]}
                            </Text>
                          </TouchableOpacity>
                        );
                      }
                      const active = selectedExercise === item;
                      return (
                        <TouchableOpacity
                          key={`${item}-${idx}`}
                          style={[styles.exChip, active && styles.exChipActive]}
                          onPress={() => setSelectedExercise(item)}
                        >
                          <Text
                            style={[styles.exChipText, active && styles.exChipTextActive]}
                            numberOfLines={1}
                          >
                            {item}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Supersets ativos do dia */}
              {daySupersets.map((ss) => {
                const countA = daySets.filter(
                  (s) => s.supersetId === ss.id && s.exercise === ss.a
                ).length;
                const countB = daySets.filter(
                  (s) => s.supersetId === ss.id && s.exercise === ss.b
                ).length;
                const completedRounds = Math.min(countA, countB);
                const statusText =
                  countA > countB
                    ? `Ronda ${completedRounds + 1}: falta B`
                    : countB > countA
                    ? `Ronda ${completedRounds + 1}: falta A`
                    : `${completedRounds} ${completedRounds === 1 ? 'ronda feita' : 'rondas feitas'}`;

                return (
                  <View key={ss.id} style={[styles.card, styles.supersetCard]}>
                    <View style={styles.ssHeader}>
                      <View style={styles.ssBadge}>
                        <Ionicons name="link-outline" size={13} color="#0F172A" />
                        <Text style={styles.ssBadgeText}>SUPERSET</Text>
                      </View>
                      <Text style={styles.ssStatus}>{statusText}</Text>
                      <View style={styles.ssHeaderIcons}>
                        <TouchableOpacity
                          style={styles.smallIconTap}
                          onPress={() => handleSwapSupersetOrder(ss.id)}
                        >
                          <Ionicons name="swap-vertical" size={17} color="#CBD5E1" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallIconTap}
                          onPress={() => openEditActiveSuperset(ss)}
                        >
                          <Ionicons name="timer-outline" size={17} color="#38BDF8" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallIconTap}
                          onPress={() => handleSplitSuperset(ss)}
                        >
                          <Ionicons name="cut-outline" size={17} color="#F87171" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {[
                      { slot: 'A', name: ss.a, count: countA },
                      { slot: 'B', name: ss.b, count: countB },
                    ].map((row) => {
                      const active = selectedExercise === row.name;
                      const info = getExerciseInfo(row.name, exerciseMeta);
                      return (
                        <TouchableOpacity
                          key={row.slot}
                          style={[styles.ssRow, active && styles.ssRowActive]}
                          onPress={() => setSelectedExercise(row.name)}
                        >
                          <View style={[styles.slotCircle, active && styles.slotCircleActive]}>
                            <Text style={[styles.slotText, active && styles.slotTextActive]}>
                              {row.slot}
                            </Text>
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.ssExName} numberOfLines={1}>
                              {row.name}
                            </Text>
                            <Text style={styles.ssExMeta}>
                              {info.primary.join(', ')} · {row.count}{' '}
                              {row.count === 1 ? 'série' : 'séries'}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.smallIconTap}
                            onPress={() => openGuideModal(row.name)}
                          >
                            <Ionicons
                              name="information-circle-outline"
                              size={19}
                              color="#94A3B8"
                            />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}

                    <Text style={styles.ssRestHint}>
                      Descanso após ronda: {ss.restAfterRound ?? defaultRestSeconds}s · Entre A→B:{' '}
                      {(ss.restBetween ?? 0) === 0 ? 'sem descanso' : `${ss.restBetween}s`}
                    </Text>
                  </View>
                );
              })}

              {/* Registar série */}
              <View style={[styles.card, styles.cardSpacedTop]}>
                {activeSupersetForSelected && (
                  <View style={styles.ssActiveBanner}>
                    <Ionicons name="link-outline" size={14} color="#38BDF8" />
                    <Text style={styles.ssActiveBannerText} numberOfLines={1}>
                      No Superset ({selectedExercise === activeSupersetForSelected.a ? 'A' : 'B'}) — ao registar avança para{' '}
                      {selectedExercise === activeSupersetForSelected.a
                        ? activeSupersetForSelected.b
                        : activeSupersetForSelected.a}
                    </Text>
                  </View>
                )}

                <View style={styles.exercisePickerRow}>
                  <TouchableOpacity
                    style={[styles.exercisePickerBtn, styles.flex]}
                    onPress={() => {
                      setExSearch('');
                      setExMuscleFilter('Todos');
                      setExerciseModalVisible(true);
                    }}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.label}>Exercício selecionado</Text>
                      <Text style={styles.selectedExName} numberOfLines={1}>
                        {selectedExercise}
                      </Text>
                      <Text style={styles.exMuscleTag} numberOfLines={1}>
                        {selectedInfo.primary.join(', ')}
                        {selectedInfo.secondary.length > 0
                          ? ` · sec.: ${selectedInfo.secondary.join(', ')}`
                          : ''}
                      </Text>
                    </View>
                    <Ionicons name="swap-horizontal" size={21} color="#22C55E" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.infoSquareBtn}
                    onPress={() => openGuideModal(selectedExercise)}
                  >
                    <Ionicons name="information-circle-outline" size={24} color="#38BDF8" />
                    <Text style={styles.infoSquareText}>Ângulos</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.anglePreview} numberOfLines={2}>
                  Dica: {selectedInfo.angle}
                </Text>

                {exerciseRest[selectedExercise] != null && (
                  <TouchableOpacity onPress={openRestModal}>
                    <Text style={styles.customRestBadge}>
                      Descanso deste exercício: {exerciseRest[selectedExercise]}s (toca para alterar)
                    </Text>
                  </TouchableOpacity>
                )}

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
                        placeholder="Ex.: banco 30° / pausa"
                        placeholderTextColor="#64748B"
                        value={noteInput}
                        onChangeText={setNoteInput}
                      />
                    </View>
                  </View>
                )}

                <TouchableOpacity style={styles.primaryButton} onPress={handleAddSet}>
                  <Text style={styles.primaryButtonText}>
                    {activeSupersetForSelected ? 'Registar série do superset' : 'Registar série'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Músculos trabalhados hoje */}
              {dailyMuscleWork.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Músculos trabalhados neste dia</Text>
                  <Text style={styles.muscleNote}>
                    Séries equivalentes (primário = 1,0 · secundário = 0,5) · toca num músculo para abrir o guia
                  </Text>
                  <MuscleMap
                    mode="heatmap"
                    scores={dailyMuscleScores}
                    onPressMuscle={(muscle) => {
                      if (MUSCLE_GUIDES[muscle]) {
                        setGuideMuscle(muscle);
                        setTab('guia');
                      }
                    }}
                  />
                  {dailyMuscleWork.map((item) => (
                    <View key={item.muscle} style={styles.muscleBarRow}>
                      <Text style={styles.muscleBarName}>{item.muscle}</Text>
                      <View style={styles.muscleBarTrack}>
                        <View style={[styles.muscleBarFill, { width: `${item.pct}%` }]} />
                      </View>
                      <Text style={styles.muscleBarVal}>{item.score}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Lista das séries do dia */}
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
                dayGroups.map((group) => {
                  const gInfo = getExerciseInfo(group.exercise, exerciseMeta);
                  const hasSs = group.items.some((s) => !!s.supersetId);
                  return (
                    <View key={group.exercise} style={styles.card}>
                      <TouchableOpacity
                        style={styles.groupHeader}
                        onPress={() => setSelectedExercise(group.exercise)}
                      >
                        <View style={styles.flex}>
                          <Text style={styles.groupTitle}>{group.exercise}</Text>
                          <Text style={styles.groupSub}>
                            {gInfo.primary.join(', ')} · {group.items.length}{' '}
                            {group.items.length === 1 ? 'série' : 'séries'} ·{' '}
                            {Math.round(group.volume)} kg
                            {hasSs ? ' · Superset' : ''}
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
                  );
                })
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
                  <Text style={styles.emptyText}>Ainda não tens rotinas.</Text>
                </View>
              ) : (
                routines.map((rt) => (
                  <View key={rt.id} style={styles.card}>
                    <View style={styles.routineHeader}>
                      <View style={styles.flex}>
                        <Text style={styles.groupTitle}>{rt.name}</Text>
                        <Text style={styles.groupSub}>
                          {rt.exercises.length} blocos · descanso {rt.restSeconds || 90}s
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

                    <View style={styles.routineListPreview}>
                      {rt.exercises.map((it, idx) =>
                        isSupersetItem(it) ? (
                          <Text key={it.id || `rt-p-${idx}`} style={styles.routineSsLine}>
                            • SS: {it.a} + {it.b} ({it.restAfterRound ?? 90}s ronda)
                          </Text>
                        ) : (
                          <Text key={`${it}-${idx}`} style={styles.routinePreviewLine}>
                            • {it}
                          </Text>
                        )
                      )}
                    </View>

                    <TouchableOpacity
                      style={[styles.secondaryButton, styles.mt10]}
                      onPress={async () => {
                        await handleSelectRoutine(rt);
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
                  <Text style={styles.emptyText}>Ainda não tens treinos guardados.</Text>
                </View>
              ) : (
                historyDays.map((day) => {
                  const expanded = expandedDateKey === day.dateKey;
                  return (
                    <View key={day.dateKey} style={styles.card}>
                      <TouchableOpacity
                        style={styles.historyHeader}
                        onPress={() => setExpandedDateKey(expanded ? null : day.dateKey)}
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

          {tab === 'guia' && activeGuideData && (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.horizontalChips, styles.mb12]}
              >
                {MUSCLE_GROUPS.map((m) => {
                  const active = guideMuscle === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.chip, active && styles.chipSelected]}
                      onPress={() => setGuideMuscle(m)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Guia: {guideMuscle}</Text>
                <Text style={styles.guideVolume}>{activeGuideData.volume}</Text>
                <Text style={styles.guideSubHeading}>Melhores ângulos e inclinação</Text>
                {activeGuideData.angles.map((tip, idx) => (
                  <Text key={idx} style={styles.guideTip}>
                    • {tip}
                  </Text>
                ))}
                <Text style={styles.guideSubHeading}>O que evitar</Text>
                <Text style={styles.guideMistake}>{activeGuideData.mistakes}</Text>

                <TouchableOpacity
                  style={[styles.primaryButton, styles.mt14]}
                  onPress={handleGenerateMuscleRoutine}
                >
                  <Text style={styles.primaryButtonText}>
                    Criar rotina focada em {guideMuscle}
                  </Text>
                </TouchableOpacity>
                <Text style={styles.guideDisclaimer}>
                  Orientações gerais de treino; ajusta amplitude e carga caso tenhas dor ou lesão.
                </Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Exercícios principais ({muscleGuideExercises.primary.length})
                </Text>
                {muscleGuideExercises.primary.map((info) => (
                  <TouchableOpacity
                    key={info.name}
                    style={styles.catalogRow}
                    onPress={() => openGuideModal(info.name)}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.catalogName}>{info.name}</Text>
                      <Text style={styles.catalogSub}>
                        {info.focus} · {info.equipment}
                      </Text>
                    </View>
                    <Ionicons name="information-circle-outline" size={20} color="#38BDF8" />
                  </TouchableOpacity>
                ))}
              </View>

              {muscleGuideExercises.secondary.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Trabalho secundário ({muscleGuideExercises.secondary.length})
                  </Text>
                  {muscleGuideExercises.secondary.map((info) => (
                    <TouchableOpacity
                      key={info.name}
                      style={styles.catalogRow}
                      onPress={() => openGuideModal(info.name)}
                    >
                      <View style={styles.flex}>
                        <Text style={styles.catalogName}>{info.name}</Text>
                        <Text style={styles.catalogSub}>
                          Primário: {info.primary.join(', ')} · {info.equipment}
                        </Text>
                      </View>
                      <Ionicons name="information-circle-outline" size={20} color="#94A3B8" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal: Escolher ou criar exercício (com pesquisa PT / EN / músculo sem acentos) */}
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
                <Text style={styles.modalTitle}>Escolher exercício ({filteredCatalog.length})</Text>
                <TouchableOpacity onPress={() => setExerciseModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <TextInput
                style={[styles.input, styles.mt10]}
                placeholder="Pesquisa em PT, inglês (bench, RDL) ou músculo..."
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
                {filteredCatalog.length === 0 ? (
                  <Text style={[styles.emptyText, styles.mt10]}>
                    Nenhum exercício encontrado. Cria-o abaixo!
                  </Text>
                ) : (
                  filteredCatalog.map((name) => {
                    const active = selectedExercise === name;
                    const info = getExerciseInfo(name, exerciseMeta);
                    return (
                      <View key={name} style={styles.catalogRow}>
                        <TouchableOpacity
                          style={styles.flex}
                          onPress={() => {
                            setSelectedExercise(name);
                            setExerciseModalVisible(false);
                          }}
                        >
                          <Text style={[styles.catalogName, active && styles.catalogNameActive]}>
                            {name}
                          </Text>
                          <Text style={styles.catalogSub}>
                            {info.primary.join(', ')}
                            {info.secondary.length > 0 ? ` · sec.: ${info.secondary.join(', ')}` : ''}
                            {exerciseRest[name] ? ` · ${exerciseRest[name]}s` : ''}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallIconTap}
                          onPress={() => {
                            setExerciseModalVisible(false);
                            setTimeout(() => openGuideModal(name), 220);
                          }}
                        >
                          <Ionicons name="information-circle-outline" size={21} color="#38BDF8" />
                        </TouchableOpacity>
                        {active && (
                          <Ionicons name="checkmark-circle" size={21} color="#22C55E" />
                        )}
                      </View>
                    );
                  })
                )}
              </View>

              <View style={[styles.card, styles.mt14]}>
                <Text style={styles.sectionTitle}>Criar novo exercício</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex.: Hip thrust smith"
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

      {/* Modal: Guia / Ângulos do exercício + descanso próprio */}
      <Modal
        visible={guideModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setGuideModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, styles.flex]}>{guideExName}</Text>
                <TouchableOpacity onPress={() => setGuideModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {guideInfo && (
                <>
                  <Text style={styles.modalSub}>
                    {guideInfo.focus} · {guideInfo.equipment}
                  </Text>

                  <View style={styles.card}>
                    <MuscleMap
                      mode="exercise"
                      scale={0.85}
                      primary={guideInfo.primary}
                      secondary={guideInfo.secondary}
                    />
                    <Text style={[styles.label, styles.mt10]}>Músculos primários</Text>
                    <Text style={styles.guidePrimaryText}>
                      {guideInfo.primary.join(', ')}
                    </Text>
                    {guideInfo.secondary.length > 0 && (
                      <>
                        <Text style={[styles.label, styles.mt10]}>Músculos secundários</Text>
                        <Text style={styles.guideTip}>{guideInfo.secondary.join(', ')}</Text>
                      </>
                    )}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Melhor ângulo / inclinação</Text>
                    <Text style={styles.guideTip}>{guideInfo.angle}</Text>
                    <Text style={[styles.sectionTitle, styles.mt14]}>Execução</Text>
                    <Text style={styles.guideTip}>{guideInfo.cues}</Text>
                    <Text style={[styles.sectionTitle, styles.mt14]}>Erro comum</Text>
                    <Text style={styles.guideMistake}>{guideInfo.mistakes}</Text>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Descanso deste exercício (s)</Text>
                    <Text style={styles.muscleNote}>
                      Em branco usa o descanso da rotina ou global ({defaultRestSeconds}s).
                    </Text>
                    <View style={styles.inputsRow}>
                      <TextInput
                        style={[styles.input, styles.flex]}
                        placeholder={`Ex.: 150 (global: ${defaultRestSeconds}s)`}
                        placeholderTextColor="#64748B"
                        keyboardType="number-pad"
                        value={guideRestInput}
                        onChangeText={setGuideRestInput}
                      />
                      <TouchableOpacity
                        style={styles.saveInlineBtn}
                        onPress={handleSaveGuideExerciseRest}
                      >
                        <Text style={styles.saveInlineText}>Guardar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryButton, styles.mt10]}
                    onPress={() => {
                      setSelectedExercise(guideExName);
                      setGuideModalVisible(false);
                      setTab('treinar');
                    }}
                  >
                    <Text style={styles.primaryButtonText}>Selecionar para treinar</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal: Personalizar Descanso Global e por Exercício */}
      <Modal
        visible={restModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setRestModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Personalizar descanso</Text>
                <TouchableOpacity onPress={() => setRestModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, styles.mt14]}>Descanso global padrão (segundos)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex.: 90, 150, 240"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={globalRestInput}
                onChangeText={setGlobalRestInput}
              />

              <Text style={[styles.label, styles.mt14]}>
                Específico para "{selectedExercise}" (opcional)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Deixa em branco para usar o global"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={exRestInput}
                onChangeText={setExRestInput}
              />
              {exRestInput !== '' && (
                <TouchableOpacity
                  style={styles.mt10}
                  onPress={() => setExRestInput('')}
                >
                  <Text style={styles.resetLink}>Repor para o descanso global</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.primaryButton, styles.mt14]}
                onPress={handleSaveRestSettings}
              >
                <Text style={styles.primaryButtonText}>Guardar tempos</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Modal: Criar / Editar Superset (2 exercícios — sem modal sobre modal) */}
      <Modal
        visible={supersetModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSupersetModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {ssPickSlot
                    ? `Escolher exercício ${ssPickSlot.toUpperCase()}`
                    : ssEditingId
                    ? 'Editar superset'
                    : 'Novo superset (A + B)'}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    ssPickSlot ? setSsPickSlot(null) : setSupersetModalVisible(false)
                  }
                >
                  <Ionicons name="close" size={26} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {ssPickSlot ? (
                <>
                  <TextInput
                    style={[styles.input, styles.mt10]}
                    placeholder="Pesquisar exercício (PT, EN ou músculo)..."
                    placeholderTextColor="#64748B"
                    value={ssSearch}
                    onChangeText={setSsSearch}
                  />
                  <View style={styles.listBox}>
                    {filteredSsCatalog.map((exName) => {
                      const info = getExerciseInfo(exName, exerciseMeta);
                      return (
                        <TouchableOpacity
                          key={exName}
                          style={styles.catalogRow}
                          onPress={() => {
                            if (ssPickSlot === 'a') setSsA(exName);
                            else setSsB(exName);
                            setSsPickSlot(null);
                            setSsSearch('');
                          }}
                        >
                          <View style={styles.flex}>
                            <Text style={styles.catalogName}>{exName}</Text>
                            <Text style={styles.catalogSub}>{info.primary.join(', ')}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.modalSub}>
                    Faz A e B seguidos. O timer inteligente sabe quando termina cada ronda.
                  </Text>

                  <Text style={styles.label}>Exercício A</Text>
                  <TouchableOpacity
                    style={[styles.exercisePickerBtn, styles.mb10]}
                    onPress={() => {
                      setSsSearch('');
                      setSsPickSlot('a');
                    }}
                  >
                    <Text style={styles.ssPickText} numberOfLines={1}>
                      {ssA || 'Toca para escolher A'}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  </TouchableOpacity>

                  <Text style={styles.label}>Exercício B</Text>
                  <TouchableOpacity
                    style={[styles.exercisePickerBtn, styles.mb10]}
                    onPress={() => {
                      setSsSearch('');
                      setSsPickSlot('b');
                    }}
                  >
                    <Text style={styles.ssPickText} numberOfLines={1}>
                      {ssB || 'Toca para escolher B'}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  </TouchableOpacity>

                  <View style={styles.inputsRow}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Descanso após ronda (s)</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="number-pad"
                        value={ssRestRound}
                        onChangeText={setSsRestRound}
                      />
                    </View>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Entre A→B (s, 0=direto)</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="number-pad"
                        value={ssRestBetween}
                        onChangeText={setSsRestBetween}
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryButton, styles.mt14]}
                    onPress={handleSaveSupersetModal}
                  >
                    <Text style={styles.primaryButtonText}>Guardar superset</Text>
                  </TouchableOpacity>
                </>
              )}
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

      {/* Modal: Criar / Editar Rotina (com suporte a supersets inline) */}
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
                Blocos da rotina ({rtItems.length})
              </Text>
              {rtItems.length === 0 ? (
                <Text style={styles.emptyText}>Adiciona exercícios ou um superset abaixo.</Text>
              ) : (
                <View style={styles.listBox}>
                  {rtItems.map((it, index) => (
                    <View
                      key={isSupersetItem(it) ? it.id : `${it}-${index}`}
                      style={styles.selectedRtRow}
                    >
                      <Text style={styles.setIndex}>{index + 1}.</Text>
                      <Text
                        style={[
                          styles.catalogName,
                          styles.flex,
                          isSupersetItem(it) && styles.ssTextBlue,
                        ]}
                        numberOfLines={2}
                      >
                        {isSupersetItem(it)
                          ? `SS: ${it.a} + ${it.b} (${it.restAfterRound ?? 90}s)`
                          : it}
                      </Text>
                      {isSupersetItem(it) && (
                        <TouchableOpacity
                          style={styles.rowIconBtn}
                          onPress={() => splitRoutineSuperset(index)}
                        >
                          <Ionicons name="cut-outline" size={16} color="#F87171" />
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => moveRoutineItem(index, -1)}
                      >
                        <Ionicons name="arrow-up" size={17} color="#94A3B8" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => moveRoutineItem(index, 1)}
                      >
                        <Ionicons name="arrow-down" size={17} color="#94A3B8" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowIconBtn}
                        onPress={() => removeRoutineItem(index)}
                      >
                        <Ionicons name="close-circle" size={19} color="#F87171" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* Adicionar Superset dentro da rotina */}
              <TouchableOpacity
                style={[styles.secondaryButton, styles.mt10]}
                onPress={() => {
                  setRtInlineSsMode((v) => !v);
                  setRtSsPick(null);
                }}
              >
                <Text style={styles.secondaryButtonText}>
                  {rtInlineSsMode ? 'Cancelar superset' : '+ Adicionar superset (A + B) à rotina'}
                </Text>
              </TouchableOpacity>

              {rtInlineSsMode && (
                <View style={[styles.card, styles.mt10]}>
                  {rtSsPick ? (
                    <>
                      <Text style={styles.label}>Escolher exercício {rtSsPick.toUpperCase()}</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Filtrar..."
                        placeholderTextColor="#64748B"
                        value={rtSearch}
                        onChangeText={setRtSearch}
                      />
                      <View style={styles.listBox}>
                        {filteredRoutineCatalog.slice(0, 15).map((exName) => (
                          <TouchableOpacity
                            key={exName}
                            style={styles.catalogRow}
                            onPress={() => {
                              if (rtSsPick === 'a') setRtSsA(exName);
                              else setRtSsB(exName);
                              setRtSsPick(null);
                              setRtSearch('');
                            }}
                          >
                            <Text style={styles.catalogName}>{exName}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity
                        style={[styles.exercisePickerBtn, styles.mb10]}
                        onPress={() => setRtSsPick('a')}
                      >
                        <Text style={styles.ssPickText}>{rtSsA || 'Escolher A'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.exercisePickerBtn, styles.mb10]}
                        onPress={() => setRtSsPick('b')}
                      >
                        <Text style={styles.ssPickText}>{rtSsB || 'Escolher B'}</Text>
                      </TouchableOpacity>
                      <View style={styles.inputsRow}>
                        <View style={styles.inputGroup}>
                          <Text style={styles.label}>Após ronda (s)</Text>
                          <TextInput
                            style={styles.input}
                            keyboardType="number-pad"
                            value={rtSsRestRound}
                            onChangeText={setRtSsRestRound}
                          />
                        </View>
                        <View style={styles.inputGroup}>
                          <Text style={styles.label}>Entre A→B (s)</Text>
                          <TextInput
                            style={styles.input}
                            keyboardType="number-pad"
                            value={rtSsRestBetween}
                            onChangeText={setRtSsRestBetween}
                          />
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={handleAddInlineRoutineSuperset}
                      >
                        <Text style={styles.primaryButtonText}>Inserir superset</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}

              <Text style={[styles.sectionTitle, styles.mt14]}>Adicionar exercício do catálogo</Text>
              <TextInput
                style={styles.input}
                placeholder="Filtrar (PT, EN ou músculo)..."
                placeholderTextColor="#64748B"
                value={rtSearch}
                onChangeText={setRtSearch}
              />
              <View style={[styles.chipsWrap, styles.mt10]}>
                {filteredRoutineCatalog.slice(0, 24).map((exName) => {
                  const chosen = rtItems.includes(exName);
                  return (
                    <TouchableOpacity
                      key={exName}
                      style={[styles.chip, chosen && styles.chipSelected]}
                      onPress={() => addSingleToRoutine(exName)}
                    >
                      <Text style={[styles.chipText, chosen && styles.chipTextSelected]}>
                        {chosen ? `✓ ${exName}` : `+ ${exName}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.card, styles.mt14]}>
                <Text style={styles.label}>Ou criar exercício novo e adicionar</Text>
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
                      setRtItems((prev) =>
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
  subtitle: { color: '#94A3B8', fontSize: 13, marginBottom: 14 },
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
  segmentText: { color: '#CBD5E1', fontWeight: '600', fontSize: 13 },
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
  cardSpacedTop: { marginTop: 10 },
  timerCardActive: { borderWidth: 1, borderColor: '#22C55E' },
  timerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  summaryLabel: { color: '#94A3B8', fontSize: 12 },
  timerDigits: { color: '#F8FAFC', fontSize: 28, fontWeight: '700' },
  timerDigitsActive: { color: '#22C55E' },
  iconPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  iconPillText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  timerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
    marginTop: 10,
  },
  timerIconBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  timerBtnSmallText: { color: '#CBD5E1', fontSize: 11, fontWeight: '700' },
  timerMainBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 8,
    width: 44,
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
  presetRow: { gap: 6, paddingRight: 6 },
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
  routineBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  addSsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 20,
  },
  addSsPillText: { color: '#0F172A', fontSize: 12, fontWeight: '700' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  horizontalChips: { gap: 8, paddingVertical: 2 },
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
  ssPillChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0C2D48',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  exChipActive: { backgroundColor: '#38BDF8', borderColor: '#38BDF8' },
  exChipText: { color: '#CBD5E1', fontSize: 13 },
  exChipTextActive: { color: '#0F172A', fontWeight: '700' },
  supersetCard: {
    borderWidth: 1,
    borderColor: '#38BDF8',
    marginTop: 8,
  },
  ssHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  ssBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ssBadgeText: { color: '#0F172A', fontSize: 10, fontWeight: '800' },
  ssStatus: { flex: 1, color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  ssHeaderIcons: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  smallIconTap: { padding: 6 },
  ssRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 6,
  },
  ssRowActive: { borderColor: '#22C55E' },
  slotCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotCircleActive: { backgroundColor: '#22C55E' },
  slotText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  slotTextActive: { color: '#0F172A' },
  ssExName: { color: '#F8FAFC', fontSize: 14, fontWeight: '600' },
  ssExMeta: { color: '#94A3B8', fontSize: 11, marginTop: 1 },
  ssRestHint: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  ssActiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0C2D48',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginBottom: 10,
  },
  ssActiveBannerText: { flex: 1, color: '#7DD3FC', fontSize: 12, fontWeight: '600' },
  exercisePickerRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  exercisePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  infoSquareBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  infoSquareText: { color: '#38BDF8', fontSize: 10, fontWeight: '700', marginTop: 2 },
  selectedExName: { color: '#F8FAFC', fontSize: 16, fontWeight: '700' },
  exMuscleTag: { color: '#22C55E', fontSize: 11, marginTop: 2 },
  anglePreview: { color: '#94A3B8', fontSize: 12, lineHeight: 17, marginBottom: 8 },
  customRestBadge: { color: '#38BDF8', fontSize: 11, fontWeight: '600', marginBottom: 8 },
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
    fontSize: 15,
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
  saveInlineBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  saveInlineText: { color: '#0F172A', fontWeight: '700', fontSize: 14 },
  muscleNote: { color: '#64748B', fontSize: 11, marginBottom: 8 },
  muscleBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 7,
  },
  muscleBarName: { color: '#CBD5E1', fontSize: 12, width: 88 },
  muscleBarTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#0F172A',
    borderRadius: 4,
    overflow: 'hidden',
  },
  muscleBarFill: { height: '100%', backgroundColor: '#22C55E', borderRadius: 4 },
  muscleBarVal: { color: '#22C55E', fontSize: 12, fontWeight: '700', width: 28, textAlign: 'right' },
  sectionHeading: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '600', marginBottom: 6 },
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
  routineListPreview: { marginTop: 6, gap: 3 },
  routinePreviewLine: { color: '#CBD5E1', fontSize: 13 },
  routineSsLine: { color: '#38BDF8', fontSize: 13, fontWeight: '600' },
  historyHeader: { flexDirection: 'row', alignItems: 'center' },
  historyBody: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  historyLine: { color: '#CBD5E1', fontSize: 13, marginBottom: 4 },
  historyExName: { color: '#F8FAFC', fontWeight: '600' },
  guideVolume: { color: '#22C55E', fontSize: 13, fontWeight: '700', marginBottom: 10 },
  guideSubHeading: { color: '#38BDF8', fontSize: 13, fontWeight: '700', marginTop: 6, marginBottom: 4 },
  guidePrimaryText: { color: '#22C55E', fontSize: 15, fontWeight: '700' },
  guideTip: { color: '#CBD5E1', fontSize: 13, lineHeight: 19, marginBottom: 4 },
  guideMistake: { color: '#FCA5A5', fontSize: 13, lineHeight: 19 },
  guideDisclaimer: { color: '#64748B', fontSize: 11, marginTop: 8, textAlign: 'center' },
  modalSafe: { flex: 1, backgroundColor: '#0F172A' },
  modalContent: { padding: 18, paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: { color: '#F8FAFC', fontSize: 21, fontWeight: '700' },
  modalSub: { color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 14 },
  listBox: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 6,
  },
  catalogName: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  catalogNameActive: { color: '#22C55E' },
  catalogSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  ssPickText: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  ssTextBlue: { color: '#38BDF8' },
  selectedRtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 4,
  },
  resetLink: { color: '#F87171', fontSize: 13, fontWeight: '600' },
  mt10: { marginTop: 10 },
  mt14: { marginTop: 14 },
  mb10: { marginBottom: 10 },
  mb12: { marginBottom: 12 },
});
