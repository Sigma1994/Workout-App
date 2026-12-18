import {
  BiometricEntry,
  DayMeals,
  FoodItem,
  LabBiomarkerRecord,
  LabFollowUpAction,
  LabPlateAddition,
  MealSlot,
  PlateauCoachAnalysis,
  PriceChannel,
  PriceSpikeAlert,
  TierConfig,
  UserProfile,
} from "../types";
import { DIAGNOSTIC_TESTS } from "../data/labsAndSupplements";
import { SEEDED_FOODS } from "../data/foods";
import { DayName, DAYS_OF_WEEK } from "../data/mealPlans";
import { getEffectiveFoodPricePerKg, getFoodPricePerKg } from "./recalcEngine";

const BASELINE_SEED_MAP: Record<string, FoodItem> = SEEDED_FOODS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, FoodItem>
);

const COST_SWAP_PAIRS: Record<
  string,
  { targetFoodId: string; note: string }
> = {
  beef_ribeye: {
    targetFoodId: "beef_on_bone",
    note: "Same zinc and iron at less than half the KES/kg price",
  },
  beef_sirloin: {
    targetFoodId: "beef_on_bone",
    note: "Keeps high protein and lowers weekly meat spend",
  },
  mbuzi_chops: {
    targetFoodId: "mbuzi_stew",
    note: "Same goat protein and zinc with a lower market price",
  },
  nile_perch: {
    targetFoodId: "tilapia_whole",
    note: "Whole tilapia gives clean protein for far fewer KES per kg",
  },
  atlantic_salmon: {
    targetFoodId: "mackerel",
    note: "Mackerel delivers omega-3 and Vitamin D at Kenyan budget pricing",
  },
  chicken_capon: {
    targetFoodId: "chicken_thighs",
    note: "Skin-on chicken thighs keep calories steady for much less KES/kg",
  },
  macadamia_nuts: {
    targetFoodId: "pumpkin_seeds",
    note: "Higher magnesium and zinc at a fraction of macadamia prices",
  },
  aged_cheddar: {
    targetFoodId: "fermented_mala",
    note: "Cuts dairy spend while keeping calcium and gut probiotics",
  },
  greek_yogurt: {
    targetFoodId: "fermented_mala",
    note: "Traditional mala saves money and fits Kenyan keto macros",
  },
  eggs_kienyeji: {
    targetFoodId: "eggs_standard",
    note: "Same complete protein at lower tray pricing when eggs spike",
  },
};

export function detectBudgetPriceSpikes(
  weekPlan: Record<DayName, DayMeals>,
  foodsMap: Record<string, FoodItem>,
  priceChannel: PriceChannel,
  hasFridge: boolean,
  dailyBudgetCap: number
): PriceSpikeAlert[] {
  const agg: Record<string, { food: FoodItem; totalGrams: number }> = {};

  for (const day of DAYS_OF_WEEK) {
    const d = weekPlan[day];
    if (!d) continue;
    for (const slot of ["breakfast", "lunch", "dinner"] as MealSlot[]) {
      for (const entry of d[slot]) {
        const food = foodsMap[entry.foodId];
        if (!food) continue;
        if (!agg[food.id]) {
          agg[food.id] = { food, totalGrams: 0 };
        }
        agg[food.id].totalGrams += entry.grams;
      }
    }
  }

  let totalWeeklyCost = 0;
  const rows = Object.values(agg).map((row) => {
    const currentEffectiveKg = getEffectiveFoodPricePerKg(row.food, priceChannel, hasFridge);
    const currentRawKg = getFoodPricePerKg(row.food, priceChannel);
    const baselineFood = BASELINE_SEED_MAP[row.food.id];
    const baselineRawKg = baselineFood
      ? getFoodPricePerKg(baselineFood, priceChannel)
      : currentRawKg;
    const pctChange =
      baselineRawKg > 0 ? Math.round(((currentRawKg - baselineRawKg) / baselineRawKg) * 100) : 0;
    const weeklyCostKes = Math.round((row.totalGrams / 1000) * currentEffectiveKg);
    totalWeeklyCost += weeklyCostKes;
    return {
      ...row,
      currentEffectiveKg,
      currentRawKg,
      baselineRawKg,
      pctChange,
      weeklyCostKes,
    };
  });

  const weeklyCap = dailyBudgetCap * 7;
  const isWeeklyBudgetTight = totalWeeklyCost > weeklyCap;

  const alerts: PriceSpikeAlert[] = [];
  for (const r of rows) {
    const costShare = totalWeeklyCost > 0 ? r.weeklyCostKes / totalWeeklyCost : 0;
    const isPriceSpike = r.pctChange >= 10;
    const isBudgetStrain = isWeeklyBudgetTight && costShare >= 0.14 && Boolean(COST_SWAP_PAIRS[r.food.id]);

    if (!isPriceSpike && !isBudgetStrain) continue;

    const pair = COST_SWAP_PAIRS[r.food.id];
    const swapFood = pair ? foodsMap[pair.targetFoodId] : undefined;
    let swapOption: PriceSpikeAlert["swapOption"] = null;

    if (swapFood && pair) {
      const swapEffectiveKg = getEffectiveFoodPricePerKg(swapFood, priceChannel, hasFridge);
      const swapWeeklyCost = Math.round((r.totalGrams / 1000) * swapEffectiveKg);
      const savings = Math.max(0, r.weeklyCostKes - swapWeeklyCost);
      if (savings >= 40) {
        swapOption = {
          targetFoodId: swapFood.id,
          targetFoodName: swapFood.name.split(" (")[0],
          weeklySavingsKes: savings,
          note: pair.note,
        };
      }
    }

    alerts.push({
      foodId: r.food.id,
      foodName: r.food.name.split(" (")[0],
      currentPricePerKg: r.currentRawKg,
      baselinePricePerKg: r.baselineRawKg,
      pctChange: r.pctChange,
      weeklyCostKes: r.weeklyCostKes,
      reason: isPriceSpike
        ? `Up ${r.pctChange}% from KES ${r.baselineRawKg}/kg to KES ${r.currentRawKg}/kg.`
        : `Takes ${Math.round(costShare * 100)}% of weekly spend while over your KES ${weeklyCap.toLocaleString()}/wk cap.`,
      swapOption,
    });
  }

  return alerts.sort((a, b) => (b.pctChange - a.pctChange) || (b.weeklyCostKes - a.weeklyCostKes));
}

const BIOMARKER_PLATE_RECIPES: Record<
  LabBiomarkerRecord["id"],
  Array<{ slot: MealSlot; foodId: string; grams: number; nutrientNote: string }>
> = {
  potassium: [
    { slot: "lunch", foodId: "sagaa", grams: 150, nutrientNote: "+525mg Potassium + Calcium" },
    { slot: "lunch", foodId: "hass_avocado", grams: 100, nutrientNote: "+485mg Potassium" },
  ],
  magnesium: [
    { slot: "breakfast", foodId: "pumpkin_seeds", grams: 40, nutrientNote: "+237mg Magnesium + Zinc" },
    { slot: "dinner", foodId: "kunde", grams: 150, nutrientNote: "+105mg Magnesium + Folate" },
  ],
  calcium: [
    { slot: "dinner", foodId: "sagaa", grams: 180, nutrientNote: "+435mg bioavailable Calcium" },
    { slot: "breakfast", foodId: "sesame_simsim", grams: 20, nutrientNote: "+195mg Calcium" },
  ],
  ferritin: [
    { slot: "lunch", foodId: "chicken_liver", grams: 150, nutrientNote: "+13.5mg Heme Iron" },
    { slot: "lunch", foodId: "raw_guava", grams: 85, nutrientNote: "+194mg Vit C to double iron uptake" },
  ],
  zinc: [
    { slot: "dinner", foodId: "beef_on_bone", grams: 180, nutrientNote: "+8.6mg Zinc + B12" },
    { slot: "breakfast", foodId: "pumpkin_seeds", grams: 30, nutrientNote: "+2.3mg Zinc" },
  ],
  vitamin_d: [
    { slot: "breakfast", foodId: "eggs_kienyeji", grams: 150, nutrientNote: "Kienyeji yolks + 20m midday sun" },
    { slot: "dinner", foodId: "mackerel", grams: 160, nutrientNote: "Rich natural Vitamin D + Omega-3" },
  ],
  hs_crp: [
    { slot: "dinner", foodId: "recomp_5_spice", grams: 15, nutrientNote: "Curcumin + black pepper lowers hs-CRP" },
    { slot: "lunch", foodId: "raw_guava", grams: 85, nutrientNote: "+194mg Vitamin C antioxidant shield" },
  ],
  fasting_insulin: [
    { slot: "lunch", foodId: "apple_cider_vinegar", grams: 15, nutrientNote: "Blunts post-meal insulin spike" },
    { slot: "dinner", foodId: "sukuma_wiki", grams: 160, nutrientNote: "High fiber, under 3g net carbs" },
  ],
  tg_hdl: [
    { slot: "lunch", foodId: "hass_avocado", grams: 120, nutrientNote: "Monounsaturated fat boosts HDL" },
    { slot: "dinner", foodId: "mackerel", grams: 160, nutrientNote: "Marine omega-3 lowers triglycerides" },
  ],
};

export function buildLabToPlatePlan(
  labRecords: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>,
  currentDayMeals: DayMeals,
  foodsMap: Record<string, FoodItem>,
  priceChannel: PriceChannel,
  hasFridge: boolean
): LabFollowUpAction[] {
  const existingFoodGrams: Record<string, number> = {};
  for (const slot of ["breakfast", "lunch", "dinner"] as MealSlot[]) {
    for (const e of currentDayMeals[slot]) {
      existingFoodGrams[e.foodId] = (existingFoodGrams[e.foodId] ?? 0) + e.grams;
    }
  }

  const actions: LabFollowUpAction[] = [];

  for (const test of DIAGNOSTIC_TESTS) {
    const rec = labRecords[test.id];
    if (!rec || (rec.severity !== "mild" && rec.severity !== "confirmed")) continue;

    const daysOnFoodTrial = rec.foodTrialStartDate
      ? Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(rec.foodTrialStartDate).getTime()) / (1000 * 60 * 60 * 24)
          )
        )
      : null;

    const retestDue = daysOnFoodTrial !== null && daysOnFoodTrial >= 42;
    const recipe = BIOMARKER_PLATE_RECIPES[test.id] ?? [];
    const plateAdditions: LabPlateAddition[] = [];

    for (const item of recipe) {
      const food = foodsMap[item.foodId];
      if (!food) continue;
      // Skip adding duplicate if user already has >= 75% of that food on today's plate
      const currentGrams = existingFoodGrams[item.foodId] ?? 0;
      if (currentGrams >= item.grams * 0.75) continue;

      const priceKg = getEffectiveFoodPricePerKg(food, priceChannel, hasFridge);
      const dailyCostKes = Math.round((item.grams / 1000) * priceKg);

      plateAdditions.push({
        slot: item.slot,
        foodId: food.id,
        foodName: food.name.split(" (")[0],
        grams: item.grams,
        dailyCostKes,
        nutrientNote: item.nutrientNote,
      });
    }

    const totalDailyDeltaKes = plateAdditions.reduce((sum, p) => sum + p.dailyCostKes, 0);

    actions.push({
      biomarkerId: test.id,
      biomarkerName: test.kenyanLabTestName,
      severity: rec.severity,
      daysOnFoodTrial,
      retestDue,
      retestPrompt: retestDue
        ? `6-week food trial done (Day ${daysOnFoodTrial}). Re-test ${test.kenyanLabTestName} (${test.costRangeKes}) this week before buying pills.`
        : daysOnFoodTrial !== null
          ? `Day ${daysOnFoodTrial} of 42 food trial. Keep these foods daily until Day 42 re-test.`
          : `Tap Apply below to add targeted Kenyan foods to today's plate and start your 42-day timer.`,
      plateAdditions,
      totalDailyDeltaKes,
    });
  }

  return actions;
}

export interface ResearchRiskEstimate {
  biomarkerId: LabBiomarkerRecord["id"];
  testName: string;
  riskLevel: "high" | "moderate" | "low";
  basis: string;
  strategyType: "diet_first" | "diet_plus_synthetic" | "synthetic_recommended";
  actionSummary: string;
}

export function estimateDeficiencyRisksFromResearch(
  profile: UserProfile,
  labRecords: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>,
  dayTotals: {
    magnesium_mg: number;
    potassium_mg: number;
    zinc_mg: number;
    iron_mg: number;
    calcium_mg: number;
    vit_c_mg: number;
  }
): ResearchRiskEstimate[] {
  const estimates: ResearchRiskEstimate[] = [];

  for (const test of DIAGNOSTIC_TESTS) {
    const rec = labRecords[test.id];
    const hasLabValue = rec && rec.value !== null && rec.severity !== "untested";

    if (hasLabValue && rec.severity === "optimal") {
      continue;
    }

    let riskLevel: ResearchRiskEstimate["riskLevel"] = "low";
    let basis = test.kenyaResearchPrevalence;
    let strategyType: ResearchRiskEstimate["strategyType"] = "diet_first";
    let actionSummary = test.dietaryVsSyntheticNote;

    if (hasLabValue && (rec.severity === "confirmed" || rec.severity === "mild")) {
      riskLevel = rec.severity === "confirmed" ? "high" : "moderate";
      basis = `Your latest test (${rec.value} ${test.unit}) is ${rec.severity === "confirmed" ? "clinically low" : "borderline"}. ${test.kenyaResearchPrevalence}`;
      if (test.id === "vitamin_d" || (rec.severity === "confirmed" && (test.id === "ferritin" || test.id === "magnesium" || test.id === "zinc"))) {
        strategyType = test.id === "vitamin_d" ? "synthetic_recommended" : "diet_plus_synthetic";
      }
    } else {
      // Research + live dietary intake estimation when untested
      if (test.id === "vitamin_d") {
        riskLevel = "high";
        basis = "Kenyan urban adult studies show >70% Vitamin D inadequacy due to indoor office schedules.";
        strategyType = "synthetic_recommended";
      } else if (test.id === "zinc") {
        const zincTarget = profile.sex === "female" ? 8 : 11;
        riskLevel = dayTotals.zinc_mg < zincTarget ? "high" : "moderate";
        basis = `2025 Kenya MOH data shows >80% population zinc risk. Your current plate provides ${dayTotals.zinc_mg} mg vs ${zincTarget} mg target.`;
        strategyType = dayTotals.zinc_mg < zincTarget * 0.75 ? "diet_plus_synthetic" : "diet_first";
      } else if (test.id === "magnesium") {
        riskLevel = dayTotals.magnesium_mg < 320 ? "high" : "moderate";
        basis = `Urban Kenyan diets often miss 400 mg/day Mg, and blood Serum Mg misses tissue stores. Your plate has ${dayTotals.magnesium_mg} mg today.`;
        strategyType = dayTotals.magnesium_mg < 280 ? "diet_plus_synthetic" : "diet_first";
      } else if (test.id === "ferritin") {
        const ironTarget = profile.sex === "female" ? 18 : 8;
        riskLevel = profile.sex === "female" || dayTotals.iron_mg < ironTarget ? "high" : "low";
        basis = `MOH data notes 26%–40% Kenyan iron/anaemia burden. Today's plate supplies ${dayTotals.iron_mg} mg iron.`;
        strategyType = profile.sex === "female" && dayTotals.iron_mg < 12 ? "diet_plus_synthetic" : "diet_first";
      } else if (test.id === "potassium") {
        riskLevel = dayTotals.potassium_mg < 3000 ? "moderate" : "low";
        basis = `Today's plate supplies ${dayTotals.potassium_mg} mg potassium vs 3,500+ mg goal.`;
        strategyType = "diet_first";
      } else if (test.id === "calcium") {
        riskLevel = dayTotals.calcium_mg < 750 ? "moderate" : "low";
        basis = `Today's plate supplies ${dayTotals.calcium_mg} mg calcium vs 1,000 mg goal.`;
        strategyType = "diet_first";
      } else {
        riskLevel = "moderate";
        strategyType = "diet_first";
      }
    }

    if (riskLevel !== "low" || hasLabValue) {
      estimates.push({
        biomarkerId: test.id,
        testName: test.kenyanLabTestName,
        riskLevel,
        basis,
        strategyType,
        actionSummary,
      });
    }
  }

  return estimates.sort((a, b) => {
    const score = { high: 3, moderate: 2, low: 1 };
    return score[b.riskLevel] - score[a.riskLevel];
  });
}

export function evaluatePlateauAndWorkoutCoach(
  profile: UserProfile,
  biometrics: BiometricEntry[],
  personalizedTier: TierConfig
): PlateauCoachAnalysis {
  const sorted = [...biometrics].sort((a, b) => a.date.localeCompare(b.date));

  const focuses =
    profile.physiqueFocuses && profile.physiqueFocuses.length > 0
      ? profile.physiqueFocuses
      : [profile.physiqueFocus];

  const cues: string[] = [];
  if (focuses.includes("glutes_lower")) {
    cues.push("Pause 2s at the top on hip thrusts");
  }
  if (focuses.includes("v_taper")) {
    cues.push("Add 1 extra set of wide pulldowns & lateral raises");
  }
  if (focuses.includes("upper_chest_arms")) {
    cues.push("Start push days with 30° incline press & stretched arm sets");
  }
  if (focuses.includes("waist_shred_athletic")) {
    cues.push("Hold rest-day carbs tight & hit 9,500+ daily steps");
  }
  if (cues.length === 0) {
    cues.push("Keep progressive overload on compound lifts & hit 8,500+ steps");
  }
  const physiqueCue = `${cues.join("; ")}.`;

  if (sorted.length < 2) {
    return {
      status: "need_more_data",
      headline: "Log 2 Weekly Check-Ins to Unlock Auto-Coaching",
      plainExplanation:
        "Save your weight and belly-button waist once a week. After 2 check-ins, the coach detects plateaus and adjusts your calories and training.",
      weeklyWeightRateKg: 0,
      weeklyWaistRateCm: 0,
      recommendedKcalOffset: profile.coachKcalOffset ?? 0,
      recommendedTrainingDays: profile.trainingDaysPerWeek,
      cardioNote: "Walk 20–30 minutes after dinner on rest days.",
      physiqueCue,
      shouldProposeChange: false,
    };
  }

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const daysSpan = Math.max(
    7,
    Math.round((new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24))
  );
  const weeks = daysSpan / 7;
  const weightDelta = last.weightKg - first.weightKg;
  const weeklyWeightRateKg = Number((weightDelta / weeks).toFixed(2));

  const waistEntries = sorted.filter((b) => typeof b.waistCm === "number");
  let weeklyWaistRateCm = 0;
  if (waistEntries.length >= 2) {
    const wf = waistEntries[0];
    const wl = waistEntries[waistEntries.length - 1];
    const wDays = Math.max(
      7,
      Math.round((new Date(wl.date).getTime() - new Date(wf.date).getTime()) / (1000 * 60 * 60 * 24))
    );
    weeklyWaistRateCm = Number((((wl.waistCm ?? 0) - (wf.waistCm ?? 0)) / (wDays / 7)).toFixed(2));
  }

  const currentOffset = profile.coachKcalOffset ?? 0;

  if (profile.goal === "recomp") {
    // Recomp is succeeding if waist shrinks even if scale stays flat
    if (weeklyWaistRateCm <= -0.25) {
      return {
        status: "on_track",
        headline: "Body Recomp Is Working Smoothly",
        plainExplanation: `Your waist is shrinking by ${Math.abs(weeklyWaistRateCm)} cm per week while weight stays steady (${personalizedTier.kcalTarget} kcal/day). Stay consistent.`,
        weeklyWeightRateKg,
        weeklyWaistRateCm,
        recommendedKcalOffset: currentOffset,
        recommendedTrainingDays: profile.trainingDaysPerWeek,
        cardioNote: "Keep 25-min Sunday fasted/post-meal walks.",
        physiqueCue,
        shouldProposeChange: false,
      };
    }

    if (daysSpan >= 21 && weeklyWaistRateCm > -0.15) {
      const nextOffset = Math.max(-300, currentOffset - 150);
      const nextDays = Math.min(5, Math.max(profile.trainingDaysPerWeek, 4));
      return {
        status: "plateau",
        headline: "Waist Fat Stall Detected — Tighten by 150 kcal",
        plainExplanation: `Over ${Math.round(weeks)} weeks, waist loss slowed (${weeklyWaistRateCm} cm/wk). Cutting 150 kcal/day and adding 2x 25-min brisk walks restarts belly fat loss without losing muscle.`,
        weeklyWeightRateKg,
        weeklyWaistRateCm,
        recommendedKcalOffset: nextOffset,
        recommendedTrainingDays: nextDays,
        cardioNote: "Add 2x 25-min brisk evening walks (after dinner).",
        physiqueCue,
        shouldProposeChange: nextOffset !== currentOffset || nextDays !== profile.trainingDaysPerWeek,
      };
    }
  }

  if (profile.goal === "fat_loss") {
    if (weeklyWeightRateKg < -1.05) {
      const nextOffset = Math.min(200, currentOffset + 150);
      return {
        status: "losing_too_fast",
        headline: "Losing Too Fast — Protect Your Muscle",
        plainExplanation: `You are dropping ${Math.abs(weeklyWeightRateKg)} kg/wk, which risks muscle loss and tiredness. Add +150 kcal of clean fat and protein.`,
        weeklyWeightRateKg,
        weeklyWaistRateCm,
        recommendedKcalOffset: nextOffset,
        recommendedTrainingDays: profile.trainingDaysPerWeek,
        cardioNote: "Swap extra cardio for 7–8 hours sleep and hydration.",
        physiqueCue,
        shouldProposeChange: nextOffset !== currentOffset,
      };
    }

    if (daysSpan >= 14 && weeklyWeightRateKg > -0.2 && weeklyWaistRateCm > -0.2) {
      const nextOffset = Math.max(-350, currentOffset - 180);
      const nextDays = Math.min(5, Math.max(profile.trainingDaysPerWeek, 4));
      return {
        status: "plateau",
        headline: "Weight Loss Plateau — Trim 180 kcal/day",
        plainExplanation: `Scale (${weeklyWeightRateKg} kg/wk) and waist (${weeklyWaistRateCm} cm/wk) have stalled. Lowering daily calories by 180 kcal restarts fat burn.`,
        weeklyWeightRateKg,
        weeklyWaistRateCm,
        recommendedKcalOffset: nextOffset,
        recommendedTrainingDays: nextDays,
        cardioNote: "Add 8,500 daily steps or 25-min walk after your biggest meal.",
        physiqueCue,
        shouldProposeChange: nextOffset !== currentOffset || nextDays !== profile.trainingDaysPerWeek,
      };
    }

    return {
      status: "on_track",
      headline: "Fat Loss Pace Is Right on Target",
      plainExplanation: `Dropping ${Math.abs(weeklyWeightRateKg)} kg/wk and ${Math.abs(weeklyWaistRateCm)} cm waist/wk. Keep protein high and stay at ${personalizedTier.kcalTarget} kcal/day.`,
      weeklyWeightRateKg,
      weeklyWaistRateCm,
      recommendedKcalOffset: currentOffset,
      recommendedTrainingDays: profile.trainingDaysPerWeek,
      cardioNote: "Stay steady with current walks and lifts.",
      physiqueCue,
      shouldProposeChange: false,
    };
  }

  // Lean Gain goal
  if (weeklyWaistRateCm > 0.45) {
    const nextOffset = Math.max(-200, currentOffset - 120);
    return {
      status: "plateau",
      headline: "Waist Rising Too Fast — Trim Surplus by 120 kcal",
      plainExplanation: `Your waist grew +${weeklyWaistRateCm} cm/wk during your lean gain. A 120 kcal trim keeps gains lean.`,
      weeklyWeightRateKg,
      weeklyWaistRateCm,
      recommendedKcalOffset: nextOffset,
      recommendedTrainingDays: profile.trainingDaysPerWeek,
      cardioNote: "Add 20-min incline walk on 2 lifting days.",
      physiqueCue,
      shouldProposeChange: nextOffset !== currentOffset,
    };
  }

  if (daysSpan >= 14 && weeklyWeightRateKg < 0.08) {
    const nextOffset = Math.min(350, currentOffset + 160);
    return {
      status: "plateau",
      headline: "Muscle Gain Stalled — Add +160 kcal Clean Fuel",
      plainExplanation: `Scale gain is flat (${weeklyWeightRateKg} kg/wk). Adding 160 kcal/day (like 1 tbsp ghee or 100g ngwaci after lifting) fuels new muscle.`,
      weeklyWeightRateKg,
      weeklyWaistRateCm,
      recommendedKcalOffset: nextOffset,
      recommendedTrainingDays: profile.trainingDaysPerWeek,
      cardioNote: "Keep cardio light (20-min walks only) so calories go to muscle.",
      physiqueCue,
      shouldProposeChange: nextOffset !== currentOffset,
    };
  }

  return {
    status: "on_track",
    headline: "Lean Muscle Gain Is On Track",
    plainExplanation: `Steady gain of +${weeklyWeightRateKg} kg/wk with controlled waist (${weeklyWaistRateCm} cm/wk). Keep progressive overload.`,
    weeklyWeightRateKg,
    weeklyWaistRateCm,
    recommendedKcalOffset: currentOffset,
    recommendedTrainingDays: profile.trainingDaysPerWeek,
    cardioNote: "Keep light recovery walks only.",
    physiqueCue,
    shouldProposeChange: false,
  };
}
