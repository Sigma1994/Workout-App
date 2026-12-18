import { useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Info,
  LayoutList,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  BackendRecompCalculation,
  DayMeals,
  FoodCategory,
  FoodItem,
  MealSlot,
  OffProtocolMealProposal,
  PlateEntry,
  PriceChannel,
  SmartSwapOption,
  TierId,
  UserProfile,
} from "../types";
import { DAYS_OF_WEEK, DayName } from "../data/mealPlans";
import { computePersonalizedTargets, TIER_CONFIGS } from "../data/tiers";
import { formatPhysiqueFocusLabels, getWorkoutSplitForFocus } from "../data/workouts";
import {
  getDailyNutrientTargets,
  getEffectiveFoodPricePerKg,
  getEffectiveItemCostKes,
  recalculateDayState,
} from "../engine/recalcEngine";
import { HeroConcentricRings } from "./HeroConcentricRings";
import { CategoryIcon } from "./CategoryIcon";
import { OffProtocolSheet } from "./OffProtocolSheet";

interface PlateViewProps {
  activeTierId: TierId;
  onOpenBudget: () => void;
  selectedDay: DayName;
  onSelectDay: (day: DayName) => void;
  dayMeals: DayMeals;
  foods: FoodItem[];
  priceChannel: PriceChannel;
  onTogglePriceChannel: (ch: PriceChannel) => void;
  isHeavyLiftDay: boolean;
  onToggleHeavyLiftDay: () => void;
  supplementDailyKes: number;
  includeSupplementsInBudget: boolean;
  onUpdateGrams: (slot: MealSlot, instanceId: string, newGrams: number) => void;
  onDeleteEntry: (slot: MealSlot, instanceId: string) => void;
  onAddFood: (slot: MealSlot, foodId: string, grams: number) => void;
  onApplySwap: (swap: SmartSwapOption) => void;
  onApproveOffProtocolMeal: (
    proposal: OffProtocolMealProposal,
    slot: MealSlot,
    applyRebalance: boolean
  ) => void;
  onResetDay: () => void;
  profile: UserProfile;
  backendCalc?: BackendRecompCalculation | null;
  onOpenProfileEditor: () => void;
  onOpenFoodDictionary?: () => void;
  onNextPhase?: () => void;
}

const MEAL_META: Record<MealSlot, { title: string; subtitle: string }> = {
  breakfast: { title: "Meal 1 · Breakfast", subtitle: "Eggs, greens, and morning minerals" },
  lunch: { title: "Meal 2 · Lunch", subtitle: "Main protein, guava, and healthy fat" },
  dinner: { title: "Meal 3 · Dinner", subtitle: "Spiced greens, protein, and slow recovery" },
};

const PRESET_GRAMS = [50, 100, 150, 200];

export function PlateView({
  activeTierId,
  onOpenBudget,
  selectedDay,
  onSelectDay,
  dayMeals,
  foods,
  priceChannel,
  onTogglePriceChannel,
  isHeavyLiftDay,
  onToggleHeavyLiftDay,
  supplementDailyKes,
  includeSupplementsInBudget,
  onUpdateGrams,
  onDeleteEntry,
  onAddFood,
  onApplySwap,
  onApproveOffProtocolMeal,
  onResetDay,
  profile,
  backendCalc = null,
  onOpenProfileEditor,
  onOpenFoodDictionary,
  onNextPhase,
}: PlateViewProps) {
  const [viewMode, setViewMode] = useState<"snapshot" | "detailed">("snapshot");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showAllAlertsInSnapshot, setShowAllAlertsInSnapshot] = useState(false);
  const [expandedMeals, setExpandedMeals] = useState<Record<MealSlot, boolean>>({
    breakfast: true,
    lunch: true,
    dinner: true,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nutrientsSheetOpen, setNutrientsSheetOpen] = useState(false);
  const [offProtocolOpen, setOffProtocolOpen] = useState(false);
  const [drawerSlot, setDrawerSlot] = useState<MealSlot>("dinner");
  const [drawerSearch, setDrawerSearch] = useState("");
  const [drawerCategory, setDrawerCategory] = useState<FoodCategory | "All">("All");
  const [drawerGrams, setDrawerGrams] = useState<number>(150);
  const [swipedItemId, setSwipedItemId] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  const hasFridge = profile.assumptions?.hasFridge ?? true;

  const foodsMap = useMemo(() => {
    const map: Record<string, FoodItem> = {};
    for (const f of foods) map[f.id] = f;
    return map;
  }, [foods]);

  const selectedFocuses = useMemo(
    () =>
      profile.physiqueFocuses?.length ? profile.physiqueFocuses : [profile.physiqueFocus],
    [profile.physiqueFocuses, profile.physiqueFocus]
  );

  const dayWorkoutInfo = useMemo(() => {
    const split = getWorkoutSplitForFocus(selectedFocuses, profile.trainingDaysPerWeek);
    return split.find((w) => w.day === selectedDay);
  }, [selectedFocuses, profile.trainingDaysPerWeek, selectedDay]);

  const isSelectedDayTraining = dayWorkoutInfo?.isTrainingDay;

  const tier = useMemo(
    () =>
      computePersonalizedTargets(
        TIER_CONFIGS[activeTierId],
        profile,
        backendCalc,
        isSelectedDayTraining
      ),
    [activeTierId, profile, backendCalc, isSelectedDayTraining]
  );

  const { totals, alerts, effectiveNetCarbCap } = useMemo(
    () =>
      recalculateDayState(dayMeals, foodsMap, tier, priceChannel, {
        isHeavyLiftDay,
        supplementDailyKes,
        includeSupplementsInBudget,
        hasFridge,
      }),
    [
      dayMeals,
      foodsMap,
      tier,
      priceChannel,
      isHeavyLiftDay,
      supplementDailyKes,
      includeSupplementsInBudget,
      hasFridge,
    ]
  );

  const nutrientTargets = useMemo(() => getDailyNutrientTargets(profile.sex), [profile.sex]);

  const nutrientRows = useMemo(() => {
    const valueMap = {
      vit_c: totals.vit_c_mg,
      potassium: totals.potassium_mg,
      magnesium: totals.magnesium_mg,
      calcium: totals.calcium_mg,
      zinc: totals.zinc_mg,
      iron: totals.iron_mg,
      fiber: totals.fiber_g,
      sodium: totals.sodium_mg,
    };

    return nutrientTargets.map((t) => {
      const value = valueMap[t.key];
      const pct = Math.min(100, Math.round((value / t.target) * 100));
      const met = value >= t.target * 0.85;
      const contributors = totals.nutrientContributors[t.key] ?? [];
      return {
        ...t,
        value,
        pct,
        met,
        contributors,
      };
    });
  }, [nutrientTargets, totals]);

  const previewNutrients = nutrientRows.slice(0, 4); // Vitamin C, Potassium, Magnesium, Calcium

  const hasCriticalCarbAlert = alerts.some((a) => a.code === "KETOSIS_BROKEN");
  const isBudgetOver = totals.dailySpendKes > tier.dailyBudgetCap;

  const toggleMeal = (slot: MealSlot) => {
    setExpandedMeals((prev) => ({ ...prev, [slot]: !prev[slot] }));
  };

  const openAddDrawer = (slot: MealSlot) => {
    setDrawerSlot(slot);
    setDrawerOpen(true);
  };



  const filteredDrawerFoods = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    return foods.filter((f) => {
      const catOk = drawerCategory === "All" || f.category === drawerCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.swahili_name ?? "").toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [foods, drawerSearch, drawerCategory]);

  const calcMealStats = (entries: PlateEntry[]) => {
    let kcal = 0;
    let protein = 0;
    let netCarbs = 0;
    let vitC = 0;
    let cost = 0;
    for (const e of entries) {
      const f = foodsMap[e.foodId];
      if (!f) continue;
      const r = e.grams / 100;
      kcal += f.kcal * r;
      protein += f.protein_g * r;
      netCarbs += f.net_carbs_g * r;
      vitC += f.vit_c_mg * r;
      cost += getEffectiveItemCostKes(f, e.grams, priceChannel, hasFridge);
    }
    return {
      kcal: Math.round(kcal),
      protein: protein.toFixed(0),
      netCarbs: netCarbs.toFixed(1),
      vitC: Math.round(vitC),
      cost: Math.round(cost),
    };
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Income-Matched Protocol Header & Day Scroller */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08]">
            <div>
              <div className="text-[11px] font-semibold text-[#10B981]">
                Active Budget Plan · Auto-Matched
              </div>
              <div className="font-mono-num text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                {tier.name} · KES {tier.monthlyBudgetCap.toLocaleString()}/mo (KES{" "}
                {tier.dailyBudgetCap.toLocaleString()}/day)
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenBudget}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-black/[0.05] dark:bg-white/[0.06] text-[#111612] dark:text-[#F3F6F4] hover:text-[#10B981] transition-colors min-h-[36px] whitespace-nowrap"
            >
              Edit Income &amp; Budget
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Plate layout mode"
              className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.07]"
            >
              <button
                type="button"
                onClick={() => setViewMode("snapshot")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  viewMode === "snapshot"
                    ? "bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] shadow-xs"
                    : "text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                <LayoutList className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Snapshot</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("detailed")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  viewMode === "detailed"
                    ? "bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] shadow-xs"
                    : "text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#06B6D4]" />
                <span>Full Details</span>
              </button>
            </div>

            {activeTierId === 3 && (
              <button
                type="button"
                onClick={onToggleHeavyLiftDay}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 min-h-[42px] transition-colors ${
                  isHeavyLiftDay
                    ? "bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40"
                    : "bg-black/[0.03] dark:bg-white/[0.04] text-[#4E5D52] dark:text-[#A3B1A7] border-black/[0.08] dark:border-white/[0.08]"
                }`}
              >
                {isHeavyLiftDay ? "Gym Day (65g Carbs)" : "Rest Day (45g Carbs)"}
              </button>
            )}
            <button
              type="button"
              onClick={onResetDay}
              title="Reset today to default meals"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4] min-h-[42px] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Day</span>
            </button>
          </div>
        </div>

        {/* 7-Day Horizontal Scroller */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {DAYS_OF_WEEK.map((d) => {
            const active = d === selectedDay;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDay(d)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] transition-colors border ${
                  active
                    ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E] border-transparent"
                    : "bg-white dark:bg-[#161D18] text-[#4E5D52] dark:text-[#A3B1A7] border-black/[0.07] dark:border-white/[0.08] hover:border-[#10B981]/50"
                }`}
              >
                {d.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Budget Pulse Bar */}
      <section
        className={`rounded-2xl px-5 py-4 border flex flex-wrap items-center justify-between gap-4 ${
          isBudgetOver
            ? "bg-[#EF4444]/10 border-[#EF4444]/40"
            : "bg-white dark:bg-[#161D18] border-black/[0.08] dark:border-white/[0.08]"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
          <div>
            <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Today&apos;s Spend: </span>
            <span
              className={`font-mono-num font-bold ${
                isBudgetOver ? "text-[#EF4444]" : "text-[#10B981]"
              }`}
            >
              KES {totals.dailySpendKes.toLocaleString()}
            </span>
            <span className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              {" "}
              / KES {tier.dailyBudgetCap.toLocaleString()} limit
            </span>
          </div>
          <span aria-hidden="true" className="text-[#4E5D52]/50 dark:text-white/20 hidden sm:inline">
            ·
          </span>
          <div>
            <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Monthly Pace: </span>
            <span
              className={`font-mono-num font-bold ${
                totals.projectedMonthlyKes > tier.monthlyBudgetCap
                  ? "text-[#EF4444]"
                  : "text-[#111612] dark:text-[#F3F6F4]"
              }`}
            >
              KES {totals.projectedMonthlyKes.toLocaleString()}
            </span>
            <span className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              {" "}
              / KES {tier.monthlyBudgetCap.toLocaleString()} ({hasFridge ? "fridge bulk" : "daily buy"})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => onTogglePriceChannel("marikiti")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              priceChannel === "marikiti"
                ? "bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] shadow-xs"
                : "text-[#4E5D52] dark:text-[#A3B1A7]"
            }`}
          >
            Market
          </button>
          <button
            type="button"
            onClick={() => onTogglePriceChannel("supermarket")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              priceChannel === "supermarket"
                ? "bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] shadow-xs"
                : "text-[#4E5D52] dark:text-[#A3B1A7]"
            }`}
          >
            Supermarket
          </button>
        </div>
      </section>

      {/* Main 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Hero Rings + Compact Daily Nutrient Strip + Alerts */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl p-5 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
                  {tier.styleName}
                </h1>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
                  {selectedDay} ({isSelectedDayTraining ? "Lift Day" : "Rest Day"}) · Goal{" "}
                  {profile.targetWeightKg.toFixed(1)} kg (
                  {profile.goal === "fat_loss"
                    ? "Weight Loss"
                    : profile.goal === "lean_gain"
                      ? "Lean Gain"
                      : "Body Recomp"}
                  ) · {formatPhysiqueFocusLabels(selectedFocuses)}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenProfileEditor}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[#10B981] bg-[#10B981]/10 hover:bg-[#10B981]/20 whitespace-nowrap shrink-0"
              >
                Edit Goal
              </button>
            </div>

            <HeroConcentricRings
              totals={totals}
              tier={tier}
              effectiveNetCarbCap={effectiveNetCarbCap}
              hasCriticalCarbAlert={hasCriticalCarbAlert}
            />

            {/* Uncluttered 4-Metric Daily Vitamin & Mineral Preview + Drawer Trigger */}
            <div className="pt-5 border-t border-black/[0.07] dark:border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  Key Daily Vitamins &amp; Minerals
                </span>
                <button
                  type="button"
                  onClick={() => setNutrientsSheetOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:underline py-1"
                >
                  <span>See all 8 nutrients</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {previewNutrients.map((n) => (
                  <div key={n.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">{n.label}</span>
                      <span
                        className={`font-mono-num text-xs font-bold ${
                          n.met ? "text-[#10B981]" : "text-[#F59E0B]"
                        }`}
                      >
                        {n.value}
                        {n.unit}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          n.met ? "bg-[#10B981]" : "bg-[#F59E0B]"
                        }`}
                        style={{ width: `${n.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Food & Off-Plan Meal Bar */}
          {viewMode === "snapshot" ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOffProtocolOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] transition-colors min-h-[42px] whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Off-Plan Meal</span>
              </button>
              <button
                type="button"
                onClick={() => openAddDrawer("dinner")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] transition-colors min-h-[42px] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Food</span>
              </button>
              {onOpenFoodDictionary && (
                <button
                  type="button"
                  onClick={onOpenFoodDictionary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] transition-colors min-h-[42px] whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Food Dictionary</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-3xl p-5 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-3.5">
              <div>
                <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Plate Tools &amp; Sudden Off-Plan Meals
                </div>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 leading-relaxed">
                  Snap a plate/receipt or speak Swahili/English for a lunch date or sudden snack.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setOffProtocolOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] transition-colors min-h-[42px] whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Off-Plan Meal (Photo / Voice)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddDrawer("dinner")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-black/[0.05] dark:bg-white/[0.06] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] border border-transparent transition-colors min-h-[42px] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Food</span>
                </button>
                {onOpenFoodDictionary && (
                  <button
                    type="button"
                    onClick={onOpenFoodDictionary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-black/[0.05] dark:bg-white/[0.06] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] border border-transparent transition-colors min-h-[42px] whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Food Dictionary</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Zone Alert Banners */}
          {alerts.length === 0 ? (
            <div className="rounded-2xl px-4 py-3.5 bg-[#10B981]/10 border border-[#10B981]/30 flex items-center gap-3">
              <Info className="w-4 h-4 text-[#10B981] shrink-0" />
              <div className="text-xs leading-snug">
                <span className="font-bold text-[#065F46] dark:text-[#10B981]">
                  Your Day Is On Target:{" "}
                </span>
                <span className="text-[#4E5D52] dark:text-[#CBD5CE]">
                  Calories, protein, Vitamin C, and cost are all balanced.
                </span>
              </div>
            </div>
          ) : viewMode === "snapshot" ? (
            <div className="rounded-2xl p-4 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Plate Checks ({alerts.length})
                </span>
                {alerts.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllAlertsInSnapshot((v) => !v)}
                    className="text-xs font-semibold text-[#10B981] hover:underline"
                  >
                    {showAllAlertsInSnapshot ? "Show fewer" : `Show all ${alerts.length}`}
                  </button>
                )}
              </div>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {(showAllAlertsInSnapshot ? alerts : alerts.slice(0, 2)).map((alert) => {
                  const isCritical = alert.severity === "critical";
                  const isWarning = alert.severity === "warning";
                  const primarySwap = alert.swaps[0];
                  return (
                    <div key={alert.id} className="py-2.5 first:pt-1 last:pb-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          {isCritical ? (
                            <AlertOctagon className="w-3.5 h-3.5 text-[#EF4444] shrink-0 mt-0.5" />
                          ) : isWarning ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-[#06B6D4] shrink-0 mt-0.5" />
                          )}
                          <div className="text-xs min-w-0">
                            <span
                              className={`font-semibold ${
                                isCritical
                                  ? "text-[#B91C1C] dark:text-[#EF4444]"
                                  : isWarning
                                    ? "text-[#B45309] dark:text-[#F59E0B]"
                                    : "text-[#0E7490] dark:text-[#06B6D4]"
                              }`}
                            >
                              {alert.title}
                            </span>
                            {alert.deltaText && (
                              <span className="font-mono-num text-[#4E5D52] dark:text-[#A3B1A7] ml-1.5">
                                · {alert.deltaText}
                              </span>
                            )}
                          </div>
                        </div>
                        {primarySwap && (
                          <button
                            type="button"
                            onClick={() => onApplySwap(primarySwap)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#10B981]/12 text-[#065F46] dark:text-[#10B981] hover:bg-[#10B981]/20 shrink-0 whitespace-nowrap"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>{primarySwap.label}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {alerts.map((alert) => {
                const isCritical = alert.severity === "critical";
                const isWarning = alert.severity === "warning";
                const borderStyle = isCritical
                  ? "bg-[#EF4444]/10 border-[#EF4444]/40"
                  : isWarning
                    ? "bg-[#F59E0B]/10 border-[#F59E0B]/40"
                    : "bg-[#06B6D4]/10 border-[#06B6D4]/40";
                const titleColor = isCritical
                  ? "text-[#B91C1C] dark:text-[#EF4444]"
                  : isWarning
                    ? "text-[#B45309] dark:text-[#F59E0B]"
                    : "text-[#0E7490] dark:text-[#06B6D4]";

                return (
                  <div
                    key={alert.id}
                    className={`rounded-3xl p-5 border animate-zone-nudge space-y-3 ${borderStyle}`}
                  >
                    <div className="flex items-start gap-3">
                      {isCritical ? (
                        <AlertOctagon className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                      ) : isWarning ? (
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className={`text-sm font-bold tracking-tight ${titleColor}`}>
                          {alert.title}
                        </div>
                        {alert.deltaText && (
                          <div className="font-mono-num text-xs font-semibold text-[#111612] dark:text-[#F3F6F4] mt-1">
                            {alert.deltaText}
                          </div>
                        )}
                        <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] mt-1.5 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>

                    {alert.swaps.length > 0 && (
                      <div className="flex flex-wrap gap-2.5 pt-1">
                        {alert.swaps.map((swap, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onApplySwap(swap)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] border border-black/[0.1] dark:border-white/[0.14] hover:border-[#10B981] transition-colors min-h-[42px]"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                            <span>{swap.label}</span>
                            <span className="text-[11px] font-normal text-[#10B981] hidden sm:inline">
                              · {swap.effectSummary}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Snapshot Menu OR 3 Full Detail Meal Cards */}
        <div className="lg:col-span-7 space-y-5">
          {viewMode === "snapshot" ? (
            <div className="rounded-3xl bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden divide-y divide-black/[0.08] dark:divide-white/[0.08]">
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2 bg-black/[0.015] dark:bg-white/[0.02]">
                <div>
                  <h2 className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                    {selectedDay} Meal Snapshot
                  </h2>
                  <p className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                    Tap any food row to adjust grams or switch to Full Details for all controls.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode("detailed")}
                  className="text-xs font-semibold text-[#10B981] hover:underline whitespace-nowrap"
                >
                  Open full editor
                </button>
              </div>

              {(["breakfast", "lunch", "dinner"] as MealSlot[]).map((slot) => {
                const entries = dayMeals[slot];
                const stats = calcMealStats(entries);
                const meta = MEAL_META[slot];

                return (
                  <div key={slot} className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                          {meta.title}
                        </h3>
                        <div className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                          {stats.kcal} kcal · {stats.protein}g P · {stats.netCarbs}g net
                          {stats.vitC > 0 ? ` · ${stats.vitC}mg Vit C` : ""} · KES {stats.cost}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAddDrawer(slot)}
                        aria-label={`Add food to ${meta.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#10B981]/12 text-[#10B981] hover:bg-[#10B981]/20 shrink-0 min-h-[34px]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    {entries.length === 0 ? (
                      <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] py-1">
                        No foods added yet. Tap Add above.
                      </div>
                    ) : (
                      <div className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                        {entries.map((entry) => {
                          const food = foodsMap[entry.foodId];
                          if (!food) return null;
                          const r = entry.grams / 100;
                          const itemKcal = Math.round(food.kcal * r);
                          const itemProtein = (food.protein_g * r).toFixed(0);
                          const itemNet = (food.net_carbs_g * r).toFixed(1);
                          const itemCost = Math.round(
                            getEffectiveItemCostKes(food, entry.grams, priceChannel, hasFridge)
                          );
                          const isFlagged =
                            !food.is_anti_inflammatory || food.id === "white_ugali";
                          const isEditing = editingItemId === entry.instanceId;

                          return (
                            <div key={entry.instanceId} className="py-1.5 first:pt-0.5 last:pb-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingItemId(isEditing ? null : entry.instanceId)
                                }
                                className="w-full py-1.5 flex items-center justify-between gap-3 text-left rounded-lg hover:bg-black/[0.025] dark:hover:bg-white/[0.025] px-1.5 -mx-1.5 transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`text-xs font-medium truncate ${
                                      isFlagged
                                        ? "text-[#B91C1C] dark:text-[#EF4444]"
                                        : "text-[#111612] dark:text-[#F3F6F4]"
                                    }`}
                                  >
                                    {food.name}
                                  </span>
                                  {isFlagged && (
                                    <span className="text-[10px] font-semibold text-[#EF4444] shrink-0">
                                      Swap
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] shrink-0 whitespace-nowrap">
                                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                    {entry.grams}g
                                  </span>
                                  <span className="hidden sm:inline">
                                    {" "}
                                    · {itemKcal} kcal · {itemProtein}g P · {itemNet}g net
                                  </span>
                                  <span> · KES {itemCost}</span>
                                </div>
                              </button>

                              {isEditing && (
                                <div className="mt-1.5 mb-1 flex flex-wrap items-center justify-between gap-2 pl-1.5">
                                  <div className="inline-flex items-center rounded-lg bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08]">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateGrams(
                                          slot,
                                          entry.instanceId,
                                          Math.max(5, entry.grams - 10)
                                        )
                                      }
                                      aria-label={`Decrease ${food.name} by 10g`}
                                      className="px-2.5 py-1 min-h-[34px] flex items-center justify-center text-[#4E5D52] dark:text-[#A3B1A7]"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="font-mono-num text-xs font-bold px-2 text-[#111612] dark:text-[#F3F6F4]">
                                      {entry.grams}g
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateGrams(
                                          slot,
                                          entry.instanceId,
                                          Math.min(600, entry.grams + 10)
                                        )
                                      }
                                      aria-label={`Increase ${food.name} by 10g`}
                                      className="px-2.5 py-1 min-h-[34px] flex items-center justify-center text-[#4E5D52] dark:text-[#A3B1A7]"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {[100, 150, 200].map((preset) => (
                                      <button
                                        key={preset}
                                        type="button"
                                        onClick={() =>
                                          onUpdateGrams(slot, entry.instanceId, preset)
                                        }
                                        className={`font-mono-num px-2 py-1 rounded-md text-[11px] font-medium min-h-[32px] ${
                                          entry.grams === preset
                                            ? "bg-[#10B981]/20 text-[#059669] dark:text-[#10B981]"
                                            : "bg-black/[0.04] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                                        }`}
                                      >
                                        {preset}g
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteEntry(slot, entry.instanceId);
                                        setEditingItemId(null);
                                      }}
                                      aria-label={`Remove ${food.name}`}
                                      className="p-1.5 rounded-md text-[#EF4444] hover:bg-[#EF4444]/10 min-h-[32px] min-w-[32px] flex items-center justify-center"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            (
              ["breakfast", "lunch", "dinner"] as MealSlot[]
            ).map((slot) => {
              const entries = dayMeals[slot];
              const stats = calcMealStats(entries);
              const isOpen = expandedMeals[slot];
              const meta = MEAL_META[slot];

              return (
                <div
                  key={slot}
                  className="rounded-3xl bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden"
                >
                  <div className="p-5 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => toggleMeal(slot)}
                      className="flex-1 text-left flex items-center justify-between gap-3 min-h-[44px]"
                    >
                      <div>
                        <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                          {meta.title}
                        </h2>
                        <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
                          {stats.kcal} kcal · {stats.protein}g protein · {stats.netCarbs}g net
                          {stats.vitC > 0 ? ` · ${stats.vitC}mg Vit C` : ""} · KES {stats.cost}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7] shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openAddDrawer(slot)}
                      aria-label={`Add food to ${meta.title}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[#10B981]/12 text-[#10B981] hover:bg-[#10B981]/20 flex items-center justify-center transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {isOpen && (
                    <div className="border-t border-black/[0.06] dark:border-white/[0.06] divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                      {entries.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                          No foods added yet. Tap + to add Kenyan whole foods.
                        </div>
                      ) : (
                        entries.map((entry) => {
                          const food = foodsMap[entry.foodId];
                          if (!food) return null;
                          const r = entry.grams / 100;
                          const itemNet = (food.net_carbs_g * r).toFixed(1);
                          const itemProtein = (food.protein_g * r).toFixed(1);
                          const itemVitC = Math.round(food.vit_c_mg * r);
                          const itemKcal = Math.round(food.kcal * r);
                          const itemCost = Math.round(
                            getEffectiveItemCostKes(food, entry.grams, priceChannel, hasFridge)
                          );
                          const isFlagged =
                            !food.is_anti_inflammatory || food.id === "white_ugali";
                          const isSwiped = swipedItemId === entry.instanceId;

                          return (
                            <div
                              key={entry.instanceId}
                              onTouchStart={(e) => {
                                touchStartX.current = e.touches[0].clientX;
                              }}
                              onTouchEnd={(e) => {
                                if (touchStartX.current === null) return;
                                const diff = touchStartX.current - e.changedTouches[0].clientX;
                                if (diff > 48) setSwipedItemId(entry.instanceId);
                                else if (diff < -30) setSwipedItemId(null);
                                touchStartX.current = null;
                              }}
                              className={`px-5 py-4 transition-colors ${
                                isFlagged ? "bg-[#EF4444]/[0.04]" : ""
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] flex items-center justify-center shrink-0 mt-0.5">
                                    <CategoryIcon category={food.category} foodId={food.id} />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-[#111612] dark:text-[#F3F6F4] truncate">
                                      {food.name}
                                    </div>
                                    <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                                      {itemKcal} kcal · {itemNet}g net · {itemProtein}g P
                                      {itemVitC >= 10 ? ` · ${itemVitC}mg Vit C` : ""} · KES{" "}
                                      {itemCost}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onDeleteEntry(slot, entry.instanceId)}
                                  aria-label={`Remove ${food.name}`}
                                  className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                                    isSwiped
                                      ? "bg-[#EF4444] text-white"
                                      : "text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#EF4444] hover:bg-[#EF4444]/10"
                                  }`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                                <div className="inline-flex items-center rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateGrams(
                                        slot,
                                        entry.instanceId,
                                        Math.max(5, entry.grams - 10)
                                      )
                                    }
                                    aria-label={`Decrease ${food.name} by 10g`}
                                    className="px-2.5 py-1.5 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="font-mono-num text-xs font-bold px-2.5 text-[#111612] dark:text-[#F3F6F4] min-w-[56px] text-center">
                                    {entry.grams}g
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateGrams(
                                        slot,
                                        entry.instanceId,
                                        Math.min(600, entry.grams + 10)
                                      )
                                    }
                                    aria-label={`Increase ${food.name} by 10g`}
                                    className="px-2.5 py-1.5 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {PRESET_GRAMS.map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() =>
                                        onUpdateGrams(slot, entry.instanceId, preset)
                                      }
                                      className={`font-mono-num px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                                        entry.grams === preset
                                          ? "bg-[#10B981]/20 text-[#059669] dark:text-[#10B981]"
                                          : "bg-black/[0.03] dark:bg-white/[0.03] text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
                                      }`}
                                    >
                                      {preset}g
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {onNextPhase && (
        <section className="rounded-3xl p-5 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
              Meals Looking Good?
            </div>
            <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
              Turn Your Weekly Plate into a Shopping List &amp; Fridge Pack Plan
            </div>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
              Sync live Kenyan market prices, check exact bulk vs. per-trip quantities, and pack your twin fridge &amp; dry pantry.
            </p>
          </div>
          <button
            type="button"
            onClick={onNextPhase}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[44px] whitespace-nowrap"
          >
            <span>Step 5 · Shop &amp; Pack Plan</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Full Daily Vitamin & Mineral Breakdown Sheet (Zero Clutter Progressive Disclosure) */}
      {nutrientsSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
          onClick={() => setNutrientsSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#F6F7F5] dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] overflow-hidden shadow-2xl"
          >
            <div className="w-10 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

            <div className="p-5 sm:px-6 border-b border-black/[0.08] dark:border-white/[0.08] flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#10B981]" />
                  <h3 className="text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
                    Daily Vitamins, Minerals &amp; Fiber
                  </h3>
                </div>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
                  Calculated from every food on your {selectedDay} plate ({profile.sex === "female" ? "Female" : "Male"} daily targets).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNutrientsSheetOpen(false)}
                aria-label="Close nutrients breakdown"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {nutrientRows.map((n) => (
                <div
                  key={n.key}
                  className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.08] space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                        {n.label}
                      </span>
                      <span className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] ml-2">
                        Goal: {n.targetLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono-num text-sm font-bold ${
                          n.met ? "text-[#10B981]" : "text-[#F59E0B]"
                        }`}
                      >
                        {n.value} {n.unit}
                      </span>
                      <span className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                        ({n.pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        n.met ? "bg-[#10B981]" : "bg-[#F59E0B]"
                      }`}
                      style={{ width: `${n.pct}%` }}
                    />
                  </div>

                  <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                    {n.role}
                  </p>

                  {n.contributors.length > 0 && (
                    <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] pt-1">
                      <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                        Top sources today:{" "}
                      </span>
                      {n.contributors
                        .slice(0, 3)
                        .map((c) => `${c.name} (${c.amount}${n.unit})`)
                        .join(" · ")}
                    </div>
                  )}

                  {!n.met && n.key === "vit_c" && (
                    <button
                      type="button"
                      onClick={() => onAddFood("lunch", "raw_guava", 85)}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#10B981]/15 text-[#065F46] dark:text-[#10B981] hover:bg-[#10B981]/25"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add 85g Raw Guava (+194mg Vit C, ~KES 10)</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Food Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#F6F7F5] dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] overflow-hidden shadow-2xl">
            <div className="w-10 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

            <div className="p-5 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Add Food to {drawerSlot.charAt(0).toUpperCase() + drawerSlot.slice(1)}
                </h3>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Pick a portion size to see live carbs, Vitamin C, and cost.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 border-b border-black/[0.07] dark:border-white/[0.07]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.05]">
                  {(["breakfast", "lunch", "dinner"] as MealSlot[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDrawerSlot(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                        drawerSlot === s
                          ? "bg-[#10B981] text-[#05140D]"
                          : "text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  {[50, 100, 150, 200].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setDrawerGrams(g)}
                      className={`font-mono-num px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        drawerGrams === g
                          ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E]"
                          : "bg-black/[0.05] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      {g}g
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={drawerSearch}
                  onChange={(e) => setDrawerSearch(e.target.value)}
                  placeholder="Search sagaa, white ugali, mbuzi, guava..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm text-[#111612] dark:text-[#F3F6F4] placeholder:text-[#4E5D52]/70 dark:placeholder:text-[#A3B1A7]/60 focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    "All",
                    "Alert Reference",
                    "Kenyan Greens",
                    "Proteins & Organs",
                    "Fats, Coconut & Spices",
                    "Healthy Carbs & Starches",
                    "Vitamin C Fruits",
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDrawerCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                      drawerCategory === cat
                        ? "bg-[#10B981]/20 text-[#059669] dark:text-[#10B981]"
                        : "bg-black/[0.04] dark:bg-white/[0.04] text-[#4E5D52] dark:text-[#A3B1A7]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              {filteredDrawerFoods.map((f) => {
                const ratio = drawerGrams / 100;
                const cost = Math.round(
                  (drawerGrams / 1000) * getEffectiveFoodPricePerKg(f, priceChannel, hasFridge)
                );
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onAddFood(drawerSlot, f.id, drawerGrams);
                      setExpandedMeals((prev) => ({ ...prev, [drawerSlot]: true }));
                      setDrawerOpen(false);
                    }}
                    className="w-full px-5 py-4 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.03] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] flex items-center justify-center shrink-0">
                        <CategoryIcon category={f.category} foodId={f.id} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111612] dark:text-[#F3F6F4] truncate">
                          {f.name}
                        </div>
                        <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                          {drawerGrams}g · {Math.round(f.kcal * ratio)} kcal ·{" "}
                          {(f.net_carbs_g * ratio).toFixed(1)}g net · {(f.protein_g * ratio).toFixed(1)}g P · KES {cost}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#10B981] shrink-0">Add</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Off-Protocol Sudden Meal Sheet (Photo, Receipt, Swahili/English Voice) */}
      <OffProtocolSheet
        open={offProtocolOpen}
        onClose={() => setOffProtocolOpen(false)}
        tierStyle={tier.styleName}
        netCarbCap={effectiveNetCarbCap}
        remainingBudgetKes={Math.max(0, tier.dailyBudgetCap - totals.dailySpendKes)}
        dinnerEntries={dayMeals.dinner
          .map((e) => {
            const f = foodsMap[e.foodId];
            if (!f) return null;
            const r = e.grams / 100;
            return {
              instanceId: e.instanceId,
              name: f.name,
              grams: e.grams,
              kcal: Math.round(f.kcal * r),
              netCarbsG: Number((f.net_carbs_g * r).toFixed(1)),
              costKes: Math.round(
                getEffectiveItemCostKes(f, e.grams, priceChannel, hasFridge)
              ),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)}
        onApproveProposal={(prop, slot, applyReb) => {
          onApproveOffProtocolMeal(prop, slot, applyReb);
          setExpandedMeals((prev) => ({ ...prev, [slot]: true }));
        }}
      />
    </div>
  );
}
