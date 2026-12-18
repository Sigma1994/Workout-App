import { BackendRecompCalculation, TierConfig, TierId, UserProfile } from "../types";

export const TIER_CONFIGS: Record<TierId, TierConfig> = {
  1: {
    id: 1,
    name: "Tier 1 · Low-Carb Recomp Baseline",
    shortLabel: "Tier 1 · KES 10k",
    incomeRangeLabel: "KES 300,000 – 449,999 / 6 mo",
    minSixMonthIncome: 300000,
    maxSixMonthIncome: 449999,
    monthlyBudgetCap: 10000,
    dailyBudgetCap: 333,
    styleName: "Non-Keto Low-Carb Baseline",
    carbTargetLabel: "200g Total (~155–165g Net)",
    totalCarbMaxG: 205,
    netCarbCapG: 170,
    kcalTarget: 2450,
    kcalMin: 2150,
    kcalMax: 2750,
    proteinTargetG: 145,
    proteinFloorG: 135,
    fatTargetG: 115,
    summary:
      "High protein and daily vitamins on KES 10,000/month. Uses measured Brown Ugali, soaked beans, eggs, liver, matumbo, beef, and local greens.",
    coreFoodsSummary: [
      "120–150g Brown Ugali (wimbi/sorghum) at dinner",
      "Soaked ndengu, kamande, njahi & ngwaci/nduma",
      "Eggs, chicken liver, beef matumbo, beef on bone, mala",
      "Kunde, sagaa, managu, terere, sukuma + 65ml coconut cream",
      "5-Spice blend + 1 whole guava & 1 fresh lemon daily",
    ],
  },
  2: {
    id: 2,
    name: "Tier 2 · Insulin-Tapered Low-Carb",
    shortLabel: "Tier 2 · KES 20k",
    incomeRangeLabel: "KES 450,000 – 899,999 / 6 mo",
    minSixMonthIncome: 450000,
    maxSixMonthIncome: 899999,
    monthlyBudgetCap: 20000,
    dailyBudgetCap: 667,
    styleName: "Insulin-Tapered Low-Carb",
    carbTargetLabel: "100–120g Total (~75–95g Net)",
    totalCarbMaxG: 120,
    netCarbCapG: 95,
    kcalTarget: 2480,
    kcalMin: 2150,
    kcalMax: 2750,
    proteinTargetG: 150,
    proteinFloorG: 135,
    fatTargetG: 155,
    summary:
      "Cuts out ugali and daily beans to burn belly fat faster while keeping sweet potato after workouts. Adds whole tilapia, chicken thighs, beef, and mbuzi.",
    coreFoodsSummary: [
      "Zero ugali/grains; post-lift ngwaci, nduma, or green matoke",
      "Whole tilapia, chicken thighs, beef stew, mbuzi, eggs",
      "Kunde & sagaa cooked in coconut cream/milk + ghee/butter",
      "Pumpkin seeds + Hass avocado + 5-spice anti-inflammatory blend",
      "1 whole guava & 1 fresh lemon daily (>200mg Vitamin C)",
    ],
  },
  3: {
    id: 3,
    name: "Tier 3 · Cyclical Pre-Keto Bridge",
    shortLabel: "Tier 3 · KES 35k",
    incomeRangeLabel: "KES 900,000 – 1,499,999 / 6 mo",
    minSixMonthIncome: 900000,
    maxSixMonthIncome: 1499999,
    monthlyBudgetCap: 35000,
    dailyBudgetCap: 1167,
    styleName: "Cyclical Pre-Keto Bridge",
    carbTargetLabel: "Rest <45g Net · Heavy Lift ~55–65g Net",
    totalCarbMaxG: 75,
    netCarbCapG: 45,
    restDayNetCarbCapG: 45,
    heavyLiftNetCarbCapG: 65,
    kcalTarget: 2480,
    kcalMin: 2150,
    kcalMax: 2750,
    proteinTargetG: 155,
    proteinFloorG: 135,
    fatTargetG: 180,
    summary:
      "Teaches your body to burn fat smoothly. Stays under 45g net carbs on rest days and allows up to 65g on heavy gym days.",
    coreFoodsSummary: [
      "Kienyeji eggs, aged cheddar & unsweetened Greek yogurt",
      "Nile perch / tilapia, mbuzi ribs, ox liver & beef sirloin",
      "Broccoli & cauliflower + rotated kunde, sagaa, managu",
      "Kenyan macadamia nuts, coconut cream & grass-fed ghee",
      "1 small guava + 1–2 lemons daily",
    ],
  },
  4: {
    id: 4,
    name: "Tier 4 · Optimal Kenyan Healthy Keto",
    shortLabel: "Tier 4 · KES 50k Cap",
    incomeRangeLabel: "KES 1,500,000+ / 6 mo",
    minSixMonthIncome: 1500000,
    maxSixMonthIncome: null,
    monthlyBudgetCap: 50000,
    dailyBudgetCap: 1667,
    styleName: "Optimal Kenyan Healthy Keto",
    carbTargetLabel: "20–40g Net Carbs (<55g Total)",
    totalCarbMaxG: 55,
    netCarbCapG: 40,
    kcalTarget: 2500,
    kcalMin: 2150,
    kcalMax: 2750,
    proteinTargetG: 155,
    proteinFloorG: 135,
    fatTargetG: 195,
    summary:
      "Clean Kenyan Healthy Keto for steady belly-fat burn and low inflammation. Focuses on 7–10 cups of greens, clean cooking fats, quality meats, and natural Vitamin C.",
    coreFoodsSummary: [
      "7–10 cups/day sagaa, kunde, managu, broccoli, cauliflower, courgette",
      "Grass-fed ribeye/sirloin, mbuzi chops, Nile perch, kienyeji eggs",
      "Hass avocados, EVOO, grass-fed ghee, coconut cream & macadamias",
      "5-Spice blend (Manjano + Black Pepper + Ginger + Garlic + Dhania)",
      "75–85g raw guava + 1–2 fresh lemons (~7g net carbs, >200mg Vit C)",
    ],
  },
};

export function computeBudgetFromSixMonthIncome(
  sixMonthIncomeKes: number,
  foodBudgetPercent: number = 20
): {
  monthlyBudget: number;
  dailyBudget: number;
  tierId: TierId;
  tierConfig: TierConfig;
} {
  const clampedIncome = Math.max(0, sixMonthIncomeKes);
  const pct = Math.min(50, Math.max(5, foodBudgetPercent)) / 100;
  const rawMonthly = (clampedIncome * pct) / 6;
  const monthlyBudget = Math.min(50000, Math.max(10000, Math.round(rawMonthly)));
  const dailyBudget = Math.round(monthlyBudget / 30);

  let tierId: TierId = 1;
  if (monthlyBudget >= 45000) tierId = 4;
  else if (monthlyBudget >= 28000) tierId = 3;
  else if (monthlyBudget >= 15000) tierId = 2;
  else tierId = 1;

  return {
    monthlyBudget,
    dailyBudget,
    tierId,
    tierConfig: TIER_CONFIGS[tierId],
  };
}

export function computePersonalizedTargets(
  baseTier: TierConfig,
  profile: UserProfile,
  backendCalc?: BackendRecompCalculation | null,
  isTrainingDay?: boolean
): TierConfig {
  const budget = computeBudgetFromSixMonthIncome(
    profile.sixMonthIncomeKes,
    profile.foodBudgetPercent
  );

  if (backendCalc) {
    const daySpecificKcal =
      isTrainingDay === true
        ? backendCalc.caloriePlan.trainingDayKcal
        : isTrainingDay === false
          ? backendCalc.caloriePlan.restDayKcal
          : backendCalc.caloriePlan.dailyTargetKcal;

    const kcalTarget = daySpecificKcal;
    const proteinTargetG = backendCalc.macros.proteinTargetG;
    const proteinFloorG = backendCalc.macros.proteinFloorG;
    const netCarbCapG = backendCalc.macros.netCarbCapG;
    const fatTargetG = Math.max(
      backendCalc.macros.fatFloorG,
      Math.round((kcalTarget - proteinTargetG * 4 - netCarbCapG * 4) / 9)
    );

    return {
      ...baseTier,
      monthlyBudgetCap: budget.monthlyBudget,
      dailyBudgetCap: budget.dailyBudget,
      netCarbCapG,
      restDayNetCarbCapG: backendCalc.macros.restDayNetCarbCapG,
      heavyLiftNetCarbCapG: backendCalc.macros.trainingDayNetCarbCapG,
      kcalTarget,
      kcalMin: Math.max(1150, kcalTarget - 280),
      kcalMax: kcalTarget + 240,
      proteinTargetG,
      proteinFloorG,
      fatTargetG,
    };
  }

  // Deterministic client parity mirror before backend response arrives
  const weight = Math.max(38, Math.min(220, profile.weightKg || 78));
  const height = Math.max(130, Math.min(225, profile.heightCm || 173));
  const age = Math.max(18, Math.min(85, profile.age || 35));
  const days = Math.max(0, Math.min(7, profile.trainingDaysPerWeek ?? 5));

  const sexOffset = profile.sex === "female" ? -161 : 5;
  const bmr = 10 * weight + 6.25 * height - 5 * age + sexOffset;
  const activityFactor = 1.2 + days * 0.054;
  const maintenanceKcal = bmr * activityFactor;

  let goalDelta = 0;
  if (profile.calorieControlMode === "manual_delta") {
    goalDelta = profile.customCalorieDelta ?? 0;
  } else if (profile.calorieControlMode === "preset_rate" && typeof profile.targetRateKgPerWeek === "number") {
    const kcalPerKg = profile.targetRateKgPerWeek < 0 ? 7700 : 6400;
    goalDelta = Math.round((profile.targetRateKgPerWeek * kcalPerKg) / 7);
  } else {
    if (profile.goal === "fat_loss") goalDelta = -450;
    else if (profile.goal === "lean_gain") goalDelta = 275;
  }

  const coachDelta = profile.coachKcalOffset ?? 0;
  const minSafeKcal = profile.sex === "female" ? 1250 : 1450;

  const rawKcal =
    profile.calorieControlMode === "manual_kcal" && profile.manualKcalTarget
      ? profile.manualKcalTarget + coachDelta
      : maintenanceKcal + goalDelta + coachDelta;

  const kcalTarget = Math.max(minSafeKcal, Math.round(rawKcal / 10) * 10);

  const refWeight =
    profile.goal === "fat_loss"
      ? Math.max(45, (weight + (profile.targetWeightKg || weight)) / 2)
      : weight;

  const proteinPerKg = profile.goal === "lean_gain" ? 1.9 : 1.98;
  const proteinTargetG = Math.max(75, Math.round(refWeight * proteinPerKg));
  const proteinFloorG = Math.max(65, Math.round(proteinTargetG * 0.88));

  const adjustedNetCarbCap = Math.max(20, baseTier.netCarbCapG + (profile.coachCarbOffset ?? 0));
  const fatTargetG = Math.max(
    45,
    Math.round((kcalTarget - proteinTargetG * 4 - adjustedNetCarbCap * 4) / 9)
  );

  return {
    ...baseTier,
    monthlyBudgetCap: budget.monthlyBudget,
    dailyBudgetCap: budget.dailyBudget,
    netCarbCapG: adjustedNetCarbCap,
    kcalTarget,
    kcalMin: Math.max(1150, kcalTarget - 280),
    kcalMax: kcalTarget + 240,
    proteinTargetG,
    proteinFloorG,
    fatTargetG,
  };
}
