export type FoodCategory =
  | "Kenyan Greens"
  | "Proteins & Organs"
  | "Fats, Coconut & Spices"
  | "Dairy, Nuts & Seeds"
  | "Healthy Carbs & Starches"
  | "Vitamin C Fruits"
  | "Alert Reference";

export type TierId = 1 | 2 | 3 | 4;

export type MealSlot = "breakfast" | "lunch" | "dinner";

export type PriceChannel = "marikiti" | "supermarket";

export interface FoodItem {
  id: string;
  name: string;
  swahili_name?: string;
  cooking_state: "cooked" | "raw" | "ready";
  category: FoodCategory;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
  net_carbs_g: number;
  gi_rating: number;
  vit_c_mg: number;
  magnesium_mg: number;
  potassium_mg: number;
  zinc_mg: number;
  iron_mg: number;
  calcium_mg: number;
  sodium_mg?: number;
  price_kes_per_kg_marikiti: number;
  price_kes_per_kg_supermarket: number;
  unit_hint?: string;
  is_keto_safe: boolean;
  is_anti_inflammatory: boolean;
  inflammatory_flag?: "seed_oil" | "refined_grain" | "added_sugar" | "wheat";
  source?: "seeded" | "web_verified";
  source_urls?: Array<{ url: string; title?: string }>;
  notes?: string;
}

export interface PlateEntry {
  instanceId: string;
  foodId: string;
  grams: number;
}

export interface DayMeals {
  breakfast: PlateEntry[];
  lunch: PlateEntry[];
  dinner: PlateEntry[];
}

export interface TierConfig {
  id: TierId;
  name: string;
  shortLabel: string;
  incomeRangeLabel: string;
  minSixMonthIncome: number;
  maxSixMonthIncome: number | null;
  monthlyBudgetCap: number;
  dailyBudgetCap: number;
  styleName: string;
  carbTargetLabel: string;
  totalCarbMaxG: number;
  netCarbCapG: number;
  restDayNetCarbCapG?: number;
  heavyLiftNetCarbCapG?: number;
  kcalTarget: number;
  kcalMin: number;
  kcalMax: number;
  proteinTargetG: number;
  proteinFloorG: number;
  fatTargetG: number;
  summary: string;
  coreFoodsSummary: string[];
}

export interface SmartSwapOption {
  label: string;
  targetFoodId: string;
  targetGrams: number;
  replacesInstanceId?: string;
  replacesSlot?: MealSlot;
  addToSlot?: MealSlot;
  effectSummary: string;
}

export interface ZoneAlert {
  id: string;
  severity: "critical" | "warning" | "info";
  code:
    | "KETOSIS_BROKEN"
    | "REFINED_GLYCEMIC_SPIKE"
    | "CALORIE_LOW"
    | "CALORIE_HIGH"
    | "PROTEIN_FLOOR"
    | "BUDGET_EXCEEDED"
    | "INFLAMMATORY_ITEM"
    | "VITAMIN_C_LOW";
  title: string;
  deltaText?: string;
  message: string;
  swaps: SmartSwapOption[];
}

export type NutrientKey =
  | "vit_c"
  | "potassium"
  | "magnesium"
  | "calcium"
  | "zinc"
  | "iron"
  | "fiber"
  | "sodium";

export interface NutrientContributor {
  foodId: string;
  name: string;
  amount: number;
}

export interface DayTotals {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
  net_carbs_g: number;
  vit_c_mg: number;
  magnesium_mg: number;
  potassium_mg: number;
  zinc_mg: number;
  iron_mg: number;
  calcium_mg: number;
  sodium_mg: number;
  nutrientContributors: Record<NutrientKey, NutrientContributor[]>;
  dailySpendKes: number;
  projectedMonthlyKes: number;
  greensCupsApprox: number;
  topCostDriver?: { name: string; costKes: number; instanceId: string; slot: MealSlot; foodId: string };
  ketosisState: "Deep Ketosis" | "Keto Zone" | "Low-Carb Bridge" | "Insulin-Tapered" | "Glycemic Spike";
}

export type DeficiencySeverity = "untested" | "optimal" | "mild" | "confirmed";

export interface LabBiomarkerRecord {
  id: "potassium" | "magnesium" | "calcium" | "ferritin" | "zinc" | "vitamin_d" | "hs_crp" | "fasting_insulin" | "tg_hdl";
  value: number | null;
  unit: string;
  severity: DeficiencySeverity;
  foodTrialStartDate: string | null;
  foodTrialResolved: boolean;
  supplementUnlocked: boolean;
  selectedSupplementId: string | null;
}

export interface BiometricEntry {
  date: string;
  weightKg: number;
  waistCm?: number;
  workoutCompleted?: string;
}

export type Sex = "male" | "female";

export type NutritionGoal = "fat_loss" | "recomp" | "lean_gain";

export type PhysiqueFocus =
  | "v_taper"
  | "glutes_lower"
  | "balanced"
  | "upper_chest_arms"
  | "waist_shred_athletic";

export type ActivityLifestyle =
  | "sedentary_desk"
  | "light_mixed"
  | "active_standing"
  | "physical_labor";

export type CalorieControlMode = "preset_rate" | "manual_kcal" | "manual_delta";

export interface HouseholdAssumptions {
  hasFridge: boolean;
  batchPrepSunday: boolean;
  soakLegumesOvernight: boolean;
  filteredTapWater: boolean;
}

export type KenyanCity = "nairobi" | "mombasa" | "kisumu" | "nakuru" | "eldoret";

export interface LabHistoryEntry {
  id: string;
  date: string;
  city: KenyanCity;
  labName: string;
  results: Partial<Record<LabBiomarkerRecord["id"], number>>;
  notes?: string;
}

export interface UserProfile {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  trainingDaysPerWeek: number;
  goal: NutritionGoal;
  physiqueFocus: PhysiqueFocus;
  physiqueFocuses?: PhysiqueFocus[];
  customPhysiqueNotes?: string;
  sixMonthIncomeKes: number;
  foodBudgetPercent: number;
  incomeInputMode: "monthly" | "six_month";
  priceChannel: PriceChannel;
  lastLabDate: string | null;
  selectedCity?: KenyanCity;
  protocolStartDate: string;
  protocolWeek: number;
  includeSupplementsInBudget: boolean;
  isHeavyLiftDay: boolean;
  assumptions: HouseholdAssumptions;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  bodyFatPctOverride?: number | null;
  lifestyleActivity?: ActivityLifestyle;
  dailySteps?: number;
  sessionDurationMin?: number;
  cardioMinutesPerWeek?: number;
  calorieControlMode?: CalorieControlMode;
  targetRateKgPerWeek?: number;
  customCalorieDelta?: number;
  manualKcalTarget?: number | null;
  proteinPerKgLbm?: number;
  enableCalorieCycling?: boolean;
  mealsPerDay?: number;
  coachKcalOffset?: number;
  coachCarbOffset?: number;
  coachAppliedNote?: string;
  coachLastAppliedDate?: string;
}

export interface OffProtocolDetectedItem {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
  net_carbs_g: number;
  vit_c_mg: number;
  estimatedCostKes: number;
  is_anti_inflammatory: boolean;
}

export interface OffProtocolRebalanceAction {
  id: string;
  type: "trim_dinner" | "add_greens_guava" | "add_walk";
  label: string;
  detail: string;
  targetInstanceId?: string;
  targetSlot?: MealSlot;
  newGrams?: number;
  addFoodId?: string;
  addGrams?: number;
}

export interface OffProtocolMealProposal {
  mealTitle: string;
  occasionContext: string;
  detectedLang: string;
  transcript?: string;
  items: OffProtocolDetectedItem[];
  totals: {
    grams: number;
    kcal: number;
    protein_g: number;
    fat_g: number;
    carbs_g: number;
    fiber_g: number;
    net_carbs_g: number;
    vit_c_mg: number;
    costKes: number;
    hasInflammatory: boolean;
  };
  impactSummary: string;
  rebalanceActions: OffProtocolRebalanceAction[];
}

export interface PriceSpikeUpdate {
  foodId: string;
  name: string;
  oldMarketKesPerKg: number;
  newMarketKesPerKg: number;
  oldSupermarketKesPerKg: number;
  newSupermarketKesPerKg: number;
  pctChange: number;
  spikeReason?: string;
}

export interface PriceSpikeAlert {
  foodId: string;
  foodName: string;
  currentPricePerKg: number;
  baselinePricePerKg: number;
  pctChange: number;
  weeklyCostKes: number;
  reason: string;
  swapOption: {
    targetFoodId: string;
    targetFoodName: string;
    weeklySavingsKes: number;
    note: string;
  } | null;
}

export interface LabPlateAddition {
  slot: MealSlot;
  foodId: string;
  foodName: string;
  grams: number;
  dailyCostKes: number;
  nutrientNote: string;
}

export interface LabFollowUpAction {
  biomarkerId: LabBiomarkerRecord["id"];
  biomarkerName: string;
  severity: DeficiencySeverity;
  daysOnFoodTrial: number | null;
  retestDue: boolean;
  retestPrompt: string;
  plateAdditions: LabPlateAddition[];
  totalDailyDeltaKes: number;
}

export interface PlateauCoachAnalysis {
  status: "on_track" | "plateau" | "losing_too_fast" | "need_more_data";
  headline: string;
  plainExplanation: string;
  weeklyWeightRateKg: number;
  weeklyWaistRateCm: number;
  recommendedKcalOffset: number;
  recommendedTrainingDays: number;
  cardioNote: string;
  physiqueCue: string;
  shouldProposeChange: boolean;
}

export interface BackendTrajectoryPoint {
  week: number;
  date: string;
  weightKg: number;
  bodyFatPct: number;
  fatMassKg: number;
  leanMassKg: number;
  waistCm: number | null;
  expectedTdeeKcal: number;
}

export interface BackendRecompCalculation {
  calculatedAt: string;
  engineVersion: string;
  bodyComposition: {
    bmi: number;
    bodyFatPct: number;
    bodyFatMethod: "US_Navy_Circumference" | "User_Override" | "Deurenberg_BMI_Sex_Age";
    fatMassKg: number;
    leanBodyMassKg: number;
    ffmi: number;
    normalizedFfmi: number;
    waistToHeightRatio: number | null;
    visceralRiskLabel: string;
    idealWeightRangeKg: [number, number];
  };
  bmrEquations: {
    mifflinStJeor: number;
    katchMcArdle: number;
    cunningham: number;
    harrisBenedict: number;
    compositeBmr: number;
    equationUsedNote: string;
  };
  energyBreakdown: {
    bmrKcal: number;
    neatKcal: number;
    eatKcal: number;
    tefKcal: number;
    adaptiveCorrectionKcal: number;
    predictedTdeeKcal: number;
    empiricalTdeeKcal: number | null;
    empiricalConfidence: "none" | "preliminary" | "high";
    activeTdeeKcal: number;
    energyAvailabilityPerKgLbm: number;
  };
  caloriePlan: {
    mode: CalorieControlMode;
    dailyTargetKcal: number;
    restDayKcal: number;
    trainingDayKcal: number;
    weeklyTotalKcal: number;
    dailyDeltaKcal: number;
    pctFromTdee: number;
    safetyFloorApplied: boolean;
    safetyWarnings: string[];
  };
  macros: {
    proteinTargetG: number;
    proteinFloorG: number;
    proteinPerKgLbm: number;
    proteinPerMealG: number;
    leucinePerMealG: number;
    fatTargetG: number;
    fatFloorG: number;
    netCarbCapG: number;
    restDayNetCarbCapG: number;
    trainingDayNetCarbCapG: number;
    fiberTargetG: number;
    kcalFromProtein: number;
    kcalFromFat: number;
    kcalFromCarbs: number;
  };
  hydrationAndElectrolytes: {
    waterLitersDaily: number;
    waterLitersTrainingDay: number;
    sodiumMg: number;
    potassiumMg: number;
    magnesiumMg: number;
    climateNote: string;
  };
  physiquePlan: {
    focusId: PhysiqueFocus;
    focusIds: PhysiqueFocus[];
    focusLabel: string;
    strategySummary: string;
    trainingDaysPerWeek: number;
    cardioMinutesPerWeek: number;
    dailyStepsGoal: number;
    hypertrophyFocusNote: string;
    nutritionPartitionTip: string;
    weeklyMuscleSets: Array<{
      muscle: string;
      targetSets: string;
      priority: "Primary" | "Secondary" | "Maintenance";
    }>;
  };
  projection: {
    targetWeightKg: number;
    direction: "lose" | "recomp" | "gain";
    currentWeeklyRateKg: number;
    predictedFatChangeKgPerWk: number;
    predictedLeanChangeKgPerWk: number;
    estimatedWeeksToGoal: number | null;
    estimatedGoalDate: string | null;
    trajectory: BackendTrajectoryPoint[];
  };
}


