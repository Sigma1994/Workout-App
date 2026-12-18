import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Loader2,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  DayMeals,
  FoodItem,
  HouseholdAssumptions,
  PriceChannel,
  PriceSpikeUpdate,
  TierId,
  UserProfile,
} from "../types";
import { computeBudgetFromSixMonthIncome, TIER_CONFIGS } from "../data/tiers";
import { DAYS_OF_WEEK, DayName } from "../data/mealPlans";
import { getEffectiveFoodPricePerKg } from "../engine/recalcEngine";
import { detectBudgetPriceSpikes } from "../engine/agentEngine";
import { runPriceSpikeAgentOnline } from "../services/foodRepository";
import { FridgeStorageStudio } from "./FridgeStorageStudio";

interface ShopPackViewProps {
  profile: UserProfile;
  activeTierId: TierId;
  weekPlan: Record<DayName, DayMeals>;
  foods: FoodItem[];
  priceChannel: PriceChannel;
  supplementDailyKes: number;
  includeSupplementsInBudget: boolean;
  lastPriceSyncLabel: string;
  onApplyPriceUpdates: (updates: PriceSpikeUpdate[], displayLabel: string) => void;
  onSwapWeekFood: (oldFoodId: string, newFoodId: string) => void;
  onAddFoodToWeek: (foodId: string, grams: number) => void;
  onUpdateAssumptions: (updater: (prev: HouseholdAssumptions) => HouseholdAssumptions) => void;
  onBackToPlate: () => void;
  onEditBudget: () => void;
}

function formatWeight(g: number): string {
  if (g >= 1000) return `${(g / 1000).toFixed(2)} kg`;
  return `${Math.round(g)} g`;
}

export function ShopPackView({
  profile,
  activeTierId,
  weekPlan,
  foods,
  priceChannel,
  supplementDailyKes,
  includeSupplementsInBudget,
  lastPriceSyncLabel,
  onApplyPriceUpdates,
  onSwapWeekFood,
  onAddFoodToWeek,
  onUpdateAssumptions,
  onBackToPlate,
  onEditBudget,
}: ShopPackViewProps) {
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [isCheckingPrices, setIsCheckingPrices] = useState(false);
  const [priceAgentNote, setPriceAgentNote] = useState<string | null>(null);
  const [priceAgentError, setPriceAgentError] = useState<string | null>(null);

  const assumptions = profile.assumptions;
  const activeTier = TIER_CONFIGS[activeTierId];

  const calc = useMemo(
    () =>
      computeBudgetFromSixMonthIncome(profile.sixMonthIncomeKes, profile.foodBudgetPercent || 20),
    [profile.sixMonthIncomeKes, profile.foodBudgetPercent]
  );

  const foodsMap = useMemo(() => {
    const map: Record<string, FoodItem> = {};
    for (const f of foods) map[f.id] = f;
    return map;
  }, [foods]);

  const weeklyShoppingList = useMemo(() => {
    const agg: Record<string, { food: FoodItem; totalGrams: number }> = {};

    for (const day of DAYS_OF_WEEK) {
      const d = weekPlan[day];
      if (!d) continue;
      for (const slot of ["breakfast", "lunch", "dinner"] as const) {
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

    const items = Object.values(agg).map((row) => {
      const effectivePriceKg = getEffectiveFoodPricePerKg(
        row.food,
        priceChannel,
        assumptions.hasFridge
      );
      const costKes = Math.round((row.totalGrams / 1000) * effectivePriceKg);

      const isSupermarketItem =
        row.food.id === "coconut_cream" ||
        row.food.id === "coconut_milk" ||
        row.food.id === "evoo" ||
        row.food.id === "ghee_grass_fed" ||
        row.food.id === "greek_yogurt" ||
        row.food.id === "aged_cheddar" ||
        row.food.id === "nile_perch";

      let tripsPerWeek = 1;
      let storageHint = "";
      if (assumptions.hasFridge) {
        tripsPerWeek = 1;
        if (row.food.category === "Proteins & Organs" && !row.food.id.startsWith("eggs_")) {
          storageHint = "1x/wk bulk · portion & freeze";
        } else if (row.food.id === "coconut_cream" || row.food.id === "coconut_milk") {
          storageHint = "1x/wk · 400ml tin (chill rest)";
        } else if (
          row.food.category === "Kenyan Greens" ||
          row.food.category === "Vitamin C Fruits"
        ) {
          storageHint = "1x/wk · wash, dry & crisper";
        } else {
          storageHint = "1x/wk · pantry or fridge";
        }
      } else {
        if (row.food.category === "Proteins & Organs" && !row.food.id.startsWith("eggs_")) {
          tripsPerWeek = 4;
          storageHint = "Buy fresh 4x/wk (same-day cook)";
        } else if (row.food.id === "coconut_cream" || row.food.id === "coconut_milk") {
          tripsPerWeek = 3;
          storageHint = "65ml UHT sachets (open & finish)";
        } else if (
          row.food.category === "Kenyan Greens" ||
          row.food.category === "Vitamin C Fruits"
        ) {
          tripsPerWeek = 3;
          storageHint = "Buy every 2 days (fresh bunch)";
        } else if (row.food.id === "greek_yogurt" || row.food.id === "aged_cheddar") {
          tripsPerWeek = 3;
          storageHint = "Single-serve same-day packs";
        } else {
          tripsPerWeek = 1;
          storageHint = "1x/wk dry shelf-stable";
        }
      }

      const perTripGrams = Math.max(25, Math.round(row.totalGrams / tripsPerWeek));

      return {
        ...row,
        costKes,
        tripsPerWeek,
        perTripGrams,
        venue: isSupermarketItem ? "Supermarket" : "Local Market",
        storageHint,
      };
    });

    items.sort((a, b) => b.costKes - a.costKes);
    const weeklyFoodTotalKes = items.reduce((s, i) => s + i.costKes, 0);

    const soakSavingsHrs = assumptions.soakLegumesOvernight ? 0.4 : 0;
    const withFridgePrepHrs = Number(
      Math.max(1.5, (assumptions.batchPrepSunday ? 2.3 : 3.1) - soakSavingsHrs).toFixed(1)
    );
    const noFridgePrepHrs = Number(Math.max(3.5, 4.9 - soakSavingsHrs).toFixed(1));
    const activePrepHrsPerWeek = assumptions.hasFridge ? withFridgePrepHrs : noFridgePrepHrs;

    return {
      items,
      weeklyFoodTotalKes,
      activePrepHrsPerWeek,
    };
  }, [
    weekPlan,
    foodsMap,
    priceChannel,
    assumptions.hasFridge,
    assumptions.batchPrepSunday,
    assumptions.soakLegumesOvernight,
  ]);

  const spikeAlerts = useMemo(
    () =>
      detectBudgetPriceSpikes(
        weekPlan,
        foodsMap,
        priceChannel,
        assumptions.hasFridge,
        calc.dailyBudget
      ),
    [weekPlan, foodsMap, priceChannel, assumptions.hasFridge, calc.dailyBudget]
  );

  const toggleChecked = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunPriceSpikeCheck = async () => {
    setPriceAgentError(null);
    setIsCheckingPrices(true);
    try {
      const topBasket = weeklyShoppingList.items.slice(0, 10).map((row) => ({
        foodId: row.food.id,
        name: row.food.name.split(" (")[0],
        marikiti: row.food.price_kes_per_kg_marikiti,
        supermarket: row.food.price_kes_per_kg_supermarket,
      }));
      const res = await runPriceSpikeAgentOnline(topBasket);
      if (res.updates.length > 0) {
        onApplyPriceUpdates(res.updates, res.displayLabel);
      }
      setPriceAgentNote(res.marketNote);
    } catch (err) {
      setPriceAgentError(
        err instanceof Error ? err.message : "Could not run live market price check."
      );
    } finally {
      setIsCheckingPrices(false);
    }
  };

  return (
    <div className="space-y-7 pb-8">
      {/* Execution Header */}
      <section className="rounded-3xl p-5 sm:p-6 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            Step 5 · Market Execution &amp; Cold Storage
          </div>
          <h1 className="text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
            Shop &amp; Pack ({activeTier.shortLabel})
          </h1>
          <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
            Your shopping basket and shelf placement mirror every food finalized on your 7-day Plate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditBudget}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.05] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] border border-black/[0.08] dark:border-white/[0.08] min-h-[40px]"
          >
            Edit Budget &amp; Fridge
          </button>
          <button
            type="button"
            onClick={onBackToPlate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#10B981]/15 text-[#065F46] dark:text-[#10B981] border border-[#10B981]/40 min-h-[40px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Tweak 7-Day Plate</span>
          </button>
        </div>
      </section>

      {/* Autonomous Market & Price-Spike Agent */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <TrendingUp className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                Autonomous Market &amp; Price-Spike Agent
              </h2>
              <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 leading-relaxed">
                Watches your shopping list against Kenyan Market and Supermarket prices ({lastPriceSyncLabel}).
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isCheckingPrices}
            onClick={handleRunPriceSpikeCheck}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] disabled:opacity-60 min-h-[42px] whitespace-nowrap"
          >
            {isCheckingPrices ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Checking Kenyan Prices...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Live Price Spikes</span>
              </>
            )}
          </button>
        </div>

        {priceAgentNote && (
          <div className="rounded-2xl p-3.5 bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-[#111612] dark:text-[#F3F6F4] leading-relaxed">
            {priceAgentNote}
          </div>
        )}

        {priceAgentError && (
          <div className="rounded-2xl p-3.5 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444]">
            {priceAgentError}
          </div>
        )}

        {spikeAlerts.length === 0 ? (
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
            No price spikes found on your current weekly basket. Every staple fits inside your daily KES{" "}
            {calc.dailyBudget.toLocaleString()} budget.
          </div>
        ) : (
          <div className="space-y-3">
            {spikeAlerts.map((alert) => (
              <div
                key={alert.foodId}
                className="rounded-2xl p-4 bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 max-w-xl">
                  <div className="text-xs font-bold text-[#B45309] dark:text-[#F59E0B]">
                    {alert.foodName} · KES {alert.weeklyCostKes.toLocaleString()}/wk
                    {alert.pctChange >= 10 ? ` (+${alert.pctChange}% spike)` : ""}
                  </div>
                  <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                    {alert.reason} {alert.swapOption ? alert.swapOption.note : ""}
                  </p>
                </div>

                {alert.swapOption && (
                  <button
                    type="button"
                    onClick={() => onSwapWeekFood(alert.foodId, alert.swapOption!.targetFoodId)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] border border-black/[0.12] dark:border-white/[0.14] hover:border-[#10B981] min-h-[40px] whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>
                      Swap to {alert.swapOption.targetFoodName} (-KES{" "}
                      {alert.swapOption.weeklySavingsKes.toLocaleString()}/wk)
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Auto-Generated Weekly Kenyan Shopping List */}
      <section className="rounded-3xl p-5 sm:p-6 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#10B981] shrink-0" />
            <div>
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                Weekly Shopping List ({activeTier.shortLabel})
              </h2>
              <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                {assumptions.hasFridge
                  ? `1x Weekly Bulk Run (Prep: ~${weeklyShoppingList.activePrepHrsPerWeek} hrs/wk) · 400ml tins & bulk cuts`
                  : `3–4x Weekly Fresh Runs (Prep: ~${weeklyShoppingList.activePrepHrsPerWeek} hrs/wk) · Per-trip small buys & 65ml UHT sachets`}
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="font-mono-num text-sm font-bold text-[#10B981]">
              Weekly Total: KES {weeklyShoppingList.weeklyFoodTotalKes.toLocaleString()}
            </div>
            <div className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
              ~KES {Math.round((weeklyShoppingList.weeklyFoodTotalKes / 7) * 30).toLocaleString()}/mo
              {includeSupplementsInBudget && supplementDailyKes > 0
                ? ` (+KES ${(supplementDailyKes * 30).toLocaleString()}/mo medical repletion)`
                : ""}
            </div>
          </div>
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {weeklyShoppingList.items.map((row) => {
            const checked = Boolean(checkedItems[row.food.id]);
            const kgText = formatWeight(row.totalGrams);
            const perTripText = formatWeight(row.perTripGrams);
            return (
              <button
                key={row.food.id}
                type="button"
                onClick={() => toggleChecked(row.food.id)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors min-h-[48px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? "bg-[#10B981] border-[#10B981] text-[#05140D]"
                        : "border-black/20 dark:border-white/25"
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        checked
                          ? "line-through text-[#4E5D52] dark:text-[#A3B1A7]"
                          : "text-[#111612] dark:text-[#F3F6F4]"
                      }`}
                    >
                      {row.food.name}
                    </div>
                    <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                      {row.venue} · {row.storageHint}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-num text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                    {!assumptions.hasFridge && row.tripsPerWeek > 1
                      ? `${perTripText} / trip (${row.tripsPerWeek}x/wk)`
                      : `${kgText} (1x/wk)`}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                    {!assumptions.hasFridge && row.tripsPerWeek > 1 ? `${kgText} wk · ` : ""}
                    KES {row.costKes.toLocaleString()}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Kenyan Market Fridge Sizes (138L Compact to 550L Double-Door) & Visual Map */}
      <FridgeStorageStudio
        weekPlan={weekPlan}
        foods={foods}
        foodsMap={foodsMap}
        hasFridge={assumptions.hasFridge}
        onEnableFridge={() => onUpdateAssumptions((a) => ({ ...a, hasFridge: true }))}
        onAddFoodToWeek={onAddFoodToWeek}
      />
    </div>
  );
}
