import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Loader2,
  Plus,
  Ruler,
  Scale,
  Sparkles,
} from "lucide-react";
import {
  ActivityLifestyle,
  BackendRecompCalculation,
  BiometricEntry,
  CalorieControlMode,
  NutritionGoal,
  PhysiqueFocus,
  Sex,
  TierId,
  UserProfile,
} from "../types";
import { computePersonalizedTargets, TIER_CONFIGS } from "../data/tiers";
import {
  formatPhysiqueFocusLabels,
  getWorkoutSplitForFocus,
  PROTOCOL_ROTATION_PHASES,
} from "../data/workouts";
import { evaluatePlateauAndWorkoutCoach } from "../engine/agentEngine";
import { fetchRecompCoachInsightOnline } from "../services/foodRepository";

interface RecompGymViewProps {
  profile: UserProfile;
  activeTierId: TierId;
  biometrics: BiometricEntry[];
  backendCalc: BackendRecompCalculation | null;
  backendCalcLoading?: boolean;
  backendCalcError?: string | null;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onAddBiometric: (entry: BiometricEntry) => void;
  onUpdateProtocolWeek: (week: number) => void;
  onNextPhase?: () => void;
}

type GoalSubTab = "goal" | "workouts" | "progress";

const GOAL_OPTIONS: Array<{
  id: NutritionGoal;
  label: string;
  desc: string;
  defaultRate: number;
}> = [
  { id: "fat_loss", label: "Lose Weight", desc: "Steady fat loss", defaultRate: -0.45 },
  { id: "recomp", label: "Body Recomp", desc: "Lose fat, keep weight", defaultRate: 0 },
  { id: "lean_gain", label: "Build Muscle", desc: "Clean weight gain", defaultRate: 0.25 },
];

const FOCUS_OPTIONS: Array<{ id: PhysiqueFocus; label: string; desc: string }> = [
  { id: "v_taper", label: "Upper V-Taper", desc: "Wide back & shoulders" },
  { id: "glutes_lower", label: "Glutes & Lower", desc: "Glutes, hamstrings & legs" },
  { id: "upper_chest_arms", label: "Chest & Arms", desc: "Incline chest, biceps & triceps" },
  { id: "waist_shred_athletic", label: "Waist & Core Cut", desc: "Belly fat & step conditioning" },
  { id: "balanced", label: "Balanced Full Body", desc: "All-around strength" },
];

const LIFESTYLE_OPTIONS: Array<{ id: ActivityLifestyle; label: string }> = [
  { id: "sedentary_desk", label: "Mostly seated (desk)" },
  { id: "light_mixed", label: "Mixed seated & walking" },
  { id: "active_standing", label: "On your feet most of the day" },
  { id: "physical_labor", label: "Physically demanding job" },
];

export function RecompGymView({
  profile,
  activeTierId,
  biometrics,
  backendCalc,
  backendCalcLoading = false,
  backendCalcError = null,
  onUpdateProfile,
  onAddBiometric,
  onUpdateProtocolWeek,
  onNextPhase,
}: RecompGymViewProps) {
  const [subTab, setSubTab] = useState<GoalSubTab>("goal");
  const [showPrecisionBody, setShowPrecisionBody] = useState(false);
  const [showManualCalorieMode, setShowManualCalorieMode] = useState(
    profile.calorieControlMode === "manual_kcal" || profile.calorieControlMode === "manual_delta"
  );
  const [showMathDetails, setShowMathDetails] = useState(false);

  const [weightInput, setWeightInput] = useState(
    biometrics[biometrics.length - 1]?.weightKg.toFixed(1) ?? profile.weightKg.toFixed(1)
  );
  const [waistInput, setWaistInput] = useState(
    biometrics[biometrics.length - 1]?.waistCm?.toFixed(1) ??
      profile.waistCm?.toFixed(1) ??
      "89.4"
  );
  const [selectedWorkoutDay, setSelectedWorkoutDay] = useState("Monday");
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [aiCoachError, setAiCoachError] = useState<string | null>(null);
  const [aiCoachNote, setAiCoachNote] = useState<{
    coachAdvice: string;
    mealTip: string;
    gymTip: string;
  } | null>(null);

  const personalizedTargets = useMemo(
    () => computePersonalizedTargets(TIER_CONFIGS[activeTierId], profile, backendCalc),
    [activeTierId, profile, backendCalc]
  );

  const coachAnalysis = useMemo(
    () => evaluatePlateauAndWorkoutCoach(profile, biometrics, personalizedTargets),
    [profile, biometrics, personalizedTargets]
  );

  const selectedFocuses = useMemo<PhysiqueFocus[]>(() => {
    const raw = (profile.physiqueFocuses ?? []).filter(Boolean);
    return raw.length > 0 ? Array.from(new Set(raw)) : [profile.physiqueFocus || "v_taper"];
  }, [profile.physiqueFocuses, profile.physiqueFocus]);

  const workoutSplit = useMemo(
    () => getWorkoutSplitForFocus(selectedFocuses, profile.trainingDaysPerWeek),
    [selectedFocuses, profile.trainingDaysPerWeek]
  );

  const latest = biometrics[biometrics.length - 1];
  const baseline = biometrics[0];
  const waistDelta =
    latest?.waistCm && baseline?.waistCm
      ? (latest.waistCm - baseline.waistCm).toFixed(1)
      : "0.0";

  const handleLogEntry = () => {
    const w = Number(weightInput);
    const waist = Number(waistInput);
    if (!w || Number.isNaN(w)) return;
    onUpdateProfile((prev) => ({
      ...prev,
      weightKg: Number(w.toFixed(1)),
      waistCm: waist && !Number.isNaN(waist) ? Number(waist.toFixed(1)) : prev.waistCm,
    }));
    onAddBiometric({
      date: new Date().toISOString().slice(0, 10),
      weightKg: Number(w.toFixed(1)),
      waistCm: waist && !Number.isNaN(waist) ? Number(waist.toFixed(1)) : undefined,
      workoutCompleted: selectedWorkoutDay,
    });
  };

  // Waist history sparkline
  const waistPoints = biometrics.filter((b) => typeof b.waistCm === "number");
  const svgWidth = 320;
  const svgHeight = 96;
  const minW = Math.min(...waistPoints.map((p) => p.waistCm ?? 90)) - 1;
  const maxW = Math.max(...waistPoints.map((p) => p.waistCm ?? 92)) + 1;
  const polyline =
    waistPoints.length > 1
      ? waistPoints
          .map((p, idx) => {
            const x = 16 + (idx / (waistPoints.length - 1)) * (svgWidth - 32);
            const y =
              svgHeight -
              16 -
              (((p.waistCm ?? minW) - minW) / Math.max(0.5, maxW - minW)) * (svgHeight - 32);
            return `${x},${y}`;
          })
          .join(" ")
      : "";

  // 12-week backend forecast curve
  const traj = backendCalc?.projection.trajectory ?? [];
  const projSvgW = 420;
  const projSvgH = 116;
  const trajMinKg = traj.length > 0 ? Math.min(...traj.map((p) => p.weightKg)) - 0.8 : 70;
  const trajMaxKg = traj.length > 0 ? Math.max(...traj.map((p) => p.weightKg)) + 0.8 : 85;
  const projWeightPolyline =
    traj.length > 1
      ? traj
          .map((p, idx) => {
            const x = 16 + (idx / (traj.length - 1)) * (projSvgW - 32);
            const y =
              projSvgH -
              18 -
              ((p.weightKg - trajMinKg) / Math.max(0.5, trajMaxKg - trajMinKg)) * (projSvgH - 36);
            return `${x},${y}`;
          })
          .join(" ")
      : "";

  const activeWorkout =
    workoutSplit.find((w) => w.day === selectedWorkoutDay) ?? workoutSplit[0];

  const activeFocusLabel = formatPhysiqueFocusLabels(selectedFocuses);

  const togglePhysiqueFocus = (focusId: PhysiqueFocus) => {
    onUpdateProfile((p) => {
      const current = Array.from(
        new Set((p.physiqueFocuses?.length ? p.physiqueFocuses : [p.physiqueFocus]).filter(Boolean))
      ) as PhysiqueFocus[];
      const exists = current.includes(focusId);
      if (exists && current.length <= 1) {
        return p;
      }
      const next = exists ? current.filter((id) => id !== focusId) : [...current, focusId];
      return {
        ...p,
        physiqueFocus: next[0],
        physiqueFocuses: next,
      };
    });
  };

  const controlMode: CalorieControlMode = profile.calorieControlMode ?? "preset_rate";
  const rateKgWk =
    profile.targetRateKgPerWeek ??
    (profile.goal === "fat_loss" ? -0.45 : profile.goal === "lean_gain" ? 0.25 : 0);

  const activeTdee = backendCalc?.energyBreakdown.activeTdeeKcal ?? personalizedTargets.kcalTarget;
  const currentDailyTarget =
    backendCalc?.caloriePlan.dailyTargetKcal ?? personalizedTargets.kcalTarget;

  const etaSummary = useMemo(() => {
    if (!backendCalc) return `Target ${profile.targetWeightKg.toFixed(1)} kg · ${activeFocusLabel}`;
    const { estimatedWeeksToGoal, estimatedGoalDate, targetWeightKg } = backendCalc.projection;
    if (estimatedWeeksToGoal === 0) {
      return `At target ${targetWeightKg} kg · Rebuilding muscle & dropping waist fat`;
    }
    if (estimatedWeeksToGoal !== null) {
      return `From ${profile.weightKg.toFixed(1)} kg to ${targetWeightKg} kg in ~${estimatedWeeksToGoal} weeks (${estimatedGoalDate})`;
    }
    return `Target ${targetWeightKg} kg · Focus on ${activeFocusLabel}`;
  }, [backendCalc, profile.weightKg, profile.targetWeightKg, activeFocusLabel]);

  return (
    <div className="space-y-6 pb-8">
      {/* HERO SUMMARY: Plain-English Outcome Strip + Clean 3-Tab Switcher */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-semibold text-[#10B981]">
              Step 2 · Body Goal &amp; Training
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111612] dark:text-[#F3F6F4]">
              Your Daily Targets &amp; Physique Plan
            </h1>
            <p className="text-xs sm:text-sm text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
              {etaSummary}
            </p>
          </div>

          {backendCalcLoading && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Updating...</span>
            </div>
          )}
        </div>

        {/* 4 Key Numbers — Clean Unboxed Metric Columns with Hairline Dividers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-5 border-t border-black/[0.07] dark:border-white/[0.08]">
          <div>
            <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">Daily Calories</div>
            <div className="font-mono-num text-2xl font-bold text-[#10B981] mt-1">
              {currentDailyTarget.toLocaleString()} kcal
            </div>
            <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              {backendCalc
                ? `Gym ${backendCalc.caloriePlan.trainingDayKcal} · Rest ${backendCalc.caloriePlan.restDayKcal}`
                : "Synced to plate"}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">Daily Protein</div>
            <div className="font-mono-num text-2xl font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
              {personalizedTargets.proteinTargetG} g
            </div>
            <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              {backendCalc
                ? `~${backendCalc.macros.proteinPerMealG}g per meal · ${personalizedTargets.fatTargetG}g fat`
                : `Healthy fat ~${personalizedTargets.fatTargetG}g`}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">Body Composition</div>
            <div className="font-mono-num text-2xl font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
              {backendCalc ? `${backendCalc.bodyComposition.bodyFatPct}% fat` : `${profile.weightKg.toFixed(1)} kg`}
            </div>
            <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              {backendCalc
                ? `${backendCalc.bodyComposition.leanBodyMassKg} kg lean muscle`
                : `Target ${profile.targetWeightKg.toFixed(1)} kg`}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">Daily Burn &amp; Water</div>
            <div className="font-mono-num text-2xl font-bold text-[#0891B2] dark:text-[#06B6D4] mt-1">
              {activeTdee.toLocaleString()} kcal
            </div>
            <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              {backendCalc
                ? `Drink ${backendCalc.hydrationAndElectrolytes.waterLitersDaily}L–${backendCalc.hydrationAndElectrolytes.waterLitersTrainingDay}L water`
                : `${profile.trainingDaysPerWeek} gym days/wk`}
            </div>
          </div>
        </div>

        {/* Clean Segmented Sub-Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.07] dark:border-white/[0.08] overflow-x-auto">
          {[
            { id: "goal" as const, label: "1. Set Goal & Calories", icon: Scale },
            { id: "workouts" as const, label: `2. Workouts (${profile.trainingDaysPerWeek}d/wk)`, icon: Dumbbell },
            { id: "progress" as const, label: "3. Check-In & Coach", icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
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

      {backendCalcError && (
        <div className="rounded-2xl p-4 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444]">
          Calculator notice: {backendCalcError}
        </div>
      )}

      {backendCalc && backendCalc.caloriePlan.safetyWarnings.length > 0 && (
        <div className="rounded-2xl p-4 bg-[#F59E0B]/10 border border-[#F59E0B]/35 space-y-1.5 text-xs">
          {backendCalc.caloriePlan.safetyWarnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-[#B45309] dark:text-[#F59E0B]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: SET GOAL, CALORIES & PHYSIQUE FOCUS */}
      {subTab === "goal" && (
        <div className="space-y-6">
          {/* A. Body Stats & Movement */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  A. Your Body &amp; Weekly Activity
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Basic measurements used to estimate your daily energy burn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrecisionBody((v) => !v)}
                className="text-xs font-semibold text-[#10B981] hover:underline"
              >
                {showPrecisionBody ? "Hide extra tape & activity options" : "Fine-tune body fat & activity"}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
              <div className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Sex</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1]">
                  {(["male", "female"] as Sex[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onUpdateProfile((p) => ({ ...p, sex: s }))}
                      className={`py-1.5 rounded-lg font-semibold capitalize text-xs ${
                        profile.sex === s
                          ? "bg-[#10B981] text-[#05140D]"
                          : "text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      {s === "male" ? "M" : "F"}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Age</span>
                <input
                  type="number"
                  min={16}
                  max={90}
                  value={profile.age}
                  onChange={(e) =>
                    onUpdateProfile((p) => ({ ...p, age: Number(e.target.value) || 35 }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Height (cm)</span>
                <input
                  type="number"
                  min={125}
                  max={230}
                  value={profile.heightCm}
                  onChange={(e) =>
                    onUpdateProfile((p) => ({ ...p, heightCm: Number(e.target.value) || 173 }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Current (kg)</span>
                <input
                  type="number"
                  step="0.5"
                  min={38}
                  max={220}
                  value={profile.weightKg}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 78;
                    setWeightInput(String(v));
                    onUpdateProfile((p) => ({ ...p, weightKg: v }));
                  }}
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Target (kg)</span>
                <input
                  type="number"
                  step="0.5"
                  min={38}
                  max={220}
                  value={profile.targetWeightKg}
                  onChange={(e) =>
                    onUpdateProfile((p) => ({
                      ...p,
                      targetWeightKg: Number(e.target.value) || p.weightKg,
                    }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Waist (cm)</span>
                <input
                  type="number"
                  step="0.5"
                  min={45}
                  max={180}
                  value={profile.waistCm ?? ""}
                  placeholder="89"
                  onChange={(e) =>
                    onUpdateProfile((p) => ({
                      ...p,
                      waistCm: e.target.value === "" ? undefined : Number(e.target.value),
                    }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Steps / Day</span>
                <input
                  type="number"
                  step="500"
                  min={1500}
                  max={25000}
                  value={profile.dailySteps ?? 8000}
                  onChange={(e) =>
                    onUpdateProfile((p) => ({
                      ...p,
                      dailySteps: Math.max(1500, Number(e.target.value) || 8000),
                    }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Gym Days</span>
                <select
                  value={profile.trainingDaysPerWeek}
                  onChange={(e) =>
                    onUpdateProfile((p) => ({
                      ...p,
                      trainingDaysPerWeek: Number(e.target.value),
                    }))
                  }
                  className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                >
                  {[0, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d}d / wk
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {showPrecisionBody && (
              <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.07] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Work Lifestyle</span>
                  <select
                    value={profile.lifestyleActivity ?? "light_mixed"}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({
                        ...p,
                        lifestyleActivity: e.target.value as ActivityLifestyle,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-xs font-bold"
                  >
                    {LIFESTYLE_OPTIONS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Neck (cm)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={22}
                    max={65}
                    placeholder="Optional"
                    value={profile.neckCm ?? ""}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({
                        ...p,
                        neckCm: e.target.value === "" ? undefined : Number(e.target.value),
                      }))
                    }
                    className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                  />
                </label>

                {profile.sex === "female" && (
                  <label className="space-y-1">
                    <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Hip (cm)</span>
                    <input
                      type="number"
                      step="0.5"
                      min={55}
                      max={180}
                      placeholder="Optional"
                      value={profile.hipCm ?? ""}
                      onChange={(e) =>
                        onUpdateProfile((p) => ({
                          ...p,
                          hipCm: e.target.value === "" ? undefined : Number(e.target.value),
                        }))
                      }
                      className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                    />
                  </label>
                )}

                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Known Body Fat %</span>
                  <input
                    type="number"
                    step="0.5"
                    min={5}
                    max={55}
                    placeholder="Auto"
                    value={profile.bodyFatPctOverride ?? ""}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({
                        ...p,
                        bodyFatPctOverride:
                          e.target.value === "" ? null : Number(e.target.value),
                      }))
                    }
                    className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Cardio (min/wk)</span>
                  <input
                    type="number"
                    step="15"
                    min={0}
                    max={600}
                    value={profile.cardioMinutesPerWeek ?? 75}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({
                        ...p,
                        cardioMinutesPerWeek: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">Meals / Day</span>
                  <select
                    value={profile.mealsPerDay ?? 3}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({ ...p, mealsPerDay: Number(e.target.value) }))
                    }
                    className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                  >
                    {[2, 3, 4, 5].map((m) => (
                      <option key={m} value={m}>
                        {m} meals
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </section>

          {/* B. Weight & Calorie Goal + C. Physique Focus (Side by Side on Desktop, Generous Spacing) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* B. Calorie Goal */}
            <section className="lg:col-span-6 rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  B. Weight &amp; Calorie Pace
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Pick your goal and how fast you want your weight to move.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {GOAL_OPTIONS.map((g) => {
                  const active = profile.goal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        onUpdateProfile((p) => ({
                          ...p,
                          goal: g.id,
                          calorieControlMode: "preset_rate",
                          targetRateKgPerWeek: g.defaultRate,
                        }))
                      }
                      className={`p-3 rounded-2xl text-left border transition-colors min-h-[64px] ${
                        active
                          ? "bg-[#10B981]/12 border-[#10B981]/60"
                          : "bg-transparent border-black/[0.08] dark:border-white/[0.08] hover:border-[#10B981]/40"
                      }`}
                    >
                      <div
                        className={`text-xs font-bold ${
                          active ? "text-[#10B981]" : "text-[#111612] dark:text-[#F3F6F4]"
                        }`}
                      >
                        {g.label}
                      </div>
                      <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                        {g.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Primary Slider: Weekly Rate */}
              {!showManualCalorieMode ? (
                <div className="pt-2 space-y-3">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                      Weekly Weight Pace
                    </span>
                    <span className="font-mono-num text-sm font-bold text-[#10B981]">
                      {rateKgWk > 0 ? `+${rateKgWk}` : rateKgWk} kg / week
                      <span className="text-xs font-normal text-[#4E5D52] dark:text-[#A3B1A7] ml-1.5">
                        ({currentDailyTarget} kcal/day)
                      </span>
                    </span>
                  </div>

                  <input
                    type="range"
                    min={-0.85}
                    max={0.45}
                    step={0.05}
                    value={rateKgWk}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      onUpdateProfile((p) => ({
                        ...p,
                        calorieControlMode: "preset_rate",
                        targetRateKgPerWeek: r,
                        goal: r <= -0.15 ? "fat_loss" : r >= 0.12 ? "lean_gain" : "recomp",
                      }));
                    }}
                    className="w-full accent-[#10B981]"
                  />

                  <div className="flex items-center justify-between text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                    <span>Fast Fat Loss (-0.75)</span>
                    <span>Maintain (0)</span>
                    <span>Lean Gain (+0.4)</span>
                  </div>
                </div>
              ) : (
                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile((p) => ({
                          ...p,
                          calorieControlMode: "manual_kcal",
                          manualKcalTarget: p.manualKcalTarget ?? currentDailyTarget,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        controlMode === "manual_kcal"
                          ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E]"
                          : "bg-black/[0.05] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      Exact Daily kcal
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile((p) => ({
                          ...p,
                          calorieControlMode: "manual_delta",
                          customCalorieDelta:
                            p.customCalorieDelta ??
                            (backendCalc?.caloriePlan.dailyDeltaKcal || -450),
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        controlMode === "manual_delta"
                          ? "bg-[#111612] dark:bg-[#F3F6F4] text-white dark:text-[#0D110E]"
                          : "bg-black/[0.05] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      Deficit / Surplus
                    </button>
                  </div>

                  {controlMode === "manual_kcal" ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                        Target daily calories (burn ~{activeTdee} kcal)
                      </span>
                      <input
                        type="number"
                        step={50}
                        min={1200}
                        max={5000}
                        value={profile.manualKcalTarget ?? currentDailyTarget}
                        onChange={(e) =>
                          onUpdateProfile((p) => ({
                            ...p,
                            manualKcalTarget: Number(e.target.value) || 2000,
                          }))
                        }
                        className="font-mono-num w-28 px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.12] dark:border-white/[0.12] text-sm font-bold"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#4E5D52] dark:text-[#A3B1A7]">
                          Shift from daily burn ({activeTdee} kcal)
                        </span>
                        <span className="font-mono-num font-bold text-[#10B981]">
                          {(profile.customCalorieDelta ?? 0) >= 0
                            ? `+${profile.customCalorieDelta ?? 0}`
                            : profile.customCalorieDelta}{" "}
                          kcal
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-950}
                        max={650}
                        step={50}
                        value={profile.customCalorieDelta ?? 0}
                        onChange={(e) => {
                          const d = Number(e.target.value);
                          onUpdateProfile((p) => ({
                            ...p,
                            customCalorieDelta: d,
                            goal: d <= -150 ? "fat_loss" : d >= 120 ? "lean_gain" : "recomp",
                          }));
                        }}
                        className="w-full accent-[#10B981]"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-black/[0.07] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.enableCalorieCycling !== false}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({ ...p, enableCalorieCycling: e.target.checked }))
                    }
                    className="accent-[#10B981] w-4 h-4"
                  />
                  <span className="text-[#111612] dark:text-[#F3F6F4] font-medium">
                    Eat slightly more on gym days, less on rest days
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const next = !showManualCalorieMode;
                    setShowManualCalorieMode(next);
                    if (!next) {
                      onUpdateProfile((p) => ({ ...p, calorieControlMode: "preset_rate" }));
                    }
                  }}
                  className="text-xs font-semibold text-[#10B981] hover:underline"
                >
                  {showManualCalorieMode ? "Use simple pace slider" : "Set exact kcal"}
                </button>
              </div>
            </section>

            {/* C. Physique Focus (Multi-Select) */}
            <section className="lg:col-span-6 rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                    C. Physique Focus
                  </h2>
                  <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                    Pick one or more areas to blend into your weekly workouts &amp; set targets.
                  </p>
                </div>
                <span className="font-mono-num text-xs font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                  {selectedFocuses.length} selected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FOCUS_OPTIONS.map((f) => {
                  const active = selectedFocuses.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => togglePhysiqueFocus(f.id)}
                      className={`p-3 rounded-2xl text-left border transition-colors flex items-start justify-between gap-2 ${
                        active
                          ? "bg-[#06B6D4]/12 border-[#06B6D4]/60"
                          : "bg-transparent border-black/[0.08] dark:border-white/[0.08] hover:border-[#06B6D4]/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-bold ${
                            active
                              ? "text-[#0891B2] dark:text-[#06B6D4]"
                              : "text-[#111612] dark:text-[#F3F6F4]"
                          }`}
                        >
                          {f.label}
                        </div>
                        <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                          {f.desc}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border transition-colors ${
                          active
                            ? "bg-[#06B6D4] border-[#06B6D4] text-[#05140D]"
                            : "border-black/[0.18] dark:border-white/[0.2] text-transparent"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">
                    Personal note (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={profile.customPhysiqueNotes ?? ""}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({ ...p, customPhysiqueNotes: e.target.value }))
                    }
                    placeholder="e.g. Posture, arms, core..."
                    className="w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-xs"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[#4E5D52] dark:text-[#A3B1A7] block">
                    Protein target (g per kg lean mass)
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min={1.6}
                    max={2.7}
                    value={profile.proteinPerKgLbm ?? 2.15}
                    onChange={(e) =>
                      onUpdateProfile((p) => ({
                        ...p,
                        proteinPerKgLbm: Number(e.target.value) || 2.15,
                      }))
                    }
                    className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                  />
                </label>
              </div>
            </section>
          </div>

          {/* Progressive Disclosure: Full Backend Calorie & Body Math */}
          {backendCalc && (
            <section className="rounded-3xl bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMathDetails((v) => !v)}
                className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-4 h-4 text-[#10B981]" />
                  <span className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                    See Full Calorie, Body Fat &amp; 12-Week Projection Breakdown
                  </span>
                </div>
                {showMathDetails ? (
                  <ChevronUp className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7]" />
                )}
              </button>

              {showMathDetails && (
                <div className="px-6 pb-6 pt-2 border-t border-black/[0.07] dark:border-white/[0.07] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                  {/* Column 1: Daily Burn */}
                  <div className="space-y-2">
                    <div className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                      Where Your Daily Burn ({activeTdee} kcal) Comes From
                    </div>
                    <div className="space-y-1.5 text-[#4E5D52] dark:text-[#CBD5CE]">
                      <div className="flex justify-between">
                        <span>Resting burn (vital organs)</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          {backendCalc.energyBreakdown.bmrKcal} kcal
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Daily steps &amp; movement</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          +{backendCalc.energyBreakdown.neatKcal} kcal
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Workouts &amp; cardio avg</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          +{backendCalc.energyBreakdown.eatKcal} kcal
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Digesting protein &amp; food</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          +{backendCalc.energyBreakdown.tefKcal} kcal
                        </span>
                      </div>
                      {backendCalc.energyBreakdown.empiricalTdeeKcal && (
                        <div className="flex justify-between pt-1.5 border-t border-black/[0.06] dark:border-white/[0.06]">
                          <span>Observed real-world burn</span>
                          <span className="font-mono-num font-semibold text-[#10B981]">
                            {backendCalc.energyBreakdown.empiricalTdeeKcal} kcal
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Column 2: Body Composition & Minerals */}
                  <div className="space-y-2">
                    <div className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                      Body Composition &amp; Hydration
                    </div>
                    <div className="space-y-1.5 text-[#4E5D52] dark:text-[#CBD5CE]">
                      <div className="flex justify-between">
                        <span>Fat mass / Lean mass</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          {backendCalc.bodyComposition.fatMassKg} kg / {backendCalc.bodyComposition.leanBodyMassKg} kg
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Healthy athletic weight</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          {backendCalc.bodyComposition.idealWeightRangeKg[0]}–{backendCalc.bodyComposition.idealWeightRangeKg[1]} kg
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Waist health check</span>
                        <span className="font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                          {backendCalc.bodyComposition.visceralRiskLabel}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Daily electrolytes</span>
                        <span className="font-mono-num font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          Na {backendCalc.hydrationAndElectrolytes.sodiumMg} · K {backendCalc.hydrationAndElectrolytes.potassiumMg} mg
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: 12-Week Forecast Curve */}
                  <div className="space-y-2">
                    <div className="flex justify-between font-bold text-[#111612] dark:text-[#F3F6F4]">
                      <span>12-Week Forecast</span>
                      <span className="font-mono-num text-[#10B981]">
                        {traj[0]?.weightKg} kg → {traj[traj.length - 1]?.weightKg} kg
                      </span>
                    </div>
                    {traj.length > 1 && (
                      <svg viewBox={`0 0 ${projSvgW} ${projSvgH}`} className="w-full h-24 overflow-visible">
                        <polyline
                          fill="none"
                          stroke="#10B981"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={projWeightPolyline}
                        />
                        {traj
                          .filter((_, i) => i % 3 === 0 || i === traj.length - 1)
                          .map((p) => {
                            const idx = p.week;
                            const x = 16 + (idx / (traj.length - 1)) * (projSvgW - 32);
                            const y =
                              projSvgH -
                              18 -
                              ((p.weightKg - trajMinKg) / Math.max(0.5, trajMaxKg - trajMinKg)) *
                                (projSvgH - 36);
                            return (
                              <g key={p.week}>
                                <circle cx={x} cy={y} r="3.5" fill="#06B6D4" />
                                <text
                                  x={x}
                                  y={projSvgH - 2}
                                  textAnchor="middle"
                                  className="fill-[#4E5D52] dark:fill-[#A3B1A7] text-[10px] font-mono-num"
                                >
                                  W{p.week}
                                </text>
                              </g>
                            );
                          })}
                      </svg>
                    )}
                    <p className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                      {backendCalc.bmrEquations.equationUsedNote}
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: WEEKLY WORKOUTS & MUSCLE TARGETS */}
      {subTab === "workouts" && (
        <div className="space-y-6">
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  {profile.trainingDaysPerWeek}-Day {activeFocusLabel} Plan
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5 leading-relaxed">
                  {backendCalc?.physiquePlan.hypertrophyFocusNote ??
                    "Progressive strength work paired with your Kenyan meal timing."}
                </p>
              </div>
              {backendCalc && (
                <div className="font-mono-num text-xs font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                  Goal: {backendCalc.physiquePlan.dailyStepsGoal.toLocaleString()} steps/day
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {workoutSplit.map((w) => {
                const active = w.day === selectedWorkoutDay;
                return (
                  <button
                    key={w.day}
                    type="button"
                    onClick={() => setSelectedWorkoutDay(w.day)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] border ${
                      active
                        ? "bg-[#10B981] text-[#05140D] border-transparent"
                        : "bg-black/[0.03] dark:bg-white/[0.04] text-[#4E5D52] dark:text-[#A3B1A7] border-black/[0.07] dark:border-white/[0.07]"
                    }`}
                  >
                    {w.day.slice(0, 3)} · {w.isTrainingDay ? "Lift" : "Rest"}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.07] grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <div>
                  <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                    {activeWorkout.day}: {activeWorkout.focusTitle}
                  </div>
                  <div className="text-xs text-[#0891B2] dark:text-[#06B6D4] mt-0.5">
                    Focus: {activeWorkout.vTaperTarget}
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-[#111612] dark:text-[#E2EAE4]">
                  {activeWorkout.exercises.map((ex, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span className="font-mono-num">{ex}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-[#4E5D52] dark:text-[#CBD5CE]">
                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                    Meal Timing:{" "}
                  </span>
                  {activeWorkout.mealTimingNote}
                </div>
              </div>

              {backendCalc && (
                <div className="lg:col-span-5 lg:border-l lg:border-black/[0.07] lg:dark:border-white/[0.07] lg:pl-6 space-y-3">
                  <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                    Weekly Sets by Muscle Group
                  </div>
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {backendCalc.physiquePlan.weeklyMuscleSets.map((m) => (
                      <div
                        key={m.muscle}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[#111612] dark:text-[#F3F6F4]">{m.muscle}</span>
                        <span className="font-mono-num font-semibold text-[#10B981] shrink-0">
                          {m.targetSets}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
                    {backendCalc.physiquePlan.nutritionPartitionTip}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: PROGRESS CHECK-IN & SMART COACH */}
      {subTab === "progress" && (
        <div className="space-y-6">
          {/* Weight & Waist Check-In */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  Weekly Weight &amp; Waist Check-In
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Log once a week to verify fat loss and let the coach auto-tune your calories.
                </p>
              </div>
              <div className="font-mono-num text-xs font-semibold text-[#10B981]">
                Week {profile.protocolWeek} of 12
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-3 border-t border-black/[0.07] dark:border-white/[0.07]">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                  <Scale className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Latest Weight</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
                  {latest?.weightKg.toFixed(1) ?? profile.weightKg.toFixed(1)} kg
                </div>
                <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  Goal: {profile.targetWeightKg.toFixed(1)} kg
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                  <Ruler className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Latest Waist</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-[#06B6D4] mt-1">
                  {latest?.waistCm?.toFixed(1) ?? profile.waistCm?.toFixed(1) ?? "89.4"} cm
                </div>
                <div className="font-mono-num text-xs text-[#10B981] mt-0.5">
                  {Number(waistDelta) <= 0 ? `${waistDelta} cm change` : `+${waistDelta} cm`}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mb-1">
                  Waist Trend (cm)
                </div>
                {waistPoints.length > 1 ? (
                  <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-16 overflow-visible">
                    <polyline
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polyline}
                    />
                    {waistPoints.map((p, idx) => {
                      const x = 16 + (idx / (waistPoints.length - 1)) * (svgWidth - 32);
                      const y =
                        svgHeight -
                        16 -
                        (((p.waistCm ?? minW) - minW) / Math.max(0.5, maxW - minW)) *
                          (svgHeight - 32);
                      return <circle key={idx} cx={x} cy={y} r="4" fill="#10B981" />;
                    })}
                  </svg>
                ) : (
                  <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
                    Log 2+ check-ins to chart
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.07] flex flex-wrap items-end gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="font-mono-num block w-28 px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Waist (cm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={waistInput}
                  onChange={(e) => setWaistInput(e.target.value)}
                  className="font-mono-num block w-28 px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold"
                />
              </label>
              <button
                type="button"
                onClick={handleLogEntry}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                <span>Save Today&apos;s Check-In</span>
              </button>
            </div>
          </section>

          {/* Plateau & Progress Coach */}
          <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4]">
                  {coachAnalysis.headline}
                </h2>
                <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] mt-1 leading-relaxed">
                  {coachAnalysis.plainExplanation}
                </p>
              </div>

              <button
                type="button"
                disabled={aiCoachLoading}
                onClick={async () => {
                  setAiCoachError(null);
                  setAiCoachLoading(true);
                  try {
                    const res = await fetchRecompCoachInsightOnline({
                      goal: profile.goal,
                      physiqueFocus: activeFocusLabel,
                      weightKg: profile.weightKg,
                      targetWeightKg: profile.targetWeightKg,
                      weeklyWeightRateKg: coachAnalysis.weeklyWeightRateKg,
                      weeklyWaistRateCm: coachAnalysis.weeklyWaistRateCm,
                      kcalTarget: personalizedTargets.kcalTarget,
                      trainingDaysPerWeek: profile.trainingDaysPerWeek,
                    });
                    setAiCoachNote(res);
                  } catch (err) {
                    setAiCoachError(
                      err instanceof Error ? err.message : "Could not reach AI coach."
                    );
                  } finally {
                    setAiCoachLoading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-black/[0.05] dark:bg-white/[0.06] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] border border-transparent min-h-[40px] whitespace-nowrap"
              >
                {aiCoachLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Ask AI Coach</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-3 border-t border-black/[0.07] dark:border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  Cardio &amp; Steps
                </div>
                <div className="text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  {coachAnalysis.cardioNote}
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  Training Cue
                </div>
                <div className="text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                  {coachAnalysis.physiqueCue}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {coachAnalysis.shouldProposeChange && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile((prev) => ({
                      ...prev,
                      coachKcalOffset: coachAnalysis.recommendedKcalOffset,
                      trainingDaysPerWeek: coachAnalysis.recommendedTrainingDays,
                      coachAppliedNote: coachAnalysis.headline,
                      coachLastAppliedDate: new Date().toISOString().slice(0, 10),
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[40px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Apply ({coachAnalysis.recommendedKcalOffset >= 0 ? "+" : ""}
                    {coachAnalysis.recommendedKcalOffset} kcal ·{" "}
                    {coachAnalysis.recommendedTrainingDays}d/wk)
                  </span>
                </button>
              )}

              {Boolean(profile.coachKcalOffset) && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile((prev) => ({
                      ...prev,
                      coachKcalOffset: 0,
                      coachAppliedNote: undefined,
                    }))
                  }
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                >
                  Reset Coach Offset ({profile.coachKcalOffset! >= 0 ? "+" : ""}
                  {profile.coachKcalOffset} kcal)
                </button>
              )}
            </div>

            {aiCoachError && (
              <div className="rounded-2xl p-3.5 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444]">
                {aiCoachError}
              </div>
            )}

            {aiCoachNote && (
              <div className="pt-3 border-t border-black/[0.07] dark:border-white/[0.07] space-y-1.5 text-xs leading-relaxed">
                <div className="font-bold text-[#0E7490] dark:text-[#06B6D4]">
                  AI Coach Note
                </div>
                <p className="text-[#111612] dark:text-[#F3F6F4]">{aiCoachNote.coachAdvice}</p>
                <p className="text-[#4E5D52] dark:text-[#CBD5CE]">
                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">Plate: </span>
                  {aiCoachNote.mealTip}
                </p>
                <p className="text-[#4E5D52] dark:text-[#CBD5CE]">
                  <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">Gym: </span>
                  {aiCoachNote.gymTip}
                </p>
              </div>
            )}
          </section>

          {/* 12-Week Protocol Phase Strip */}
          <section className="rounded-3xl p-6 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
                12-Week Roadmap
              </h2>
              <div className="flex items-center gap-1">
                {[1, 4, 6, 8, 10, 12].map((wk) => (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => onUpdateProtocolWeek(wk)}
                    className={`font-mono-num px-2.5 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] ${
                      profile.protocolWeek === wk
                        ? "bg-[#10B981] text-[#05140D]"
                        : "bg-black/[0.04] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7]"
                    }`}
                  >
                    W{wk}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
              {PROTOCOL_ROTATION_PHASES.map((p, idx) => {
                const active =
                  (idx === 0 && profile.protocolWeek <= 4) ||
                  (idx === 1 && profile.protocolWeek >= 5 && profile.protocolWeek <= 8) ||
                  (idx === 2 && profile.protocolWeek >= 9);
                return (
                  <div key={p.weeks} className="space-y-1">
                    <div
                      className={`font-mono-num text-xs font-bold ${
                        active ? "text-[#10B981]" : "text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      {p.weeks}
                    </div>
                    <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {p.phase}
                    </div>
                    <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] leading-relaxed">
                      {p.goal}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Next Step CTA */}
      {onNextPhase && (
        <div className="rounded-3xl p-5 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4]">
              Ready for Step 3 · Blood Labs &amp; Minerals?
            </div>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
              Optional check for deficiencies so food boosts load onto your daily plate.
            </p>
          </div>
          <button
            type="button"
            onClick={onNextPhase}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[44px] whitespace-nowrap"
          >
            <span>Continue to Step 3 · Labs</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
