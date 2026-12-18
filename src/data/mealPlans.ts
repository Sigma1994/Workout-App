import { DayMeals, TierId } from "../types";

export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type DayName = (typeof DAYS_OF_WEEK)[number];

function item(prefix: string, foodId: string, grams: number, idx: number) {
  return {
    instanceId: `${prefix}-${idx}-${foodId}`,
    foodId,
    grams,
  };
}

const GREENS_ROTATION = ["sagaa", "kunde", "managu", "terere", "sukuma_wiki", "sagaa", "kunde"] as const;
const SECONDARY_GREENS = ["sukuma_wiki", "managu", "terere", "kunde", "sagaa", "cabbage_green", "managu"] as const;

export function buildWeekTemplatesForTier(tierId: TierId): Record<DayName, DayMeals> {
  const week = {} as Record<DayName, DayMeals>;

  DAYS_OF_WEEK.forEach((day, dIdx) => {
    const greenA = GREENS_ROTATION[dIdx];
    const greenB = SECONDARY_GREENS[dIdx];
    const key = `t${tierId}-d${dIdx}`;

    if (tierId === 1) {
      // Tier 1: KES 10k/mo (~KES 333/day) | ~2,450 kcal | 140-150g Protein | ~130-155g Net Carbs (<200g total)
      // Uses Brown Ugali (135g), soaked ndengu/kamande/njahi, eggs, chicken liver, matumbo, beef on bone, mala, guava + lemon
      const legume = dIdx % 3 === 0 ? "kamande" : dIdx % 3 === 1 ? "ndengu" : "njahi";
      const tuber = dIdx % 2 === 0 ? "ngwaci" : "nduma";
      const dinnerProtein = dIdx % 3 === 1 ? "beef_on_bone" : "beef_matumbo";
      const dinnerProteinGrams = dinnerProtein === "beef_on_bone" ? 90 : 115;

      week[day] = {
        breakfast: [
          item(`${key}-b`, "eggs_standard", 150, 1), // 3 eggs
          item(`${key}-b`, tuber, 180, 2),
          item(`${key}-b`, greenB, 130, 3),
          item(`${key}-b`, "beef_tallow", 30, 4),
          item(`${key}-b`, "fresh_lemon", 30, 5),
        ],
        lunch: [
          item(`${key}-l`, "chicken_liver", 140, 1),
          item(`${key}-l`, legume, 230, 2),
          item(`${key}-l`, greenA, 150, 3),
          item(`${key}-l`, "groundnuts_roasted", 55, 4),
          item(`${key}-l`, "raw_guava", 80, 5),
          item(`${key}-l`, "beef_tallow", 20, 6),
        ],
        dinner: [
          item(`${key}-d`, dinnerProtein, dinnerProteinGrams, 1),
          item(`${key}-d`, "brown_ugali", 135, 2),
          item(`${key}-d`, greenA, 150, 3),
          item(`${key}-d`, "cabbage_green", 120, 4), // Boiled/steamed greens batch
          item(`${key}-d`, "coconut_cream", 15, 5),
          item(`${key}-d`, "recomp_5_spice", 10, 6),
          item(`${key}-d`, "hass_avocado", 90, 7),
          item(`${key}-d`, "fermented_mala", 35, 8),
        ],
      };
    } else if (tierId === 2) {
      // Tier 2: KES 20k/mo (~KES 667/day) | ~2,480 kcal | ~150g Protein | ~75-95g Net Carbs
      // Drops grains & daily legumes; keeps post-workout tubers, tilapia, chicken thighs, beef stew, mbuzi, coconut cream, ghee, pumpkin seeds
      const postLiftTuber = dIdx % 3 === 0 ? "ngwaci" : dIdx % 3 === 1 ? "nduma" : "matoke_green";
      const tuberGrams = postLiftTuber === "matoke_green" ? 120 : 155;
      const lunchProtein = dIdx % 2 === 0 ? "tilapia_whole" : "chicken_thighs";
      const dinnerProtein = dIdx % 3 === 0 ? "mbuzi_stew" : dIdx % 3 === 1 ? "beef_on_bone" : "ox_liver";

      week[day] = {
        breakfast: [
          item(`${key}-b`, "eggs_standard", 200, 1), // 4 eggs
          item(`${key}-b`, greenB, 170, 2),
          item(`${key}-b`, "hass_avocado", 150, 3),
          item(`${key}-b`, "butter_salted", 20, 4),
          item(`${key}-b`, "fresh_lemon", 35, 5),
        ],
        lunch: [
          item(`${key}-l`, lunchProtein, 200, 1),
          item(`${key}-l`, postLiftTuber, tuberGrams, 2),
          item(`${key}-l`, greenA, 190, 3),
          item(`${key}-l`, "coconut_cream", 55, 4),
          item(`${key}-l`, "pumpkin_seeds", 35, 5),
          item(`${key}-l`, "raw_guava", 90, 6),
        ],
        dinner: [
          item(`${key}-d`, dinnerProtein, 190, 1),
          item(`${key}-d`, greenA, 190, 2),
          item(`${key}-d`, "cabbage_green", 140, 3), // Steamed/boiled cabbage
          item(`${key}-d`, "tomatoes", 90, 4),
          item(`${key}-d`, "red_onions", 40, 5),
          item(`${key}-d`, "ghee_grass_fed", 22, 6),
          item(`${key}-d`, "recomp_5_spice", 15, 7),
        ],
      };
    } else if (tierId === 3) {
      // Tier 3: KES 35k/mo (~KES 1,167/day) | ~2,480 kcal | ~155g Protein | <45g Net Carbs (Rest) / ~55-65g (Heavy Lift)
      // Kienyeji eggs, aged cheddar, Greek yogurt, Nile perch/tilapia, mbuzi ribs, ox liver, macadamia, broccoli/cauliflower + kunde/sagaa
      const lunchProtein = dIdx % 2 === 0 ? "nile_perch" : "chicken_thighs";
      const dinnerProtein = dIdx % 3 === 0 ? "mbuzi_chops" : dIdx % 3 === 1 ? "beef_sirloin" : "ox_liver";

      week[day] = {
        breakfast: [
          item(`${key}-b`, "eggs_kienyeji", 200, 1), // 4 kienyeji eggs
          item(`${key}-b`, "aged_cheddar", 40, 2),
          item(`${key}-b`, greenB, 170, 3),
          item(`${key}-b`, "ghee_grass_fed", 18, 4),
          item(`${key}-b`, "fresh_lemon", 35, 5),
        ],
        lunch: [
          item(`${key}-l`, lunchProtein, 200, 1),
          item(`${key}-l`, "broccoli", 140, 2),
          item(`${key}-l`, greenA, 180, 3),
          item(`${key}-l`, "hass_avocado", 160, 4),
          item(`${key}-l`, "greek_yogurt", 100, 5),
          item(`${key}-l`, "raw_guava", 80, 6),
        ],
        dinner: [
          item(`${key}-d`, dinnerProtein, 185, 1),
          item(`${key}-d`, "cauliflower", 140, 2),
          item(`${key}-d`, greenA, 170, 3),
          item(`${key}-d`, "coconut_cream", 65, 4),
          item(`${key}-d`, "macadamia_nuts", 30, 5),
          item(`${key}-d`, "recomp_5_spice", 15, 6),
        ],
      };
    } else {
      // Tier 4: KES 50k/mo Cap (~KES 1,667/day) | ~2,500 kcal | ~155g Protein | 20-40g Net Carbs (<55g total)
      // Optimal Kenyan Healthy Keto (Dr. Berg Adapted) + 7-10 cups/day greens + ribeye/mbuzi/Nile perch + kienyeji eggs + 75g guava + 1 lemon
      const lunchFishOrBird = dIdx % 3 === 0 ? "nile_perch" : dIdx % 3 === 1 ? "mackerel" : "chicken_capon";
      const dinnerCut = dIdx % 3 === 0 ? "beef_ribeye" : dIdx % 3 === 1 ? "mbuzi_chops" : "beef_sirloin";

      week[day] = {
        breakfast: [
          item(`${key}-b`, "eggs_kienyeji", 200, 1), // 4 kienyeji eggs
          item(`${key}-b`, "hass_avocado", 180, 2),
          item(`${key}-b`, greenB, 170, 3),
          item(`${key}-b`, "ghee_grass_fed", 20, 4),
          item(`${key}-b`, "fresh_lemon", 35, 5), // 1 whole lemon
        ],
        lunch: [
          item(`${key}-l`, lunchFishOrBird, 190, 1),
          item(`${key}-l`, greenA, 180, 2),
          item(`${key}-l`, "broccoli", 110, 3),
          item(`${key}-l`, "evoo", 22, 4),
          item(`${key}-l`, "macadamia_nuts", 35, 5),
          item(`${key}-l`, "raw_guava", 75, 6), // 75g guava = ~5.9g net carbs, 171mg Vit C
        ],
        dinner: [
          item(`${key}-d`, dinnerCut, 185, 1),
          item(`${key}-d`, "cauliflower", 120, 2),
          item(`${key}-d`, "courgette", 110, 3),
          item(`${key}-d`, greenA, 160, 4),
          item(`${key}-d`, "coconut_cream", 65, 5), // 1 full 65ml sachet
          item(`${key}-d`, "recomp_5_spice", 12, 6),
        ],
      };
    }
  });

  return week;
}
