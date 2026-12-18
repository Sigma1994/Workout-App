import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  FlaskConical,
  History,
  Info,
  Lock,
  MapPin,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  DayMeals,
  FoodItem,
  KenyanCity,
  LabBiomarkerRecord,
  LabFollowUpAction,
  LabHistoryEntry,
  PriceChannel,
  UserProfile,
} from "../types";
import {
  BIOAVAILABLE_SUPPLEMENTS,
  CITY_LAB_DIRECTORIES,
  classifyBiomarkerValue,
  DIAGNOSTIC_TESTS,
} from "../data/labsAndSupplements";
import {
  buildLabToPlatePlan,
  estimateDeficiencyRisksFromResearch,
} from "../engine/agentEngine";
import { LogLabResultsSheet } from "./LogLabResultsSheet";

interface LabsMineralsViewProps {
  profile: UserProfile;
  onUpdateCity: (city: KenyanCity) => void;
  labRecords: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>;
  labHistory: LabHistoryEntry[];
  onSaveLabPanel: (entry: LabHistoryEntry) => void;
  onDeleteLabHistory: (id: string) => void;
  onUpdateLabRecord: (
    id: LabBiomarkerRecord["id"],
    updater: (prev: LabBiomarkerRecord) => LabBiomarkerRecord
  ) => void;
  lastLabDate: string | null;
  includeSupplementsInBudget: boolean;
  onToggleIncludeSupplementsInBudget: () => void;
  foods: FoodItem[];
  currentDayMeals: DayMeals;
  priceChannel: PriceChannel;
  hasFridge: boolean;
  dayTotals: {
    magnesium_mg: number;
    potassium_mg: number;
    zinc_mg: number;
    iron_mg: number;
    calcium_mg: number;
    vit_c_mg: number;
  };
  onApplyLabPlateBoosts: (action: LabFollowUpAction) => void;
  onNextPhase?: () => void;
}

type LabsSubTab = "agent" | "directory" | "history";

function parseIsoDateUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function addDaysIso(isoDate: string, days: number): string {
  const dt = parseIsoDateUtc(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function formatReadableDate(isoDate: string): string {
  const dt = parseIsoDateUtc(isoDate);
  return dt.toLocaleDateString("en-KE", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const a = parseIsoDateUtc(fromIso).getTime();
  const b = parseIsoDateUtc(toIso).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function LabsMineralsView({
  profile,
  onUpdateCity,
  labRecords,
  labHistory,
  onSaveLabPanel,
  onDeleteLabHistory,
  onUpdateLabRecord,
  lastLabDate,
  includeSupplementsInBudget,
  onToggleIncludeSupplementsInBudget,
  foods,
  currentDayMeals,
  priceChannel,
  hasFridge,
  dayTotals,
  onApplyLabPlateBoosts,
  onNextPhase,
}: LabsMineralsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<LabsSubTab>("agent");
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);

  const selectedCity: KenyanCity = profile.selectedCity ?? "nairobi";
  const cityDirectory = CITY_LAB_DIRECTORIES[selectedCity];

  const foodsMap = useMemo(() => {
    const map: Record<string, FoodItem> = {};
    for (const f of foods) map[f.id] = f;
    return map;
  }, [foods]);

  const testsById = useMemo(() => {
    const map: Record<string, (typeof DIAGNOSTIC_TESTS)[number]> = {};
    for (const t of DIAGNOSTIC_TESTS) map[t.id] = t;
    return map;
  }, []);

  const followUpActions = useMemo(
    () => buildLabToPlatePlan(labRecords, currentDayMeals, foodsMap, priceChannel, hasFridge),
    [labRecords, currentDayMeals, foodsMap, priceChannel, hasFridge]
  );

  const researchRisks = useMemo(
    () => estimateDeficiencyRisksFromResearch(profile, labRecords, dayTotals),
    [profile, labRecords, dayTotals]
  );

  const todayIso = new Date().toISOString().slice(0, 10);

  // Transparent 365-day cadence calculation
  const auditSchedule = useMemo(() => {
    if (!lastLabDate) return null;
    const dueIso = addDaysIso(lastLabDate, 365);
    const elapsedDays = Math.max(0, diffDaysUtc(lastLabDate, todayIso));
    const remainingDays = diffDaysUtc(todayIso, dueIso);
    return {
      lastReadable: formatReadableDate(lastLabDate),
      dueReadable: formatReadableDate(dueIso),
      elapsedDays,
      remainingDays,
    };
  }, [lastLabDate, todayIso]);

  // Earliest active 42-day food-trial follow-up date
  const nextFollowUpTrial = useMemo(() => {
    const activeTrials = DIAGNOSTIC_TESTS.map((t) => {
      const r = labRecords[t.id];
      if (!r?.foodTrialStartDate || (r.severity !== "mild" && r.severity !== "confirmed")) {
        return null;
      }
      const dueIso = addDaysIso(r.foodTrialStartDate, 42);
      const elapsed = Math.max(0, diffDaysUtc(r.foodTrialStartDate, todayIso));
      const remaining = diffDaysUtc(todayIso, dueIso);
      return {
        testName: t.kenyanLabTestName,
        startReadable: formatReadableDate(r.foodTrialStartDate),
        dueReadable: formatReadableDate(dueIso),
        elapsed,
        remaining,
      };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (activeTrials.length === 0) return null;
    return activeTrials.sort((a, b) => a.remaining - b.remaining)[0];
  }, [labRecords, todayIso]);

  const activeSupplements = useMemo(() => {
    return BIOAVAILABLE_SUPPLEMENTS.filter((supp) => {
      const rec = labRecords[supp.biomarkerId];
      return rec?.supplementUnlocked && rec.selectedSupplementId === supp.id;
    });
  }, [labRecords]);

  const totalDailySuppKes = activeSupplements.reduce((s, x) => s + x.dailyCostKes, 0);
  const totalMonthlySuppKes = activeSupplements.reduce((s, x) => s + x.monthlyCostKes, 0);

  const sortedHistory = useMemo(
    () => [...labHistory].sort((a, b) => b.date.localeCompare(a.date)),
    [labHistory]
  );

  const bundleEstimate = useMemo(() => {
    const minSum = DIAGNOSTIC_TESTS.reduce((s, t) => s + t.minCostKes, 0);
    const maxSum = DIAGNOSTIC_TESTS.reduce((s, t) => s + t.maxCostKes, 0);
    // Labs in Kenya typically discount full wellness bundles ~20% vs individual ordering
    return {
      individualRange: `KES ${minSum.toLocaleString()} – ${maxSum.toLocaleString()}`,
      bundleEstimate: `KES ${Math.round(minSum * 0.78).toLocaleString()} – ${Math.round(maxSum * 0.82).toLocaleString()}`,
    };
  }, []);

  return (
    <div className="space-y-6 pb-8">
      {/* Top Hero Card: Transparent Schedule, City Switcher & Primary Logger CTA */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
              Step 3 · Blood Labs &amp; Minerals
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#111612] dark:text-[#F3F6F4]">
              Blood Labs, Kenyan Food First &amp; Targeted Pills
            </h1>
            <p className="text-xs sm:text-sm text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
              Verified 2025/2026 Kenyan test pricing across 5 cities. Log your lab slip once and get clear diet vs. supplement decisions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-xs font-semibold min-h-[44px]">
              <MapPin className="w-3.5 h-3.5 text-[#10B981]" />
              <select
                aria-label="Select Kenyan city for lab directory"
                value={selectedCity}
                onChange={(e) => onUpdateCity(e.target.value as KenyanCity)}
                className="bg-transparent text-[#111612] dark:text-[#F3F6F4] focus:outline-none font-semibold"
              >
                {(Object.keys(CITY_LAB_DIRECTORIES) as KenyanCity[]).map((c) => (
                  <option key={c} value={c} className="bg-white dark:bg-[#161D18]">
                    {CITY_LAB_DIRECTORIES[c].label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setLoggerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log Lab Results</span>
            </button>
          </div>
        </div>

        {/* 3 Transparent Summary Cards (No Mystery Numbers) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Card 1: Transparent Next-Test Math */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Calendar className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Next Test Schedule</span>
              </span>
              <span className="font-mono-num text-[11px]">365-Day Rule</span>
            </div>

            {auditSchedule ? (
              <>
                <div
                  className={`font-mono-num text-base font-bold ${
                    auditSchedule.remainingDays <= 0 ? "text-[#F59E0B]" : "text-[#10B981]"
                  }`}
                >
                  {auditSchedule.remainingDays <= 0
                    ? `Annual Panel Due (${Math.abs(auditSchedule.remainingDays)}d overdue)`
                    : `${auditSchedule.remainingDays} days left · Due ${auditSchedule.dueReadable}`}
                </div>
                <p className="text-[11px] text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                  Calculated from last panel ({auditSchedule.lastReadable}) + 365 days ({auditSchedule.elapsedDays}d elapsed).
                </p>
              </>
            ) : (
              <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                Tap &ldquo;Log Lab Results&rdquo; to start your countdown.
              </div>
            )}

            {nextFollowUpTrial && (
              <div className="pt-1.5 mt-1.5 border-t border-black/[0.07] dark:border-white/[0.07] text-[11px] font-medium text-[#B45309] dark:text-[#F59E0B]">
                42-Day Food Re-Test ({nextFollowUpTrial.testName.split(" (")[0]}):{" "}
                {nextFollowUpTrial.remaining <= 0
                  ? `Due now (Day ${nextFollowUpTrial.elapsed})`
                  : `${nextFollowUpTrial.remaining}d left (${nextFollowUpTrial.dueReadable})`}
              </div>
            )}
          </div>

          {/* Card 2: City Pricing Reality */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Building2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>{cityDirectory.label} Panel Estimate</span>
              </span>
            </div>
            <div className="font-mono-num text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
              {bundleEstimate.bundleEstimate}
            </div>
            <p className="text-[11px] text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
              Bundled wellness rate (~20% off individual tests totaling {bundleEstimate.individualRange}).
            </p>
          </div>

          {/* Card 3: Active Repletion Ledger */}
          <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] flex flex-col justify-between space-y-2">
            <div>
              <div className="text-xs font-semibold text-[#4E5D52] dark:text-[#A3B1A7]">
                Active Synthetic Supplements
              </div>
              <div className="font-mono-num text-base font-bold text-[#06B6D4] mt-1">
                KES {totalDailySuppKes}/day · KES {totalMonthlySuppKes.toLocaleString()}/mo
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleIncludeSupplementsInBudget}
              className="text-left text-[11px] font-semibold text-[#10B981] hover:underline"
            >
              {includeSupplementsInBudget
                ? "Included in Daily Budget Cap (Tap to separate)"
                : "Tracked separately from Food Budget (Tap to include)"}
            </button>
          </div>
        </div>

        {/* Clean 3-Sub-Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.07] dark:border-white/[0.08] overflow-x-auto">
          {[
            {
              id: "agent" as const,
              label: `Agent Plan (${followUpActions.length} Flagged)`,
              icon: Sparkles,
            },
            {
              id: "directory" as const,
              label: `${cityDirectory.label} Labs & 9 Tests`,
              icon: MapPin,
            },
            {
              id: "history" as const,
              label: `Previous Tests (${sortedHistory.length})`,
              icon: History,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] transition-colors ${
                  active
                    ? "bg-[#10B981] text-[#05140D]"
                    : "text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {appliedBanner && (
        <div className="rounded-2xl p-4 bg-[#10B981]/10 border border-[#10B981]/35 text-xs font-semibold text-[#065F46] dark:text-[#10B981] flex items-center justify-between gap-2">
          <span>{appliedBanner}</span>
          <button
            type="button"
            onClick={() => setAppliedBanner(null)}
            className="text-[11px] underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: Agent Plan — Dietary Priority vs. Synthetic Supplementation + Research Risk Radar */}
      {activeSubTab === "agent" && (
        <div className="space-y-6">
          {/* Section A: Flagged Biomarkers -> Diet Priority vs Synthetic Pill */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="flex items-start gap-3">
              <FlaskConical className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Lab-to-Plate &amp; Supplement Coach
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 leading-relaxed">
                  Whole Kenyan foods always come first. Synthetic pills are recommended only when food cannot fill the gap or a 6-week re-test stays low.
                </p>
              </div>
            </div>

            {followUpActions.length === 0 ? (
              <div className="rounded-2xl p-4 bg-[#10B981]/10 border border-[#10B981]/25 text-xs text-[#065F46] dark:text-[#10B981] leading-relaxed">
                All tested markers look optimal right now. Keep eating your daily Kenyan greens, eggs, meat, and vitamin C fruits—no pills needed.
              </div>
            ) : (
              <div className="space-y-4">
                {followUpActions.map((act) => {
                  const test = testsById[act.biomarkerId];
                  const rec = labRecords[act.biomarkerId];
                  const matchingSupp = BIOAVAILABLE_SUPPLEMENTS.find(
                    (s) => s.biomarkerId === act.biomarkerId
                  );

                  return (
                    <div
                      key={act.biomarkerId}
                      className="rounded-2xl p-4 sm:p-5 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.08] dark:border-white/[0.08] space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                              {act.biomarkerName}
                            </h3>
                            <span
                              className={`text-[11px] font-bold ${
                                act.severity === "confirmed"
                                  ? "text-[#EF4444]"
                                  : "text-[#F59E0B]"
                              }`}
                            >
                              {rec?.value !== null && rec?.value !== undefined
                                ? `${rec.value} ${test?.unit ?? ""} (${
                                    act.severity === "confirmed" ? "Low" : "Borderline"
                                  })`
                                : act.severity === "confirmed"
                                  ? "Low"
                                  : "Borderline"}
                            </span>
                          </div>
                          <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] mt-1 leading-relaxed">
                            {act.retestPrompt}
                          </p>
                        </div>
                      </div>

                      {/* Side-by-Side: Dietary Priority vs Synthetic Option */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {/* Column 1: Dietary Priority */}
                        <div className="rounded-2xl p-4 bg-[#10B981]/[0.07] border border-[#10B981]/30 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#065F46] dark:text-[#10B981]">
                              <Utensils className="w-3.5 h-3.5" />
                              <span>1. Dietary Priority (Try First)</span>
                            </span>
                            {act.plateAdditions.length > 0 && (
                              <span className="font-mono-num text-[11px] font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                +KES {act.totalDailyDeltaKes}/day
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                            {test?.foodFirstProtocol}
                          </p>

                          {act.plateAdditions.length > 0 ? (
                            <div className="space-y-2.5">
                              <div className="space-y-1.5">
                                {act.plateAdditions.map((p, idx) => (
                                  <div
                                    key={idx}
                                    className="text-xs px-3 py-2 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-2"
                                  >
                                    <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                      +{p.grams}g {p.foodName}
                                    </span>
                                    <span className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] text-right">
                                      {p.nutrientNote}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  onApplyLabPlateBoosts(act);
                                  setAppliedBanner(
                                    `Added ${act.plateAdditions.map((x) => `${x.grams}g ${x.foodName}`).join(" & ")} to today's plate.`
                                  );
                                }}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[42px]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Foods to Today&apos;s Plate</span>
                              </button>
                            </div>
                          ) : (
                            <div className="text-xs font-semibold text-[#065F46] dark:text-[#10B981]">
                              ✓ Today&apos;s plate already covers these target foods.
                            </div>
                          )}
                        </div>

                        {/* Column 2: Targeted Synthetic Option */}
                        <div className="rounded-2xl p-4 bg-[#06B6D4]/[0.06] border border-[#06B6D4]/30 space-y-3 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E7490] dark:text-[#06B6D4]">
                                <Pill className="w-3.5 h-3.5" />
                                <span>
                                  2. Synthetic Option{" "}
                                  {matchingSupp?.isSyntheticEssentialWhenLow
                                    ? "(Recommended if Low)"
                                    : matchingSupp
                                      ? "(Backup After 42d)"
                                      : "(Not Needed)"}
                                </span>
                              </span>
                              {matchingSupp && (
                                <span className="font-mono-num text-[11px] font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                  ~KES {matchingSupp.monthlyCostKes}/mo
                                </span>
                              )}
                            </div>

                            {matchingSupp ? (
                              <>
                                <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                                  {matchingSupp.name}
                                </div>
                                <div className="text-[11px] text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                    Kenya Pharmacy:{" "}
                                  </span>
                                  {matchingSupp.brandExample} · {matchingSupp.packSizeAndCostKes}
                                </div>
                                <div className="text-[11px] text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                                    Rule:{" "}
                                  </span>
                                  {matchingSupp.dosageProtocol} ({matchingSupp.durationWeeks})
                                </div>
                              </>
                            ) : (
                              <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                                {test?.dietaryVsSyntheticNote}
                              </p>
                            )}
                          </div>

                          {matchingSupp && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateLabRecord(act.biomarkerId, (prev) => ({
                                  ...prev,
                                  supplementUnlocked: true,
                                  selectedSupplementId:
                                    prev.selectedSupplementId === matchingSupp.id
                                      ? null
                                      : matchingSupp.id,
                                }))
                              }
                              className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[42px] transition-colors ${
                                rec?.selectedSupplementId === matchingSupp.id
                                  ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E]"
                                  : "bg-white dark:bg-[#0D110E] border border-[#06B6D4]/40 text-[#0E7490] dark:text-[#06B6D4]"
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {rec?.selectedSupplementId === matchingSupp.id
                                  ? "Active in Monthly Budget (Tap to Remove)"
                                  : "Activate Supplement in Budget"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section B: Kenya Research-Backed Deficiency Radar (Even for Untested Markers) */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                Kenya Research Deficiency Radar
              </h2>
              <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
                Combines 2023–2025 Kenyan Ministry of Health &amp; urban adult studies with what is on your plate today—especially useful for markers not yet tested or unavailable locally (like intracellular Magnesium).
              </p>
            </div>

            {researchRisks.length === 0 ? (
              <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] text-xs text-[#4E5D52] dark:text-[#CBD5CE]">
                No elevated nutritional gaps detected against Kenyan research baselines and your current plate.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {researchRisks.map((risk) => (
                  <div
                    key={risk.biomarkerId}
                    className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                        {risk.testName}
                      </span>
                      <span
                        className={`font-mono-num text-[11px] font-bold shrink-0 ${
                          risk.riskLevel === "high"
                            ? "text-[#EF4444]"
                            : risk.riskLevel === "moderate"
                              ? "text-[#F59E0B]"
                              : "text-[#10B981]"
                        }`}
                      >
                        {risk.riskLevel === "high"
                          ? "High Risk"
                          : risk.riskLevel === "moderate"
                            ? "Moderate Risk"
                            : "Low Risk"}
                      </span>
                    </div>

                    <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                      {risk.basis}
                    </p>

                    <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] text-[11px] text-[#111612] dark:text-[#E2EAE4] leading-relaxed">
                      <span className="font-semibold text-[#10B981]">
                        {risk.strategyType === "synthetic_recommended"
                          ? "Synthetic + Sun/Food: "
                          : risk.strategyType === "diet_plus_synthetic"
                            ? "Food + Backup Pill: "
                            : "Food-Only Fix: "}
                      </span>
                      {risk.actionSummary}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: City-Specific Labs & All 9 Verified Kenyan Tests */}
      {activeSubTab === "directory" && (
        <div className="space-y-6">
          {/* City Lab Branches + Truthful Limitations */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Verified Labs in {cityDirectory.label}
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1 leading-relaxed">
                  {cityDirectory.summary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {cityDirectory.providers.map((p) => (
                <div
                  key={p.name}
                  className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {p.name}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-[#10B981] shrink-0">
                      {p.pricingTier}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[#0891B2] dark:text-[#06B6D4]">
                    {p.address}
                  </div>
                  <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                    {p.bestFor}
                  </p>
                  <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] pt-0.5">
                    {p.phoneOrNote}
                  </div>
                </div>
              ))}
            </div>

            {/* Truthful Kenya Availability Notice */}
            <div className="rounded-2xl p-4 bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-start gap-2.5 text-xs leading-relaxed">
              <Info className="w-4 h-4 text-[#B45309] dark:text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="text-[#4E5D52] dark:text-[#CBD5CE]">
                <span className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Honest Kenyan Lab Note:{" "}
                </span>
                RBC (intracellular) Magnesium is <strong>not</strong> routinely performed in Kenya—local labs run Serum Magnesium (which detects severe drops but misses mild cell stores). Outside Nairobi, metal-free Serum Zinc and Fasting Insulin are drawn locally and couriered to Nairobi reference labs (2–4 days).
              </div>
            </div>
          </section>

          {/* Clean 9-Test Pricing & Direct Editor */}
          <section className="space-y-3">
            {DIAGNOSTIC_TESTS.map((test) => {
              const rec = labRecords[test.id];
              const isOpen = expandedTestId === test.id;
              const turnaround =
                selectedCity === "nairobi" ? test.turnaroundNairobi : test.turnaroundOtherCities;

              return (
                <div
                  key={test.id}
                  className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#4E5D52] dark:text-[#A3B1A7]">
                        <span>{test.biomarkerGroup}</span>
                        <span>·</span>
                        <span>{turnaround}</span>
                        {selectedCity !== "nairobi" && test.outsourceOutsideNairobi && (
                          <span className="text-[#B45309] dark:text-[#F59E0B]">
                            · Nairobi Hub Courier
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                        {test.kenyanLabTestName}
                      </h3>
                      <div className="font-mono-num text-xs font-semibold text-[#10B981]">
                        {test.costRangeKes} · Optimal: {test.optimalRangeLabel}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          placeholder={String(test.defaultSampleValue)}
                          value={rec.value ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const num = raw === "" ? null : Number(raw);
                            const nextSev = classifyBiomarkerValue(test.id, num);
                            onUpdateLabRecord(test.id, (prev) => ({
                              ...prev,
                              value: num,
                              severity: nextSev,
                              supplementUnlocked: nextSev === "confirmed",
                            }));
                          }}
                          aria-label={`${test.kenyanLabTestName} value`}
                          className="font-mono-num w-20 px-2.5 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.12] dark:border-white/[0.12] text-sm font-bold text-[#111612] dark:text-[#F3F6F4]"
                        />
                        <span className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                          {test.unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedTestId(isOpen ? null : test.id)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.06] text-[#111612] dark:text-[#F3F6F4] min-h-[38px]"
                      >
                        {isOpen ? "Hide Guide" : "Prep & Diet"}
                      </button>
                    </div>
                  </div>

                  {/* Quick status line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    {rec.severity === "optimal" && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#10B981]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Optimal — Supplements Locked (KES 0/mo)</span>
                      </span>
                    )}
                    {rec.severity === "mild" && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] dark:text-[#F59E0B]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Borderline — Dietary Priority Active</span>
                      </span>
                    )}
                    {rec.severity === "confirmed" && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#EF4444]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Confirmed Low — Diet + Targeted Pill Eligible</span>
                      </span>
                    )}
                    {rec.severity === "untested" && (
                      <span className="inline-flex items-center gap-1.5 text-[#4E5D52] dark:text-[#A3B1A7]">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Untested — Enter value or tap Log Lab Results</span>
                      </span>
                    )}

                    <span className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                      {test.foodFirstDailyKesDelta}
                    </span>
                  </div>

                  {isOpen && (
                    <div className="rounded-2xl p-4 bg-black/[0.025] dark:bg-white/[0.03] text-xs text-[#4E5D52] dark:text-[#CBD5CE] space-y-2 leading-relaxed">
                      <div>
                        <strong className="text-[#111612] dark:text-[#F3F6F4]">Prep Rule: </strong>
                        {test.prepRules}
                      </div>
                      <div>
                        <strong className="text-[#111612] dark:text-[#F3F6F4]">Kenyan Lab Reality: </strong>
                        {test.kenyanLabReality}
                      </div>
                      <div>
                        <strong className="text-[#111612] dark:text-[#F3F6F4]">Kenya Research Note: </strong>
                        {test.kenyaResearchPrevalence}
                      </div>
                      <div>
                        <strong className="text-[#111612] dark:text-[#F3F6F4]">Diet vs Pill: </strong>
                        {test.dietaryVsSyntheticNote}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* TAB 3: Previous Tests & Historical Deltas */}
      {activeSubTab === "history" && (
        <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                Previous Blood Panels &amp; Dates
              </h2>
              <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                Track trends across draws so you can drop supplements once levels hold optimal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLoggerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Panel</span>
            </button>
          </div>

          {sortedHistory.length === 0 ? (
            <div className="rounded-2xl p-6 bg-black/[0.025] dark:bg-white/[0.03] text-center text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
              No saved test panels yet. Tap &ldquo;Add Panel&rdquo; to log your latest lab slip.
            </div>
          ) : (
            <div className="space-y-4">
              {sortedHistory.map((entry, idx) => {
                const prevEntry = sortedHistory[idx + 1];
                const resultKeys = Object.keys(entry.results) as LabBiomarkerRecord["id"][];
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl p-4 sm:p-5 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                            {formatReadableDate(entry.date)}
                          </span>
                          <span className="text-xs font-semibold text-[#10B981]">
                            · {CITY_LAB_DIRECTORIES[entry.city]?.label ?? entry.city}
                          </span>
                        </div>
                        <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                          {entry.labName}
                        </div>
                      </div>

                      {sortedHistory.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteLabHistory(entry.id)}
                          aria-label={`Delete test panel from ${entry.date}`}
                          className="p-2 rounded-xl text-[#4E5D52] hover:text-[#EF4444] hover:bg-[#EF4444]/10 min-w-[36px] min-h-[36px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {entry.notes && (
                      <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] italic">
                        {entry.notes}
                      </p>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      {resultKeys.map((key) => {
                        const val = entry.results[key];
                        const t = testsById[key];
                        if (val === undefined || !t) return null;
                        const sev = classifyBiomarkerValue(key, val);
                        const prevVal = prevEntry?.results[key];
                        const delta =
                          typeof prevVal === "number"
                            ? Number((val - prevVal).toFixed(2))
                            : null;

                        return (
                          <div
                            key={key}
                            className="rounded-xl p-2.5 bg-white dark:bg-[#0D110E] border border-black/[0.07] dark:border-white/[0.07]"
                          >
                            <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] truncate">
                              {t.kenyanLabTestName.split(" (")[0]}
                            </div>
                            <div
                              className={`font-mono-num text-sm font-bold mt-0.5 ${
                                sev === "optimal"
                                  ? "text-[#10B981]"
                                  : sev === "mild"
                                    ? "text-[#F59E0B]"
                                    : "text-[#EF4444]"
                              }`}
                            >
                              {val} {t.unit}
                            </div>
                            {delta !== null && delta !== 0 && (
                              <div className="font-mono-num text-[10px] text-[#4E5D52] dark:text-[#A3B1A7]">
                                {delta > 0 ? `+${delta}` : delta} vs prior
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Clean Lab Logger Modal */}
      <LogLabResultsSheet
        open={loggerOpen}
        onClose={() => setLoggerOpen(false)}
        defaultCity={selectedCity}
        currentRecords={labRecords}
        onSavePanel={(entry) => {
          onSaveLabPanel(entry);
          setAppliedBanner(
            `Saved ${Object.keys(entry.results).length} lab results from ${entry.labName} (${formatReadableDate(entry.date)}).`
          );
          setActiveSubTab("agent");
        }}
      />

      {onNextPhase && (
        <div className="rounded-3xl p-5 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
              Build Your Daily Plate
            </div>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
              Review your 7-day meals, grams, food swaps, and off-plan adjustments.
            </p>
          </div>
          <button
            type="button"
            onClick={onNextPhase}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[44px] whitespace-nowrap"
          >
            <span>Continue to Step 4 · Daily Plate</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
