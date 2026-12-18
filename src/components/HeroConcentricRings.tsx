import { DayTotals, TierConfig } from "../types";

interface HeroConcentricRingsProps {
  totals: DayTotals;
  tier: TierConfig;
  effectiveNetCarbCap: number;
  hasCriticalCarbAlert: boolean;
}

export function HeroConcentricRings({
  totals,
  tier,
  effectiveNetCarbCap,
  hasCriticalCarbAlert,
}: HeroConcentricRingsProps) {
  const size = 216;
  const center = size / 2;

  // Outer Ring: Calories toward tier target
  const outerRadius = 92;
  const outerCircumference = 2 * Math.PI * outerRadius;
  const kcalRatio = Math.min(1.15, Math.max(0, totals.kcal / tier.kcalTarget));
  const outerOffset = outerCircumference * (1 - Math.min(1, kcalRatio));

  // Inner Ring: Net Carbs toward effective cap
  const innerRadius = 70;
  const innerCircumference = 2 * Math.PI * innerRadius;
  const carbRatio = Math.max(0, totals.net_carbs_g / effectiveNetCarbCap);
  const innerOffset = innerCircumference * (1 - Math.min(1, carbRatio));

  // Outer ring color (Calorie Range)
  let outerColor = "#10B981";
  if (totals.kcal < tier.kcalMin || totals.kcal > tier.kcalMax) {
    outerColor = totals.kcal > 2900 ? "#EF4444" : "#F59E0B";
  }

  // Inner ring color (Net Carb Gauge)
  let innerColor = "#06B6D4";
  if (hasCriticalCarbAlert || totals.net_carbs_g > effectiveNetCarbCap) {
    innerColor = "#EF4444";
  } else if (carbRatio >= 0.85) {
    innerColor = "#F59E0B";
  } else if (tier.id <= 2) {
    innerColor = "#10B981";
  }

  const proteinPct = Math.min(100, Math.round((totals.protein_g / tier.proteinTargetG) * 100));

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={center}
            cy={center}
            r={outerRadius}
            fill="none"
            stroke="currentColor"
            className="text-black/[0.06] dark:text-white/[0.07]"
            strokeWidth={12}
          />
          <circle
            cx={center}
            cy={center}
            r={outerRadius}
            fill="none"
            stroke={outerColor}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={outerCircumference}
            strokeDashoffset={outerOffset}
            style={{ transition: "stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1), stroke 200ms ease" }}
          />

          <circle
            cx={center}
            cy={center}
            r={innerRadius}
            fill="none"
            stroke="currentColor"
            className="text-black/[0.06] dark:text-white/[0.07]"
            strokeWidth={10}
          />
          <circle
            cx={center}
            cy={center}
            r={innerRadius}
            fill="none"
            stroke={innerColor}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={innerCircumference}
            strokeDashoffset={innerOffset}
            style={{ transition: "stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1), stroke 200ms ease" }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-[11px] font-semibold text-[#4E5D52] dark:text-[#A3B1A7]">
            {totals.ketosisState}
          </span>
          <span className="font-mono-num text-2xl font-bold tracking-tight text-[#111612] dark:text-[#F3F6F4] leading-tight mt-0.5">
            {totals.kcal}
          </span>
          <span className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
            of {tier.kcalTarget} kcal
          </span>
          <span
            className="font-mono-num text-xs font-semibold mt-1"
            style={{ color: innerColor }}
          >
            {totals.net_carbs_g}g net carbs
          </span>
        </div>
      </div>

      {/* Macro Summary Grid */}
      <div className="flex-1 w-full grid grid-cols-2 gap-3.5">
        <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
          <div className="text-xs font-medium text-[#4E5D52] dark:text-[#A3B1A7]">Protein</div>
          <div className="font-mono-num text-lg font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
            {totals.protein_g}g
            <span className="text-xs font-normal text-[#4E5D52] dark:text-[#A3B1A7]"> / {tier.proteinTargetG}g</span>
          </div>
          <div className="h-1.5 rounded-full bg-black/[0.07] dark:bg-white/[0.08] mt-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-300"
              style={{ width: `${proteinPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
          <div className="text-xs font-medium text-[#4E5D52] dark:text-[#A3B1A7]">Net Carbs</div>
          <div
            className="font-mono-num text-lg font-bold mt-1"
            style={{ color: innerColor }}
          >
            {totals.net_carbs_g}g
            <span className="text-xs font-normal text-[#4E5D52] dark:text-[#A3B1A7]"> / {effectiveNetCarbCap}g</span>
          </div>
          <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1.5">
            Fiber {totals.fiber_g}g
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
          <div className="text-xs font-medium text-[#4E5D52] dark:text-[#A3B1A7]">Healthy Fat</div>
          <div className="font-mono-num text-lg font-bold text-[#111612] dark:text-[#F3F6F4] mt-1">
            {totals.fat_g}g
          </div>
          <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1.5">
            Goal ~{tier.fatTargetG}g
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.07] dark:border-white/[0.07]">
          <div className="text-xs font-medium text-[#4E5D52] dark:text-[#A3B1A7]">Greens</div>
          <div className="font-mono-num text-lg font-bold text-[#10B981] mt-1">
            {totals.greensCupsApprox} cups
          </div>
          <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1.5">
            Goal: 7–10 cups
          </div>
        </div>
      </div>
    </div>
  );
}
