import { PhysiqueFocus } from "../types";

export interface WorkoutDayPlan {
  day: string;
  isTrainingDay: boolean;
  isHeavyLift: boolean;
  focusTitle: string;
  vTaperTarget: string;
  exercises: string[];
  mealTimingNote: string;
}

export const WEEKLY_V_TAPER_SPLIT: WorkoutDayPlan[] = [
  {
    day: "Monday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Upper Pull & Lat Width (V-Taper Anchor)",
    vTaperTarget: "Lats, Teres Major, Rear Delts",
    exercises: [
      "Weighted Pull-Ups / Lat Pulldown — 4 x 6–10",
      "Single-Arm Dumbbell Row — 3 x 10/side",
      "Chest-Supported Row — 3 x 10–12",
      "Face Pulls & Rear Delt Fly — 4 x 15",
      "Hanging Knee Raises (Core) — 3 x 12–15",
    ],
    mealTimingNote:
      "Train fasted or 2h post-breakfast. Take 1/2 tsp sea salt + lemon pre-workout. Post-lift lunch delivers high protein.",
  },
  {
    day: "Tuesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Upper Push & Lateral Delt Cap",
    vTaperTarget: "Upper Chest, Side Delts, Triceps",
    exercises: [
      "Incline Dumbbell Press — 4 x 8–10",
      "Overhead Barbell / DB Press — 3 x 8–10",
      "Cable / DB Lateral Raises — 5 x 12–15",
      "Weighted Dips or Push-Ups — 3 x 10–12",
      "Ab Wheel Rollouts / Pallof Press — 3 x 12",
    ],
    mealTimingNote:
      "Tier 2/3 Heavy Lift day: place ngwaci/nduma or extra greens at post-workout lunch to replenish muscle glycogen.",
  },
  {
    day: "Wednesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Lower Body Strength & Visceral Burn",
    vTaperTarget: "Quads, Hamstrings, Glutes, Anti-Rotation Core",
    exercises: [
      "Goblet / Barbell Back Squat — 4 x 6–8",
      "Romanian Deadlift (RDL) — 4 x 8–10",
      "Walking Lunges — 3 x 12/leg",
      "Standing Calf Raises — 3 x 15",
      "Plank with Shoulder Taps — 3 x 45s",
    ],
    mealTimingNote:
      "Wait 48 hours after heavy leg squats or deadlifts before taking an iron (ferritin) blood test. Eat potassium greens and beef or mbuzi today.",
  },
  {
    day: "Thursday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Active Recovery & Insulin Reset",
    vTaperTarget: "10,000 Steps + Thoracic Mobility",
    exercises: [
      "45 min brisk outdoor walk (zone 2 fat oxidation)",
      "10 min thoracic spine & shoulder capsule mobility",
      "Deep diaphragmatic breathing (cortisol reduction)",
    ],
    mealTimingNote:
      "Rest Day: Tier 3 drops under <45g net carbs; focus on sagaa/kunde, coconut cream, and eggs.",
  },
  {
    day: "Friday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "V-Taper Hypertrophy (Back, Delts & Chest)",
    vTaperTarget: "Shoulder-to-Waist Ratio Expansion",
    exercises: [
      "Neutral-Grip Chin-Ups — 4 x 8–12",
      "Incline Flyes / Cable Crossovers — 3 x 12",
      "Seated DB Lateral Raises (Drop Set) — 4 x 15",
      "Straight-Arm Lat Pulldowns — 3 x 12–15",
      "Hammer Curls + Overhead Tricep Ext — 3 x 12",
    ],
    mealTimingNote:
      "Hit daily protein floor with Nile perch/tilapia + beef/mbuzi + 5-spice recovery meal.",
  },
  {
    day: "Saturday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Conditioning, Arms & Core Tightening",
    vTaperTarget: "Transverse Abdominis + Metabolic Conditioning",
    exercises: [
      "Kettlebell Swings or Farmers Carries — 4 x 40m",
      "Pull-Ups + Push-Up Superset — 3 x AMRAP",
      "Dead Bugs & Side Planks — 3 x 40s/side",
      "20 min incline walk or light jog",
    ],
    mealTimingNote:
      "Hydrate with lemon + sea salt. Enjoy kienyeji greens with coconut cream & avocado.",
  },
  {
    day: "Sunday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Sunday Fasted Walk & Waist Check",
    vTaperTarget: "Morning Waist Measurement + Weekly Meal Prep",
    exercises: [
      "Morning fasted weigh-in & waist check",
      "40 min easy sun walk + weekly Market shopping",
    ],
    mealTimingNote:
      "Rest Day: Review your 7-day plan and prep soaked beans (Tier 1) or market greens for the week.",
  },
];

export const WEEKLY_GLUTES_SPLIT: WorkoutDayPlan[] = [
  {
    day: "Monday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Heavy Glutes & Hip Thrust Anchor",
    vTaperTarget: "Gluteus Maximus, Glute Medius, Upper Hamstrings",
    exercises: [
      "Barbell / Smith Hip Thrust — 4 x 8–10 (2s pause at top)",
      "Bulgarian Split Squats (Glute Bias) — 3 x 10/leg",
      "Cable or Banded Glute Kickbacks — 3 x 15/leg",
      "Seated Hip Abductions — 4 x 15–20",
      "Dead Bugs (Deep Core) — 3 x 12",
    ],
    mealTimingNote:
      "Post-workout lunch prioritizes high leucine protein (chicken/beef/eggs) + potassium greens for glute hypertrophy.",
  },
  {
    day: "Tuesday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Upper Back, Shoulders & Waistline Posture",
    vTaperTarget: "Lats, Mid-Back & Delts (Hourglass Contrast)",
    exercises: [
      "Lat Pulldown / Assisted Pull-Ups — 3 x 10–12",
      "Seated Cable Row — 3 x 12",
      "DB Lateral Raises — 4 x 15",
      "Incline DB Press — 3 x 10",
      "Pallof Anti-Rotation Press — 3 x 12/side",
    ],
    mealTimingNote:
      "Maintain steady protein intake and 7–10 cups greens with coconut cream & 5-spice blend.",
  },
  {
    day: "Wednesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Posterior Chain: RDLs & Glute Shelf",
    vTaperTarget: "Glute-Ham Tie-In & Lower-Body Power",
    exercises: [
      "Dumbbell / Barbell Romanian Deadlift — 4 x 8–10",
      "Sumo Goblet Squat — 3 x 10–12",
      "45° Glute-Focused Back Extensions — 3 x 15",
      "Single-Leg Glute Bridge — 3 x 12/leg",
      "Side Planks — 3 x 40s/side",
    ],
    mealTimingNote:
      "Heavy posterior chain day: Tier 2/3 can allocate post-lift ngwaci/nduma at lunch. Hold Ferritin lab draws 48 hrs.",
  },
  {
    day: "Thursday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Active Recovery & Pelvic Mobility",
    vTaperTarget: "Hip Flexor Opening + 10,000 Steps",
    exercises: [
      "45 min brisk walk (zone 2 fat burn)",
      "12 min hip flexor, piriformis & ankle mobility",
      "Light glute activation band walks",
    ],
    mealTimingNote:
      "Rest Day: Lower net carbs (<45g in Tier 3), focus on sagaa, avocado & kienyeji eggs.",
  },
  {
    day: "Friday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Glute Hypertrophy & Shape Pump",
    vTaperTarget: "Upper Glute Shelf & Outer Sweep",
    exercises: [
      "Kas Glute Bridge / Heavy Hip Thrust — 4 x 10–12",
      "Step-Ups (High Box, Controlled Eccentric) — 3 x 10/leg",
      "B-Stance RDLs — 3 x 12/leg",
      "Frog Pumps / Banded Abduction Burnout — 3 x 25",
      "Hanging Leg Raises — 3 x 12",
    ],
    mealTimingNote:
      "Hit protein target + natural Vitamin C (guava/lemon) to support collagen and tissue recovery.",
  },
  {
    day: "Saturday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Metabolic Glute Conditioning & Core",
    vTaperTarget: "Core Tightening + Glute Endurance",
    exercises: [
      "Kettlebell Swings (Hip Snap Focus) — 4 x 15",
      "Walking Lunges (Long Stride) — 3 x 12/leg",
      "Incline Treadmill / Hill Walk — 20 min",
      "Vacuums & Bird-Dogs — 3 x 12",
    ],
    mealTimingNote:
      "Hydrate with sea salt + lemon water; pair dinner beef/mbuzi with coconut cream greens.",
  },
  {
    day: "Sunday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Sunday Walk, Waist & Hip Check",
    vTaperTarget: "Scale Weight, Waist & Glute/Hip Measurement",
    exercises: [
      "Morning fasted weigh-in & hip/waist tape check",
      "40 min recovery walk + weekly Market prep",
    ],
    mealTimingNote:
      "Review weekly calorie & protein consistency for your chosen goal.",
  },
];

export const WEEKLY_BALANCED_SPLIT: WorkoutDayPlan[] = [
  {
    day: "Monday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Full-Body Strength A (Squat + Push + Pull)",
    vTaperTarget: "Total-Body Strength & Metabolic Rate",
    exercises: [
      "Back / Goblet Squat — 4 x 8",
      "Incline DB Press — 4 x 8–10",
      "Single-Arm Row — 3 x 10/side",
      "Plank Variations — 3 x 45s",
    ],
    mealTimingNote: "Prioritize post-workout protein + electrolytes.",
  },
  {
    day: "Tuesday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Conditioning & Mobility",
    vTaperTarget: "Cardiovascular Endurance & Core",
    exercises: [
      "30 min Zone 2 incline walk or cycling",
      "Kettlebell Carries — 4 x 40m",
      "Dead Bugs & Side Planks — 3 x 12",
    ],
    mealTimingNote: "Hydrate with lemon + sea salt; stay inside calorie target.",
  },
  {
    day: "Wednesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Full-Body Strength B (Hinge + Overhead + Pulldown)",
    vTaperTarget: "Posterior Chain & Upper Frame",
    exercises: [
      "Romanian Deadlift — 4 x 8–10",
      "Overhead Press — 3 x 8–10",
      "Lat Pulldown / Pull-Ups — 4 x 8–10",
      "Lunges — 3 x 10/leg",
    ],
    mealTimingNote: "Post-lift meal includes beef/fish + greens + avocado.",
  },
  {
    day: "Thursday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Active Recovery Walk",
    vTaperTarget: "10,000 Steps + Insulin Sensitivity",
    exercises: ["45 min brisk walk", "Full-body stretching 10 min"],
    mealTimingNote: "Rest day low-carb focus.",
  },
  {
    day: "Friday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Full-Body Hypertrophy (Glutes, Chest, Back, Delts)",
    vTaperTarget: "Balanced Athletic Proportions",
    exercises: [
      "Hip Thrusts — 3 x 10–12",
      "Push-Ups / Dips — 3 x 12",
      "Chest-Supported Row — 3 x 12",
      "Lateral Raises — 4 x 15",
    ],
    mealTimingNote: "Meet full daily protein goal + Vitamin C.",
  },
  {
    day: "Saturday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Arms, Core & Outdoor Cardio",
    vTaperTarget: "Arm Definition & Visceral Fat Burn",
    exercises: [
      "Bicep Curls + Tricep Pushdowns — 3 x 12",
      "Hanging Knee Raises — 3 x 15",
      "25 min brisk hill walk",
    ],
    mealTimingNote: "Consistent hydration and anti-inflammatory 5-spice meal.",
  },
  {
    day: "Sunday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Sunday Fasted Walk & Measurement Check",
    vTaperTarget: "Weekly Progress Review",
    exercises: ["Morning weigh-in & waist check", "40 min relaxed walk"],
    mealTimingNote: "Prep weekly Kenyan greens and proteins.",
  },
];

export const WEEKLY_UPPER_CHEST_ARMS_SPLIT: WorkoutDayPlan[] = [
  {
    day: "Monday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Incline Chest & Front/Side Delts",
    vTaperTarget: "Upper Pectorals, Clavicular Shelf, Medial Delts",
    exercises: [
      "30° Incline Barbell / DB Press — 4 x 6–10",
      "Weighted Dips (Chest Lean) — 3 x 8–12",
      "Low-to-High Cable Flyes — 3 x 12–15",
      "Cable Lateral Raises — 4 x 15",
      "Hanging Leg Raises — 3 x 12–15",
    ],
    mealTimingNote: "Hit post-lift complete protein within 90 minutes with potassium greens.",
  },
  {
    day: "Tuesday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Arm Specialization (Biceps, Triceps & Forearms)",
    vTaperTarget: "Long Head Triceps, Brachialis, Peak Biceps",
    exercises: [
      "Incline Dumbbell Curls — 4 x 10–12",
      "Overhead Cable Tricep Extensions — 4 x 10–12",
      "Hammer Curls + Rope Pushdowns — 3 x 12–15",
      "Weighted Chin-Ups (Close Supinated) — 3 x 8–10",
    ],
    mealTimingNote: "Steady electrolytes (lemon + sea salt) improve arm pump on low-carb days.",
  },
  {
    day: "Wednesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Lower Body Strength & Back Width",
    vTaperTarget: "Quads, Hamstrings & Upper Lats",
    exercises: [
      "Front Squat / Hack Squat — 4 x 6–8",
      "Romanian Deadlift — 3 x 8–10",
      "Wide-Grip Lat Pulldown — 4 x 10–12",
      "Standing Calf Raises — 3 x 15",
    ],
    mealTimingNote: "Heavy lower-body demand: ideal day for post-workout sweet potato/nduma if in Tier 2/3.",
  },
  {
    day: "Thursday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Active Recovery Walk",
    vTaperTarget: "9,000+ Steps & Elbow/Shoulder Mobility",
    exercises: ["40 min brisk walk", "Band pull-aparts & forearm stretching"],
    mealTimingNote: "Rest day low-carb anchor with greens and eggs/avocado.",
  },
  {
    day: "Friday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Upper Back, Rear Delts & Upper Chest Pump",
    vTaperTarget: "3D Shoulder Cap & Upper Chest Density",
    exercises: [
      "Incline Smith / DB Press — 3 x 10–12",
      "Chest-Supported Row — 4 x 10",
      "Seated Lateral Raise Drop Set — 4 x 15",
      "Face Pulls — 4 x 15",
      "EZ-Bar Curls + Skullcrushers — 3 x 12",
    ],
    mealTimingNote: "Ensure full protein goal (beef/fish/eggs) plus Vitamin C recovery fruit.",
  },
  {
    day: "Saturday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Arms Touch-Up, Core & Conditioning",
    vTaperTarget: "Arm Definition & Waist Control",
    exercises: [
      "Cable Bicep + Tricep Superset — 3 x 15",
      "Farmers Carries — 4 x 40m",
      "25 min incline walk",
    ],
    mealTimingNote: "Hydrate well and prioritize greens cooked in coconut cream.",
  },
  {
    day: "Sunday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Sunday Fasted Walk & Measurement Check",
    vTaperTarget: "Waist, Arm & Weight Progress",
    exercises: ["Morning weigh-in & tape check", "40 min relaxed walk"],
    mealTimingNote: "Review weekly calorie adherence and prepare next week's meals.",
  },
];

export const WEEKLY_WAIST_SHRED_SPLIT: WorkoutDayPlan[] = [
  {
    day: "Monday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Heavy Compound Density & Core Bracing",
    vTaperTarget: "Muscle Retention + High Caloric Output",
    exercises: [
      "Goblet / Barbell Squat — 4 x 8",
      "Weighted Pull-Ups / Pulldown — 4 x 8–10",
      "Incline DB Press — 3 x 10",
      "Ab Wheel / Pallof Press — 3 x 12",
    ],
    mealTimingNote: "High protein to protect lean mass while burning visceral fat.",
  },
  {
    day: "Tuesday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Zone-2 Fat Oxidation & Transverse Core",
    vTaperTarget: "Visceral Lipolysis & Waist Tightening",
    exercises: [
      "45 min brisk incline treadmill / hill walk (65–70% HRmax)",
      "Stomach Vacuums — 4 x 30s holds",
      "Dead Bugs & Side Planks — 3 x 45s",
    ],
    mealTimingNote: "Keep net carbs strictly under rest-day cap with fiber-rich Kenyan greens.",
  },
  {
    day: "Wednesday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Posterior Chain & Upper Back",
    vTaperTarget: "Hamstrings, Glutes & Posture Contrast",
    exercises: [
      "Romanian Deadlift — 4 x 8–10",
      "Single-Arm Row — 3 x 10/side",
      "Walking Lunges — 3 x 12/leg",
      "Lateral Raises — 4 x 15",
    ],
    mealTimingNote: "Prioritize electrolytes and lean-cut proteins + steamed sukuma/cabbage.",
  },
  {
    day: "Thursday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "10,000+ Step Insulin Reset Day",
    vTaperTarget: "NEAT Expenditure & Cortisol Control",
    exercises: ["50 min outdoor brisk walk", "10 min hip & thoracic mobility"],
    mealTimingNote: "Lower calorie rest-day cycling target keeps weekly deficit effortless.",
  },
  {
    day: "Friday",
    isTrainingDay: true,
    isHeavyLift: true,
    focusTitle: "Metabolic Upper Body & Conditioning",
    vTaperTarget: "Shoulders, Back & Waist-to-Shoulder Ratio",
    exercises: [
      "Overhead Press — 4 x 8–10",
      "Chin-Ups / Lat Pulldown — 4 x 10",
      "Kettlebell Swings — 4 x 15",
      "Hanging Knee Raises — 3 x 15",
    ],
    mealTimingNote: "Post-workout protein meal with lemon & guava for oxidative recovery.",
  },
  {
    day: "Saturday",
    isTrainingDay: true,
    isHeavyLift: false,
    focusTitle: "Sled / Carry Conditioning & Hill Walk",
    vTaperTarget: "Stubborn Belly Fat Mobilization",
    exercises: [
      "Heavy Farmers Carries — 5 x 40m",
      "30 min hill walk or cycling intervals",
      "Plank + Bird-Dog Circuit — 3 rounds",
    ],
    mealTimingNote: "Zero liquid calories; focus on high-volume greens and whole proteins.",
  },
  {
    day: "Sunday",
    isTrainingDay: false,
    isHeavyLift: false,
    focusTitle: "Sunday Fasted Waist & Weight Check",
    vTaperTarget: "Waist-to-Height Ratio Audit",
    exercises: ["Fasted morning waist & scale check", "45 min easy sunlight walk"],
    mealTimingNote: "Review weekly pace against backend calorie targets.",
  },
];

const SINGLE_FOCUS_MAP: Record<PhysiqueFocus, WorkoutDayPlan[]> = {
  v_taper: WEEKLY_V_TAPER_SPLIT,
  glutes_lower: WEEKLY_GLUTES_SPLIT,
  balanced: WEEKLY_BALANCED_SPLIT,
  upper_chest_arms: WEEKLY_UPPER_CHEST_ARMS_SPLIT,
  waist_shred_athletic: WEEKLY_WAIST_SHRED_SPLIT,
};

export function formatPhysiqueFocusLabels(focuses: PhysiqueFocus[]): string {
  const labelMap: Record<PhysiqueFocus, string> = {
    v_taper: "Upper V-Taper",
    glutes_lower: "Glutes & Lower",
    upper_chest_arms: "Chest & Arms",
    waist_shred_athletic: "Waist & Core Cut",
    balanced: "Balanced",
  };
  const unique = Array.from(new Set(focuses));
  if (unique.length === 0) return "Upper V-Taper";
  return unique.map((f) => labelMap[f]).join(" + ");
}

export function getWorkoutSplitForFocus(
  focusInput: PhysiqueFocus | PhysiqueFocus[],
  trainingDaysPerWeek: number
): WorkoutDayPlan[] {
  const focuses = Array.from(
    new Set(Array.isArray(focusInput) ? focusInput : [focusInput])
  ).filter((f): f is PhysiqueFocus => f in SINGLE_FOCUS_MAP);

  const activeFocuses: PhysiqueFocus[] = focuses.length > 0 ? focuses : ["v_taper"];

  let base: WorkoutDayPlan[];
  if (activeFocuses.length === 1) {
    base = SINGLE_FOCUS_MAP[activeFocuses[0]];
  } else {
    // Interleave training days across all selected focuses so every chosen muscle priority is hit
    const template = SINGLE_FOCUS_MAP[activeFocuses[0]];
    const trainingPoolByFocus = activeFocuses.map((f) =>
      SINGLE_FOCUS_MAP[f].filter((d) => d.isTrainingDay)
    );
    let liftIdx = 0;
    base = template.map((dayPlan) => {
      if (!dayPlan.isTrainingDay) return dayPlan;
      const focusIdx = liftIdx % activeFocuses.length;
      const pool = trainingPoolByFocus[focusIdx];
      const chosen = pool[Math.floor(liftIdx / activeFocuses.length) % pool.length];
      liftIdx++;
      return chosen
        ? {
            ...chosen,
            day: dayPlan.day,
          }
        : dayPlan;
    });
  }

  // Adjust active training days if user trains 0..7 days/week
  const clampedDays = Math.max(0, Math.min(7, trainingDaysPerWeek));
  let assigned = 0;
  return base.map((day) => {
    if (!day.isTrainingDay) {
      if (clampedDays >= 6 && day.day === "Thursday") {
        assigned++;
        return {
          ...day,
          isTrainingDay: true,
          focusTitle: "Extra Zone-2 Conditioning & Core",
          exercises: ["35 min brisk incline walk / bike", "Core stability circuit — 3 rounds"],
        };
      }
      if (clampedDays === 7 && day.day === "Sunday") {
        assigned++;
        return {
          ...day,
          isTrainingDay: true,
          focusTitle: "Active Mobility & Light Pump Session",
          exercises: ["30 min incline walk", "20 min weak-point isolation & core"],
        };
      }
      return day;
    }
    assigned++;
    if (assigned > clampedDays) {
      return {
        ...day,
        isTrainingDay: false,
        isHeavyLift: false,
        focusTitle: "Rest & Active Recovery Walk",
        exercises: ["40 min easy walk", "Light mobility & stretching"],
      };
    }
    return day;
  });
}

export const PROTOCOL_ROTATION_PHASES = [
  {
    weeks: "Weeks 1 – 4",
    phase: "Phase 1 · Insulin & Inflammation Reset",
    goal: "Eliminate refined seed oils, white ugali & sugars; hit 7–10 cups greens + daily protein target.",
  },
  {
    weeks: "Weeks 5 – 8",
    phase: "Phase 2 · Targeted Physique Recomposition",
    goal: "Progressive overload on your chosen focus (V-Taper, Glutes, or Balanced) while tracking scale & waist weekly.",
  },
  {
    weeks: "Weeks 9 – 12",
    phase: "Phase 3 · Biomarker Audit & Tier Upgrade",
    goal: "Re-test fasting insulin, hs-CRP & any borderline minerals after 6-week food-first cycle; taper supplements if normalized.",
  },
];
