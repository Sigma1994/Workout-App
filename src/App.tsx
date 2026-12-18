import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Dumbbell,
  FlaskConical,
  Moon,
  ShoppingBag,
  Sun,
  Utensils,
} from "lucide-react";
import {
  BackendRecompCalculation,
  BiometricEntry,
  DayMeals,
  FoodItem,
  KenyanCity,
  LabBiomarkerRecord,
  LabFollowUpAction,
  LabHistoryEntry,
  MealSlot,
  OffProtocolMealProposal,
  PriceChannel,
  PriceSpikeUpdate,
  SmartSwapOption,
  TierId,
  UserProfile,
} from "./types";
import { buildWeekTemplatesForTier, DayName, DAYS_OF_WEEK } from "./data/mealPlans";
import { computeBudgetFromSixMonthIncome, TIER_CONFIGS } from "./data/tiers";
import { BIOAVAILABLE_SUPPLEMENTS, classifyBiomarkerValue } from "./data/labsAndSupplements";
import {
  calculateRecompPlanOnBackend,
  createOffProtocolFoodItem,
  getAllFoods,
  getLastPriceSync,
  loadBiometrics,
  loadLabHistory,
  loadLabRecords,
  loadStoredMeals,
  loadUserProfile,
  saveBiometrics,
  saveCustomFood,
  saveLabHistory,
  saveLabRecords,
  savePriceOverrides,
  saveStoredMeals,
  saveUserProfile,
} from "./services/foodRepository";
import { PlateView } from "./components/PlateView";

// Code-split secondary tabs so the initial Plate bundle stays fast & light
const FoodLabView = lazy(() =>
  import("./components/FoodLabView").then((m) => ({ default: m.FoodLabView }))
);
const BudgetTierView = lazy(() =>
  import("./components/BudgetTierView").then((m) => ({ default: m.BudgetTierView }))
);
const LabsMineralsView = lazy(() =>
  import("./components/LabsMineralsView").then((m) => ({ default: m.LabsMineralsView }))
);
const RecompGymView = lazy(() =>
  import("./components/RecompGymView").then((m) => ({ default: m.RecompGymView }))
);
const ShopPackView = lazy(() =>
  import("./components/ShopPackView").then((m) => ({ default: m.ShopPackView }))
);

type TabId = "budget" | "gym" | "labs" | "plate" | "shop" | "foodlab";

const TABS: Array<{ id: TabId; label: string; shortLabel: string; icon: typeof Utensils }> = [
  { id: "budget", label: "1. Budget", shortLabel: "1. Budget", icon: Calculator },
  { id: "gym", label: "2. Goal & Gym", shortLabel: "2. Goal", icon: Dumbbell },
  { id: "labs", label: "3. Labs", shortLabel: "3. Labs", icon: FlaskConical },
  { id: "plate", label: "4. Daily Plate", shortLabel: "4. Plate", icon: Utensils },
  { id: "shop", label: "5. Shop & Pack", shortLabel: "5. Shop", icon: ShoppingBag },
];

type AllTierWeekPlans = Record<TierId, Record<DayName, DayMeals>>;

function buildInitialPlans(): AllTierWeekPlans {
  return {
    1: buildWeekTemplatesForTier(1),
    2: buildWeekTemplatesForTier(2),
    3: buildWeekTemplatesForTier(3),
    4: buildWeekTemplatesForTier(4),
  };
}

function TabLoadingFallback() {
  return (
    <div className="rounded-3xl p-8 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] animate-pulse space-y-4">
      <div className="h-5 w-48 rounded-lg bg-black/[0.08] dark:bg-white/[0.08]" />
      <div className="h-3 w-72 rounded-lg bg-black/[0.05] dark:bg-white/[0.05]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
        <div className="h-24 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04]" />
        <div className="h-24 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04]" />
        <div className="h-24 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04]" />
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("budget");
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem("kkr_theme_v1");
    return saved ? saved === "dark" : true;
  });

  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const activeTierId = useMemo<TierId>(
    () =>
      computeBudgetFromSixMonthIncome(profile.sixMonthIncomeKes, profile.foodBudgetPercent).tierId,
    [profile.sixMonthIncomeKes, profile.foodBudgetPercent]
  );
  const [selectedDay, setSelectedDay] = useState<DayName>("Monday");

  const [foods, setFoods] = useState<FoodItem[]>(() => getAllFoods());
  const [allPlans, setAllPlans] = useState<AllTierWeekPlans>(() =>
    loadStoredMeals<AllTierWeekPlans>(buildInitialPlans())
  );
  const [labRecords, setLabRecords] = useState<Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>>(
    () => loadLabRecords()
  );
  const [labHistory, setLabHistory] = useState<LabHistoryEntry[]>(() => loadLabHistory());
  const [biometrics, setBiometrics] = useState<BiometricEntry[]>(() => loadBiometrics());
  const [backendCalc, setBackendCalc] = useState<BackendRecompCalculation | null>(null);
  const [backendCalcLoading, setBackendCalcLoading] = useState<boolean>(false);
  const [backendCalcError, setBackendCalcError] = useState<string | null>(null);
  const [lastPriceSyncLabel, setLastPriceSyncLabel] = useState<string>(
    () => getLastPriceSync()?.label ?? "Prices Updated: Dec 2026"
  );

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("kkr_theme_v1", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("kkr_theme_v1", "light");
    }
  }, [isDark]);

  // Debounced persistence writes so slider drags and rapid +10g taps never stall UI frames
  useEffect(() => {
    const t = window.setTimeout(() => saveUserProfile(profile), 250);
    return () => window.clearTimeout(t);
  }, [profile]);

  useEffect(() => {
    const t = window.setTimeout(() => saveStoredMeals(allPlans), 300);
    return () => window.clearTimeout(t);
  }, [allPlans]);

  useEffect(() => {
    const t = window.setTimeout(() => saveLabRecords(labRecords), 250);
    return () => window.clearTimeout(t);
  }, [labRecords]);

  useEffect(() => {
    const t = window.setTimeout(() => saveLabHistory(labHistory), 250);
    return () => window.clearTimeout(t);
  }, [labHistory]);

  useEffect(() => {
    const t = window.setTimeout(() => saveBiometrics(biometrics), 250);
    return () => window.clearTimeout(t);
  }, [biometrics]);

  // Live backend metabolic, body-composition & calorie-cycling calculation sync
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setBackendCalcLoading(true);
      try {
        const res = await calculateRecompPlanOnBackend(
          profile,
          TIER_CONFIGS[activeTierId],
          biometrics
        );
        if (!cancelled) {
          setBackendCalc(res);
          setBackendCalcError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setBackendCalcError(err instanceof Error ? err.message : "Backend calculator unreachable.");
        }
      } finally {
        if (!cancelled) setBackendCalcLoading(false);
      }
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [profile, activeTierId, biometrics]);

  const foodsMap = useMemo(() => {
    const map: Record<string, FoodItem> = {};
    for (const f of foods) map[f.id] = f;
    return map;
  }, [foods]);

  const supplementDailyKes = useMemo(() => {
    return BIOAVAILABLE_SUPPLEMENTS.reduce((sum, supp) => {
      const rec = labRecords[supp.biomarkerId];
      if (rec?.supplementUnlocked && rec.selectedSupplementId === supp.id) {
        return sum + supp.dailyCostKes;
      }
      return sum;
    }, 0);
  }, [labRecords]);

  const currentDayMeals = allPlans[activeTierId][selectedDay];

  const currentDayMicroTotals = useMemo(() => {
    let magnesium_mg = 0;
    let potassium_mg = 0;
    let zinc_mg = 0;
    let iron_mg = 0;
    let calcium_mg = 0;
    let vit_c_mg = 0;

    for (const slot of ["breakfast", "lunch", "dinner"] as MealSlot[]) {
      for (const e of currentDayMeals[slot]) {
        const f = foodsMap[e.foodId];
        if (!f) continue;
        const r = e.grams / 100;
        magnesium_mg += f.magnesium_mg * r;
        potassium_mg += f.potassium_mg * r;
        zinc_mg += f.zinc_mg * r;
        iron_mg += f.iron_mg * r;
        calcium_mg += f.calcium_mg * r;
        vit_c_mg += f.vit_c_mg * r;
      }
    }

    return {
      magnesium_mg: Math.round(magnesium_mg),
      potassium_mg: Math.round(potassium_mg),
      zinc_mg: Number(zinc_mg.toFixed(1)),
      iron_mg: Number(iron_mg.toFixed(1)),
      calcium_mg: Math.round(calcium_mg),
      vit_c_mg: Math.round(vit_c_mg),
    };
  }, [currentDayMeals, foodsMap]);

  const updateCurrentDayMeals = (updater: (prev: DayMeals) => DayMeals) => {
    setAllPlans((prev) => ({
      ...prev,
      [activeTierId]: {
        ...prev[activeTierId],
        [selectedDay]: updater(prev[activeTierId][selectedDay]),
      },
    }));
  };

  const handleUpdateGrams = (slot: MealSlot, instanceId: string, newGrams: number) => {
    updateCurrentDayMeals((day) => ({
      ...day,
      [slot]: day[slot].map((item) =>
        item.instanceId === instanceId ? { ...item, grams: newGrams } : item
      ),
    }));
  };

  const handleDeleteEntry = (slot: MealSlot, instanceId: string) => {
    updateCurrentDayMeals((day) => ({
      ...day,
      [slot]: day[slot].filter((item) => item.instanceId !== instanceId),
    }));
  };

  const handleAddFood = (slot: MealSlot, foodId: string, grams: number) => {
    const newEntry = {
      instanceId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${foodId}`,
      foodId,
      grams,
    };
    updateCurrentDayMeals((day) => ({
      ...day,
      [slot]: [...day[slot], newEntry],
    }));
  };

  const handleApplySwap = (swap: SmartSwapOption) => {
    updateCurrentDayMeals((day) => {
      const next: DayMeals = {
        breakfast: [...day.breakfast],
        lunch: [...day.lunch],
        dinner: [...day.dinner],
      };

      if (swap.replacesInstanceId && swap.replacesSlot) {
        next[swap.replacesSlot] = next[swap.replacesSlot].map((entry) =>
          entry.instanceId === swap.replacesInstanceId
            ? {
                ...entry,
                foodId: swap.targetFoodId,
                grams: swap.targetGrams,
              }
            : entry
        );
      } else if (swap.addToSlot) {
        next[swap.addToSlot] = [
          ...next[swap.addToSlot],
          {
            instanceId: `swap-${Date.now()}-${swap.targetFoodId}`,
            foodId: swap.targetFoodId,
            grams: swap.targetGrams,
          },
        ];
      }
      return next;
    });
  };

  const handleResetDay = () => {
    const freshWeek = buildWeekTemplatesForTier(activeTierId);
    updateCurrentDayMeals(() => freshWeek[selectedDay]);
  };

  const handleSaveNewFood = (food: FoodItem) => {
    saveCustomFood(food);
    setFoods(getAllFoods());
  };

  const handleChangeSixMonthIncome = (income: number) => {
    setProfile((prev) => ({ ...prev, sixMonthIncomeKes: income }));
  };

  const handleChangeFoodBudgetPercent = (pct: number) => {
    setProfile((prev) => ({ ...prev, foodBudgetPercent: pct }));
  };

  const handleTogglePriceChannel = (ch: PriceChannel) => {
    setProfile((prev) => ({ ...prev, priceChannel: ch }));
  };

  const handleUpdateLabRecord = (
    id: LabBiomarkerRecord["id"],
    updater: (prev: LabBiomarkerRecord) => LabBiomarkerRecord
  ) => {
    setLabRecords((prev) => ({
      ...prev,
      [id]: updater(prev[id]),
    }));
  };

  const handleSaveLabPanel = (entry: LabHistoryEntry) => {
    setLabHistory((prev) => {
      const next = [entry, ...prev].sort((a, b) => b.date.localeCompare(a.date));
      return next;
    });

    setProfile((prev) => ({
      ...prev,
      selectedCity: entry.city,
      lastLabDate:
        !prev.lastLabDate || entry.date >= prev.lastLabDate ? entry.date : prev.lastLabDate,
    }));

    setLabRecords((prev) => {
      const next = { ...prev };
      for (const [key, val] of Object.entries(entry.results) as Array<
        [LabBiomarkerRecord["id"], number]
      >) {
        if (typeof val !== "number") continue;
        const sev = classifyBiomarkerValue(key, val);
        const matchingSupp = BIOAVAILABLE_SUPPLEMENTS.find((s) => s.biomarkerId === key);
        const existing = next[key];
        next[key] = {
          ...existing,
          value: val,
          severity: sev,
          foodTrialStartDate:
            sev === "optimal" ? null : existing.foodTrialStartDate ?? entry.date,
          foodTrialResolved: sev === "optimal",
          supplementUnlocked: sev === "confirmed",
          selectedSupplementId:
            sev === "optimal"
              ? null
              : sev === "confirmed" && matchingSupp
                ? existing.selectedSupplementId ?? matchingSupp.id
                : existing.selectedSupplementId,
        };
      }
      return next;
    });
  };

  const handleDeleteLabHistory = (id: string) => {
    setLabHistory((prev) => {
      const next = prev.filter((item) => item.id !== id).sort((a, b) => b.date.localeCompare(a.date));
      if (next[0]) {
        setProfile((p) => ({ ...p, lastLabDate: next[0].date }));
      }
      return next;
    });
  };

  const handleApproveOffProtocolMeal = (
    proposal: OffProtocolMealProposal,
    slot: MealSlot,
    applyRebalance: boolean
  ) => {
    const newFood = createOffProtocolFoodItem(proposal);
    saveCustomFood(newFood);
    setFoods(getAllFoods());

    const mealGrams = Math.max(50, Math.round(proposal.totals.grams || 250));
    updateCurrentDayMeals((day) => {
      const next: DayMeals = {
        breakfast: [...day.breakfast],
        lunch: [...day.lunch],
        dinner: [...day.dinner],
      };

      next[slot] = [
        ...next[slot],
        {
          instanceId: `offplan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          foodId: newFood.id,
          grams: mealGrams,
        },
      ];

      if (applyRebalance) {
        for (const action of proposal.rebalanceActions) {
          if (
            action.type === "trim_dinner" &&
            action.targetInstanceId &&
            typeof action.newGrams === "number"
          ) {
            next.dinner = next.dinner.map((entry) =>
              entry.instanceId === action.targetInstanceId
                ? { ...entry, grams: Math.max(30, action.newGrams!) }
                : entry
            );
          } else if (
            action.type === "add_greens_guava" &&
            action.addFoodId &&
            typeof action.addGrams === "number"
          ) {
            const hasSukuma = next.dinner.some((e) => e.foodId === "sukuma_wiki");
            if (!hasSukuma) {
              next.dinner.push({
                instanceId: `reb-sukuma-${Date.now()}`,
                foodId: "sukuma_wiki",
                grams: 150,
              });
            }
            next.dinner.push({
              instanceId: `reb-guava-${Date.now()}`,
              foodId: action.addFoodId,
              grams: action.addGrams,
            });
          }
        }
      }

      return next;
    });
  };

  const handleApplyPriceUpdates = (updates: PriceSpikeUpdate[], displayLabel: string) => {
    if (updates.length > 0) {
      const overrides: Record<string, { marikiti: number; supermarket: number }> = {};
      for (const u of updates) {
        overrides[u.foodId] = {
          marikiti: u.newMarketKesPerKg,
          supermarket: u.newSupermarketKesPerKg,
        };
      }
      savePriceOverrides(overrides);
      setFoods(getAllFoods());
    }
    setLastPriceSyncLabel(displayLabel);
  };

  const handleSwapWeekFood = (oldFoodId: string, newFoodId: string) => {
    setAllPlans((prev) => {
      const tierWeek = prev[activeTierId];
      const updatedWeek = { ...tierWeek };
      for (const day of DAYS_OF_WEEK) {
        const d = tierWeek[day];
        if (!d) continue;
        updatedWeek[day] = {
          breakfast: d.breakfast.map((e) =>
            e.foodId === oldFoodId ? { ...e, foodId: newFoodId } : e
          ),
          lunch: d.lunch.map((e) =>
            e.foodId === oldFoodId ? { ...e, foodId: newFoodId } : e
          ),
          dinner: d.dinner.map((e) =>
            e.foodId === oldFoodId ? { ...e, foodId: newFoodId } : e
          ),
        };
      }
      return {
        ...prev,
        [activeTierId]: updatedWeek,
      };
    });
  };

  const handleApplyLabPlateBoosts = (action: LabFollowUpAction) => {
    if (action.plateAdditions.length > 0) {
      updateCurrentDayMeals((day) => {
        const next: DayMeals = {
          breakfast: [...day.breakfast],
          lunch: [...day.lunch],
          dinner: [...day.dinner],
        };
        for (const item of action.plateAdditions) {
          next[item.slot] = [
            ...next[item.slot],
            {
              instanceId: `lab-${action.biomarkerId}-${Date.now()}-${item.foodId}`,
              foodId: item.foodId,
              grams: item.grams,
            },
          ];
        }
        return next;
      });
    }

    handleUpdateLabRecord(action.biomarkerId, (prev) => ({
      ...prev,
      foodTrialStartDate: prev.foodTrialStartDate ?? new Date().toISOString().slice(0, 10),
    }));
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] dark:bg-[#0D110E] text-[#111612] dark:text-[#F3F6F4]">
      {/* Compact Top App Bar (<= 56px mobile sticky height, zero heavy GPU blur) */}
      <header className="sticky top-0 z-40 h-14 bg-[#F6F7F5]/98 dark:bg-[#0D110E]/98 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("plate")}
            className="text-base sm:text-lg font-bold tracking-tight text-[#111612] dark:text-[#F3F6F4] whitespace-nowrap shrink-0"
          >
            Keto-Kenya Recomp
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? "text-[#10B981] border-[#10B981]"
                      : "text-[#4E5D52] dark:text-[#A3B1A7] border-transparent hover:text-[#111612] dark:hover:text-[#F3F6F4]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveTab("foodlab")}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 text-xs ${
                activeTab === "foodlab"
                  ? "text-[#06B6D4] border-[#06B6D4]"
                  : "text-[#4E5D52] dark:text-[#A3B1A7] border-transparent hover:text-[#111612] dark:hover:text-[#F3F6F4]"
              }`}
            >
              Dictionary
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? "Switch to Alabaster Market light mode" : "Switch to Obsidian Kitchen dark mode"}
            className="min-w-[44px] min-h-[40px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#111612] dark:text-[#F3F6F4] shrink-0 whitespace-nowrap"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-24 md:pb-10">
          {activeTab === "plate" && (
          <PlateView
            activeTierId={activeTierId}
            onOpenBudget={() => setActiveTab("budget")}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            dayMeals={currentDayMeals}
            foods={foods}
            priceChannel={profile.priceChannel}
            onTogglePriceChannel={handleTogglePriceChannel}
            isHeavyLiftDay={profile.isHeavyLiftDay}
            onToggleHeavyLiftDay={() =>
              setProfile((p) => ({ ...p, isHeavyLiftDay: !p.isHeavyLiftDay }))
            }
            supplementDailyKes={supplementDailyKes}
            includeSupplementsInBudget={profile.includeSupplementsInBudget}
            onUpdateGrams={handleUpdateGrams}
            onDeleteEntry={handleDeleteEntry}
            onAddFood={handleAddFood}
            onApplySwap={handleApplySwap}
            onApproveOffProtocolMeal={handleApproveOffProtocolMeal}
            onResetDay={handleResetDay}
            profile={profile}
            backendCalc={backendCalc}
            onOpenProfileEditor={() => setActiveTab("gym")}
            onOpenFoodDictionary={() => setActiveTab("foodlab")}
            onNextPhase={() => setActiveTab("shop")}
          />
        )}

        <Suspense fallback={<TabLoadingFallback />}>
          {activeTab === "foodlab" && (
            <FoodLabView
              foods={foods}
              priceChannel={profile.priceChannel}
              lastPriceSyncLabel={lastPriceSyncLabel}
              onSaveNewFood={handleSaveNewFood}
              onAddToPlate={(slot, foodId, grams) => {
                handleAddFood(slot, foodId, grams);
              }}
              onApplyPriceUpdates={handleApplyPriceUpdates}
              onBackToPlate={() => setActiveTab("plate")}
            />
          )}

          {activeTab === "budget" && (
            <BudgetTierView
              profile={profile}
              onUpdateAssumptions={(updater) =>
                setProfile((prev) => ({
                  ...prev,
                  assumptions: updater(prev.assumptions),
                }))
              }
              sixMonthIncomeKes={profile.sixMonthIncomeKes}
              foodBudgetPercent={profile.foodBudgetPercent}
              incomeInputMode={profile.incomeInputMode}
              onChangeSixMonthIncome={handleChangeSixMonthIncome}
              onChangeFoodBudgetPercent={handleChangeFoodBudgetPercent}
              onChangeIncomeInputMode={(mode) =>
                setProfile((prev) => ({ ...prev, incomeInputMode: mode }))
              }
              onNextPhase={() => setActiveTab("gym")}
              onOpenPlate={() => setActiveTab("plate")}
              weekPlan={allPlans[activeTierId]}
              foods={foods}
              priceChannel={profile.priceChannel}
            />
          )}

          {activeTab === "labs" && (
            <LabsMineralsView
              profile={profile}
              onUpdateCity={(city: KenyanCity) =>
                setProfile((prev) => ({ ...prev, selectedCity: city }))
              }
              labRecords={labRecords}
              labHistory={labHistory}
              onSaveLabPanel={handleSaveLabPanel}
              onDeleteLabHistory={handleDeleteLabHistory}
              onUpdateLabRecord={handleUpdateLabRecord}
              lastLabDate={profile.lastLabDate}
              includeSupplementsInBudget={profile.includeSupplementsInBudget}
              onToggleIncludeSupplementsInBudget={() =>
                setProfile((prev) => ({
                  ...prev,
                  includeSupplementsInBudget: !prev.includeSupplementsInBudget,
                }))
              }
              foods={foods}
              currentDayMeals={currentDayMeals}
              priceChannel={profile.priceChannel}
              hasFridge={profile.assumptions.hasFridge}
              dayTotals={currentDayMicroTotals}
              onApplyLabPlateBoosts={handleApplyLabPlateBoosts}
              onNextPhase={() => setActiveTab("plate")}
            />
          )}

          {activeTab === "gym" && (
            <RecompGymView
              profile={profile}
              activeTierId={activeTierId}
              biometrics={biometrics}
              backendCalc={backendCalc}
              backendCalcLoading={backendCalcLoading}
              backendCalcError={backendCalcError}
              onUpdateProfile={(updater) => setProfile(updater)}
              onAddBiometric={(entry) => setBiometrics((prev) => [...prev, entry])}
              onUpdateProtocolWeek={(wk) =>
                setProfile((prev) => ({ ...prev, protocolWeek: wk }))
              }
              onNextPhase={() => setActiveTab("labs")}
            />
          )}

          {activeTab === "shop" && (
            <ShopPackView
              profile={profile}
              activeTierId={activeTierId}
              weekPlan={allPlans[activeTierId]}
              foods={foods}
              priceChannel={profile.priceChannel}
              supplementDailyKes={supplementDailyKes}
              includeSupplementsInBudget={profile.includeSupplementsInBudget}
              lastPriceSyncLabel={lastPriceSyncLabel}
              onApplyPriceUpdates={handleApplyPriceUpdates}
              onSwapWeekFood={handleSwapWeekFood}
              onAddFoodToWeek={(foodId, grams) => handleAddFood("lunch", foodId, grams)}
              onUpdateAssumptions={(updater) =>
                setProfile((prev) => ({
                  ...prev,
                  assumptions: updater(prev.assumptions),
                }))
              }
              onBackToPlate={() => setActiveTab("plate")}
              onEditBudget={() => setActiveTab("budget")}
            />
          )}
        </Suspense>
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (Hidden on md: desktop) */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#F6F7F5]/98 dark:bg-[#0D110E]/98 border-t border-black/[0.08] dark:border-white/[0.08] grid grid-cols-5 items-center"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? "text-[#10B981]"
                  : "text-[#4E5D52] dark:text-[#A3B1A7]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {t.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
