import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Refrigerator,
  Search,
  Snowflake,
  Sparkles,
  Sun,
} from "lucide-react";
import { DayMeals, FoodItem } from "../types";
import { DayName } from "../data/mealPlans";
import {
  buildFullFoodListInventory,
  buildWeeklyFridgeInventory,
  ClassifiedFridgeItem,
  classifyFoodStorage,
  StorageZoneId,
} from "../engine/fridgeEngine";

interface FridgeStorageStudioProps {
  weekPlan: Record<DayName, DayMeals>;
  foods: FoodItem[];
  foodsMap: Record<string, FoodItem>;
  hasFridge: boolean;
  onEnableFridge: () => void;
  onAddFoodToWeek?: (foodId: string, grams: number) => void;
}

type FridgeCapacity = "138-150L" | "185-215L" | "250-310L" | "450-550L";
type InventoryScope = "weekly_menu" | "full_foodlist";

const CAPACITY_CONFIG: Record<
  FridgeCapacity,
  {
    shortLabel: string;
    label: string;
    doorStyle: string;
    dimensions: string;
    maxContainers: number;
    popularModels: string;
    imageSrc: string;
    imageAlt: string;
    fitAdvice: string;
  }
> = {
  "138-150L": {
    shortLabel: "138–150L",
    label: "138L–150L Compact",
    doorStyle: "Compact Top-Freezer (All Doors Open)",
    dimensions: "48 cm W × 128 cm H",
    maxContainers: 8,
    popularModels: "Ramtons RF/254 138L, Von 138L, Hisense 154L",
    imageSrc: "/assets/fridge_150l_open.jpg",
    imageAlt: "Isolated 138L-150L compact top-freezer refrigerator with both doors swung open showing empty shelves and door racks",
    fitAdvice: "Compact 138L size: Too tight for a full 7-day bulk meal plan (~12 boxes). Recommended for 3-day fresh buys or upgrading to 185L+ Standard.",
  },
  "185-215L": {
    shortLabel: "185–215L",
    label: "185L–215L Standard",
    doorStyle: "Standard Top-Freezer (All Doors Open)",
    dimensions: "55 cm W × 145 cm H",
    maxContainers: 14,
    popularModels: "Ramtons 205L, Samsung RT21 210L, LG 209L",
    imageSrc: "/assets/fridge_210l_open.jpg",
    imageAlt: "Isolated 185L-215L standard top-freezer refrigerator with both doors wide open showing 3 glass shelves, crisper drawer, and door racks",
    fitAdvice: "Standard capacity: Comfortably holds a full 7-day protein and greens rotation with space for bone broth jars.",
  },
  "250-310L": {
    shortLabel: "250–310L",
    label: "250L–310L Tall",
    doorStyle: "Tall Inverter Top-Freezer (All Doors Open)",
    dimensions: "60 cm W × 168 cm H",
    maxContainers: 18,
    popularModels: "LG 255L Smart Inverter, Samsung 256L, Von 265L, Mika 305L",
    imageSrc: "/assets/fridge_300l_open.jpg",
    imageAlt: "Isolated 250L-310L tall inverter top-freezer refrigerator with both doors swung wide open showing 4 glass shelves, crisper drawer, and 4 door shelves",
    fitAdvice: "Deep crisper drawers and 3-column shelf stacking keep cooked office lunch boxes separate from raw cuts.",
  },
  "450-550L": {
    shortLabel: "450–550L Double",
    label: "450L–550L Double-Door",
    doorStyle: "Side-by-Side Double-Door (Both Doors Open)",
    dimensions: "91 cm W × 178 cm H",
    maxContainers: 30,
    popularModels: "Hisense 516L Side-by-Side, LG 509L, Samsung 530L, Mika 480L",
    imageSrc: "/assets/fridge_520l_open.jpg",
    imageAlt: "Isolated 450L-550L double-door side-by-side refrigerator with both full-height doors wide open showing empty freezer and fridge compartments",
    fitAdvice: "Full left-side vertical freezer + right-side fresh tower fits 2 weeks of bulk meats, dual crispers, and 10+ meal boxes.",
  },
};

const CONTAINER_CAPSULE = [
  {
    size: "1040 ml Rectangular",
    qty: "4 pcs",
    material: "Borosilicate glass + bamboo or snap-lock lid",
    useFor: "Weekday office lunches (150g meat + 200g coconut greens)",
    priceKes: "KES 650 – 950 each",
  },
  {
    size: "640 ml Medium Square",
    qty: "4 pcs",
    material: "Borosilicate glass (stackable, oven & freezer safe)",
    useFor: "200g–350g greens like Managu, freezer meat packs, or cheese",
    priceKes: "KES 500 – 750 each",
  },
  {
    size: "400 ml Compact Mini",
    qty: "3 pcs",
    material: "Clear glass + airtight silicone ring",
    useFor: "Opened 400ml coconut cream, small herbs, or 2-day meat",
    priceKes: "KES 380 – 550 each",
  },
  {
    size: "750 ml Wide-Mouth Jars",
    qty: "3 pcs",
    material: "Tempered glass + stainless or bamboo screw lid",
    useFor: "Fermented mala, Greek yogurt, or bone broth",
    priceKes: "KES 300 – 550 each",
  },
];

const STORAGE_STORES = [
  {
    store: "Miniso (Sarit, Yaya, Two Rivers, Village Market)",
    bestFor: "Sleek minimalist glass boxes with matte charcoal/cream lids",
    budgetRange: "KES 550 – 950 / box",
  },
  {
    store: "Carrefour & Chandarana Foodplus (Westgate, Junction, Adlife)",
    bestFor: "Luminarc Pure Box & LocknLock 3-pack starter sets (leakproof for commute)",
    budgetRange: "KES 2,200 – 3,500 / 3-pack",
  },
  {
    store: "Hotpoint & House of Leather (Sarit, Garden City, Mombasa Rd)",
    bestFor: "Pyrex oven-to-fridge trays & clear slide-out fridge drawer bins",
    budgetRange: "KES 850 – 2,400",
  },
  {
    store: "Kilimani Home Boutiques & Jumia Mall",
    bestFor: "Wide-mouth Kilner jars & airtight bamboo spice/seed canisters",
    budgetRange: "KES 300 – 550 / jar",
  },
];

function formatGrams(g: number): string {
  if (g >= 1000) return `${(g / 1000).toFixed(2)}kg`;
  return `${Math.round(g)}g`;
}

function getKindBadge(kind: ClassifiedFridgeItem["visualKind"]): string {
  switch (kind) {
    case "freezer_pack":
      return "FREEZER BOX";
    case "crisper_box":
      return "VENTED BOX";
    case "mason_jar":
      return "GLASS JAR";
    case "egg_tray":
      return "EGG TRAY";
    case "amber_bottle":
      return "DARK BOTTLE";
    case "pantry_jar":
      return "SEALED JAR";
    case "mesh_basket":
      return "AIR BASKET";
    default:
      return "GLASS BOX";
  }
}

function ContainerLabelCard({
  item,
  selected,
  onSelect,
  showDefaultSampleNote,
}: {
  item: ClassifiedFridgeItem;
  selected: boolean;
  onSelect: () => void;
  showDefaultSampleNote?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-left rounded-xl transition-all border relative overflow-hidden px-2.5 py-2 min-h-[64px] flex flex-col justify-between ${
        selected
          ? "bg-[#10B981]/20 border-[#10B981] ring-2 ring-[#10B981]/40"
          : "bg-white/95 dark:bg-[#1B241E]/95 border-black/[0.12] dark:border-white/[0.14] hover:border-[#10B981]/60"
      }`}
    >
      {/* Top container lid strip */}
      <div
        className="absolute top-0 inset-x-0 h-1.5"
        style={{ backgroundColor: item.accentColor }}
      />
      <div className="pt-1 flex items-start justify-between gap-1.5">
        <span className="text-[11px] font-bold text-[#111612] dark:text-[#F3F6F4] leading-tight">
          {item.shortName}
        </span>
        <span className="font-mono-num text-[10px] font-bold text-[#10B981] shrink-0">
          {showDefaultSampleNote ? "Ref" : formatGrams(item.weeklyGrams)}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1">
        <span className="font-mono-num text-[9px] font-semibold text-[#4E5D52] dark:text-[#A3B1A7] truncate">
          {item.containerCount > 1
            ? `${item.containerCount}× ${item.containerSizeLabel}`
            : item.containerSizeLabel}
        </span>
        <span className="font-mono-num text-[8px] font-bold tracking-wider text-[#4E5D52] dark:text-[#A3B1A7] shrink-0">
          {getKindBadge(item.visualKind)}
        </span>
      </div>
    </button>
  );
}

export function FridgeStorageStudio({
  weekPlan,
  foods,
  foodsMap,
  hasFridge,
  onEnableFridge,
  onAddFoodToWeek,
}: FridgeStorageStudioProps) {
  const [capacity, setCapacity] = useState<FridgeCapacity>("185-215L");
  const [inventoryScope, setInventoryScope] = useState<InventoryScope>("weekly_menu");
  const [activeGuideTab, setActiveGuideTab] = useState<"layout" | "containers" | "etiquette">(
    "layout"
  );
  const [unitImgError, setUnitImgError] = useState(false);
  const [kitImgError, setKitImgError] = useState(false);

  // Live intelligent placement checker state
  const [probeQuery, setProbeQuery] = useState("");
  const [probeGrams, setProbeGrams] = useState(200);
  const [probeResult, setProbeResult] = useState<{
    classified: ClassifiedFridgeItem;
    matchedFoodId?: string;
  } | null>(null);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const weeklyInventory = useMemo(
    () => buildWeeklyFridgeInventory(weekPlan, foodsMap),
    [weekPlan, foodsMap]
  );

  const fullFoodlistInventory = useMemo(
    () =>
      inventoryScope === "full_foodlist"
        ? buildFullFoodListInventory(foods)
        : weeklyInventory,
    [inventoryScope, foods, weeklyInventory]
  );

  const inventory =
    inventoryScope === "full_foodlist" ? fullFoodlistInventory : weeklyInventory;

  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(
    () => weeklyInventory.allFridgeItems[0]?.foodId ?? null
  );

  useEffect(() => {
    const allItems = [...inventory.allFridgeItems, ...inventory.pantryAll];
    if (allItems.length === 0) {
      setSelectedFoodId(null);
      return;
    }
    if (!selectedFoodId || !allItems.some((i) => i.foodId === selectedFoodId)) {
      setSelectedFoodId(inventory.allFridgeItems[0]?.foodId ?? allItems[0].foodId);
    }
  }, [inventory, selectedFoodId]);

  const selectedItem = useMemo(() => {
    const all = [...inventory.allFridgeItems, ...inventory.pantryAll];
    return all.find((x) => x.foodId === selectedFoodId) ?? null;
  }, [inventory, selectedFoodId]);

  const capInfo = CAPACITY_CONFIG[capacity];
  const fillPercent = Math.min(
    100,
    Math.round((inventory.totalContainersInFridge / capInfo.maxContainers) * 100)
  );

  const handleCheckAnyFood = (customQuery?: string, customGrams?: number) => {
    const q = (customQuery ?? probeQuery).trim();
    const g = Math.max(20, customGrams ?? probeGrams);
    if (!q) return;

    const lower = q.toLowerCase();
    const exactMatch =
      foods.find((f) => f.name.toLowerCase() === lower || f.id === lower) ??
      foods.find(
        (f) =>
          f.name.toLowerCase().includes(lower) ||
          (f.swahili_name ?? "").toLowerCase().includes(lower)
      );

    if (exactMatch) {
      const classified = classifyFoodStorage(exactMatch, g);
      setProbeResult({ classified, matchedFoodId: exactMatch.id });
    } else {
      const syntheticFood: FoodItem = {
        id: `probe_${Date.now()}`,
        name: q,
        cooking_state: "raw",
        category: "Proteins & Organs",
        kcal: 100,
        protein_g: 5,
        fat_g: 2,
        carbs_g: 5,
        fiber_g: 2,
        net_carbs_g: 3,
        gi_rating: 20,
        vit_c_mg: 10,
        magnesium_mg: 20,
        potassium_mg: 200,
        zinc_mg: 1,
        iron_mg: 1,
        calcium_mg: 20,
        price_kes_per_kg_marikiti: 300,
        price_kes_per_kg_supermarket: 400,
        is_keto_safe: true,
        is_anti_inflammatory: true,
      };
      const classified = classifyFoodStorage(syntheticFood, g);
      setProbeResult({ classified });
    }
  };

  const quickMatchChips = useMemo(() => {
    const q = probeQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return foods
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.swahili_name ?? "").toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [foods, probeQuery]);

  const fridgeZonesOrder: Array<{
    id: Extract<StorageZoneId, "freezer" | "top_shelf" | "middle_shelf" | "crisper">;
    title: string;
    temp: string;
    bgClass: string;
    emptyHint: string;
  }> = [
    {
      id: "freezer",
      title: "Freezer Compartment",
      temp: "-18°C",
      bgClass: "bg-[#E0F2FE]/75 dark:bg-[#0C1D29]",
      emptyHint: "No bulk freezer meats (>300g) on this week's menu.",
    },
    {
      id: "top_shelf",
      title: "Top Shelf · Ready Meals & Broth",
      temp: "2°C",
      bgClass: "bg-[#F8FAFC] dark:bg-[#131C16]",
      emptyHint: "Space reserved for thawed packs & cooked office lunch boxes.",
    },
    {
      id: "middle_shelf",
      title: "Middle Shelf · Dairy & Opened Tins",
      temp: "4°C",
      bgClass: "bg-[#F8FAFC] dark:bg-[#131C16]",
      emptyHint: "No chilled dairy or opened coconut tins this week.",
    },
    {
      id: "crisper",
      title: "Crisper Drawer · Greens & Vitamin C Fruit",
      temp: "High Humidity",
      bgClass: "bg-[#ECFDF5]/80 dark:bg-[#0E1E16]",
      emptyHint: "No greens or fresh fruit scheduled this week.",
    },
  ];

  const pantryZonesOrder: Array<{
    id: Extract<StorageZoneId, "pantry_oils" | "pantry_jars" | "pantry_basket">;
    title: string;
    condition: string;
    bgClass: string;
    emptyHint: string;
  }> = [
    {
      id: "pantry_oils",
      title: "Top Cupboard · Dark Oils & Fats",
      condition: "Dark & Cool (No Sun)",
      bgClass: "bg-[#FEF3C7]/60 dark:bg-[#241D11]",
      emptyHint: "No oils, ghee, or vinegar in current menu.",
    },
    {
      id: "pantry_jars",
      title: "Middle Shelf · Spices, Nuts & Dry Seeds",
      condition: "Airtight Dry Jars",
      bgClass: "bg-[#FAF5EE] dark:bg-[#1E1913]",
      emptyHint: "No spices, seeds, or nuts in current menu.",
    },
    {
      id: "pantry_basket",
      title: "Open Counter Basket · Whole Alliums & Roots",
      condition: "Room Air Circulation",
      bgClass: "bg-[#FFFBEB]/80 dark:bg-[#231B10]",
      emptyHint: "No whole onions, garlic, or fresh ginger in current menu.",
    },
  ];

  return (
    <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-6">
      {/* Header + Sub-View Segmented Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <Refrigerator className="w-5 h-5 text-[#10B981] shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
              Twin Fridge &amp; Dry Pantry Visual Map
            </h2>
          </div>
          <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
            Real Kenyan market sizes from <strong className="text-[#111612] dark:text-[#F3F6F4]">138L–150L Compact</strong> to <strong className="text-[#111612] dark:text-[#F3F6F4]">450L–550L Double-Door</strong>. Every labeled box in both the Fridge and Dry Pantry matches your active food list—zero phantom items.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08]">
          {[
            { id: "layout" as const, label: "Fridge & Pantry Map" },
            { id: "containers" as const, label: "Containers & Stores" },
            { id: "etiquette" as const, label: "Pack & Remove" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveGuideTab(tab.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors min-h-[38px] ${
                activeGuideTab === tab.id
                  ? "bg-[#10B981] text-[#05140D]"
                  : "text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!hasFridge && (
        <div className="rounded-2xl p-4 bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
            You currently have <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">No Fridge (Daily Buy)</span> selected above. Enable a fridge below to see how your weekly food packs cleanly across fridge &amp; pantry.
          </p>
          <button
            type="button"
            onClick={onEnableFridge}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] whitespace-nowrap min-h-[38px]"
          >
            Enable Fridge Mode
          </button>
        </div>
      )}

      {/* TAB 1: Interactive Fridge Cabinet + Visual Pantry Cabinet + Inspector */}
      {activeGuideTab === "layout" && (
        <div className="space-y-6">
          {/* Controls: Unit Size + Menu vs Full Foodlist Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setInventoryScope("weekly_menu")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    inventoryScope === "weekly_menu"
                      ? "bg-[#10B981] text-[#05140D]"
                      : "text-[#4E5D52] dark:text-[#A3B1A7]"
                  }`}
                >
                  Active Weekly Menu ({weeklyInventory.allFridgeItems.length + weeklyInventory.pantryAll.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryScope("full_foodlist")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    inventoryScope === "full_foodlist"
                      ? "bg-[#10B981] text-[#05140D]"
                      : "text-[#4E5D52] dark:text-[#A3B1A7]"
                  }`}
                >
                  Full Foodlist Map ({foods.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
                {(["138-150L", "185-215L", "250-310L", "450-550L"] as FridgeCapacity[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCapacity(c);
                      setUnitImgError(false);
                    }}
                    className={`font-mono-num px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                      capacity === c
                        ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E]"
                        : "text-[#4E5D52] dark:text-[#A3B1A7]"
                    }`}
                  >
                    {CAPACITY_CONFIG[c].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              {capInfo.doorStyle} ·{" "}
              <strong className="font-mono-num text-[#111612] dark:text-[#F3F6F4]">
                {inventory.totalContainersInFridge}/{capInfo.maxContainers} boxes ({fillPercent}%)
              </strong>
            </div>
          </div>

          {/* ACTUAL KENYAN MARKET UNIT IMAGE (ISOLATED OPEN-DOOR CUTOUT) + REAL CAPACITY SPECS */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-5 rounded-xl overflow-hidden bg-[#F7F8F9] border border-black/[0.08] dark:border-white/[0.1] p-2 flex items-center justify-center">
              {!unitImgError ? (
                <img
                  key={capInfo.imageSrc}
                  src={capInfo.imageSrc}
                  alt={capInfo.imageAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setUnitImgError(true)}
                  className="w-full h-[260px] sm:h-[290px] object-contain"
                />
              ) : (
                <div className="w-full h-[260px] flex flex-col items-center justify-center p-4 text-center text-[#4E5D52] space-y-1.5">
                  <Refrigerator className="w-8 h-8 text-[#10B981]" />
                  <div className="text-xs font-bold">{capInfo.label}</div>
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                    {capInfo.doorStyle} · {capInfo.dimensions}
                  </div>
                  <h3 className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                    {capInfo.label} — {capInfo.popularModels}
                  </h3>
                </div>
                <span
                  className={`font-mono-num text-xs font-bold ${
                    fillPercent > 90
                      ? "text-[#EF4444]"
                      : fillPercent > 70
                        ? "text-[#F59E0B]"
                        : "text-[#10B981]"
                  }`}
                >
                  {inventory.totalContainersInFridge}/{capInfo.maxContainers} boxes used ({fillPercent}%)
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-black/[0.08] dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    fillPercent > 90
                      ? "bg-[#EF4444]"
                      : fillPercent > 70
                        ? "bg-[#F59E0B]"
                        : "bg-[#10B981]"
                  }`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>

              <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                {capInfo.fitAdvice}
              </p>

              {capacity === "138-150L" && inventory.totalContainersInFridge > 8 && (
                <div className="rounded-xl p-3 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444] space-y-1">
                  <div className="font-bold">Capacity Notice: 135L–150L is Too Tight for a 7-Day Bulk Plan</div>
                  <p className="leading-relaxed">
                    Your active weekly menu requires {inventory.totalContainersInFridge} containers, which exceeds a 135L compact fridge limit (8 boxes max). To fit this safely, switch to No-Fridge (3–4x/wk fresh buys) or select the 185L–215L Standard fridge tier.
                  </p>
                </div>
              )}

              <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                Isolated open-door preview shown left with all shelves visible and zero extra food. Tap any container on the live Twin Map below to inspect placement.
              </div>
            </div>
          </div>

          {/* TWIN CABINETS GRID: Interactive Fridge (Left) + Interactive Pantry (Right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            {/* CABINET 1: Selected Kenyan Market Refrigerator */}
            <div className="xl:col-span-7 flex flex-col">
              <div className="flex-1 rounded-[28px] p-3 sm:p-4 bg-gradient-to-b from-[#2A312D] to-[#1A201D] border-4 border-[#3A433E] shadow-xl space-y-2.5">
                <div className="flex items-center justify-between px-2 text-[11px] text-white/85">
                  <span className="inline-flex items-center gap-1.5 font-mono-num font-bold tracking-wide text-[#10B981]">
                    <Refrigerator className="w-3.5 h-3.5" />
                    <span>
                      {capacity === "450-550L" ? "DOUBLE-DOOR FRIDGE" : "FRIDGE"} ({capInfo.label.toUpperCase()}) · {inventory.allFridgeItems.length} LABELED ITEMS
                    </span>
                  </span>
                  <span className="font-mono-num text-white/65">
                    {inventoryScope === "weekly_menu"
                      ? formatGrams(inventory.totalGramsInFridge)
                      : "All Chilled Items"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  {/* Main Fridge Shelves */}
                  <div className="sm:col-span-9 space-y-2">
                    {fridgeZonesOrder.map((z) => {
                      const zoneItems = inventory[z.id];
                      const isFreezer = z.id === "freezer";
                      return (
                        <div
                          key={z.id}
                          className={`rounded-2xl p-3 border ${
                            isFreezer
                              ? "border-[#38BDF8]/45"
                              : "border-black/[0.1] dark:border-white/[0.1]"
                          } ${z.bgClass} space-y-2`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#111612] dark:text-[#F3F6F4]">
                              {isFreezer && (
                                <Snowflake className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                              )}
                              <span>{z.title}</span>
                            </span>
                            <span className="font-mono-num text-[#4E5D52] dark:text-[#A3B1A7]">
                              {z.temp} · {zoneItems.length}
                            </span>
                          </div>

                          {zoneItems.length === 0 ? (
                            <div className="py-2 text-[11px] italic text-[#4E5D52] dark:text-[#A3B1A7]">
                              {z.emptyHint}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {zoneItems.map((item) => (
                                <ContainerLabelCard
                                  key={item.foodId}
                                  item={item}
                                  selected={selectedItem?.foodId === item.foodId}
                                  onSelect={() => setSelectedFoodId(item.foodId)}
                                  showDefaultSampleNote={inventoryScope === "full_foodlist"}
                                />
                              ))}
                            </div>
                          )}

                          <div className="h-1 rounded-full bg-gradient-to-r from-transparent via-black/15 dark:via-white/20 to-transparent" />
                        </div>
                      );
                    })}
                  </div>

                  {/* Swing-Out Door Racks */}
                  <div className="sm:col-span-3 rounded-2xl p-2.5 bg-[#F1F5F9] dark:bg-[#141D18] border border-black/[0.1] dark:border-white/[0.1] flex flex-col justify-between gap-2">
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-[#111612] dark:text-[#F3F6F4] flex items-center justify-between gap-1">
                        <span>Door Rack</span>
                        <span className="font-mono-num text-[10px] text-[#4E5D52] dark:text-[#A3B1A7]">
                          5°C
                        </span>
                      </div>

                      {inventory.door_rack.length === 0 ? (
                        <div className="text-[10px] italic text-[#4E5D52] dark:text-[#A3B1A7] py-2">
                          No eggs or citrus on this menu.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                          {inventory.door_rack.map((item) => (
                            <ContainerLabelCard
                              key={item.foodId}
                              item={item}
                              selected={selectedItem?.foodId === item.foodId}
                              onSelect={() => setSelectedFoodId(item.foodId)}
                              showDefaultSampleNote={inventoryScope === "full_foodlist"}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="text-[10px] text-[#4E5D52] dark:text-[#A3B1A7] border-t border-black/[0.08] dark:border-white/[0.08] pt-2">
                      Eggs &amp; citrus stay out of crisper moisture.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CABINET 2: Matching Warm Walnut & Matte-Slate Pantry Cupboard (Non-Fridge Items) */}
            <div className="xl:col-span-5 flex flex-col">
              <div className="flex-1 rounded-[28px] p-3 sm:p-4 bg-gradient-to-b from-[#453629] to-[#2B2118] border-4 border-[#5C4938] shadow-xl space-y-2.5">
                <div className="flex items-center justify-between px-2 text-[11px] text-white/90">
                  <span className="inline-flex items-center gap-1.5 font-mono-num font-bold tracking-wide text-[#FBBF24]">
                    <Archive className="w-3.5 h-3.5" />
                    <span>
                      DRY PANTRY &amp; COUNTER · {inventory.pantryAll.length} LABELED ITEMS
                    </span>
                  </span>
                  <span className="font-mono-num text-white/65">
                    {inventoryScope === "weekly_menu"
                      ? formatGrams(inventory.totalGramsInPantry)
                      : "All Non-Fridge"}
                  </span>
                </div>

                <div className="space-y-2">
                  {pantryZonesOrder.map((pz) => {
                    const pItems = inventory[pz.id];
                    return (
                      <div
                        key={pz.id}
                        className={`rounded-2xl p-3 border border-[#D97706]/30 ${pz.bgClass} space-y-2`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#111612] dark:text-[#F3F6F4]">
                            <Sun className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24]" />
                            <span>{pz.title}</span>
                          </span>
                          <span className="font-mono-num text-[#4E5D52] dark:text-[#A3B1A7]">
                            {pz.condition}
                          </span>
                        </div>

                        {pItems.length === 0 ? (
                          <div className="py-2 text-[11px] italic text-[#4E5D52] dark:text-[#A3B1A7]">
                            {pz.emptyHint}
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {pItems.map((item) => (
                              <ContainerLabelCard
                                key={item.foodId}
                                item={item}
                                selected={selectedItem?.foodId === item.foodId}
                                onSelect={() => setSelectedFoodId(item.foodId)}
                                showDefaultSampleNote={inventoryScope === "full_foodlist"}
                              />
                            ))}
                          </div>
                        )}

                        {/* Warm oak shelf edge highlight */}
                        <div className="h-1 rounded-full bg-gradient-to-r from-transparent via-[#B45309]/35 to-transparent" />
                      </div>
                    );
                  })}
                </div>

                <div className="px-2 pt-1 text-[10px] text-amber-100/80">
                  Everything here stays <strong className="text-white">outside</strong> the fridge—oils won&apos;t cloud, onions won&apos;t sprout, and spices stay fragrant.
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM ROW: Selected Container Inspector + Intelligent Placement Checker */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Container Inspector */}
            <div className="lg:col-span-6">
              {selectedItem ? (
                <div className="rounded-2xl p-5 bg-black/[0.025] dark:bg-white/[0.03] border border-[#10B981]/35 space-y-3 h-full">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div
                        className={`text-[11px] font-bold ${
                          selectedItem.isFridgeable
                            ? "text-[#10B981]"
                            : "text-[#D97706] dark:text-[#FBBF24]"
                        }`}
                      >
                        {selectedItem.isFridgeable
                          ? `FRIDGEABLE · ${selectedItem.zoneLabel.toUpperCase()}`
                          : `KEEP OUT OF FRIDGE · ${selectedItem.zoneLabel.toUpperCase()}`}
                      </div>
                      <h3 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                        {selectedItem.name}
                      </h3>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#111612] dark:text-[#F3F6F4] shrink-0">
                      {inventoryScope === "full_foodlist"
                        ? "Foodlist Entry"
                        : `${formatGrams(selectedItem.weeklyGrams)}/wk`}
                    </span>
                  </div>

                  <div className="rounded-xl p-3 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.07] text-xs space-y-1">
                    <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                      Exact Container: {selectedItem.containerSummary}
                    </div>
                    <p className="text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                      {selectedItem.whyHere}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                    <div>
                      <strong className="text-[#111612] dark:text-[#F3F6F4]">How to Pack: </strong>
                      {selectedItem.packRule}
                    </div>
                    <div>
                      <strong className="text-[#111612] dark:text-[#F3F6F4]">How to Remove: </strong>
                      {selectedItem.removeRule}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl p-5 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                  Tap any labeled container in the Fridge or Pantry above to inspect its exact container size and storage rules.
                </div>
              )}
            </div>

            {/* Intelligent Placement Checker & Live Menu Adder */}
            <div className="lg:col-span-6 rounded-2xl p-5 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                <Sparkles className="w-4 h-4 text-[#10B981]" />
                <span>Check &amp; Add Any Food (Fridge vs Pantry Classifier)</span>
              </div>
              <p className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
                Enter any food (e.g. &ldquo;Managu&rdquo;, &ldquo;Olive Oil&rdquo;, &ldquo;Red Onions&rdquo;, &ldquo;Tilapia&rdquo;) and grams to see whether it goes in the Fridge, Freezer, or Dry Pantry.
              </p>

              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-[#4E5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={probeQuery}
                    onChange={(e) => setProbeQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCheckAnyFood();
                    }}
                    placeholder="Food name e.g. Managu..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-xs text-[#111612] dark:text-[#F3F6F4]"
                  />
                </div>
                <input
                  type="number"
                  min={20}
                  max={3000}
                  step={50}
                  value={probeGrams}
                  onChange={(e) => setProbeGrams(Math.max(20, Number(e.target.value) || 200))}
                  aria-label="Weekly grams"
                  className="font-mono-num w-20 px-2.5 py-2 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-xs font-bold text-[#111612] dark:text-[#F3F6F4]"
                />
                <button
                  type="button"
                  onClick={() => handleCheckAnyFood()}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] min-h-[36px]"
                >
                  Find Exact Spot
                </button>
              </div>

              {quickMatchChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickMatchChips.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setProbeQuery(f.name.split(" (")[0]);
                        handleCheckAnyFood(f.name, probeGrams);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] bg-white dark:bg-[#0D110E] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#10B981]"
                    >
                      {f.name.split(" (")[0]}
                    </button>
                  ))}
                </div>
              )}

              {addedBanner && (
                <div className="rounded-xl p-2.5 bg-[#10B981]/15 text-[11px] font-semibold text-[#065F46] dark:text-[#10B981]">
                  {addedBanner}
                </div>
              )}

              {probeResult && (
                <div className="rounded-xl p-3.5 bg-white dark:bg-[#0D110E] border border-[#06B6D4]/40 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {probeResult.classified.name} ({formatGrams(probeResult.classified.weeklyGrams)})
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        probeResult.classified.isFridgeable ? "text-[#10B981]" : "text-[#F59E0B]"
                      }`}
                    >
                      {probeResult.classified.isFridgeable ? "Fridgeable" : "Dry Pantry (No Fridge)"}
                    </span>
                  </div>
                  <div className="font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                    {probeResult.classified.zoneLabel} · {probeResult.classified.containerSummary}
                  </div>
                  <p className="text-[11px] text-[#4E5D52] dark:text-[#CBD5CE]">
                    {probeResult.classified.whyHere}
                  </p>
                  {probeResult.matchedFoodId && onAddFoodToWeek && (
                    <button
                      type="button"
                      onClick={() => {
                        onAddFoodToWeek(probeResult.matchedFoodId!, probeGrams);
                        setInventoryScope("weekly_menu");
                        setSelectedFoodId(probeResult.matchedFoodId!);
                        setAddedBanner(
                          `Added ${probeGrams}g ${probeResult.classified.shortName} to active menu — placed inside ${probeResult.classified.zoneLabel}.`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#10B981] text-[#05140D]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add {probeGrams}g to Active Menu &amp; Place Live</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Classy Glass Storage Containers & Retail Sourcing */}
      {activeGuideTab === "containers" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] min-h-[240px]">
              {!kitImgError ? (
                <img
                  src="/assets/glass_storage_kit.jpg"
                  alt="Curated minimalist borosilicate glass storage containers with matte charcoal and bamboo lids on travertine counter"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setKitImgError(true)}
                  className="w-full h-full object-cover min-h-[240px] lg:max-h-[320px]"
                />
              ) : (
                <div className="w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Package className="w-9 h-9 text-[#10B981]" />
                  <div className="text-sm font-bold">Glass Meal-Prep Capsule</div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/45 to-transparent text-white">
                <div className="text-xs font-bold">14-Piece Executive Glass Capsule</div>
                <div className="text-[11px] text-white/85">
                  Borosilicate glass beats stained plastic boxes and reheats cleanly at the office.
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTAINER_CAPSULE.map((c) => (
                <div
                  key={c.size}
                  className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {c.size}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[#10B981]">{c.qty}</span>
                  </div>
                  <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">{c.material}</div>
                  <p className="text-xs text-[#111612] dark:text-[#E2EAE4] leading-relaxed">
                    {c.useFor}
                  </p>
                  <div className="font-mono-num text-[11px] font-semibold text-[#0891B2] dark:text-[#06B6D4] pt-0.5">
                    {c.priceKes}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
              <MapPin className="w-4 h-4 text-[#10B981]" />
              <span>Where to Buy Clean Storage Containers in Kenya</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {STORAGE_STORES.map((s) => (
                <div
                  key={s.store}
                  className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {s.store}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-[#10B981] shrink-0">
                      {s.budgetRange}
                    </span>
                  </div>
                  <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                    {s.bestFor}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Classy Packaging, Stack & Removal Etiquette */}
      {activeGuideTab === "etiquette" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-2.5">
            <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
              How to Package (Zero Stains, Zero Odor)
            </div>
            <ul className="space-y-2 text-[#4E5D52] dark:text-[#CBD5CE]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Cool 20 minutes first:</strong> Sealing hot stew creates steam condensation that makes greens watery and warps snap lids.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Wipe glass rims dry:</strong> Clean oil off the rim with a serviette before snapping shut so ghee or turmeric never leaks in your laptop tote.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Leave 1.5 cm freezer gap:</strong> Liquids like bone broth and coconut stew expand when frozen—never fill jars to the brim.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Minimalist date tape:</strong> Stick a strip of masking tape + Sharpie (e.g. &ldquo;Mbuzi · Mon&rdquo;) so nothing expires behind jars.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-2.5">
            <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
              How to Remove, Thaw &amp; Reheat at Work
            </div>
            <ul className="space-y-2 text-[#4E5D52] dark:text-[#CBD5CE]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">FIFO Grab Rule:</strong> Pull your office box from the front row each morning and slide Thursday/Friday boxes forward.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">12-Hour Fridge Thaw:</strong> Before heading to bed, move tomorrow&apos;s frozen beef or tilapia pack to a saucer on the bottom shelf—never thaw on the kitchen counter.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Office Microwave Rule:</strong> Unsnap the lid completely, rest a clean paper towel over the glass box, and heat for 90–120 seconds. Keep avocado &amp; guava separate until after heating.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111612] dark:text-[#F3F6F4]">Sunday Odor Reset:</strong> Soak silicone gaskets in warm water + 1 tbsp baking soda &amp; lemon juice for 10 minutes so garlic and 5-spice vanish completely.
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
