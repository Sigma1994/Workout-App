import { DayMeals, FoodItem } from "../types";
import { DayName, DAYS_OF_WEEK } from "../data/mealPlans";

export type StorageZoneId =
  | "freezer"
  | "top_shelf"
  | "middle_shelf"
  | "door_rack"
  | "crisper"
  | "pantry_oils"
  | "pantry_jars"
  | "pantry_basket";

export type ContainerVisualKind =
  | "freezer_pack"
  | "glass_box_large"
  | "glass_box_medium"
  | "glass_mini"
  | "mason_jar"
  | "egg_tray"
  | "crisper_box"
  | "amber_bottle"
  | "pantry_jar"
  | "mesh_basket";

export interface ClassifiedFridgeItem {
  foodId: string;
  name: string;
  shortName: string;
  category: FoodItem["category"];
  weeklyGrams: number;
  isFridgeable: boolean;
  zone: StorageZoneId;
  zoneLabel: string;
  containerSizeLabel: string;
  containerCount: number;
  containerSummary: string;
  visualKind: ContainerVisualKind;
  accentColor: string;
  whyHere: string;
  packRule: string;
  removeRule: string;
}

export interface WeeklyFridgeInventory {
  freezer: ClassifiedFridgeItem[];
  top_shelf: ClassifiedFridgeItem[];
  middle_shelf: ClassifiedFridgeItem[];
  door_rack: ClassifiedFridgeItem[];
  crisper: ClassifiedFridgeItem[];
  pantry_oils: ClassifiedFridgeItem[];
  pantry_jars: ClassifiedFridgeItem[];
  pantry_basket: ClassifiedFridgeItem[];
  pantryAll: ClassifiedFridgeItem[];
  allFridgeItems: ClassifiedFridgeItem[];
  totalContainersInFridge: number;
  totalContainersInPantry: number;
  totalGramsInFridge: number;
  totalGramsInPantry: number;
}

const PANTRY_BASKET_IDS = new Set(["red_onions", "spice_garlic", "spice_ginger"]);

const PANTRY_OIL_IDS = new Set([
  "evoo",
  "coconut_oil",
  "ghee_grass_fed",
  "beef_tallow",
  "apple_cider_vinegar",
  "seed_oil_salad",
]);

const PANTRY_JAR_IDS = new Set([
  "sea_salt_iodized",
  "recomp_5_spice",
  "spice_turmeric",
  "spice_black_pepper",
  "macadamia_nuts",
  "pumpkin_seeds",
  "groundnuts_roasted",
  "chia_seeds",
  "flax_seeds",
  "sunflower_seeds",
  "sesame_simsim",
  "almonds_raw",
  "mandazi",
  "sugary_chai",
]);

const DOOR_RACK_IDS = new Set([
  "eggs_standard",
  "eggs_kienyeji",
  "olives_kalamata",
  "fresh_lemon",
  "fresh_lime",
]);

const MIDDLE_SHELF_IDS = new Set([
  "fermented_mala",
  "greek_yogurt",
  "aged_cheddar",
  "feta_cheese",
  "cottage_cheese",
  "butter_salted",
  "heavy_whipping_cream",
  "coconut_cream",
  "coconut_milk",
  "coconut_flesh",
]);

const TOP_SHELF_IDS = new Set([
  "bone_broth",
  "brown_ugali",
  "ngwaci",
  "nduma",
  "matoke_green",
  "ndengu",
  "kamande",
  "njahi",
  "butternut_squash",
  "white_ugali",
  "white_rice",
  "chapati_white",
]);

function getShortDisplayName(fullName: string): string {
  const base = fullName.split(" (")[0].trim();
  if (base.length <= 24) return base;
  return base.slice(0, 22).trim() + "…";
}

function getZoneLabel(zone: StorageZoneId): string {
  switch (zone) {
    case "freezer":
      return "Fridge · Top Freezer (-18°C)";
    case "top_shelf":
      return "Fridge · Top Chiller Shelf (2°C)";
    case "middle_shelf":
      return "Fridge · Middle Shelf (4°C)";
    case "door_rack":
      return "Fridge · Door Rack (5°C)";
    case "crisper":
      return "Fridge · Crisper Drawer (High Humidity)";
    case "pantry_oils":
      return "Pantry · Dark Oil & Vinegar Shelf";
    case "pantry_jars":
      return "Pantry · Sealed Spice, Seed & Nut Shelf";
    case "pantry_basket":
      return "Pantry · Open Airflow Basket";
  }
}

function computeContainerPlan(
  food: FoodItem,
  zone: StorageZoneId,
  weeklyGrams: number
): {
  containerSizeLabel: string;
  containerCount: number;
  containerSummary: string;
  visualKind: ContainerVisualKind;
} {
  const g = Math.max(5, Math.round(weeklyGrams));

  if (food.id === "eggs_standard" || food.id === "eggs_kienyeji" || /\beggs?\b/i.test(food.name)) {
    const eggCount = Math.max(1, Math.round(g / 50));
    return {
      containerSizeLabel: `${eggCount}-Egg Tray`,
      containerCount: 1,
      containerSummary: `${eggCount} whole eggs (${g}g)`,
      visualKind: "egg_tray",
    };
  }

  if (zone === "pantry_oils") {
    const isPourLiquid = /oil|vinegar/i.test(food.name) || food.id === "evoo" || food.id === "apple_cider_vinegar";
    if (isPourLiquid) {
      const bottleSize = g <= 250 ? "250ml Dark Bottle" : "500ml Dark Bottle";
      return {
        containerSizeLabel: bottleSize,
        containerCount: 1,
        containerSummary: `1 × ${bottleSize} (${g}g)`,
        visualKind: "amber_bottle",
      };
    }
    const jarSize = g <= 300 ? "350ml Glass Jar" : "500ml Glass Jar";
    return {
      containerSizeLabel: jarSize,
      containerCount: 1,
      containerSummary: `1 × ${jarSize} (${g}g)`,
      visualKind: "pantry_jar",
    };
  }

  if (zone === "pantry_basket") {
    return {
      containerSizeLabel: "Mesh Airflow Basket",
      containerCount: 1,
      containerSummary: `1 × Open Wire/Mesh Basket (${g}g)`,
      visualKind: "mesh_basket",
    };
  }

  if (zone === "pantry_jars") {
    const count = g > 600 ? 2 : 1;
    const size =
      g <= 120
        ? "150ml Spice Jar"
        : g <= 350
          ? "400ml Sealed Jar"
          : "750ml Dry Canister";
    return {
      containerSizeLabel: size,
      containerCount: count,
      containerSummary: `${count} × ${size} (${g}g)`,
      visualKind: "pantry_jar",
    };
  }

  if (zone === "freezer") {
    if (g <= 400) {
      return {
        containerSizeLabel: "640ml Freezer Box",
        containerCount: 1,
        containerSummary: `1 × 640ml Freezer Box (${g}g)`,
        visualKind: "freezer_pack",
      };
    }
    const packs = g > 1200 ? 2 : 1;
    const perPack = Math.round(g / packs);
    return {
      containerSizeLabel: "1040ml Freezer Box",
      containerCount: packs,
      containerSummary: `${packs} × 1040ml Freezer Box${packs > 1 ? "es" : ""} (~${perPack}g each)`,
      visualKind: "freezer_pack",
    };
  }

  if (zone === "crisper") {
    return {
      containerSizeLabel: "1040ml Crisper Box",
      containerCount: 1,
      containerSummary: `1 × 1040ml Crisper Box (${g}g)`,
      visualKind: "crisper_box",
    };
  }

  if (zone === "middle_shelf") {
    if (
      food.id === "fermented_mala" ||
      food.id === "greek_yogurt" ||
      food.id === "heavy_whipping_cream" ||
      /mala|yogurt|milk|kefir|broth|cream/i.test(food.name)
    ) {
      return {
        containerSizeLabel: "750ml Glass Jar",
        containerCount: 1,
        containerSummary: `1 × 750ml Wide-Mouth Jar (${g}g)`,
        visualKind: "mason_jar",
      };
    }
    const size = g <= 300 ? "400ml Glass Box" : "640ml Glass Box";
    return {
      containerSizeLabel: size,
      containerCount: 1,
      containerSummary: `1 × ${size} (${g}g)`,
      visualKind: "glass_box_medium",
    };
  }

  if (zone === "door_rack") {
    const size = g <= 300 ? "400ml Door Jar" : "640ml Door Bin";
    return {
      containerSizeLabel: size,
      containerCount: 1,
      containerSummary: `1 × ${size} (${g}g)`,
      visualKind: "glass_mini",
    };
  }

  // top_shelf
  if (g <= 400) {
    return {
      containerSizeLabel: "640ml Glass Box",
      containerCount: 1,
      containerSummary: `1 × 640ml Glass Box (${g}g)`,
      visualKind: "glass_box_medium",
    };
  }
  const boxes = g > 900 ? 2 : 1;
  return {
    containerSizeLabel: "1040ml Lunch Box",
    containerCount: boxes,
    containerSummary: `${boxes} × 1040ml Lunch Box${boxes > 1 ? "es" : ""} (${g}g)`,
    visualKind: "glass_box_large",
  };
}

/**
 * Intelligently determines if ANY food is fridgeable or pantry-bound,
 * placing it into the exact right freezer, fridge, or pantry compartment.
 */
export function classifyFoodStorage(
  food: FoodItem,
  weeklyGrams: number
): ClassifiedFridgeItem {
  const lower = `${food.id} ${food.name} ${food.notes ?? ""}`.toLowerCase();
  const shortName = getShortDisplayName(food.name);

  let zone: StorageZoneId = "top_shelf";
  let isFridgeable = true;
  let accentColor = "#10B981";
  let whyHere = "";
  let packRule = "";
  let removeRule = "";

  // 1A. Pantry Open Airflow Basket (Alliums & Fresh Roots: whole onions, garlic, ginger)
  if (
    PANTRY_BASKET_IDS.has(food.id) ||
    /\b(red onion|onion|garlic|ginger|potatoes? raw|shallot)\b/.test(lower)
  ) {
    isFridgeable = false;
    zone = "pantry_basket";
    accentColor = "#D97706";
    whyHere = "Fridge humidity makes whole onions sprout/rot and garlic go rubbery.";
    packRule = "Store whole in an open mesh or woven basket away from direct sun.";
    removeRule = "Only chill peeled leftover halves in a 400ml box for up to 3 days.";
  }
  // 1B. Pantry Dark Oil & Vinegar Shelf (EVOO, Coconut Oil, Ghee, Tallow, ACV)
  else if (
    PANTRY_OIL_IDS.has(food.id) ||
    /\b(olive oil|coconut oil|avocado oil|salad oil|ghee|tallow|vinegar)\b/.test(lower)
  ) {
    isFridgeable = false;
    zone = "pantry_oils";
    accentColor = "#F59E0B";
    whyHere = "Cold fridge air clouds olive oil and turns coconut oil & ghee rock-hard.";
    packRule = "Keep tightly capped in dark glass away from stove steam.";
    removeRule = "Pour or spoon cleanly at room temperature.";
  }
  // 1C. Pantry Sealed Spice, Seed & Nut Shelf
  else if (
    PANTRY_JAR_IDS.has(food.id) ||
    /\b(salt|pepper|spice|turmeric|cumin|paprika|flour|powder|tea|coffee|honey|sugar|nuts|macadamia|almond|cashew|peanut|groundnut|walnut|pistachio|pumpkin seed|chia|flax|sunflower seed|simsim|sesame|dried|dry|mandazi|chai)\b/.test(
      lower
    )
  ) {
    isFridgeable = false;
    zone = "pantry_jars";
    accentColor = "#B45309";
    whyHere = "Dry pantry staple; fridge condensation ruins crispness and clumps spices.";
    packRule = "Seal in a labeled dry glass jar or bamboo-lid canister.";
    removeRule = "Scoop with a dry spoon so steam never enters the jar.";
  }
  // 1D. Pantry Dry Flour / Ugali Staple (Ugali is cooked fresh daily from unga)
  else if (
    food.id === "brown_ugali" ||
    food.id === "white_ugali" ||
    /\bugali\b/.test(lower)
  ) {
    isFridgeable = false;
    zone = "pantry_jars";
    accentColor = "#B45309";
    whyHere = "Ugali is cooked fresh daily from dry maize or sorghum flour (unga); raw flour is stored dry in the pantry.";
    packRule = "Keep dry maize flour tightly sealed in a pantry jar.";
    removeRule = "Cook fresh daily in a sufuria with boiling water and flour.";
  }
  // 1E. Pantry Raw Root Tubers (Ngwaci, Nduma stored raw in pantry; only 3 days pre-boiled in fridge)
  else if (
    food.id === "ngwaci" ||
    food.id === "nduma" ||
    /\b(ngwaci|sweet potato|nduma|arrowroot|cassava raw)\b/.test(lower)
  ) {
    isFridgeable = true;
    zone = "top_shelf";
    accentColor = "#8B5CF6";
    whyHere = "Boiled root tubers ferment and spoil after 3 days in the fridge; batch-boil only 3 days worth at a time and keep the rest raw in the pantry.";
    packRule = "Store pre-boiled ngwaci/nduma in a 640ml glass box for max 3 days; keep raw roots in pantry.";
    removeRule = "Boil fresh mid-week for days 4–7 so tubers never spoil.";
  }
  // 2. Fridge Door Rack (Eggs, Lemon/Lime, Olives)
  else if (
    DOOR_RACK_IDS.has(food.id) ||
    /\b(egg|lemon|lime|olive|mustard|hot sauce|dressing)\b/.test(lower)
  ) {
    isFridgeable = true;
    zone = "door_rack";
    accentColor = "#EAB308";

    if (/egg/.test(lower)) {
      whyHere = "Keeps weekly eggs organized cleanly without crowding main shelves.";
      packRule = "Keep pointed end down inside a dedicated covered tray or clean carton.";
      removeRule = "Take out exact eggs 10 minutes before cooking.";
    } else {
      whyHere = "Acidic citrus and brined olives keep 3+ weeks on the 5°C door rack.";
      packRule = "Store whole citrus in an open door bin; keep olives submerged in brine.";
      removeRule = "Use clean tongs for olives so brine stays clear.";
    }
  }
  // 3. Fridge Crisper Drawer (Leafy Greens, Veggies, Fresh Herbs, Fruits, Avocado)
  else if (
    food.category === "Kenyan Greens" ||
    food.category === "Vitamin C Fruits" ||
    food.id === "hass_avocado" ||
    food.id === "spice_dhania" ||
    /\b(managu|sagaa|kunde|sukuma|terere|mrenda|spinach|kale|cabbage|broccoli|cauliflower|courgette|zucchini|cucumber|lettuce|rocket|tomato|pepper|hoho|mushroom|dhania|coriander|guava|passion|berry|berries|strawberry|blueberry|avocado|salad|greens|vegetable)\b/.test(
      lower
    )
  ) {
    isFridgeable = true;
    zone = "crisper";
    accentColor = "#10B981";

    if (food.id === "hass_avocado" || /avocado/.test(lower)) {
      whyHere = "Ripe avocados hold 5–7 days in the crisper without turning brown.";
      packRule = "Ripen hard avocados on the pantry counter first, then move ripe ones here.";
      removeRule = "Slice halves fresh at mealtime; coat leftover half with lemon drop.";
    } else if (food.category === "Vitamin C Fruits" || /guava|passion|berry/.test(lower)) {
      whyHere = "High humidity protects natural Vitamin C and prevents skin shriveling.";
      packRule = "Rinse right before eating—never wash berries or guavas before storing.";
      removeRule = "Grab 1 portion when packing your morning office tote.";
    } else {
      whyHere = "Controlled crisper humidity keeps Kenyan greens tender for 5 days.";
      packRule = "Line a 640ml/1040ml glass box with 1 dry serviette to catch moisture.";
      removeRule = "Take needed grams cleanly; swap damp serviette mid-week.";
    }
  }
  // 4. Fridge Middle Shelf (Dairy, Cheese, Fermented Mala, Opened Coconut Tins)
  else if (
    MIDDLE_SHELF_IDS.has(food.id) ||
    food.category === "Dairy, Nuts & Seeds" ||
    /\b(mala|yogurt|cheese|cheddar|feta|paneer|cottage|butter|cream|milk|kefir|coconut cream|coconut milk|coconut flesh)\b/.test(
      lower
    )
  ) {
    isFridgeable = true;
    zone = "middle_shelf";
    accentColor = "#06B6D4";

    if (/coconut/.test(lower)) {
      whyHere = "Opened 400ml coconut tins must move to glass at 4°C (never leave open cans in fridge).";
      packRule = "Pour unused coconut cream into a 400ml glass jar after opening.";
      removeRule = "Warm spoonfuls directly into hot greens or meat stew.";
    } else if (/cheese|butter/.test(lower)) {
      whyHere = "Steady 4°C middle shelf stops dairy fats from picking up food odors.";
      packRule = "Wrap cheese in parchment first, then place inside a 640ml glass box.";
      removeRule = "Slice exact grams cold and reseal tightly.";
    } else {
      whyHere = "Even 4°C chill keeps fermented mala and yogurt smooth and probiotic-rich.";
      packRule = "Store upright in 750ml wide-mouth glass jars with 1.5cm headspace.";
      removeRule = "Shake gently before pouring.";
    }
  }
  // 5. Fridge Freezer vs Top Shelf (Proteins, Organs, Fish)
  else if (
    food.category === "Proteins & Organs" ||
    /\b(beef|mbuzi|goat|chicken|liver|kidney|matumbo|tripe|tilapia|perch|salmon|mackerel|fish|pork|lamb|duck|ostrich|steak|mince|sausage|bacon|meat|fillet|thigh|drumstick)\b/.test(
      lower
    )
  ) {
    isFridgeable = true;
    if (weeklyGrams <= 300) {
      zone = "top_shelf";
      accentColor = "#F97316";
      whyHere = "Small 1–2 meal quantity stays fresh on the cold 2°C top shelf without freezing.";
      packRule = "Place on a leak-proof 640ml glass tray away from ready-to-eat foods.";
      removeRule = "Cook within 48 hours of purchase.";
    } else {
      zone = "freezer";
      accentColor = "#38BDF8";
      whyHere = `Weekly ${weeklyGrams >= 1000 ? `${(weeklyGrams / 1000).toFixed(2)}kg` : `${weeklyGrams}g`} meat/fish freezes safely at -18°C to prevent spoilage.`;
      packRule = "Pat dry, portion into single-cook 640ml freezer packs, and label with date tape.";
      removeRule = "Move 1 pack down to the bottom saucer 12 hours before dinner to thaw.";
    }
  }
  // 6. Fridge Top Shelf (Bone Broth, Boiled Tubers, Soaked/Boiled Legumes)
  else if (
    TOP_SHELF_IDS.has(food.id) ||
    food.category === "Healthy Carbs & Starches" ||
    food.cooking_state === "cooked"
  ) {
    isFridgeable = true;
    zone = "top_shelf";
    accentColor = "#8B5CF6";
    whyHere = "Coldest 2°C top shelf keeps cooked lunches, broth, and beans fresh for 4 days.";
    packRule = "Cool 20 minutes after cooking before snapping airtight glass lids closed.";
    removeRule = "Reheat uncovered with a damp serviette for 90–120 seconds at lunch.";
  }
  // 7. Catch-all for any custom / off-protocol food
  else {
    isFridgeable = food.cooking_state !== "ready";
    zone = isFridgeable ? "top_shelf" : "pantry_jars";
    accentColor = isFridgeable ? "#8B5CF6" : "#B45309";
    whyHere = isFridgeable
      ? "Perishable prepared item chilled at 2°C to lock in freshness."
      : "Dry or shelf-stable item; no fridge space needed.";
    packRule = isFridgeable
      ? "Seal in a clean 640ml glass container once cooled."
      : "Keep sealed in dry pantry cupboard.";
    removeRule = isFridgeable ? "Consume within 2–3 days." : "Serve directly.";
  }

  const plan = computeContainerPlan(food, zone, weeklyGrams);

  return {
    foodId: food.id,
    name: food.name,
    shortName,
    category: food.category,
    weeklyGrams: Math.round(weeklyGrams),
    isFridgeable,
    zone,
    zoneLabel: getZoneLabel(zone),
    ...plan,
    accentColor,
    whyHere,
    packRule,
    removeRule,
  };
}

export function buildWeeklyFridgeInventory(
  weekPlan: Record<DayName, DayMeals>,
  foodsMap: Record<string, FoodItem>
): WeeklyFridgeInventory {
  const totals: Record<string, { food: FoodItem; grams: number }> = {};

  for (const day of DAYS_OF_WEEK) {
    const d = weekPlan[day];
    if (!d) continue;
    for (const slot of ["breakfast", "lunch", "dinner"] as const) {
      for (const entry of d[slot]) {
        const food = foodsMap[entry.foodId];
        if (!food) continue;
        if (!totals[food.id]) {
          totals[food.id] = { food, grams: 0 };
        }
        totals[food.id].grams += entry.grams;
      }
    }
  }

  return buildInventoryFromRows(Object.values(totals));
}

export function buildFullFoodListInventory(foods: FoodItem[]): WeeklyFridgeInventory {
  // Uses a representative 200g–500g baseline portion per food so the user can inspect every item in the foodlist
  const rows = foods.map((food) => {
    const sampleGrams =
      food.category === "Proteins & Organs" && !food.id.startsWith("eggs_")
        ? 500
        : food.id.startsWith("eggs_")
          ? 300
          : food.category === "Fats, Coconut & Spices" &&
              (PANTRY_OIL_IDS.has(food.id) || PANTRY_JAR_IDS.has(food.id))
            ? 100
            : 200;
    return { food, grams: sampleGrams };
  });
  return buildInventoryFromRows(rows);
}

function buildInventoryFromRows(
  rows: Array<{ food: FoodItem; grams: number }>
): WeeklyFridgeInventory {
  const inventory: WeeklyFridgeInventory = {
    freezer: [],
    top_shelf: [],
    middle_shelf: [],
    door_rack: [],
    crisper: [],
    pantry_oils: [],
    pantry_jars: [],
    pantry_basket: [],
    pantryAll: [],
    allFridgeItems: [],
    totalContainersInFridge: 0,
    totalContainersInPantry: 0,
    totalGramsInFridge: 0,
    totalGramsInPantry: 0,
  };

  const classified = rows
    .map((row) => classifyFoodStorage(row.food, row.grams))
    .sort((a, b) => b.weeklyGrams - a.weeklyGrams);

  for (const item of classified) {
    inventory[item.zone].push(item);
    if (!item.isFridgeable) {
      inventory.pantryAll.push(item);
      inventory.totalContainersInPantry += item.containerCount;
      inventory.totalGramsInPantry += item.weeklyGrams;
    }
  }

  // Calculate realistic physical container counts per zone (sharing drawers/shelves)
  const freezerBoxes = Math.min(2, Math.max(1, inventory.freezer.length));
  const crisperBoxes = Math.min(2, Math.max(1, inventory.crisper.length));
  const topShelfBoxes = Math.min(3, Math.max(1, inventory.top_shelf.length));
  const middleShelfBoxes = Math.min(2, Math.max(1, inventory.middle_shelf.length));
  const doorRackBins = Math.min(2, Math.max(1, inventory.door_rack.length));

  inventory.allFridgeItems = [
    ...inventory.freezer,
    ...inventory.top_shelf,
    ...inventory.middle_shelf,
    ...inventory.door_rack,
    ...inventory.crisper,
  ];

  inventory.totalContainersInFridge =
    freezerBoxes + crisperBoxes + topShelfBoxes + middleShelfBoxes + doorRackBins;

  for (const item of inventory.allFridgeItems) {
    inventory.totalGramsInFridge += item.weeklyGrams;
  }

  return inventory;
}
