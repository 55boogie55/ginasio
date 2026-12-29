export const EQUIPMENT_OPTIONS = [
  { id: 'bodyweight', label: 'Peso corporal' },
  { id: 'bands', label: 'Elásticos' },
  { id: 'dumbbells', label: 'Halteres' },
  { id: 'bench', label: 'Banco' },
  { id: 'pullup_bar', label: 'Barra fixa' },
  { id: 'barbell', label: 'Barra / discos' },
  { id: 'cable', label: 'Polia' },
  { id: 'machine', label: 'Máquinas' },
];

// Padrão de movimento + equipamento obrigatório para os exercícios existentes
export const EXERCISE_TAGS = {
  // Peito
  'Supino reto com barra': { pattern: 'push_horizontal', equipment: ['barbell', 'bench'] },
  'Supino reto com halteres': { pattern: 'push_horizontal', equipment: ['dumbbells', 'bench'] },
  'Supino na máquina convergente': { pattern: 'push_horizontal', equipment: ['machine'] },
  'Supino inclinado com halteres': { pattern: 'push_incline', equipment: ['dumbbells', 'bench'] },
  'Supino inclinado com barra': { pattern: 'push_incline', equipment: ['barbell', 'bench'] },
  'Supino declinado com barra': { pattern: 'push_decline', equipment: ['barbell', 'bench'] },
  'Aberturas na máquina (Peck Deck)': { pattern: 'chest_fly', equipment: ['machine'] },
  'Aberturas na polia (alto para baixo)': { pattern: 'chest_fly', equipment: ['cable'] },
  'Aberturas na polia (baixo para cima)': { pattern: 'push_incline', equipment: ['cable'] },
  'Flexões de braços': { pattern: 'push_horizontal', equipment: ['bodyweight'] },
  'Fundos em paralelas (peito)': { pattern: 'push_decline', equipment: ['pullup_bar'] },

  // Costas
  'Puxada na polia (agarre aberto)': { pattern: 'pull_vertical', equipment: ['cable'] },
  'Puxada na polia (agarre neutro)': { pattern: 'pull_vertical', equipment: ['cable'] },
  'Elevações na barra (pull-up)': { pattern: 'pull_vertical', equipment: ['pullup_bar'] },
  'Chin-up (agarre supinado)': { pattern: 'pull_vertical', equipment: ['pullup_bar'] },
  'Remada com barra': { pattern: 'pull_horizontal', equipment: ['barbell'] },
  'Remada com halter (unilateral)': { pattern: 'pull_horizontal', equipment: ['dumbbells'] },
  'Remada baixa na polia': { pattern: 'pull_horizontal', equipment: ['cable'] },
  'Remada apoiada no peito': { pattern: 'pull_horizontal', equipment: ['machine'] },
  'Remada T-Bar / cavalinho': { pattern: 'pull_horizontal', equipment: ['barbell'] },
  'Pulldown de braços retos na polia': { pattern: 'lat_isolation', equipment: ['cable'] },

  // Ombros
  'Desenvolvimento com halteres sentado': { pattern: 'shoulder_press', equipment: ['dumbbells', 'bench'] },
  'Desenvolvimento militar com barra': { pattern: 'shoulder_press', equipment: ['barbell'] },
  'Desenvolvimento na máquina': { pattern: 'shoulder_press', equipment: ['machine'] },
  'Elevações laterais com halteres': { pattern: 'lateral_raise', equipment: ['dumbbells'] },
  'Elevações laterais na polia': { pattern: 'lateral_raise', equipment: ['cable'] },
  'Elevações frontais': { pattern: 'front_raise', equipment: ['dumbbells'] },
  'Face pull na polia': { pattern: 'rear_delt', equipment: ['cable'] },
  'Peck Deck invertido (posterior)': { pattern: 'rear_delt', equipment: ['machine'] },

  // Pernas & Glúteos
  'Agachamento livre com barra': { pattern: 'squat', equipment: ['barbell'] },
  'Agachamento frontal': { pattern: 'squat', equipment: ['barbell'] },
  'Hack squat na máquina': { pattern: 'squat', equipment: ['machine'] },
  'Prensa de pernas (leg press)': { pattern: 'squat', equipment: ['machine'] },
  'Agachamento búlgaro com halteres': { pattern: 'lunge', equipment: ['dumbbells'] },
  'Passadas / Afundos (lunges)': { pattern: 'lunge', equipment: ['dumbbells'] },
  'Cadeira extensora': { pattern: 'quad_isolation', equipment: ['machine'] },
  'Sissy squat / apoio': { pattern: 'quad_isolation', equipment: ['bodyweight'] },
  'Peso morto romeno com barra (RDL)': { pattern: 'hinge', equipment: ['barbell'] },
  'Peso morto romeno com halteres': { pattern: 'hinge', equipment: ['dumbbells'] },
  'Peso morto convencional': { pattern: 'hinge', equipment: ['barbell'] },
  'Cadeira flexora sentada': { pattern: 'ham_curl', equipment: ['machine'] },
  'Mesa flexora deitada': { pattern: 'ham_curl', equipment: ['machine'] },
  'Flexora em pé (unilateral)': { pattern: 'ham_curl', equipment: ['machine'] },
  'Hip thrust com barra': { pattern: 'glute_bridge', equipment: ['barbell', 'bench'] },
  'Hip thrust na máquina': { pattern: 'glute_bridge', equipment: ['machine'] },
  'Ponte de glúteos (glute bridge)': { pattern: 'glute_bridge', equipment: ['bodyweight'] },
  'Coice de glúteo na polia': { pattern: 'glute_isolation', equipment: ['cable'] },
  'Abdução de anca na máquina': { pattern: 'glute_abduction', equipment: ['machine'] },

  // Braços, Gémeos, Core
  'Curl com halteres em pé': { pattern: 'biceps_curl', equipment: ['dumbbells'] },
  'Curl inclinado com halteres': { pattern: 'biceps_curl', equipment: ['dumbbells', 'bench'] },
  'Curl com barra EZ': { pattern: 'biceps_curl', equipment: ['barbell'] },
  'Curl martelo com halteres': { pattern: 'biceps_curl', equipment: ['dumbbells'] },
  'Curl na polia baixa': { pattern: 'biceps_curl', equipment: ['cable'] },
  'Curl Scott / preacher': { pattern: 'biceps_curl', equipment: ['machine'] },
  'Tríceps na polia com corda': { pattern: 'triceps_ext', equipment: ['cable'] },
  'Tríceps na polia com barra reta': { pattern: 'triceps_ext', equipment: ['cable'] },
  'Tríceps francês com barra EZ': { pattern: 'triceps_overhead', equipment: ['barbell', 'bench'] },
  'Extensão acima da cabeça na polia': { pattern: 'triceps_overhead', equipment: ['cable'] },
  'Extensão com halter (overhead)': { pattern: 'triceps_overhead', equipment: ['dumbbells'] },
  'Fundos para tríceps': { pattern: 'triceps_ext', equipment: ['bodyweight'] },
  'Gémeos em pé na máquina': { pattern: 'calf', equipment: ['machine'] },
  'Gémeos sentado na máquina': { pattern: 'calf', equipment: ['machine'] },
  'Gémeos na prensa de pernas': { pattern: 'calf', equipment: ['machine'] },
  'Abdominal na polia alta': { pattern: 'core_flex', equipment: ['cable'] },
  'Elevação de pernas pendurado': { pattern: 'core_flex', equipment: ['pullup_bar'] },
  'Prancha (kg extra opcional)': { pattern: 'core_stability', equipment: ['bodyweight'] },
  'Roda abdominal (ab wheel)': { pattern: 'core_stability', equipment: ['bodyweight'] },
  'Pallof press na polia': { pattern: 'core_stability', equipment: ['cable'] },
};

// Equivalentes dedicados para treino em casa (peso corporal / elásticos)
export const HOME_EXTRA_EXERCISES = [
  { name: 'Flexões declinadas (pés elevados)', pattern: 'push_incline', equipment: ['bodyweight'], primary: ['Peito'], secondary: ['Ombros', 'Tríceps'] },
  { name: 'Flexões inclinadas (mãos elevadas)', pattern: 'push_decline', equipment: ['bodyweight'], primary: ['Peito'], secondary: ['Tríceps', 'Ombros'] },
  { name: 'Flexões diamante', pattern: 'triceps_ext', equipment: ['bodyweight'], primary: ['Tríceps'], secondary: ['Peito'] },
  { name: 'Aberturas com elástico', pattern: 'chest_fly', equipment: ['bands'], primary: ['Peito'], secondary: ['Ombros'] },
  { name: 'Pike push-up (ombros)', pattern: 'shoulder_press', equipment: ['bodyweight'], primary: ['Ombros'], secondary: ['Tríceps'] },
  { name: 'Elevações laterais com elástico', pattern: 'lateral_raise', equipment: ['bands'], primary: ['Ombros'], secondary: [] },
  { name: 'Face pull com elástico', pattern: 'rear_delt', equipment: ['bands'], primary: ['Ombros'], secondary: ['Costas'] },
  { name: 'Puxada alta com elástico', pattern: 'pull_vertical', equipment: ['bands'], primary: ['Costas'], secondary: ['Bíceps'] },
  { name: 'Remada com elástico', pattern: 'pull_horizontal', equipment: ['bands'], primary: ['Costas'], secondary: ['Bíceps'] },
  { name: 'Remada invertida (mesa / barra baixa)', pattern: 'pull_horizontal', equipment: ['bodyweight'], primary: ['Costas'], secondary: ['Bíceps'] },
  { name: 'Agachamento livre (peso corporal)', pattern: 'squat', equipment: ['bodyweight'], primary: ['Quadríceps'], secondary: ['Glúteos', 'Core'] },
  { name: 'Agachamento búlgaro (sem peso)', pattern: 'lunge', equipment: ['bodyweight'], primary: ['Quadríceps'], secondary: ['Glúteos', 'Isquiotibiais'] },
  { name: 'Good morning com elástico', pattern: 'hinge', equipment: ['bands'], primary: ['Isquiotibiais'], secondary: ['Glúteos', 'Costas'] },
  { name: 'Deslize de calcanhar (chão)', pattern: 'ham_curl', equipment: ['bodyweight'], primary: ['Isquiotibiais'], secondary: ['Glúteos'] },
  { name: 'Ponte de glúteos unilateral', pattern: 'glute_bridge', equipment: ['bodyweight'], primary: ['Glúteos'], secondary: ['Isquiotibiais'] },
  { name: 'Abdução lateral com elástico', pattern: 'glute_abduction', equipment: ['bands'], primary: ['Glúteos'], secondary: [] },
  { name: 'Curl de bíceps com elástico', pattern: 'biceps_curl', equipment: ['bands'], primary: ['Bíceps'], secondary: [] },
  { name: 'Tríceps acima da cabeça com elástico', pattern: 'triceps_overhead', equipment: ['bands'], primary: ['Tríceps'], secondary: [] },
  { name: 'Gémeos no degrau (unilateral)', pattern: 'calf', equipment: ['bodyweight'], primary: ['Gémeos'], secondary: [] },
  { name: 'Crunch abdominal no chão', pattern: 'core_flex', equipment: ['bodyweight'], primary: ['Core'], secondary: [] },
];

export function suggestSubstitutes(
  targetName,
  availableEquipment = ['bodyweight'],
  catalogNames = [],
  getExerciseInfoFn,
  excludeNames = []
) {
  const allowed = new Set([...availableEquipment, 'bodyweight']);
  const excluded = new Set([targetName, ...excludeNames]);
  const targetInfo = getExerciseInfoFn(targetName);
  const targetTag = EXERCISE_TAGS[targetName] || {};

  // Junta o catálogo principal + equivalentes de casa
  const candidatesMap = new Map();
  catalogNames.forEach((name) => {
    const info = getExerciseInfoFn(name);
    const tag = EXERCISE_TAGS[name] || { pattern: null, equipment: ['bodyweight'] };
    candidatesMap.set(name, {
      name,
      pattern: tag.pattern,
      equipment: tag.equipment,
      primary: info.primary || [],
      secondary: info.secondary || [],
    });
  });

  HOME_EXTRA_EXERCISES.forEach((ex) => {
    if (!candidatesMap.has(ex.name)) candidatesMap.set(ex.name, ex);
  });

  return Array.from(candidatesMap.values())
    .filter((cand) => !excluded.has(cand.name))
    .filter((cand) => cand.equipment.every((eq) => allowed.has(eq)))
    .map((cand) => {
      let score = 0;
      if (targetTag.pattern && cand.pattern === targetTag.pattern) score += 50;

      cand.primary.forEach((m) => {
        if ((targetInfo.primary || []).includes(m)) score += 25;
        else if ((targetInfo.secondary || []).includes(m)) score += 8;
      });

      cand.secondary.forEach((m) => {
        if ((targetInfo.primary || []).includes(m)) score += 6;
        else if ((targetInfo.secondary || []).includes(m)) score += 3;
      });

      return { ...cand, score };
    })
    .filter((cand) => cand.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
