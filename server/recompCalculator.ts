import type {
  ActivityLifestyle,
  BackendRecompCalculation,
  BackendTrajectoryPoint,
  BiometricEntry,
  CalorieControlMode,
  KenyanCity,
  NutritionGoal,
  PhysiqueFocus,
  Sex,
  TierId,
} from "../src/types";

export interface RecompCalculatorInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  bodyFatPctOverride?: number | null;
  lifestyleActivity?: ActivityLifestyle;
  dailySteps?: number;
  trainingDaysPerWeek: number;
  sessionDurationMin?: number;
  cardioMinutesPerWeek?: number;
  goal: NutritionGoal;
  physiqueFocus: PhysiqueFocus;
  physiqueFocuses?: PhysiqueFocus[];
  customPhysiqueNotes?: string;
  calorieControlMode?: CalorieControlMode;
  targetRateKgPerWeek?: number;
  customCalorieDelta?: number;
  manualKcalTarget?: number | null;
  proteinPerKgLbm?: number;
  enableCalorieCycling?: boolean;
  mealsPerDay?: number;
  coachKcalOffset?: number;
  coachCarbOffset?: number;
  tierId: TierId;
  baseTierNetCarbCapG: number;
  baseTierRestCarbCapG?: number;
  baseTierHeavyCarbCapG?: number;
  selectedCity?: KenyanCity;
  biometrics?: BiometricEntry[];
  observedAvgIntakeKcal?: number | null;
}

const LIFESTYLE_NEAT_FACTORS: Record<ActivityLifestyle, number> = {
  sedentary_desk: 0.14,
  light_mixed: 0.21,
  active_standing: 0.30,
  physical_labor: 0.42,
};

const TIER_CARB_CAPS: Record<TierId, { base: number; rest: number; heavy: number }> = {
  1: { base: 170, rest: 160, heavy: 175 },
  2: { base: 95, rest: 85, heavy: 105 },
  3: { base: 45, rest: 45, heavy: 65 },
  4: { base: 40, rest: 35, heavy: 45 },
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function addDaysIso(startIso: string, days: number): string {
  const dt = new Date(`${startIso}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) {
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + days);
    return now.toISOString().slice(0, 10);
  }
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function computeBodyComposition(input: {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  bodyFatPctOverride?: number | null;
}) {
  const heightM = input.heightCm / 100;
  const bmi = round1(input.weightKg / (heightM * heightM));

  let bodyFatPct = 0;
  let bodyFatMethod: BackendRecompCalculation["bodyComposition"]["bodyFatMethod"] =
    "Deurenberg_BMI_Sex_Age";

  if (
    typeof input.bodyFatPctOverride === "number" &&
    Number.isFinite(input.bodyFatPctOverride) &&
    input.bodyFatPctOverride >= 4 &&
    input.bodyFatPctOverride <= 60
  ) {
    bodyFatPct = round1(input.bodyFatPctOverride);
    bodyFatMethod = "User_Override";
  } else if (
    typeof input.waistCm === "number" &&
    typeof input.neckCm === "number" &&
    input.waistCm > input.neckCm + 5
  ) {
    if (input.sex === "male") {
      const diff = input.waistCm - input.neckCm;
      const navy =
        495 /
          (1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(input.heightCm)) -
        450;
      if (Number.isFinite(navy) && navy >= 4 && navy <= 58) {
        bodyFatPct = round1(navy);
        bodyFatMethod = "US_Navy_Circumference";
      }
    } else if (
      typeof input.hipCm === "number" &&
      input.waistCm + input.hipCm - input.neckCm > 15
    ) {
      const sum = input.waistCm + input.hipCm - input.neckCm;
      const navy =
        495 /
          (1.29579 - 0.35004 * Math.log10(sum) + 0.221 * Math.log10(input.heightCm)) -
        450;
      if (Number.isFinite(navy) && navy >= 8 && navy <= 60) {
        bodyFatPct = round1(navy);
        bodyFatMethod = "US_Navy_Circumference";
      }
    }
  }

  if (bodyFatPct <= 0) {
    // Deurenberg equation calibrated with adult gender factor
    const sexVal = input.sex === "male" ? 1 : 0;
    const est = 1.2 * bmi + 0.23 * input.age - 10.8 * sexVal - 5.4;
    bodyFatPct = round1(clamp(est, input.sex === "male" ? 7 : 14, 52));
    bodyFatMethod = "Deurenberg_BMI_Sex_Age";
  }

  const fatMassKg = round1((input.weightKg * bodyFatPct) / 100);
  const leanBodyMassKg = round1(Math.max(30, input.weightKg - fatMassKg));
  const ffmi = round1(leanBodyMassKg / (heightM * heightM));
  const normalizedFfmi = round1(ffmi + 6.1 * (1.8 - heightM));

  const waistToHeightRatio =
    typeof input.waistCm === "number" && input.waistCm > 40
      ? round2(input.waistCm / input.heightCm)
      : null;

  let visceralRiskLabel = "Log waist (cm) for visceral ratio";
  if (waistToHeightRatio !== null) {
    if (waistToHeightRatio < 0.43) visceralRiskLabel = "Very Lean (<0.43)";
    else if (waistToHeightRatio < 0.5) visceralRiskLabel = "Optimal Low Risk (<0.50)";
    else if (waistToHeightRatio < 0.55) visceralRiskLabel = "Moderate Visceral Store (0.50–0.54)";
    else visceralRiskLabel = "Elevated Visceral Fat Risk (>=0.55)";
  }

  // Healthy athletic weight range preserving current LBM around ~12-17% BF (male) or ~19-25% BF (female)
  const targetLowBf = input.sex === "male" ? 0.12 : 0.19;
  const targetHighBf = input.sex === "male" ? 0.17 : 0.25;
  const idealLowKg = round1(leanBodyMassKg / (1 - targetLowBf));
  const idealHighKg = round1(leanBodyMassKg / (1 - targetHighBf));

  return {
    bmi,
    bodyFatPct,
    bodyFatMethod,
    fatMassKg,
    leanBodyMassKg,
    ffmi,
    normalizedFfmi,
    waistToHeightRatio,
    visceralRiskLabel,
    idealWeightRangeKg: [idealLowKg, idealHighKg] as [number, number],
  };
}

const FOCUS_SHORT_LABELS: Record<PhysiqueFocus, string> = {
  v_taper: "Upper V-Taper",
  glutes_lower: "Glutes & Lower",
  upper_chest_arms: "Chest & Arms",
  waist_shred_athletic: "Waist & Core Cut",
  balanced: "Balanced Athletic",
};

function buildSingleFocusPlan(
  focusId: PhysiqueFocus,
  trainingDays: number,
  cardioMinutesPerWeek: number,
  dailySteps: number,
  customNotes?: string
): BackendRecompCalculation["physiquePlan"] {
  const customSuffix = customNotes?.trim() ? ` Custom emphasis: ${customNotes.trim()}.` : "";

  switch (focusId) {
    case "glutes_lower":
      return {
        focusId,
        focusIds: [focusId],
        focusLabel: "Glutes & Lower-Body Specialization",
        strategySummary:
          `Prioritizes 14–18 weekly working sets for glutes and posterior chain across ${trainingDays} lifting days while maintaining upper-back posture contrast.${customSuffix}`,
        trainingDaysPerWeek: trainingDays,
        cardioMinutesPerWeek,
        dailyStepsGoal: Math.max(7500, dailySteps),
        hypertrophyFocusNote:
          "Use a 2-second peak contraction pause on heavy hip thrusts and deep stretch eccentric control on RDLs & Bulgarian split squats.",
        nutritionPartitionTip:
          "Place your highest-leucine protein meal + potassium greens (sagaa/avocado) and post-lift carbs (if in Tier 2/3) right after lower-body sessions.",
        weeklyMuscleSets: [
          { muscle: "Glutes (Max & Medius)", targetSets: "14–18 sets/wk", priority: "Primary" },
          { muscle: "Hamstrings & Posterior Chain", targetSets: "10–14 sets/wk", priority: "Primary" },
          { muscle: "Quads & Adductors", targetSets: "8–12 sets/wk", priority: "Secondary" },
          { muscle: "Upper Back & Rear/Side Delts", targetSets: "8–12 sets/wk", priority: "Secondary" },
          { muscle: "Deep Core & Anti-Rotation", targetSets: "6–9 sets/wk", priority: "Maintenance" },
        ],
      };

    case "upper_chest_arms":
      return {
        focusId,
        focusIds: [focusId],
        focusLabel: "Upper Chest, Arms & 3D Shoulders",
        strategySummary:
          `Allocates concentrated mechanical tension to clavicular chest, biceps, long-head triceps, and lateral delts over ${trainingDays} weekly sessions.${customSuffix}`,
        trainingDaysPerWeek: trainingDays,
        cardioMinutesPerWeek,
        dailyStepsGoal: Math.max(8000, dailySteps),
        hypertrophyFocusNote:
          "Lead push sessions with 30° incline pressing and train biceps/triceps with both stretched (overhead/incline) and shortened resistance profiles.",
        nutritionPartitionTip:
          "Ensure >= 3.2g leucine per meal across 3–4 meals and pre-lift sodium/lemon for strong cellular muscle fullness even on keto.",
        weeklyMuscleSets: [
          { muscle: "Upper Pectorals (30° Incline)", targetSets: "12–16 sets/wk", priority: "Primary" },
          { muscle: "Biceps & Triceps", targetSets: "14–18 sets/wk", priority: "Primary" },
          { muscle: "Lateral & Rear Delts", targetSets: "12–16 sets/wk", priority: "Primary" },
          { muscle: "Lats & Mid-Back", targetSets: "10–12 sets/wk", priority: "Secondary" },
          { muscle: "Legs & Core", targetSets: "8–10 sets/wk", priority: "Maintenance" },
        ],
      };

    case "waist_shred_athletic":
      return {
        focusId,
        focusIds: [focusId],
        focusLabel: "Waist Shred & Visceral Cut",
        strategySummary:
          `Combines high-protein strength retention with elevated NEAT steps (${Math.max(9500, dailySteps).toLocaleString()}/day) and Zone-2 aerobic work to strip stubborn abdominal fat.${customSuffix}`,
        trainingDaysPerWeek: trainingDays,
        cardioMinutesPerWeek: Math.max(90, cardioMinutesPerWeek),
        dailyStepsGoal: Math.max(9500, dailySteps),
        hypertrophyFocusNote:
          "Keep compound lift loads heavy (6–10 reps) to signal lean-mass retention while pairing Zone-2 incline walks and transverse-core bracing.",
        nutritionPartitionTip:
          "Keep rest-day calories & carbs tightly controlled and load high-volume steamed cabbage, sukuma, and sagaa to stay completely full.",
        weeklyMuscleSets: [
          { muscle: "Full-Body Compound Anchors", targetSets: "10–12 sets/wk", priority: "Primary" },
          { muscle: "Deep Core & Transverse Abs", targetSets: "9–12 sets/wk", priority: "Primary" },
          { muscle: "Upper Back & Shoulders", targetSets: "10–14 sets/wk", priority: "Secondary" },
          { muscle: "Zone-2 Fat Oxidation Work", targetSets: `${Math.max(90, cardioMinutesPerWeek)} min/wk`, priority: "Primary" },
          { muscle: "Arms & Calves", targetSets: "6–8 sets/wk", priority: "Maintenance" },
        ],
      };

    case "balanced":
      return {
        focusId,
        focusIds: [focusId],
        focusLabel: "Balanced Athletic Conditioning",
        strategySummary:
          `Distributes proportional hypertrophy and strength work evenly across upper, lower, and conditioning over ${trainingDays} weekly sessions.${customSuffix}`,
        trainingDaysPerWeek: trainingDays,
        cardioMinutesPerWeek,
        dailyStepsGoal: Math.max(8500, dailySteps),
        hypertrophyFocusNote:
          "Progressively add reps or 1.25–2.5 kg across squats, hinges, horizontal/vertical pushes, and pulls every 1–2 weeks.",
        nutritionPartitionTip:
          "Spread protein evenly across all meals with steady hydration and daily magnesium/potassium greens.",
        weeklyMuscleSets: [
          { muscle: "Back & Posterior Chain", targetSets: "10–14 sets/wk", priority: "Primary" },
          { muscle: "Chest & Shoulders", targetSets: "10–14 sets/wk", priority: "Primary" },
          { muscle: "Quads & Glutes", targetSets: "10–14 sets/wk", priority: "Primary" },
          { muscle: "Arms & Forearms", targetSets: "8–10 sets/wk", priority: "Secondary" },
          { muscle: "Core & Conditioning", targetSets: "6–9 sets/wk", priority: "Secondary" },
        ],
      };

    case "v_taper":
    default:
      return {
        focusId: "v_taper",
        focusIds: ["v_taper"],
        focusLabel: "Upper V-Taper (Wide Lats & Shoulders)",
        strategySummary:
          `Emphasizes shoulder width, upper-back lat flare, and upper chest while keeping waist tight across ${trainingDays} weekly training days.${customSuffix}`,
        trainingDaysPerWeek: trainingDays,
        cardioMinutesPerWeek,
        dailyStepsGoal: Math.max(8500, dailySteps),
        hypertrophyFocusNote:
          "Prioritize weighted vertical pulls, chest-supported rows, and high-frequency medial/rear delt lateral work while keeping obliques un-bulked.",
        nutritionPartitionTip:
          "Time highest protein + electrolytes after back/shoulder sessions and hold rest-day calories tight to sharpen waist-to-shoulder ratio.",
        weeklyMuscleSets: [
          { muscle: "Lats & Teres Major (Width)", targetSets: "14–18 sets/wk", priority: "Primary" },
          { muscle: "Lateral & Rear Delts", targetSets: "14–18 sets/wk", priority: "Primary" },
          { muscle: "Upper Chest", targetSets: "10–12 sets/wk", priority: "Secondary" },
          { muscle: "Quads & Hamstrings", targetSets: "8–12 sets/wk", priority: "Secondary" },
          { muscle: "Anti-Rotation Core & Arms", targetSets: "6–10 sets/wk", priority: "Maintenance" },
        ],
      };
  }
}

function buildPhysiquePlan(
  focusInput: PhysiqueFocus | PhysiqueFocus[],
  trainingDays: number,
  cardioMinutesPerWeek: number,
  dailySteps: number,
  customNotes?: string
): BackendRecompCalculation["physiquePlan"] {
  const uniqueFocuses = Array.from(
    new Set(Array.isArray(focusInput) ? focusInput : [focusInput])
  ).filter((f): f is PhysiqueFocus => f in FOCUS_SHORT_LABELS);

  const activeFocuses: PhysiqueFocus[] =
    uniqueFocuses.length > 0 ? uniqueFocuses : ["v_taper"];

  if (activeFocuses.length === 1) {
    return buildSingleFocusPlan(
      activeFocuses[0],
      trainingDays,
      cardioMinutesPerWeek,
      dailySteps,
      customNotes
    );
  }

  const plans = activeFocuses.map((id) =>
    buildSingleFocusPlan(id, trainingDays, cardioMinutesPerWeek, dailySteps, customNotes)
  );

  const priorityRank = { Primary: 3, Secondary: 2, Maintenance: 1 } as const;
  const mergedMuscles = new Map<
    string,
    { muscle: string; targetSets: string; priority: "Primary" | "Secondary" | "Maintenance" }
  >();

  for (const plan of plans) {
    for (const row of plan.weeklyMuscleSets) {
      const existing = mergedMuscles.get(row.muscle);
      if (!existing || priorityRank[row.priority] > priorityRank[existing.priority]) {
        mergedMuscles.set(row.muscle, row);
      }
    }
  }

  const sortedMuscles = Array.from(mergedMuscles.values())
    .sort((a, b) => priorityRank[b.priority] - priorityRank[a.priority])
    .filter((row, idx) => row.priority !== "Maintenance" || idx < 6)
    .slice(0, 7);

  const focusLabel = activeFocuses.map((id) => FOCUS_SHORT_LABELS[id]).join(" + ");
  const hasWaistCut = activeFocuses.includes("waist_shred_athletic");
  const combinedCardio = hasWaistCut
    ? Math.max(90, cardioMinutesPerWeek)
    : cardioMinutesPerWeek;
  const combinedSteps = Math.max(...plans.map((p) => p.dailyStepsGoal));
  const customSuffix = customNotes?.trim() ? ` Custom emphasis: ${customNotes.trim()}.` : "";

  return {
    focusId: activeFocuses[0],
    focusIds: activeFocuses,
    focusLabel,
    strategySummary: `Blends ${focusLabel} across ${trainingDays} weekly lifting days, ${combinedSteps.toLocaleString()} daily steps, and ${combinedCardio} min/wk Zone-2 cardio.${customSuffix}`,
    trainingDaysPerWeek: trainingDays,
    cardioMinutesPerWeek: combinedCardio,
    dailyStepsGoal: combinedSteps,
    hypertrophyFocusNote: plans
      .slice(0, 2)
      .map((p) => p.hypertrophyFocusNote)
      .join(" "),
    nutritionPartitionTip: hasWaistCut
      ? `${plans[0].nutritionPartitionTip} Rest-day carbs stay tight with high-volume greens to drive visceral fat loss.`
      : plans
          .slice(0, 2)
          .map((p) => p.nutritionPartitionTip)
          .join(" "),
    weeklyMuscleSets: sortedMuscles,
  };
}

export function runBackendRecompCalculator(
  rawInput: RecompCalculatorInput
): BackendRecompCalculation {
  const sex: Sex = rawInput.sex === "female" ? "female" : "male";
  const age = Math.round(clamp(rawInput.age ?? 35, 18, 85));
  const heightCm = round1(clamp(rawInput.heightCm ?? 173, 130, 225));
  const weightKg = round1(clamp(rawInput.weightKg ?? 78, 38, 220));
  const targetWeightKg = round1(clamp(rawInput.targetWeightKg ?? weightKg, 38, 220));
  const waistCm =
    typeof rawInput.waistCm === "number" && rawInput.waistCm > 40
      ? round1(clamp(rawInput.waistCm, 45, 180))
      : undefined;
  const neckCm =
    typeof rawInput.neckCm === "number" && rawInput.neckCm > 20
      ? round1(clamp(rawInput.neckCm, 22, 65))
      : undefined;
  const hipCm =
    typeof rawInput.hipCm === "number" && rawInput.hipCm > 50
      ? round1(clamp(rawInput.hipCm, 55, 180))
      : undefined;

  const trainingDaysPerWeek = Math.round(clamp(rawInput.trainingDaysPerWeek ?? 5, 0, 7));
  const sessionDurationMin = Math.round(clamp(rawInput.sessionDurationMin ?? 60, 20, 150));
  const cardioMinutesPerWeek = Math.round(clamp(rawInput.cardioMinutesPerWeek ?? 75, 0, 600));
  const lifestyle: ActivityLifestyle = rawInput.lifestyleActivity ?? "light_mixed";
  const dailySteps = Math.round(clamp(rawInput.dailySteps ?? 8000, 1500, 25000));
  const mealsPerDay = Math.round(clamp(rawInput.mealsPerDay ?? 3, 2, 5));
  const tierId: TierId = [1, 2, 3, 4].includes(rawInput.tierId) ? rawInput.tierId : 4;

  // 1. Body Composition & Anthropometrics
  const bodyComposition = computeBodyComposition({
    sex,
    age,
    heightCm,
    weightKg,
    waistCm,
    neckCm,
    hipCm,
    bodyFatPctOverride: rawInput.bodyFatPctOverride,
  });

  // 2. Multi-Equation Resting Metabolic Rate (BMR)
  const mifflinStJeor = Math.round(
    10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161)
  );
  const katchMcArdle = Math.round(370 + 21.6 * bodyComposition.leanBodyMassKg);
  const cunningham = Math.round(500 + 22 * bodyComposition.leanBodyMassKg);
  const harrisBenedict = Math.round(
    sex === "male"
      ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
      : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age
  );

  const hasExactBodyComp = bodyComposition.bodyFatMethod !== "Deurenberg_BMI_Sex_Age";
  const isMuscularAthlete = bodyComposition.ffmi >= 20.5 && trainingDaysPerWeek >= 4;

  let compositeBmr = mifflinStJeor;
  let equationUsedNote = "";
  if (isMuscularAthlete && hasExactBodyComp) {
    compositeBmr = Math.round(0.45 * katchMcArdle + 0.35 * cunningham + 0.2 * mifflinStJeor);
    equationUsedNote =
      "High-FFMI athlete blend (45% Katch-McArdle + 35% Cunningham + 20% Mifflin-St Jeor).";
  } else if (hasExactBodyComp) {
    compositeBmr = Math.round(0.6 * katchMcArdle + 0.4 * mifflinStJeor);
    equationUsedNote =
      "Body-composition weighted blend (60% Katch-McArdle LBM + 40% Mifflin-St Jeor).";
  } else {
    compositeBmr = Math.round(0.55 * mifflinStJeor + 0.45 * katchMcArdle);
    equationUsedNote =
      "Standard clinical blend (55% Mifflin-St Jeor + 45% estimated LBM Katch-McArdle). Add waist & neck cm for U.S. Navy precision.";
  }

  // 3. Component-Level TDEE (BMR + NEAT + EAT + TEF + Adaptive Buffer)
  // NEAT = lifestyle posture factor + step-count energy cost (~0.00052 * weightKg * steps above sedentary floor)
  const lifestyleNeat = compositeBmr * LIFESTYLE_NEAT_FACTORS[lifestyle];
  const stepNeat = Math.max(0, dailySteps - 2500) * weightKg * 0.00052;
  const neatKcal = Math.round(lifestyleNeat + stepNeat);

  // EAT = Resistance training (avg ~5.2 METs net above rest) + structured cardio (4.5 METs net)
  const liftingNetMet = 4.2; // Total 5.2 MET minus 1.0 BMR baseline already counted
  const cardioNetMet = 3.8; // Zone 2 incline walk/bike minus 1.0 baseline
  const weeklyLiftingKcal =
    trainingDaysPerWeek * (sessionDurationMin / 60) * liftingNetMet * weightKg;
  const weeklyCardioKcal = (cardioMinutesPerWeek / 60) * cardioNetMet * weightKg;
  const eatKcal = Math.round((weeklyLiftingKcal + weeklyCardioKcal) / 7);

  // Preliminary protein target for TEF calculation
  const defaultProteinPerKgLbm =
    rawInput.goal === "fat_loss" ? 2.25 : rawInput.goal === "lean_gain" ? 2.0 : 2.15;
  const proteinPerKgLbm = round2(
    clamp(rawInput.proteinPerKgLbm ?? defaultProteinPerKgLbm, 1.5, 2.8)
  );
  const proteinTargetG = Math.max(
    75,
    Math.round(bodyComposition.leanBodyMassKg * proteinPerKgLbm)
  );
  const proteinFloorG = Math.max(65, Math.round(proteinTargetG * 0.88));

  const tierCaps = TIER_CARB_CAPS[tierId];
  const baseCap = rawInput.baseTierNetCarbCapG || tierCaps.base;
  const coachCarbOffset = clamp(rawInput.coachCarbOffset ?? 0, -25, 45);
  const netCarbCapG = Math.max(20, Math.round(baseCap + coachCarbOffset));
  const restDayNetCarbCapG = Math.max(
    20,
    Math.round((rawInput.baseTierRestCarbCapG ?? tierCaps.rest) + coachCarbOffset)
  );
  const trainingDayNetCarbCapG = Math.max(
    restDayNetCarbCapG,
    Math.round((rawInput.baseTierHeavyCarbCapG ?? tierCaps.heavy) + coachCarbOffset)
  );

  // Calculate TEF accurately from macro split (Protein ~25%, Carbs ~8%, Fat ~2.5%)
  const approxPreTefTotal = compositeBmr + neatKcal + eatKcal;
  const kcalFromProtein = proteinTargetG * 4;
  const kcalFromCarbs = netCarbCapG * 4;
  const approxFatKcal = Math.max(360, approxPreTefTotal - kcalFromProtein - kcalFromCarbs);
  const tefKcal = Math.round(
    kcalFromProtein * 0.25 + kcalFromCarbs * 0.08 + approxFatKcal * 0.025
  );

  // Empirical adaptive TDEE calibration from biometric history
  let empiricalTdeeKcal: number | null = null;
  let empiricalConfidence: BackendRecompCalculation["energyBreakdown"]["empiricalConfidence"] =
    "none";
  let adaptiveCorrectionKcal = 0;

  const sortedBio = [...(rawInput.biometrics ?? [])]
    .filter((b) => typeof b.weightKg === "number" && b.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sortedBio.length >= 2) {
    const first = sortedBio[0];
    const last = sortedBio[sortedBio.length - 1];
    const daysSpan = Math.round(
      (new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSpan >= 7) {
      const weightDeltaKg = last.weightKg - first.weightKg;
      // Only compute empirical calibration if user passed an estimated intake or use predicted baseline
      const referenceIntake =
        typeof rawInput.observedAvgIntakeKcal === "number" &&
        rawInput.observedAvgIntakeKcal > 900
          ? rawInput.observedAvgIntakeKcal
          : approxPreTefTotal + tefKcal + (rawInput.goal === "fat_loss" ? -450 : rawInput.goal === "lean_gain" ? 275 : 0);

      const dailyEnergyStorage = (weightDeltaKg * 7700) / daysSpan;
      const rawEmpirical = Math.round(referenceIntake - dailyEnergyStorage);
      if (rawEmpirical >= 1100 && rawEmpirical <= 5200) {
        empiricalTdeeKcal = rawEmpirical;
        empiricalConfidence = sortedBio.length >= 4 && daysSpan >= 21 ? "high" : "preliminary";
        if (empiricalConfidence === "high") {
          // Gentle 30% Kalman blend toward observed empirical expenditure (clamped +/- 220 kcal)
          const diff = rawEmpirical - (approxPreTefTotal + tefKcal);
          adaptiveCorrectionKcal = Math.round(clamp(diff * 0.3, -220, 220));
        }
      }
    }
  }

  const predictedTdeeKcal = Math.round(compositeBmr + neatKcal + eatKcal + tefKcal);
  const activeTdeeKcal = Math.round(predictedTdeeKcal + adaptiveCorrectionKcal);

  // 4. User-Driven Calorie Target & Rate Control
  const calorieControlMode: CalorieControlMode = rawInput.calorieControlMode ?? "preset_rate";
  const coachKcalOffset = clamp(rawInput.coachKcalOffset ?? 0, -450, 450);

  let defaultRateKg = 0;
  if (rawInput.goal === "fat_loss") defaultRateKg = -0.45;
  else if (rawInput.goal === "lean_gain") defaultRateKg = 0.25;

  const requestedRateKg = clamp(
    rawInput.targetRateKgPerWeek ?? defaultRateKg,
    -1.0,
    0.6
  );

  // Tissue energy density: ~7,700 kcal/kg for loss, ~6,400 kcal/kg for lean gain (protein synthesis + glycogen)
  let rawDelta = 0;
  if (calorieControlMode === "manual_delta") {
    rawDelta = clamp(rawInput.customCalorieDelta ?? 0, -1100, 900);
  } else if (calorieControlMode === "manual_kcal" && rawInput.manualKcalTarget) {
    rawDelta = rawInput.manualKcalTarget - activeTdeeKcal;
  } else {
    const kcalPerKg = requestedRateKg < 0 ? 7700 : 6400;
    rawDelta = Math.round((requestedRateKg * kcalPerKg) / 7);
  }

  const minSafeKcal = sex === "female" ? 1250 : 1450;
  const maxSafeKcal = 5200;

  let unroundedTargetKcal =
    calorieControlMode === "manual_kcal" && rawInput.manualKcalTarget
      ? rawInput.manualKcalTarget + coachKcalOffset
      : activeTdeeKcal + rawDelta + coachKcalOffset;

  let safetyFloorApplied = false;
  if (unroundedTargetKcal < minSafeKcal) {
    unroundedTargetKcal = minSafeKcal;
    safetyFloorApplied = true;
  }
  unroundedTargetKcal = clamp(unroundedTargetKcal, minSafeKcal, maxSafeKcal);

  const dailyTargetKcal = Math.round(unroundedTargetKcal / 10) * 10;
  const dailyDeltaKcal = dailyTargetKcal - activeTdeeKcal;
  const pctFromTdee =
    activeTdeeKcal > 0 ? round1((dailyDeltaKcal / activeTdeeKcal) * 100) : 0;

  const energyAvailabilityPerKgLbm = round1(
    Math.max(0, (dailyTargetKcal - eatKcal) / bodyComposition.leanBodyMassKg)
  );

  const safetyWarnings: string[] = [];
  if (safetyFloorApplied) {
    safetyWarnings.push(
      `Minimum clinical intake floor (${minSafeKcal} kcal/day) applied to preserve hormonal health and lean muscle.`
    );
  }
  if (pctFromTdee < -28) {
    safetyWarnings.push(
      `Aggressive ${Math.abs(pctFromTdee)}% deficit may raise muscle catabolism and fatigue. Consider easing pace to -20% to -25%.`
    );
  }
  if (energyAvailabilityPerKgLbm < 30) {
    safetyWarnings.push(
      `Energy availability is ${energyAvailabilityPerKgLbm} kcal/kg LBM (optimal >= 30). Add more food or trim excess cardio if energy dips.`
    );
  }
  if (rawInput.goal === "fat_loss" && targetWeightKg > weightKg + 0.5) {
    safetyWarnings.push(
      `Your goal is set to Reduce Weight while target weight (${targetWeightKg} kg) is above current weight (${weightKg} kg). Adjust either field to match.`
    );
  }
  if (rawInput.goal === "lean_gain" && targetWeightKg < weightKg - 0.5) {
    safetyWarnings.push(
      `Your goal is set to Lean Gain while target weight (${targetWeightKg} kg) is below current weight (${weightKg} kg).`
    );
  }

  // Calorie cycling across training vs rest days (preserving exact 7-day weekly total!)
  const weeklyTotalKcal = dailyTargetKcal * 7;
  const enableCycling =
    rawInput.enableCalorieCycling !== false && trainingDaysPerWeek >= 1 && trainingDaysPerWeek <= 6;
  let trainingDayKcal = dailyTargetKcal;
  let restDayKcal = dailyTargetKcal;

  if (enableCycling) {
    const restDays = 7 - trainingDaysPerWeek;
    // Shift +10% on training days and balance proportionally across rest days
    const shiftUp = Math.min(260, Math.round(dailyTargetKcal * 0.08));
    const candidateRest = Math.round((weeklyTotalKcal - trainingDaysPerWeek * (dailyTargetKcal + shiftUp)) / restDays);
    if (candidateRest >= minSafeKcal - 50) {
      trainingDayKcal = Math.round((dailyTargetKcal + shiftUp) / 10) * 10;
      restDayKcal = Math.round((weeklyTotalKcal - trainingDaysPerWeek * trainingDayKcal) / restDays / 10) * 10;
    }
  }

  // 5. Final Macro Allocation & Leucine Distribution
  const fatFloorG = Math.max(40, Math.round(weightKg * 0.6));
  const remainingForFatKcal = Math.max(
    fatFloorG * 9,
    dailyTargetKcal - proteinTargetG * 4 - netCarbCapG * 4
  );
  const fatTargetG = Math.round(remainingForFatKcal / 9);
  const kcalFromFat = fatTargetG * 9;
  const fiberTargetG = Math.max(25, Math.min(45, Math.round((dailyTargetKcal / 1000) * 14)));
  const proteinPerMealG = Math.round(proteinTargetG / mealsPerDay);
  // Animal/complete proteins yield ~10.8% leucine
  const leucinePerMealG = round1(proteinPerMealG * 0.108);

  if (fatTargetG < fatFloorG + 4 && dailyTargetKcal <= minSafeKcal + 100) {
    safetyWarnings.push(
      `Dietary fat is near the ${fatFloorG}g hormonal floor. Keep whole eggs, avocado, and coconut cream in your daily plan.`
    );
  }

  // 6. Hydration & Electrolytes (Kenyan climate + keto natriuresis)
  const city = rawInput.selectedCity ?? "nairobi";
  const isHotHumidCity = city === "mombasa" || city === "kisumu";
  const baseWaterL = weightKg * (isHotHumidCity ? 0.039 : 0.034);
  const waterLitersDaily = round1(baseWaterL);
  const waterLitersTrainingDay = round1(baseWaterL + (sessionDurationMin / 60) * 0.55);

  // Low-carb tiers excrete more sodium in urine
  const ketoSodiumBonus = tierId >= 3 ? 900 : tierId === 2 ? 500 : 200;
  const sodiumMg = Math.round(2300 + ketoSodiumBonus + (isHotHumidCity ? 350 : 0));
  const potassiumMg = tierId >= 3 ? 4000 : 3600;
  const magnesiumMg = sex === "male" ? 420 : 340;
  const climateNote = isHotHumidCity
    ? `${city.charAt(0).toUpperCase() + city.slice(1)} warm humidity boosts sweat fluid & sodium loss.`
    : `${city.charAt(0).toUpperCase() + city.slice(1)} highland air increases respiratory fluid loss—keep water & lemon/sea salt steady.`;

  // 7. Physique Focus Allocation
  const physiquePlan = buildPhysiquePlan(
    rawInput.physiqueFocuses?.length ? rawInput.physiqueFocuses : rawInput.physiqueFocus,
    trainingDaysPerWeek,
    cardioMinutesPerWeek,
    dailySteps,
    rawInput.customPhysiqueNotes
  );

  // 8. 12-Week Physiological Projection Simulator (Hall dynamic energy adaptation)
  const currentWeeklyRateKg = round2((dailyDeltaKcal * 7) / (dailyDeltaKcal < 0 ? 7700 : 6400));
  const isLosing = dailyDeltaKcal < -80;
  const isGaining = dailyDeltaKcal > 80;
  const direction: BackendRecompCalculation["projection"]["direction"] = isLosing
    ? "lose"
    : isGaining
      ? "gain"
      : "recomp";

  // High protein + lifting spares LBM during cuts (~92% fat loss, ~8% water/LBM) and fuels lean gain (~68% LBM, ~32% fat)
  const fatShareRatio = isLosing ? 0.9 : isGaining ? 0.35 : 1.0;
  const predictedFatChangeKgPerWk = isLosing || isGaining
    ? round2(currentWeeklyRateKg * fatShareRatio)
    : -0.14; // pure recomp exchanges fat for lean mass
  const predictedLeanChangeKgPerWk = isLosing || isGaining
    ? round2(currentWeeklyRateKg * (1 - fatShareRatio))
    : 0.14;

  const todayIso = new Date().toISOString().slice(0, 10);
  const trajectory: BackendTrajectoryPoint[] = [];

  let simWeight = weightKg;
  let simFat = bodyComposition.fatMassKg;
  let simLean = bodyComposition.leanBodyMassKg;
  let simWaist = waistCm ?? null;
  let weeksToGoal: number | null = null;
  const weightDiffToTarget = targetWeightKg - weightKg;

  for (let wk = 0; wk <= 12; wk++) {
    const bfPct = round1(clamp((simFat / Math.max(30, simWeight)) * 100, 5, 58));
    // Metabolic adaptation: ~22 kcal/kg shift from baseline weight change
    const weightShiftFromStart = simWeight - weightKg;
    const adaptedTdee = Math.round(activeTdeeKcal + weightShiftFromStart * 22);

    trajectory.push({
      week: wk,
      date: addDaysIso(todayIso, wk * 7),
      weightKg: round1(simWeight),
      bodyFatPct: bfPct,
      fatMassKg: round1(simFat),
      leanMassKg: round1(simLean),
      waistCm: simWaist !== null ? round1(simWaist) : null,
      expectedTdeeKcal: adaptedTdee,
    });

    // Advance 1 week dynamically using adapted gap against static daily target
    const adaptedWeeklyEnergyGap = (dailyTargetKcal - adaptedTdee) * 7;
    if (direction === "recomp") {
      simFat = Math.max(3, simFat - 0.13);
      simLean = simLean + 0.13;
      simWeight = simFat + simLean;
      if (simWaist !== null) simWaist = Math.max(55, simWaist - 0.18);
    } else {
      const wkScaleDelta = clamp(
        adaptedWeeklyEnergyGap / (adaptedWeeklyEnergyGap < 0 ? 7700 : 6400),
        -1.1,
        0.65
      );
      const wkFatDelta = wkScaleDelta * fatShareRatio;
      const wkLeanDelta = wkScaleDelta * (1 - fatShareRatio);
      simFat = Math.max(3, simFat + wkFatDelta);
      simLean = Math.max(28, simLean + wkLeanDelta);
      simWeight = simFat + simLean;
      if (simWaist !== null) {
        // ~0.88 cm waist per 1 kg fat mass change
        simWaist = Math.max(55, simWaist + wkFatDelta * 0.88);
      }
    }
  }

  if (Math.abs(weightDiffToTarget) <= 0.3) {
    weeksToGoal = 0;
  } else if (
    (weightDiffToTarget < 0 && currentWeeklyRateKg < -0.04) ||
    (weightDiffToTarget > 0 && currentWeeklyRateKg > 0.04)
  ) {
    // Include modest ~10% adaptive slowdown factor for long-horizon goal projection
    weeksToGoal = Math.min(
      104,
      Math.max(1, Math.ceil((Math.abs(weightDiffToTarget) / Math.abs(currentWeeklyRateKg)) * 1.1))
    );
  }

  const estimatedGoalDate =
    weeksToGoal !== null ? addDaysIso(todayIso, weeksToGoal * 7) : null;

  return {
    calculatedAt: new Date().toISOString(),
    engineVersion: "KKR-Metabolic-v3.2",
    bodyComposition,
    bmrEquations: {
      mifflinStJeor,
      katchMcArdle,
      cunningham,
      harrisBenedict,
      compositeBmr,
      equationUsedNote,
    },
    energyBreakdown: {
      bmrKcal: compositeBmr,
      neatKcal,
      eatKcal,
      tefKcal,
      adaptiveCorrectionKcal,
      predictedTdeeKcal,
      empiricalTdeeKcal,
      empiricalConfidence,
      activeTdeeKcal,
      energyAvailabilityPerKgLbm,
    },
    caloriePlan: {
      mode: calorieControlMode,
      dailyTargetKcal,
      restDayKcal,
      trainingDayKcal,
      weeklyTotalKcal,
      dailyDeltaKcal,
      pctFromTdee,
      safetyFloorApplied,
      safetyWarnings,
    },
    macros: {
      proteinTargetG,
      proteinFloorG,
      proteinPerKgLbm,
      proteinPerMealG,
      leucinePerMealG,
      fatTargetG,
      fatFloorG,
      netCarbCapG,
      restDayNetCarbCapG,
      trainingDayNetCarbCapG,
      fiberTargetG,
      kcalFromProtein,
      kcalFromFat,
      kcalFromCarbs,
    },
    hydrationAndElectrolytes: {
      waterLitersDaily,
      waterLitersTrainingDay,
      sodiumMg,
      potassiumMg,
      magnesiumMg,
      climateNote,
    },
    physiquePlan,
    projection: {
      targetWeightKg,
      direction,
      currentWeeklyRateKg,
      predictedFatChangeKgPerWk,
      predictedLeanChangeKgPerWk,
      estimatedWeeksToGoal: weeksToGoal,
      estimatedGoalDate,
      trajectory,
    },
  };
}
