import {
  BackendRecompCalculation,
  FoodItem,
  KenyanCity,
  LabBiomarkerRecord,
  BiometricEntry,
  LabHistoryEntry,
  MealSlot,
  OffProtocolMealProposal,
  PriceSpikeUpdate,
  TierConfig,
  UserProfile,
} from "../types";
import { SEEDED_FOODS } from "../data/foods";
import { classifyBiomarkerValue, DIAGNOSTIC_TESTS } from "../data/labsAndSupplements";

const STORAGE_KEYS = {
  CUSTOM_FOODS: "kkr_custom_foods_v1",
  PRICE_OVERRIDES: "kkr_price_overrides_v1",
  LAST_PRICE_SYNC: "kkr_last_price_sync_v1",
  PROFILE: "kkr_user_profile_v1",
  LABS: "kkr_lab_records_v1",
  LAB_HISTORY: "kkr_lab_history_v1",
  BIOMETRICS: "kkr_biometric_logs_v1",
  THEME: "kkr_theme_v1",
  MEALS: "kkr_day_meals_v1",
};

export interface LookupOnlineResult {
  food: FoodItem;
  sources: Array<{ url: string; title?: string }>;
  verifiedAt: string;
}

export interface PriceSpikeAgentResult {
  marketNote: string;
  updates: PriceSpikeUpdate[];
  sources: Array<{ url: string; title?: string }>;
  syncedAt: string;
  displayLabel: string;
}

export function loadCustomFoods(): FoodItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_FOODS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FoodItem[];
    return parsed.map((f) => ({
      ...f,
      category:
        (f.category as string) === "Tubers & Ugali"
          ? "Healthy Carbs & Starches"
          : f.category,
    }));
  } catch {
    return [];
  }
}

export function saveCustomFood(food: FoodItem): FoodItem[] {
  const existing = loadCustomFoods().filter((f) => f.id !== food.id);
  const next = [food, ...existing];
  localStorage.setItem(STORAGE_KEYS.CUSTOM_FOODS, JSON.stringify(next));
  return next;
}

export function loadPriceOverrides(): Record<string, { marikiti: number; supermarket: number }> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRICE_OVERRIDES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function savePriceOverrides(
  overrides: Record<string, { marikiti: number; supermarket: number }>
): void {
  const existing = loadPriceOverrides();
  const merged = { ...existing, ...overrides };
  localStorage.setItem(STORAGE_KEYS.PRICE_OVERRIDES, JSON.stringify(merged));
}

export function getAllFoods(): FoodItem[] {
  const custom = loadCustomFoods();
  const overrides = loadPriceOverrides();
  const combined = [...custom, ...SEEDED_FOODS];
  return combined.map((f) => {
    const ov = overrides[f.id];
    if (!ov) return f;
    return {
      ...f,
      price_kes_per_kg_marikiti: ov.marikiti,
      price_kes_per_kg_supermarket: ov.supermarket,
    };
  });
}

export function getLastPriceSync(): { syncedAt: string; label: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LAST_PRICE_SYNC);
    return raw ? JSON.parse(raw) : { syncedAt: "2026-12-10T08:00:00.000Z", label: "Prices Updated: Dec 2026" };
  } catch {
    return { syncedAt: "2026-12-10T08:00:00.000Z", label: "Prices Updated: Dec 2026" };
  }
}

/**
 * Calls the backend Gemini API endpoint with Google Search Grounding
 * (/api/lookup-food) using GEMINI_API_KEY on the server.
 */
export async function lookupMissingFoodOnline(query: string): Promise<LookupOnlineResult> {
  const response = await fetch("/api/lookup-food", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Lookup failed (${response.status})`);
  }

  const rawFood = payload.food;
  const slug = query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  const normalizedCategory = [
    "Kenyan Greens",
    "Proteins & Organs",
    "Fats, Coconut & Spices",
    "Dairy, Nuts & Seeds",
    "Healthy Carbs & Starches",
    "Vitamin C Fruits",
    "Alert Reference",
  ].includes(rawFood.category)
    ? rawFood.category
    : "Proteins & Organs";

  const cookingState = ["cooked", "raw", "ready"].includes(rawFood.cooking_state)
    ? rawFood.cooking_state
    : "cooked";

  const carbs = Math.max(0, Number(rawFood.carbs_g) || 0);
  const fiber = Math.max(0, Number(rawFood.fiber_g) || 0);
  const netCarbs =
    typeof rawFood.net_carbs_g === "number" && !Number.isNaN(rawFood.net_carbs_g)
      ? Math.max(0, Number(rawFood.net_carbs_g))
      : Math.max(0, Number((carbs - fiber).toFixed(1)));

  const food: FoodItem = {
    id: `web_${slug}_${Date.now()}`,
    name: String(rawFood.name || query),
    swahili_name: rawFood.swahili_name ? String(rawFood.swahili_name) : undefined,
    cooking_state: cookingState as FoodItem["cooking_state"],
    category: normalizedCategory as FoodItem["category"],
    kcal: Math.round(Number(rawFood.kcal) || 0),
    protein_g: Number((Number(rawFood.protein_g) || 0).toFixed(1)),
    fat_g: Number((Number(rawFood.fat_g) || 0).toFixed(1)),
    carbs_g: Number(carbs.toFixed(1)),
    fiber_g: Number(fiber.toFixed(1)),
    net_carbs_g: Number(netCarbs.toFixed(1)),
    gi_rating: Math.min(100, Math.max(0, Math.round(Number(rawFood.gi_rating) || 0))),
    vit_c_mg: Math.round(Number(rawFood.vit_c_mg) || 0),
    magnesium_mg: Math.round(Number(rawFood.magnesium_mg) || 0),
    potassium_mg: Math.round(Number(rawFood.potassium_mg) || 0),
    zinc_mg: Number((Number(rawFood.zinc_mg) || 0).toFixed(1)),
    iron_mg: Number((Number(rawFood.iron_mg) || 0).toFixed(1)),
    calcium_mg: Math.round(Number(rawFood.calcium_mg) || 0),
    price_kes_per_kg_marikiti: Math.max(20, Math.round(Number(rawFood.price_kes_per_kg_marikiti) || 350)),
    price_kes_per_kg_supermarket: Math.max(25, Math.round(Number(rawFood.price_kes_per_kg_supermarket) || 450)),
    unit_hint: rawFood.unit_hint ? String(rawFood.unit_hint) : "100g portion",
    is_keto_safe: Boolean(rawFood.is_keto_safe),
    is_anti_inflammatory: Boolean(rawFood.is_anti_inflammatory),
    source: "web_verified",
    source_urls: Array.isArray(payload.sources) ? payload.sources : [],
    notes: rawFood.notes ? String(rawFood.notes) : "Web-verified via Google Search Grounding.",
  };

  return {
    food,
    sources: Array.isArray(payload.sources) ? payload.sources : [],
    verifiedAt: payload.verifiedAt || new Date().toISOString(),
  };
}

export async function analyzeOffProtocolMealOnline(params: {
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
  textNote?: string;
  occasionContext?: string;
  mealSlot: MealSlot;
  tierStyle: string;
  netCarbCap: number;
  remainingBudgetKes: number;
  dinnerEntries: Array<{
    instanceId: string;
    name: string;
    grams: number;
    kcal: number;
    netCarbsG: number;
    costKes: number;
  }>;
}): Promise<OffProtocolMealProposal> {
  const response = await fetch("/api/off-protocol-meal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Off-protocol meal analysis failed (${response.status})`);
  }
  return payload.proposal as OffProtocolMealProposal;
}

export function createOffProtocolFoodItem(proposal: OffProtocolMealProposal): FoodItem {
  const grams = Math.max(50, Math.round(proposal.totals.grams || 250));
  const factor = 100 / grams;
  const pricePerKg = Math.max(100, Math.round((proposal.totals.costKes / grams) * 1000));

  return {
    id: `offplan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: `${proposal.mealTitle} (Off-Plan)`,
    cooking_state: "ready",
    category: "Alert Reference",
    kcal: Math.round(proposal.totals.kcal * factor),
    protein_g: Number((proposal.totals.protein_g * factor).toFixed(1)),
    fat_g: Number((proposal.totals.fat_g * factor).toFixed(1)),
    carbs_g: Number((proposal.totals.carbs_g * factor).toFixed(1)),
    fiber_g: Number((proposal.totals.fiber_g * factor).toFixed(1)),
    net_carbs_g: Number((proposal.totals.net_carbs_g * factor).toFixed(1)),
    gi_rating: proposal.totals.net_carbs_g > 25 ? 72 : 35,
    vit_c_mg: Math.round(proposal.totals.vit_c_mg * factor),
    magnesium_mg: 25,
    potassium_mg: 240,
    zinc_mg: 1.4,
    iron_mg: 1.5,
    calcium_mg: 30,
    price_kes_per_kg_marikiti: pricePerKg,
    price_kes_per_kg_supermarket: pricePerKg,
    unit_hint: `${grams}g meal`,
    is_keto_safe: proposal.totals.net_carbs_g <= 15 && !proposal.totals.hasInflammatory,
    is_anti_inflammatory: !proposal.totals.hasInflammatory,
    inflammatory_flag: proposal.totals.hasInflammatory ? "refined_grain" : undefined,
    source: "web_verified",
    notes: `${proposal.occasionContext}: ${proposal.impactSummary}`,
  };
}

export async function runPriceSpikeAgentOnline(
  items: Array<{ foodId: string; name: string; marikiti: number; supermarket: number }>
): Promise<PriceSpikeAgentResult> {
  const response = await fetch("/api/price-spike-agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Price-spike check failed (${response.status})`);
  }

  localStorage.setItem(
    STORAGE_KEYS.LAST_PRICE_SYNC,
    JSON.stringify({
      syncedAt: payload.syncedAt || new Date().toISOString(),
      label: payload.displayLabel || "Prices Checked Today",
    })
  );

  return payload as PriceSpikeAgentResult;
}

export async function fetchRecompCoachInsightOnline(params: {
  goal: string;
  physiqueFocus: string;
  weightKg: number;
  targetWeightKg: number;
  weeklyWeightRateKg: number;
  weeklyWaistRateCm: number;
  kcalTarget: number;
  trainingDaysPerWeek: number;
}): Promise<{ coachAdvice: string; mealTip: string; gymTip: string }> {
  const response = await fetch("/api/recomp-coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Coach insight failed (${response.status})`);
  }
  return payload as { coachAdvice: string; mealTip: string; gymTip: string };
}

export async function calculateRecompPlanOnBackend(
  profile: UserProfile,
  baseTier: TierConfig,
  biometrics: BiometricEntry[],
  observedAvgIntakeKcal?: number | null
): Promise<BackendRecompCalculation> {
  const response = await fetch("/api/recomp-calculator", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sex: profile.sex,
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      targetWeightKg: profile.targetWeightKg,
      waistCm: profile.waistCm,
      neckCm: profile.neckCm,
      hipCm: profile.hipCm,
      bodyFatPctOverride: profile.bodyFatPctOverride,
      lifestyleActivity: profile.lifestyleActivity,
      dailySteps: profile.dailySteps,
      trainingDaysPerWeek: profile.trainingDaysPerWeek,
      sessionDurationMin: profile.sessionDurationMin,
      cardioMinutesPerWeek: profile.cardioMinutesPerWeek,
      goal: profile.goal,
      physiqueFocus: profile.physiqueFocus,
      physiqueFocuses:
        profile.physiqueFocuses && profile.physiqueFocuses.length > 0
          ? profile.physiqueFocuses
          : [profile.physiqueFocus],
      customPhysiqueNotes: profile.customPhysiqueNotes,
      calorieControlMode: profile.calorieControlMode,
      targetRateKgPerWeek: profile.targetRateKgPerWeek,
      customCalorieDelta: profile.customCalorieDelta,
      manualKcalTarget: profile.manualKcalTarget,
      proteinPerKgLbm: profile.proteinPerKgLbm,
      enableCalorieCycling: profile.enableCalorieCycling,
      mealsPerDay: profile.mealsPerDay,
      coachKcalOffset: profile.coachKcalOffset,
      coachCarbOffset: profile.coachCarbOffset,
      tierId: baseTier.id,
      baseTierNetCarbCapG: baseTier.netCarbCapG,
      baseTierRestCarbCapG: baseTier.restDayNetCarbCapG,
      baseTierHeavyCarbCapG: baseTier.heavyLiftNetCarbCapG,
      selectedCity: profile.selectedCity,
      biometrics,
      observedAvgIntakeKcal,
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Backend calculator error (${response.status})`);
  }
  return payload as BackendRecompCalculation;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  sex: "male",
  age: 35,
  heightCm: 173,
  weightKg: 78.0,
  targetWeightKg: 78.0,
  trainingDaysPerWeek: 5,
  goal: "recomp",
  physiqueFocus: "v_taper",
  physiqueFocuses: ["v_taper"],
  waistCm: 89.4,
  lifestyleActivity: "light_mixed",
  dailySteps: 8000,
  sessionDurationMin: 60,
  cardioMinutesPerWeek: 75,
  calorieControlMode: "preset_rate",
  targetRateKgPerWeek: 0,
  customCalorieDelta: 0,
  manualKcalTarget: null,
  proteinPerKgLbm: 2.15,
  enableCalorieCycling: true,
  mealsPerDay: 3,
  sixMonthIncomeKes: 1500000, // Default Tier 4 KES 50k cap (KES 250k/mo x 6)
  foodBudgetPercent: 20,
  incomeInputMode: "monthly",
  priceChannel: "marikiti",
  lastLabDate: "2026-09-14",
  selectedCity: "nairobi",
  protocolStartDate: "2026-10-19",
  protocolWeek: 9,
  includeSupplementsInBudget: true,
  isHeavyLiftDay: true,
  assumptions: {
    hasFridge: true,
    batchPrepSunday: true,
    soakLegumesOvernight: true,
    filteredTapWater: true,
  },
};

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (!raw) return DEFAULT_USER_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_USER_PROFILE,
      ...parsed,
      physiqueFocuses:
        Array.isArray(parsed.physiqueFocuses) && parsed.physiqueFocuses.length > 0
          ? parsed.physiqueFocuses
          : [parsed.physiqueFocus || DEFAULT_USER_PROFILE.physiqueFocus],
      assumptions: {
        hasFridge: parsed.assumptions?.hasFridge ?? DEFAULT_USER_PROFILE.assumptions.hasFridge,
        batchPrepSunday:
          parsed.assumptions?.batchPrepSunday ?? DEFAULT_USER_PROFILE.assumptions.batchPrepSunday,
        soakLegumesOvernight:
          parsed.assumptions?.soakLegumesOvernight ??
          DEFAULT_USER_PROFILE.assumptions.soakLegumesOvernight,
        filteredTapWater:
          parsed.assumptions?.filteredTapWater ?? DEFAULT_USER_PROFILE.assumptions.filteredTapWater,
      },
    };
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
}

const BASELINE_SEPT_VALUES: Partial<Record<LabBiomarkerRecord["id"], number>> = {
  potassium: 4.1,
  magnesium: 0.74,
  calcium: 2.36,
  ferritin: 62,
  zinc: 11.2,
  vitamin_d: 28,
  hs_crp: 1.4,
  fasting_insulin: 7.4,
  tg_hdl: 1.6,
};

export const DEFAULT_LAB_HISTORY: LabHistoryEntry[] = [
  {
    id: "baseline_2026_09_14",
    date: "2026-09-14",
    city: "nairobi" as KenyanCity,
    labName: "Cerba Lancet Kenya — Upper Hill",
    results: BASELINE_SEPT_VALUES,
    notes: "Baseline fasting wellness check prior to starting clean Kenyan low-carb plan.",
  },
];

export const DEFAULT_LAB_RECORDS: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord> = DIAGNOSTIC_TESTS.reduce(
  (acc, t) => {
    const val = BASELINE_SEPT_VALUES[t.id] ?? null;
    const sev = classifyBiomarkerValue(t.id, val);
    acc[t.id] = {
      id: t.id,
      value: val,
      unit: t.unit,
      severity: sev,
      foodTrialStartDate: sev === "mild" ? "2026-11-12" : null,
      foodTrialResolved: false,
      supplementUnlocked: sev === "confirmed",
      selectedSupplementId: null,
    };
    return acc;
  },
  {} as Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>
);

export function loadLabRecords(): Record<LabBiomarkerRecord["id"], LabBiomarkerRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LABS);
    return raw ? { ...DEFAULT_LAB_RECORDS, ...JSON.parse(raw) } : DEFAULT_LAB_RECORDS;
  } catch {
    return DEFAULT_LAB_RECORDS;
  }
}

export function saveLabRecords(records: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>): void {
  localStorage.setItem(STORAGE_KEYS.LABS, JSON.stringify(records));
}

export function loadLabHistory(): LabHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LAB_HISTORY);
    if (!raw) return DEFAULT_LAB_HISTORY;
    const parsed = JSON.parse(raw) as LabHistoryEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_LAB_HISTORY;
  } catch {
    return DEFAULT_LAB_HISTORY;
  }
}

export function saveLabHistory(entries: LabHistoryEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.LAB_HISTORY, JSON.stringify(entries));
}

export const DEFAULT_BIOMETRICS: BiometricEntry[] = [
  { date: "2026-11-15", weightKg: 78.4, waistCm: 92.5, workoutCompleted: "Sunday Walk & Waist Check" },
  { date: "2026-11-22", weightKg: 78.2, waistCm: 91.8, workoutCompleted: "Sunday Walk & Waist Check" },
  { date: "2026-11-29", weightKg: 78.1, waistCm: 91.0, workoutCompleted: "Sunday Walk & Waist Check" },
  { date: "2026-12-06", weightKg: 78.0, waistCm: 90.2, workoutCompleted: "Sunday Walk & Waist Check" },
  { date: "2026-12-13", weightKg: 77.9, waistCm: 89.4, workoutCompleted: "Sunday Walk & Waist Check" },
];

export function loadBiometrics(): BiometricEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BIOMETRICS);
    return raw ? (JSON.parse(raw) as BiometricEntry[]) : DEFAULT_BIOMETRICS;
  } catch {
    return DEFAULT_BIOMETRICS;
  }
}

export function saveBiometrics(entries: BiometricEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.BIOMETRICS, JSON.stringify(entries));
}

export function loadStoredMeals<T>(fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MEALS);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredMeals<T>(meals: T): void {
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
}
