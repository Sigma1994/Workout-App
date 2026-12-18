import {
  DayMeals,
  DayTotals,
  FoodItem,
  MealSlot,
  NutrientContributor,
  NutrientKey,
  PriceChannel,
  Sex,
  SmartSwapOption,
  TierConfig,
  ZoneAlert,
} from "../types";

export interface RecalcResult {
  totals: DayTotals;
  alerts: ZoneAlert[];
  effectiveNetCarbCap: number;
}

const SODIUM_BY_FOOD_ID_MG_PER_100G: Record<string, number> = {
  sea_salt_iodized: 38758,
  olives_kalamata: 1556,
  feta_cheese: 1116,
  aged_cheddar: 653,
  butter_salted: 643,
  cottage_cheese: 364,
  bone_broth: 340,
  eggs_standard: 140,
  eggs_kienyeji: 140,
  beef_matumbo: 97,
  chicken_thighs: 84,
  chicken_drumsticks: 84,
  chicken_capon: 84,
  spinach: 79,
  chicken_liver: 75,
  ox_liver: 75,
  beef_kidney: 75,
  beef_on_bone: 68,
  beef_sirloin: 68,
  beef_ribeye: 68,
  beef_mince: 68,
  mbuzi_stew: 68,
  mbuzi_chops: 68,
  lamb_chops: 68,
  pork_belly: 68,
  duck_breast: 68,
  tilapia_whole: 58,
  nile_perch: 58,
  atlantic_salmon: 58,
  mackerel: 58,
  fermented_mala: 46,
  greek_yogurt: 46,
  sagaa: 35,
  kunde: 35,
  managu: 35,
  terere: 35,
  sukuma_wiki: 35,
  mrenda: 35,
  cabbage_green: 18,
  broccoli: 33,
  cauliflower: 30,
  courgette: 8,
  hass_avocado: 7,
  coconut_cream: 15,
  coconut_milk: 15,
};

export function getFoodSodiumMgPer100g(food: FoodItem): number {
  if (typeof food.sodium_mg === "number" && !Number.isNaN(food.sodium_mg)) {
    return food.sodium_mg;
  }
  if (food.id in SODIUM_BY_FOOD_ID_MG_PER_100G) {
    return SODIUM_BY_FOOD_ID_MG_PER_100G[food.id];
  }
  if (food.category === "Proteins & Organs") return 70;
  if (food.category === "Kenyan Greens") return 22;
  if (food.category === "Dairy, Nuts & Seeds") return 25;
  return 6;
}

export function getFoodPricePerKg(food: FoodItem, channel: PriceChannel): number {
  return channel === "marikiti"
    ? food.price_kes_per_kg_marikiti
    : food.price_kes_per_kg_supermarket;
}

export function getEffectiveFoodPricePerKg(
  food: FoodItem,
  channel: PriceChannel,
  hasFridge: boolean = true
): number {
  const base = getFoodPricePerKg(food, channel);
  const isPerishableDairy =
    food.id === "fermented_mala" ||
    food.id === "greek_yogurt" ||
    food.id === "aged_cheddar" ||
    food.id === "feta_cheese" ||
    food.id === "cottage_cheese" ||
    food.id === "heavy_whipping_cream";

  if (hasFridge) {
    // Working fridge/freezer: 400ml coconut tins save ~28% vs 65ml single sachets
    if (food.id === "coconut_cream" || food.id === "coconut_milk") {
      return Math.round(base * 0.72);
    }
    // Weekly bulk butchery/fish packs save ~15% vs daily small retail cuts
    if (food.category === "Proteins & Organs" && !food.id.startsWith("eggs_")) {
      return Math.round(base * 0.85);
    }
    // Weekly market bunches for greens/fruits cut spoilage & bunch markups (~12% savings)
    if (food.category === "Kenyan Greens" || food.category === "Vitamin C Fruits") {
      return Math.round(base * 0.88);
    }
    // 1L / 500g bulk dairy saves ~10% vs single daily cups
    if (isPerishableDairy) {
      return Math.round(base * 0.9);
    }
    return base;
  } else {
    // No fridge: same-day small 150g-250g meat/fish portions cost +18% more per kg
    if (food.category === "Proteins & Organs" && !food.id.startsWith("eggs_")) {
      return Math.round(base * 1.18);
    }
    // Daily 65ml UHT coconut sachets carry a +12% packaging premium vs bulk tins
    if (food.id === "coconut_cream" || food.id === "coconut_milk") {
      return Math.round(base * 1.12);
    }
    // Single daily dairy cups cost +14% more
    if (isPerishableDairy) {
      return Math.round(base * 1.14);
    }
    // Small 1-2 day greens/fruit bundles cost +10% more per kg
    if (food.category === "Kenyan Greens" || food.category === "Vitamin C Fruits") {
      return Math.round(base * 1.1);
    }
    return base;
  }
}

export function getEffectiveItemCostKes(
  food: FoodItem,
  grams: number,
  channel: PriceChannel,
  hasFridge: boolean = true
): number {
  return (grams / 1000) * getEffectiveFoodPricePerKg(food, channel, hasFridge);
}

export interface DailyNutrientTarget {
  key: NutrientKey;
  label: string;
  unit: string;
  target: number;
  targetLabel: string;
  role: string;
}

export function getDailyNutrientTargets(sex: Sex = "male"): DailyNutrientTarget[] {
  return [
    {
      key: "vit_c",
      label: "Vitamin C",
      unit: "mg",
      target: 150,
      targetLabel: "150–250 mg",
      role: "Boosts iron absorption, skin repair, and stress control.",
    },
    {
      key: "potassium",
      label: "Potassium",
      unit: "mg",
      target: 3500,
      targetLabel: "3,500–4,700 mg",
      role: "Prevents keto fatigue and supports healthy blood pressure.",
    },
    {
      key: "magnesium",
      label: "Magnesium",
      unit: "mg",
      target: 400,
      targetLabel: "400 mg",
      role: "Stops muscle cramps and improves deep sleep.",
    },
    {
      key: "calcium",
      label: "Calcium",
      unit: "mg",
      target: 1000,
      targetLabel: "1,000 mg",
      role: "Keeps bones strong and supports muscle contraction.",
    },
    {
      key: "zinc",
      label: "Zinc",
      unit: "mg",
      target: sex === "female" ? 8 : 11,
      targetLabel: sex === "female" ? "8 mg" : "11 mg",
      role: "Supports hormone health, immunity, and muscle repair.",
    },
    {
      key: "iron",
      label: "Iron",
      unit: "mg",
      target: sex === "female" ? 18 : 8,
      targetLabel: sex === "female" ? "18 mg" : "8 mg",
      role: "Carries oxygen for gym stamina and daily energy.",
    },
    {
      key: "fiber",
      label: "Fiber",
      unit: "g",
      target: 28,
      targetLabel: "28–35 g",
      role: "Feeds gut health and keeps blood sugar steady.",
    },
    {
      key: "sodium",
      label: "Sodium",
      unit: "mg",
      target: 2500,
      targetLabel: "2,300–3,500 mg",
      role: "Replaces electrolytes lost on low-carb eating days.",
    },
  ];
}

export function recalculateDayState(
  meals: DayMeals,
  foodsMap: Record<string, FoodItem>,
  tier: TierConfig,
  priceChannel: PriceChannel,
  options?: {
    isHeavyLiftDay?: boolean;
    supplementDailyKes?: number;
    includeSupplementsInBudget?: boolean;
    hasFridge?: boolean;
  }
): RecalcResult {
  let kcal = 0;
  let protein_g = 0;
  let fat_g = 0;
  let carbs_g = 0;
  let fiber_g = 0;
  let net_carbs_g = 0;
  let vit_c_mg = 0;
  let magnesium_mg = 0;
  let potassium_mg = 0;
  let zinc_mg = 0;
  let iron_mg = 0;
  let calcium_mg = 0;
  let sodium_mg = 0;
  let foodSpendKes = 0;
  let greensGrams = 0;

  const contributorMaps: Record<NutrientKey, Record<string, NutrientContributor>> = {
    vit_c: {},
    potassium: {},
    magnesium: {},
    calcium: {},
    zinc: {},
    iron: {},
    fiber: {},
    sodium: {},
  };

  const addContrib = (key: NutrientKey, food: FoodItem, amount: number) => {
    if (amount <= 0) return;
    const existing = contributorMaps[key][food.id];
    if (existing) {
      existing.amount += amount;
    } else {
      contributorMaps[key][food.id] = {
        foodId: food.id,
        name: food.name.split(" (")[0],
        amount,
      };
    }
  };

  let topCostDriver: DayTotals["topCostDriver"] | undefined;
  const inflammatoryEntries: Array<{
    food: FoodItem;
    grams: number;
    instanceId: string;
    slot: MealSlot;
  }> = [];

  let whiteUgaliEntry: {
    food: FoodItem;
    grams: number;
    instanceId: string;
    slot: MealSlot;
  } | null = null;

  const hasFridge = options?.hasFridge ?? true;
  const slots: MealSlot[] = ["breakfast", "lunch", "dinner"];

  for (const slot of slots) {
    for (const entry of meals[slot]) {
      const food = foodsMap[entry.foodId];
      if (!food) continue;
      const ratio = entry.grams / 100;

      kcal += food.kcal * ratio;
      protein_g += food.protein_g * ratio;
      fat_g += food.fat_g * ratio;
      carbs_g += food.carbs_g * ratio;
      const itemFiber = food.fiber_g * ratio;
      fiber_g += itemFiber;
      net_carbs_g += food.net_carbs_g * ratio;

      const itemVitC = food.vit_c_mg * ratio;
      const itemMg = food.magnesium_mg * ratio;
      const itemK = food.potassium_mg * ratio;
      const itemZn = food.zinc_mg * ratio;
      const itemFe = food.iron_mg * ratio;
      const itemCa = food.calcium_mg * ratio;
      const itemNa = getFoodSodiumMgPer100g(food) * ratio;

      vit_c_mg += itemVitC;
      magnesium_mg += itemMg;
      potassium_mg += itemK;
      zinc_mg += itemZn;
      iron_mg += itemFe;
      calcium_mg += itemCa;
      sodium_mg += itemNa;

      addContrib("vit_c", food, itemVitC);
      addContrib("potassium", food, itemK);
      addContrib("magnesium", food, itemMg);
      addContrib("calcium", food, itemCa);
      addContrib("zinc", food, itemZn);
      addContrib("iron", food, itemFe);
      addContrib("fiber", food, itemFiber);
      addContrib("sodium", food, itemNa);

      const itemCost = getEffectiveItemCostKes(food, entry.grams, priceChannel, hasFridge);
      foodSpendKes += itemCost;

      if (food.category === "Kenyan Greens") {
        greensGrams += entry.grams;
      }

      if (
        (!topCostDriver || itemCost > topCostDriver.costKes) &&
        food.category === "Proteins & Organs"
      ) {
        topCostDriver = {
          name: food.name,
          costKes: itemCost,
          instanceId: entry.instanceId,
          slot,
          foodId: food.id,
        };
      }

      if (!food.is_anti_inflammatory || food.inflammatory_flag) {
        inflammatoryEntries.push({
          food,
          grams: entry.grams,
          instanceId: entry.instanceId,
          slot,
        });
      }

      if (food.id === "white_ugali") {
        whiteUgaliEntry = {
          food,
          grams: entry.grams,
          instanceId: entry.instanceId,
          slot,
        };
      }
    }
  }

  const sortContrib = (key: NutrientKey, decimals = 0): NutrientContributor[] =>
    Object.values(contributorMaps[key])
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
      .map((c) => ({
        ...c,
        amount: Number(c.amount.toFixed(decimals)),
      }));

  const nutrientContributors: DayTotals["nutrientContributors"] = {
    vit_c: sortContrib("vit_c", 0),
    potassium: sortContrib("potassium", 0),
    magnesium: sortContrib("magnesium", 0),
    calcium: sortContrib("calcium", 0),
    zinc: sortContrib("zinc", 1),
    iron: sortContrib("iron", 1),
    fiber: sortContrib("fiber", 1),
    sodium: sortContrib("sodium", 0),
  };

  const extraSuppDaily =
    options?.includeSupplementsInBudget && options?.supplementDailyKes
      ? options.supplementDailyKes
      : 0;
  const dailySpendKes = foodSpendKes + extraSuppDaily;
  const projectedMonthlyKes = Math.round(dailySpendKes * 30);

  // Approx 1 cup cooked greens = ~105g
  const greensCupsApprox = Number((greensGrams / 105).toFixed(1));

  // Determine effective Net Carb ceiling (handles Tier 3 cyclical lift vs rest)
  const effectiveNetCarbCap =
    tier.id === 3
      ? options?.isHeavyLiftDay
        ? tier.heavyLiftNetCarbCapG ?? 65
        : tier.restDayNetCarbCapG ?? 45
      : tier.netCarbCapG;

  let ketosisState: DayTotals["ketosisState"] = "Low-Carb Bridge";
  if (net_carbs_g <= 25) ketosisState = "Deep Ketosis";
  else if (net_carbs_g <= 45) ketosisState = "Keto Zone";
  else if (net_carbs_g <= 75) ketosisState = "Low-Carb Bridge";
  else if (net_carbs_g <= 170) ketosisState = "Insulin-Tapered";
  else ketosisState = "Glycemic Spike";

  if (whiteUgaliEntry && (tier.id === 3 || tier.id === 4) && net_carbs_g > effectiveNetCarbCap) {
    ketosisState = "Glycemic Spike";
  }

  const totals: DayTotals = {
    kcal: Math.round(kcal),
    protein_g: Number(protein_g.toFixed(1)),
    fat_g: Number(fat_g.toFixed(1)),
    carbs_g: Number(carbs_g.toFixed(1)),
    fiber_g: Number(fiber_g.toFixed(1)),
    net_carbs_g: Number(net_carbs_g.toFixed(1)),
    vit_c_mg: Math.round(vit_c_mg),
    magnesium_mg: Math.round(magnesium_mg),
    potassium_mg: Math.round(potassium_mg),
    zinc_mg: Number(zinc_mg.toFixed(1)),
    iron_mg: Number(iron_mg.toFixed(1)),
    calcium_mg: Math.round(calcium_mg),
    sodium_mg: Math.round(sodium_mg),
    nutrientContributors,
    dailySpendKes: Math.round(dailySpendKes),
    projectedMonthlyKes,
    greensCupsApprox,
    topCostDriver,
    ketosisState,
  };

  const alerts: ZoneAlert[] = [];

  // 1. Ketogenic & Net-Carb Zone Alerts
  if (tier.id === 3 || tier.id === 4) {
    if (totals.net_carbs_g > effectiveNetCarbCap) {
      const overBy = (totals.net_carbs_g - effectiveNetCarbCap).toFixed(1);
      if (whiteUgaliEntry) {
        const ugaliNet = ((whiteUgaliEntry.food.net_carbs_g * whiteUgaliEntry.grams) / 100).toFixed(1);
        alerts.push({
          id: "ketosis-broken-ugali",
          severity: "critical",
          code: "KETOSIS_BROKEN",
          title: "Carbs Too High — Fat-Burning Paused",
          deltaText: `+${ugaliNet}g net carbs added (Total: ${totals.net_carbs_g}g vs ${effectiveNetCarbCap}g limit)`,
          message: `${whiteUgaliEntry.grams}g White Ugali raises blood sugar fast. It pauses fat-burning for 1 to 2 days.`,
          swaps: [
            {
              label: `Swap to ${whiteUgaliEntry.grams}g Cauliflower Mash`,
              targetFoodId: "cauliflower",
              targetGrams: whiteUgaliEntry.grams,
              replacesInstanceId: whiteUgaliEntry.instanceId,
              replacesSlot: whiteUgaliEntry.slot,
              effectSummary: `Saves ${(Number(ugaliNet) - 3.9).toFixed(1)}g net carbs`,
            },
            {
              label: `Swap to ${whiteUgaliEntry.grams}g Courgette`,
              targetFoodId: "courgette",
              targetGrams: whiteUgaliEntry.grams,
              replacesInstanceId: whiteUgaliEntry.instanceId,
              replacesSlot: whiteUgaliEntry.slot,
              effectSummary: `Saves ${(Number(ugaliNet) - 3.0).toFixed(1)}g net carbs`,
            },
          ],
        });
      } else {
        alerts.push({
          id: "ketosis-broken-cap",
          severity: "critical",
          code: "KETOSIS_BROKEN",
          title: "Daily Carb Limit Passed",
          deltaText: `${totals.net_carbs_g}g net carbs (+${overBy}g over ${effectiveNetCarbCap}g limit)`,
          message: `Eating more than ${effectiveNetCarbCap}g net carbs slows belly-fat loss.`,
          swaps: [
            {
              label: "Add 150g Cauliflower instead",
              targetFoodId: "cauliflower",
              targetGrams: 150,
              addToSlot: "dinner",
              effectSummary: "Only 3.9g net carbs",
            },
          ],
        });
      }
    }
  } else {
    if (whiteUgaliEntry) {
      alerts.push({
        id: "refined-glycemic-spike",
        severity: "warning",
        code: "REFINED_GLYCEMIC_SPIKE",
        title: "Fast Blood Sugar Spike",
        deltaText: `GI ${whiteUgaliEntry.food.gi_rating} · ${((whiteUgaliEntry.food.net_carbs_g * whiteUgaliEntry.grams) / 100).toFixed(1)}g fast carbs`,
        message:
          "White Ugali digests fast and adds belly fat. Swap to Brown Ugali or cauliflower for steady energy.",
        swaps: [
          {
            label: `Swap to ${whiteUgaliEntry.grams}g Brown Ugali`,
            targetFoodId: "brown_ugali",
            targetGrams: whiteUgaliEntry.grams,
            replacesInstanceId: whiteUgaliEntry.instanceId,
            replacesSlot: whiteUgaliEntry.slot,
            effectSummary: "More fiber & minerals",
          },
          {
            label: `Swap to ${whiteUgaliEntry.grams}g Cauliflower Mash`,
            targetFoodId: "cauliflower",
            targetGrams: whiteUgaliEntry.grams,
            replacesInstanceId: whiteUgaliEntry.instanceId,
            replacesSlot: whiteUgaliEntry.slot,
            effectSummary: "-32.5g net carbs",
          },
        ],
      });
    } else if (totals.carbs_g > tier.totalCarbMaxG) {
      alerts.push({
        id: "tier-carb-ceiling",
        severity: "warning",
        code: "REFINED_GLYCEMIC_SPIKE",
        title: "Daily Carb Limit Reached",
        deltaText: `${totals.carbs_g}g total carbs vs ${tier.totalCarbMaxG}g limit`,
        message: `Lower your ugali or sweet potato portion to stay under ${tier.totalCarbMaxG}g today.`,
        swaps: [],
      });
    }
  }

  // 2. Caloric Corridor Alert
  if (totals.kcal < tier.kcalMin) {
    alerts.push({
      id: "calorie-low",
      severity: "warning",
      code: "CALORIE_LOW",
      title: "Calories Too Low Today",
      deltaText: `${totals.kcal} kcal (Minimum: ${tier.kcalMin} kcal)`,
      message: "You are eating too few calories. This can cause muscle loss and low energy.",
      swaps: [
        {
          label: "Add 150g Hass Avocado",
          targetFoodId: "hass_avocado",
          targetGrams: 150,
          addToSlot: "lunch",
          effectSummary: "+240 kcal healthy fat",
        },
      ],
    });
  } else if (totals.kcal > tier.kcalMax) {
    alerts.push({
      id: "calorie-high",
      severity: totals.kcal > 2900 ? "critical" : "warning",
      code: "CALORIE_HIGH",
      title: "Calories Too High Today",
      deltaText: `${totals.kcal} kcal (+${totals.kcal - tier.kcalMax} kcal over ${tier.kcalMax})`,
      message: "Your calories are above target today. Extra calories can store as belly fat.",
      swaps: [],
    });
  }

  // 3. Protein Floor Alert
  if (totals.protein_g < tier.proteinFloorG) {
    alerts.push({
      id: "protein-floor",
      severity: "warning",
      code: "PROTEIN_FLOOR",
      title: `Protein Below Daily Minimum (${tier.proteinFloorG}g)`,
      deltaText: `${totals.protein_g}g protein (Goal: ${tier.proteinTargetG}g)`,
      message: "You need more protein today to protect and build lean muscle.",
      swaps: [
        {
          label: "Add 2 Eggs (+100g, +KES 30)",
          targetFoodId: "eggs_standard",
          targetGrams: 100,
          addToSlot: "breakfast",
          effectSummary: "+12.6g protein",
        },
        {
          label: "Add 100g Chicken Liver (+KES 32)",
          targetFoodId: "chicken_liver",
          targetGrams: 100,
          addToSlot: "lunch",
          effectSummary: "+24.5g protein + iron",
        },
      ],
    });
  }

  // 4. Budget Cap Crossing Alert
  if (totals.dailySpendKes > tier.dailyBudgetCap || totals.projectedMonthlyKes > tier.monthlyBudgetCap) {
    const overDay = totals.dailySpendKes - tier.dailyBudgetCap;
    const overMo = totals.projectedMonthlyKes - tier.monthlyBudgetCap;
    const driver = totals.topCostDriver;
    const swaps: SmartSwapOption[] = [];

    if (driver) {
      if (driver.foodId !== "chicken_liver" && driver.foodId !== "eggs_standard") {
        swaps.push({
          label: `Swap ${driver.name.split(" (")[0]} -> Chicken Liver`,
          targetFoodId: "chicken_liver",
          targetGrams: 180,
          replacesInstanceId: driver.instanceId,
          replacesSlot: driver.slot,
          effectSummary: "KES 320/kg at market · 44g protein",
        });
      }
      if (driver.foodId !== "beef_on_bone" && driver.foodId !== "beef_matumbo") {
        swaps.push({
          label: `Swap ${driver.name.split(" (")[0]} -> Beef on Bone`,
          targetFoodId: "beef_on_bone",
          targetGrams: 160,
          replacesInstanceId: driver.instanceId,
          replacesSlot: driver.slot,
          effectSummary: "KES 750/kg at market · High zinc",
        });
      }
    }

    alerts.push({
      id: "budget-exceeded",
      severity: "critical",
      code: "BUDGET_EXCEEDED",
      title: "Over Today's Food Budget",
      deltaText: `+KES ${Math.max(0, overDay)}/day · +KES ${Math.max(0, overMo).toLocaleString()}/mo`,
      message: driver
        ? `${driver.name} (KES ${Math.round(driver.costKes)}/day) pushed your total to KES ${totals.dailySpendKes} over your KES ${tier.dailyBudgetCap} daily limit.`
        : `Today's cost (KES ${totals.dailySpendKes}) is above your KES ${tier.dailyBudgetCap} daily limit.`,
      swaps,
    });
  }

  // 5. Anti-Inflammatory & Natural Vitamin C Check
  const nonUgaliInflammatory = inflammatoryEntries.filter((e) => e.food.id !== "white_ugali");
  if (nonUgaliInflammatory.length > 0) {
    const first = nonUgaliInflammatory[0];
    const isSeedOil = first.food.inflammatory_flag === "seed_oil";
    alerts.push({
      id: `inflammatory-${first.instanceId}`,
      severity: "warning",
      code: "INFLAMMATORY_ITEM",
      title: isSeedOil ? "Refined Cooking Oil Found" : "Inflammatory Food Found",
      deltaText: `${first.grams}g ${first.food.name}`,
      message: isSeedOil
        ? "Refined salad oil raises body inflammation. Cook with beef tallow, ghee, or coconut oil instead."
        : "White flour and sugar spike blood sugar. Swap to whole low-carb foods.",
      swaps: isSeedOil
        ? [
            {
              label: "Swap to Beef Tallow",
              targetFoodId: "beef_tallow",
              targetGrams: first.grams,
              replacesInstanceId: first.instanceId,
              replacesSlot: first.slot,
              effectSummary: "KES 200/kg at market",
            },
            {
              label: "Swap to Grass-Fed Ghee",
              targetFoodId: "ghee_grass_fed",
              targetGrams: first.grams,
              replacesInstanceId: first.instanceId,
              replacesSlot: first.slot,
              effectSummary: "Clean cooking fat",
            },
          ]
        : [
            {
              label: "Swap to 150g Cauliflower",
              targetFoodId: "cauliflower",
              targetGrams: 150,
              replacesInstanceId: first.instanceId,
              replacesSlot: first.slot,
              effectSummary: "Low-carb & gentle on gut",
            },
          ],
    });
  }

  if (totals.vit_c_mg < 150) {
    alerts.push({
      id: "vit-c-low",
      severity: "info",
      code: "VITAMIN_C_LOW",
      title: "Vitamin C Below Daily Goal (150 mg)",
      deltaText: `${totals.vit_c_mg} mg today (Goal: 150–250 mg)`,
      message:
        "Vitamin C helps your body absorb iron from greens, supports skin recovery, and lowers stress.",
      swaps: [
        {
          label: "Add 85g Raw Guava (+194mg Vit C)",
          targetFoodId: "raw_guava",
          targetGrams: 85,
          addToSlot: "lunch",
          effectSummary: "6.7g net carbs · ~KES 10",
        },
        {
          label: "Add 40g Fresh Lemon (+21mg Vit C)",
          targetFoodId: "fresh_lemon",
          targetGrams: 40,
          addToSlot: "breakfast",
          effectSummary: "2.6g net carbs · ~KES 6",
        },
      ],
    });
  }

  return { totals, alerts, effectiveNetCarbCap };
}
