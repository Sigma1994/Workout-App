import { useMemo } from "react";
import {
  ArrowRight,
  Clock,
  Refrigerator,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  DayMeals,
  FoodItem,
  HouseholdAssumptions,
  PriceChannel,
  UserProfile,
} from "../types";
import { computeBudgetFromSixMonthIncome } from "../data/tiers";
import { DAYS_OF_WEEK, DayName } from "../data/mealPlans";
import { getEffectiveFoodPricePerKg } from "../engine/recalcEngine";

interface BudgetTierViewProps {
  profile: UserProfile;
  onUpdateAssumptions: (updater: (prev: HouseholdAssumptions) => HouseholdAssumptions) => void;
  sixMonthIncomeKes: number;
  foodBudgetPercent: number;
  incomeInputMode: "monthly" | "six_month";
  onChangeSixMonthIncome: (income: number) => void;
  onChangeFoodBudgetPercent: (pct: number) => void;
  onChangeIncomeInputMode: (mode: "monthly" | "six_month") => void;
  onNextPhase: () => void;
  onOpenPlate: () => void;
  weekPlan: Record<DayName, DayMeals>;
  foods: FoodItem[];
  priceChannel: PriceChannel;
}

export function BudgetTierView({
  profile,
  onUpdateAssumptions,
  sixMonthIncomeKes,
  foodBudgetPercent,
  incomeInputMode,
  onChangeSixMonthIncome,
  onChangeFoodBudgetPercent,
  onChangeIncomeInputMode,
  onNextPhase,
  onOpenPlate,
  weekPlan,
  foods,
  priceChannel,
}: BudgetTierViewProps) {
  const assumptions = profile.assumptions;
  const pct = foodBudgetPercent || 20;
  const monthlyIncome = Math.round(sixMonthIncomeKes / 6);

  const calc = useMemo(
    () => computeBudgetFromSixMonthIncome(sixMonthIncomeKes, pct),
    [sixMonthIncomeKes, pct]
  );

  const foodsMap = useMemo(() => {
    const map: Record<string, FoodItem> = {};
    for (const f of foods) map[f.id] = f;
    return map;
  }, [foods]);

  // Aggregate weekly shopping list from active 7-day meal plan, accounting for fridge assumptions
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

    let withFridgeTotal = 0;
    let withoutFridgeTotal = 0;
    let activeWeeklyTotal = 0;

    for (const row of Object.values(agg)) {
      const effectivePriceKg = getEffectiveFoodPricePerKg(
        row.food,
        priceChannel,
        assumptions.hasFridge
      );
      const fridgePriceKg = getEffectiveFoodPricePerKg(row.food, priceChannel, true);
      const noFridgePriceKg = getEffectiveFoodPricePerKg(row.food, priceChannel, false);

      activeWeeklyTotal += Math.round((row.totalGrams / 1000) * effectivePriceKg);
      withFridgeTotal += Math.round((row.totalGrams / 1000) * fridgePriceKg);
      withoutFridgeTotal += Math.round((row.totalGrams / 1000) * noFridgePriceKg);
    }

    const fridgeSavingsPerWeekKes = Math.max(0, withoutFridgeTotal - withFridgeTotal);
    const pctDifference =
      withFridgeTotal > 0
        ? Math.round(((withoutFridgeTotal - withFridgeTotal) / withFridgeTotal) * 100)
        : 0;

    const soakSavingsHrs = assumptions.soakLegumesOvernight ? 0.4 : 0;
    const withFridgePrepHrs = Number(
      Math.max(1.5, (assumptions.batchPrepSunday ? 2.3 : 3.1) - soakSavingsHrs).toFixed(1)
    );
    const noFridgePrepHrs = Number(Math.max(3.5, 4.9 - soakSavingsHrs).toFixed(1));
    const activePrepHrsPerWeek = assumptions.hasFridge ? withFridgePrepHrs : noFridgePrepHrs;

    return {
      weeklyFoodTotalKes: activeWeeklyTotal,
      withFridgeTotalKes: withFridgeTotal,
      withoutFridgeTotalKes: withoutFridgeTotal,
      fridgeSavingsPerWeekKes,
      pctDifference,
      activePrepHrsPerWeek,
      withFridgePrepHrs,
      noFridgePrepHrs,
      shoppingTripsPerWeek: assumptions.hasFridge ? 1 : 4,
    };
  }, [
    weekPlan,
    foodsMap,
    priceChannel,
    assumptions.hasFridge,
    assumptions.batchPrepSunday,
    assumptions.soakLegumesOvernight,
  ]);

  return (
    <div className="space-y-7 pb-8">
      {/* Phase 1 Header + Income & Food Budget Engine */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
              Step 1 · Income, Budget &amp; Kitchen Setup
            </div>
            <h1 className="text-lg font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
              Income &amp; Food Budget ({pct}% Default)
            </h1>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1 leading-relaxed">
              Sets your monthly food budget between KES 10,000 minimum and KES 50,000 cap.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => onChangeIncomeInputMode("monthly")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  incomeInputMode === "monthly"
                    ? "bg-[#10B981] text-[#05140D]"
                    : "text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => onChangeIncomeInputMode("six_month")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  incomeInputMode === "six_month"
                    ? "bg-[#10B981] text-[#05140D]"
                    : "text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                6-Month
              </button>
            </div>

            <button
              type="button"
              onClick={onNextPhase}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[40px] whitespace-nowrap"
            >
              <span>Next: Set Body Goal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="space-y-4">
            {/* Monthly or 6-Month Income Slider */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="income-input"
                  className="font-semibold text-[#111612] dark:text-[#F3F6F4] flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>
                    {incomeInputMode === "monthly"
                      ? "Monthly Income (KES)"
                      : "6-Month Cumulative Income (KES)"}
                  </span>
                </label>
                <input
                  id="income-input"
                  type="number"
                  min={incomeInputMode === "monthly" ? 25000 : 150000}
                  max={incomeInputMode === "monthly" ? 500000 : 3000000}
                  step={incomeInputMode === "monthly" ? 5000 : 25000}
                  value={incomeInputMode === "monthly" ? monthlyIncome : sixMonthIncomeKes}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    onChangeSixMonthIncome(incomeInputMode === "monthly" ? val * 6 : val);
                  }}
                  className="font-mono-num w-36 text-right px-3 py-1.5 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold text-[#111612] dark:text-[#F3F6F4]"
                />
              </div>

              <input
                type="range"
                min={incomeInputMode === "monthly" ? 50000 : 300000}
                max={incomeInputMode === "monthly" ? 350000 : 2100000}
                step={incomeInputMode === "monthly" ? 5000 : 25000}
                value={
                  incomeInputMode === "monthly"
                    ? Math.min(350000, Math.max(50000, monthlyIncome))
                    : Math.min(2100000, Math.max(300000, sixMonthIncomeKes))
                }
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeSixMonthIncome(incomeInputMode === "monthly" ? val * 6 : val);
                }}
                aria-label="Income slider"
                className="w-full accent-[#10B981] h-2 rounded-lg cursor-pointer"
              />

              <div className="font-mono-num flex items-center justify-between text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                {incomeInputMode === "monthly" ? (
                  <>
                    <span>KES 50k/mo</span>
                    <span>KES 150k/mo</span>
                    <span>KES 250k+/mo (Cap)</span>
                  </>
                ) : (
                  <>
                    <span>KES 300k / 6 mo</span>
                    <span>KES 900k / 6 mo</span>
                    <span>KES 1.5M+ / 6 mo</span>
                  </>
                )}
              </div>
            </div>

            {/* Customizable Food Budget Percentage */}
            <div className="space-y-2 pt-2 border-t border-black/[0.07] dark:border-white/[0.07]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="budget-pct-input"
                  className="font-semibold text-[#111612] dark:text-[#F3F6F4]"
                >
                  Food Budget Allocation (%)
                </label>
                <div className="flex items-center gap-2">
                  {pct !== 20 && (
                    <button
                      type="button"
                      onClick={() => onChangeFoodBudgetPercent(20)}
                      className="text-[11px] font-semibold text-[#10B981] hover:underline"
                    >
                      Reset 20%
                    </button>
                  )}
                  <input
                    id="budget-pct-input"
                    type="number"
                    min={5}
                    max={50}
                    step={1}
                    value={pct}
                    onChange={(e) =>
                      onChangeFoodBudgetPercent(
                        Math.min(50, Math.max(5, Number(e.target.value) || 20))
                      )
                    }
                    className="font-mono-num w-20 text-right px-2.5 py-1 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold text-[#111612] dark:text-[#F3F6F4]"
                  />
                  <span className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7]">%</span>
                </div>
              </div>

              <input
                type="range"
                min={10}
                max={40}
                step={1}
                value={Math.min(40, Math.max(10, pct))}
                onChange={(e) => onChangeFoodBudgetPercent(Number(e.target.value))}
                aria-label="Food budget percentage slider"
                className="w-full accent-[#06B6D4] h-2 rounded-lg cursor-pointer"
              />

              <div className="font-mono-num flex items-center justify-between text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                <span>10% (Lean)</span>
                <span>20% (Recommended Default)</span>
                <span>40% (Priority Health)</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl p-3 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Monthly Cap</div>
                <div className="font-mono-num text-base font-bold text-[#10B981] mt-1">
                  KES {calc.monthlyBudget.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  {Math.round(monthlyIncome * (pct / 100)) >= 50000
                    ? "Capped at KES 50k"
                    : Math.round(monthlyIncome * (pct / 100)) <= 10000
                      ? "KES 10k floor"
                      : `${pct}% of income`}
                </div>
              </div>

              <div className="rounded-2xl p-3 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Daily Cap</div>
                <div className="font-mono-num text-base font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
                  KES {calc.dailyBudget.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Per 3-meal day
                </div>
              </div>

              <div className="rounded-2xl p-3 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Matched Tier</div>
                <div className="font-mono-num text-base font-bold text-[#06B6D4] mt-1">
                  Tier {calc.tierId}
                </div>
                <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 truncate">
                  {calc.tierConfig.carbTargetLabel.split(" ")[0]}
                </div>
              </div>
            </div>

            {/* Subtle 6-Month Income Sustainability Check */}
            <div className="rounded-2xl p-4 bg-[#06B6D4]/10 border border-[#06B6D4]/30 text-xs space-y-1.5 leading-relaxed">
              <div className="font-semibold text-[#0E7490] dark:text-[#06B6D4]">
                6-Month Consistency Check: KES {sixMonthIncomeKes.toLocaleString()} total
              </div>
              <p className="text-[#4E5D52] dark:text-[#CBD5CE]">
                Body change takes 6 steady months. Can you rely on{" "}
                <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  KES {monthlyIncome.toLocaleString()} each month
                </span>{" "}
                for 6 months? If your income goes up and down, enter your safest monthly floor.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Household Cold Storage & Prep Time Assumptions */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Refrigerator className="w-5 h-5 text-[#06B6D4] shrink-0" />
            <div>
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                Fridge vs. No-Fridge Budget &amp; Prep Time
              </h2>
              <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 leading-relaxed">
                Drives bulk vs. daily prices, per-trip market quantities, and weekly cooking hours.
              </p>
            </div>
          </div>

          <div className="font-mono-num text-xs font-semibold text-[#10B981]">
            {assumptions.hasFridge
              ? `Fridge Bulk Mode · Saves KES ${weeklyShoppingList.fridgeSavingsPerWeekKes.toLocaleString()}/wk (~${weeklyShoppingList.pctDifference}%)`
              : `No-Fridge Daily Mode · +KES ${weeklyShoppingList.fridgeSavingsPerWeekKes.toLocaleString()}/wk (+${weeklyShoppingList.pctDifference}%)`}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Fridge vs No Fridge Switch */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-2.5">
            <div className="text-xs font-semibold text-[#111612] dark:text-[#F3F6F4]">
              Cold Storage Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onUpdateAssumptions((a) => ({ ...a, hasFridge: true }))}
                className={`p-3 rounded-xl text-left border transition-colors min-h-[100px] flex flex-col justify-between ${
                  assumptions.hasFridge
                    ? "bg-[#10B981]/15 border-[#10B981]/50"
                    : "bg-white dark:bg-[#0D110E] border-black/[0.08] dark:border-white/[0.08]"
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                    Working Fridge / Freezer
                  </div>
                  <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-1 leading-relaxed">
                    1x/wk bulk market run, 400ml tins &amp; 12–15% lower protein cost.
                  </div>
                </div>
                <div className="font-mono-num text-[11px] font-bold text-[#10B981] pt-2">
                  KES {weeklyShoppingList.withFridgeTotalKes.toLocaleString()}/wk · {weeklyShoppingList.withFridgePrepHrs}h prep
                </div>
              </button>

              <button
                type="button"
                onClick={() => onUpdateAssumptions((a) => ({ ...a, hasFridge: false }))}
                className={`p-3 rounded-xl text-left border transition-colors min-h-[100px] flex flex-col justify-between ${
                  !assumptions.hasFridge
                    ? "bg-[#F59E0B]/15 border-[#F59E0B]/50"
                    : "bg-white dark:bg-[#0D110E] border-black/[0.08] dark:border-white/[0.08]"
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                    No Fridge (Daily Buy)
                  </div>
                  <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-1 leading-relaxed">
                    3–4x/wk small cuts, 65ml UHT sachets &amp; same-day fresh cook.
                  </div>
                </div>
                <div className="font-mono-num text-[11px] font-bold text-[#D97706] dark:text-[#F59E0B] pt-2">
                  KES {weeklyShoppingList.withoutFridgeTotalKes.toLocaleString()}/wk · {weeklyShoppingList.noFridgePrepHrs}h prep
                </div>
              </button>
            </div>
          </div>

          {/* Live Budget, Quantity & Prep-Time Impact + Kitchen Habits */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-3">
            <div className="text-xs font-semibold text-[#111612] dark:text-[#F3F6F4] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#06B6D4]" />
              <span>Live Weekly Impact &amp; Kitchen Habits</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl p-2.5 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[10px] text-[#4E5D52] dark:text-[#A3B1A7]">Monthly Spend</div>
                <div className="font-mono-num text-xs font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                  KES {Math.round((weeklyShoppingList.weeklyFoodTotalKes / 7) * 30).toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl p-2.5 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[10px] text-[#4E5D52] dark:text-[#A3B1A7]">Prep Time</div>
                <div className="font-mono-num text-xs font-bold text-[#0891B2] dark:text-[#06B6D4] mt-0.5">
                  {weeklyShoppingList.activePrepHrsPerWeek} hrs/wk
                </div>
              </div>
              <div className="rounded-xl p-2.5 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.07]">
                <div className="text-[10px] text-[#4E5D52] dark:text-[#A3B1A7]">Market Runs</div>
                <div className="font-mono-num text-xs font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                  {weeklyShoppingList.shoppingTripsPerWeek}x / week
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateAssumptions((a) => ({
                    ...a,
                    soakLegumesOvernight: !a.soakLegumesOvernight,
                  }))
                }
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border min-h-[36px] ${
                  assumptions.soakLegumesOvernight
                    ? "bg-[#10B981]/12 border-[#10B981]/40 text-[#065F46] dark:text-[#10B981]"
                    : "border-black/[0.1] dark:border-white/[0.1] text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                {assumptions.soakLegumesOvernight ? "✓ " : ""}Overnight Legume Soak (-50% boil time)
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateAssumptions((a) => ({
                    ...a,
                    filteredTapWater: !a.filteredTapWater,
                  }))
                }
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border min-h-[36px] ${
                  assumptions.filteredTapWater
                    ? "bg-[#10B981]/12 border-[#10B981]/40 text-[#065F46] dark:text-[#10B981]"
                    : "border-black/[0.1] dark:border-white/[0.1] text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                {assumptions.filteredTapWater ? "✓ " : ""}Boiled/Filtered Tap + Sea Salt
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateAssumptions((a) => ({
                    ...a,
                    batchPrepSunday: !a.batchPrepSunday,
                  }))
                }
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border min-h-[36px] ${
                  assumptions.batchPrepSunday
                    ? "bg-[#10B981]/12 border-[#10B981]/40 text-[#065F46] dark:text-[#10B981]"
                    : "border-black/[0.1] dark:border-white/[0.1] text-[#4E5D52] dark:text-[#A3B1A7]"
                }`}
              >
                {assumptions.batchPrepSunday ? "✓ " : ""}Sunday Batch Prep
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Next Organic Phase Card */}
      <section className="rounded-3xl p-5 sm:p-6 bg-[#10B981]/[0.08] border border-[#10B981]/35 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#065F46] dark:text-[#10B981]">
            Ready for Step 2
          </div>
          <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
            Personalize Calories, Protein &amp; Lab Targets Before Shopping
          </div>
          <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
            Calibrate your body goal and workout schedule next, then customize your 7-day Plate before locking in your shopping list and fridge map.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPlate}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4] border border-black/[0.1] dark:border-white/[0.12] hover:border-[#10B981] min-h-[42px]"
          >
            Jump to Daily Plate
          </button>
          <button
            type="button"
            onClick={onNextPhase}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[42px]"
          >
            <span>Continue to Step 2 · Body Goal</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Core Protocol & Planning Assumptions Reference */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
            How Your Plan Works (Key Assumptions)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              1. Monthly Income, KES 10k Floor &amp; {pct}% Cap
            </div>
            <p>
              Starts at 20% of monthly income for food, from KES 10,000 minimum up to KES 50,000 a month. You can adjust between 5% and 50% any time.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              2. Six-Month Steadiness Check
            </div>
            <p>
              Most people get paid monthly, but fat loss takes 6 steady months. Check that you can
              afford this monthly spend without breaks.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              3. Fridge Impact, Quantities &amp; Prep Time
            </div>
            <p>
              Your food budget covers groceries only. Switching between Fridge and No-Fridge changes weekly spend by 15%–25%, splits meat and greens into per-trip buys, and adjusts prep hours.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              4. Cooked Portions &amp; Healthy Whole Foods
            </div>
            <p>
              All weights match the food as eaten, like cooked ugali or soaked beans. Plans center on clean whole Kenyan foods—and you can add any preferred fish or staple anytime.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              5. Clean Fats &amp; Natural Vitamin C
            </div>
            <p>
              Cook with beef tallow, ghee, butter, coconut oil, or olive oil. Get daily Vitamin C
              from raw guava and fresh lemon.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] space-y-1.5">
            <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              6. Blood Tests Before Pills
            </div>
            <p>
              Run fasting blood tests before buying mineral pills. Borderline scores start with 6
              weeks of whole Kenyan foods first.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
