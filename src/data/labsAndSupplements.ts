import { DeficiencySeverity, KenyanCity, LabBiomarkerRecord } from "../types";

export interface DiagnosticTestInfo {
  id: LabBiomarkerRecord["id"];
  biomarkerGroup: string;
  kenyanLabTestName: string;
  priorityTier: "core" | "mineral" | "metabolic";
  costRangeKes: string;
  minCostKes: number;
  maxCostKes: number;
  turnaroundNairobi: string;
  turnaroundOtherCities: string;
  outsourceOutsideNairobi: boolean;
  prepRules: string;
  kenyanLabReality: string;
  kenyaResearchPrevalence: string;
  dietaryFeasibility: "diet_easy" | "diet_moderate" | "diet_hard";
  dietaryVsSyntheticNote: string;
  optimalRangeLabel: string;
  unit: string;
  defaultSampleValue: number;
  foodFirstTitle: string;
  foodFirstProtocol: string;
  foodFirstDailyKesDelta: string;
}

export interface CityLabDirectory {
  city: KenyanCity;
  label: string;
  summary: string;
  providers: Array<{
    name: string;
    address: string;
    bestFor: string;
    pricingTier: string;
    phoneOrNote: string;
  }>;
}

export interface SupplementProduct {
  id: string;
  biomarkerId: LabBiomarkerRecord["id"];
  name: string;
  brandExample: string;
  dosageProtocol: string;
  packSizeAndCostKes: string;
  dailyCostKes: number;
  monthlyCostKes: number;
  durationWeeks: string;
  kenyanPharmacyReality: string;
  isSyntheticEssentialWhenLow: boolean;
}

export const CITY_LAB_DIRECTORIES: Record<KenyanCity, CityLabDirectory> = {
  nairobi: {
    city: "nairobi",
    label: "Nairobi",
    summary: "All 9 blood tests run locally with same-day turnaround for most panels.",
    providers: [
      {
        name: "Labtest Zote (Digital + Home Draw)",
        address: "Upper Hill & Nairobi-wide home/office phlebotomy",
        bestFor: "Transparent upfront KES pricing (Ferritin 3,490 · Vit D 3,490 · Lipid 3,490 · Zinc 4,790)",
        pricingTier: "Mid · Transparent Fixed",
        phoneOrNote: "Book online; nurse visits your apartment or office",
      },
      {
        name: "Cerba Lancet Kenya (Main Reference Lab)",
        address: "5th Avenue Office Suites, Upper Hill (plus Parklands, CBD, Rongai, Buruburu)",
        bestFor: "Trace-element royal-blue Zinc tubes, Corrected Calcium, Insulin & ISO 15189 accuracy",
        pricingTier: "Standard Private",
        phoneOrNote: "0703 061 000 · Main national hub",
      },
      {
        name: "Eumake Diagnostic Laboratories",
        address: "Upper Hill / CBD Medical Plazas",
        bestFor: "Ultrasensitive hs-CRP (KES 2,850), Vitamin D (KES 3,500) & wellness bundles",
        pricingTier: "Value – Mid",
        phoneOrNote: "Same-day email/WhatsApp PDF results",
      },
      {
        name: "Metropolis Star Lab Kenya",
        address: "3rd Parklands Ave & Upper Hill",
        bestFor: "Routine Serum Magnesium, UEC, Ferritin & bundled wellness panels",
        pricingTier: "Value – Mid",
        phoneOrNote: "0730 490 000 · Fast walk-in queues",
      },
      {
        name: "Aga Khan University Hospital Lab",
        address: "3rd Parklands Ave (plus Yaya, Westgate, Village Market, Capital Centre outreach)",
        bestFor: "Hospital-grade clinical verification & comprehensive lipid/insulin panels",
        pricingTier: "Premium Hospital",
        phoneOrNote: "0111 011 888 · Multiple mall outreach clinics",
      },
    ],
  },
  mombasa: {
    city: "mombasa",
    label: "Mombasa",
    summary: "UEC, Magnesium, Ferritin, Lipids & CRP run same-day locally. Serum Zinc & Insulin route to Nairobi (2–4 days).",
    providers: [
      {
        name: "Aga Khan Hospital Mombasa Lab",
        address: "Vanga Road (off Nyerere Ave), Kizingo (plus Nyali & Bamburi centres)",
        bestFor: "Full UEC, Magnesium, Ferritin, Lipids & Corrected Calcium on-site",
        pricingTier: "Hospital Standard",
        phoneOrNote: "Nyali centre convenient before work",
      },
      {
        name: "Metropolis Star Lab Mombasa",
        address: "Mukdeep Tower, Ground Floor, Opposite Aga Khan Hospital, Vanga Rd",
        bestFor: "Fast walk-in Serum Magnesium, UEC, CRP & Lipid Profile",
        pricingTier: "Value – Mid",
        phoneOrNote: "Compare bundle vs Aga Khan across the street",
      },
      {
        name: "Cerba Lancet Kenya — Mombasa Hub",
        address: "Mombasa Island / Nyali collection hub",
        bestFor: "Trace-element Zinc & Fasting Insulin (couriers safely to Nairobi hub)",
        pricingTier: "Standard Private",
        phoneOrNote: "mombasa@lancet.co.ke · Confirm Zinc tube stock first",
      },
    ],
  },
  kisumu: {
    city: "kisumu",
    label: "Kisumu",
    summary: "UEC, Calcium, Magnesium, Ferritin & Lipids run on-site. Zinc & Fasting Insulin take 2–3 days via Nairobi.",
    providers: [
      {
        name: "Cerba Lancet Kenya — Kisumu",
        address: "Tuffoam Mall, 1st Floor, Jomo Kenyatta Hwy / Busia Rd",
        bestFor: "Full mineral & metabolic draws including trace-element Zinc dispatch",
        pricingTier: "Standard Private",
        phoneOrNote: "0722 134 244 · Call ahead for morning fasting draw",
      },
      {
        name: "Aga Khan Hospital Kisumu Lab",
        address: "Jairo Street / Doctors Plaza, Milimani",
        bestFor: "Same-day UEC, Corrected Calcium, Ferritin & Lipid Profile",
        pricingTier: "Hospital Standard",
        phoneOrNote: "Reliable early morning phlebotomy (7:00am)",
      },
      {
        name: "Metropolis Star Lab Kisumu",
        address: "Oginga Odinga Road (next to Quintons Pharmacy / Reinsurance Plaza)",
        bestFor: "Budget-friendly individual Serum Magnesium, CRP & UEC",
        pricingTier: "Value – Mid",
        phoneOrNote: "Walk-in friendly; 2–4 hr email turnaround",
      },
    ],
  },
  nakuru: {
    city: "nakuru",
    label: "Nakuru",
    summary: "Routine chemistry (UEC, Mg, Ca, Lipids, CRP) runs in town; Ferritin/Vit D/Zinc may take 1–3 days.",
    providers: [
      {
        name: "Cerba Lancet Kenya — Nakuru",
        address: "Westside Mall, 2nd Floor, Kenyatta Avenue, Nakuru CBD",
        bestFor: "Best town access for Vitamin D, Fasting Insulin, Zinc & Ferritin",
        pricingTier: "Standard Private",
        phoneOrNote: "0703 928 969 · Central CBD parking",
      },
      {
        name: "Aga Khan Medical Centre Nakuru",
        address: "Kenyatta Avenue / West Road",
        bestFor: "Routine UEC, Corrected Calcium, Lipid Profile & CBC",
        pricingTier: "Hospital Standard",
        phoneOrNote: "Confirm specialized hormones/Zinc routing before fast",
      },
      {
        name: "Mediheal / Evans Sunrise Labs",
        address: "Nakuru Milimani / CBD Medical District",
        bestFor: "Same-day electrolytes, CBC & lipid checks",
        pricingTier: "Mid Hospital",
        phoneOrNote: "24-hr hospital lab access",
      },
    ],
  },
  eldoret: {
    city: "eldoret",
    label: "Eldoret",
    summary: "Routine UEC, Mg, Ca, CRP & Lipids run same-day. Trace-element Zinc & Vitamin D courier to Nairobi (2–3 days).",
    providers: [
      {
        name: "Cerba Lancet Kenya — Eldoret",
        address: "Grand Pri House (Sagaas Centre), Makasembo Road",
        bestFor: "Vitamin D, Ferritin, Fasting Insulin & trace-element Zinc dispatch",
        pricingTier: "Standard Private",
        phoneOrNote: "0714 403 655 · Near Regional Blood Transfusion Centre",
      },
      {
        name: "Mediheal Hospital Eldoret Lab",
        address: "Nandi Road, Eldoret",
        bestFor: "Same-day UEC, Corrected Calcium, CBC & Lipid Profile",
        pricingTier: "Mid – Premium Hospital",
        phoneOrNote: "Early morning fasting draws from 7:00am",
      },
      {
        name: "MTRH / AMPATH Reference Lab (Private Wing)",
        address: "Nandi Road / Eldoret Town",
        bestFor: "Accurate routine clinical chemistry & haemogram",
        pricingTier: "Public-Private / Value",
        phoneOrNote: "Lower fees; expect longer morning queues",
      },
    ],
  },
};

export const DIAGNOSTIC_TESTS: DiagnosticTestInfo[] = [
  {
    id: "potassium",
    biomarkerGroup: "Electrolytes & Kidney (UEC)",
    kenyanLabTestName: "UEC (Urea, Electrolytes & Creatinine)",
    priorityTier: "core",
    costRangeKes: "KES 2,450 – 2,875 (single K+: ~KES 850)",
    minCostKes: 2450,
    maxCostKes: 2875,
    turnaroundNairobi: "2 – 3 hours (Same-day)",
    turnaroundOtherCities: "2 – 4 hours (Same-day)",
    outsourceOutsideNairobi: false,
    prepRules: "Drink plain water before your draw. Avoid heavy gym sessions within 12 hours.",
    kenyanLabReality:
      "Run locally in every major Kenyan town. Dehydration or a hard workout right before your draw skews potassium and creatinine.",
    kenyaResearchPrevalence:
      "Urban Kenyan dietary surveys show most refined-grain diets hit under 2,200 mg/day of potassium vs the 3,500–4,700 mg/day target.",
    dietaryFeasibility: "diet_easy",
    dietaryVsSyntheticNote:
      "Dietary Priority: Kenyan pharmacy potassium pills are capped at 99 mg (tiny). 8–10 cups of sagaa/kunde + 1 avocado easily give 3,500+ mg/day.",
    optimalRangeLabel: "4.0 – 5.0 mmol/L",
    unit: "mmol/L",
    defaultSampleValue: 4.3,
    foodFirstTitle: "High-Potassium Kenyan Greens Plan",
    foodFirstProtocol: "Eat 8–10 cups of sagaa, kunde, managu, or sukuma plus 1 avocado, 1 guava, and sea salt daily.",
    foodFirstDailyKesDelta: "+KES 60–90/day",
  },
  {
    id: "magnesium",
    biomarkerGroup: "Magnesium",
    kenyanLabTestName: "Magnesium, Serum",
    priorityTier: "mineral",
    costRangeKes: "KES 750 – 1,500",
    minCostKes: 750,
    maxCostKes: 1500,
    turnaroundNairobi: "2 – 4 hours (Same-day)",
    turnaroundOtherCities: "Same-day at main town labs",
    outsourceOutsideNairobi: false,
    prepRules: "Fasting morning draw preferred. Pause any magnesium pills for 24 hours first.",
    kenyanLabReality:
      "Note: RBC (intracellular) Magnesium is NOT routinely available in Kenya—Kenyan labs run Serum Magnesium, which reflects <1% of body stores.",
    kenyaResearchPrevalence:
      "Recent East African urban adult intake studies link refined maize diets and stress to widespread sub-optimal magnesium intake (<300 mg/day).",
    dietaryFeasibility: "diet_moderate",
    dietaryVsSyntheticNote:
      "Diet + Optional Synthetic: Try 40g pumpkin seeds + kunde for 6 weeks. If cramps or poor sleep persist, Magnesium Bisglycinate (200–400mg) bridges the gap.",
    optimalRangeLabel: "0.80 – 1.00 mmol/L",
    unit: "mmol/L",
    defaultSampleValue: 0.84,
    foodFirstTitle: "Pumpkin Seed & Kienyeji Greens Mg Boost",
    foodFirstProtocol: "+40g raw pumpkin seeds (237mg Mg) + 30g macadamias + 4 cups kunde/sagaa daily.",
    foodFirstDailyKesDelta: "+KES 55–85/day",
  },
  {
    id: "calcium",
    biomarkerGroup: "Calcium + Albumin",
    kenyanLabTestName: "Corrected Calcium (incl. Albumin)",
    priorityTier: "mineral",
    costRangeKes: "KES 1,200 – 1,900 (Total Ca only: ~KES 1,290)",
    minCostKes: 1200,
    maxCostKes: 1900,
    turnaroundNairobi: "2 – 4 hours (Same-day)",
    turnaroundOtherCities: "Same-day at hospital/reference labs",
    outsourceOutsideNairobi: false,
    prepRules: "Ask explicitly for Albumin-Corrected Calcium; avoid tight prolonged tourniquet use.",
    kenyanLabReality:
      "Available nationwide. Total calcium without albumin can look falsely low when protein hydration shifts.",
    kenyaResearchPrevalence:
      "Kenyan adults skipping dairy and dark leafy greens often fall under 600 mg/day vs the 1,000 mg/day requirement.",
    dietaryFeasibility: "diet_easy",
    dietaryVsSyntheticNote:
      "Dietary Priority: Whole Kenyan foods beat pills—200g sagaa (484mg) + 20g simsim + mala/cheese hit 1,000mg safely without pill risks.",
    optimalRangeLabel: "2.25 – 2.55 mmol/L",
    unit: "mmol/L",
    defaultSampleValue: 2.38,
    foodFirstTitle: "Sagaa, Simsim & Fermented Dairy Ca",
    foodFirstProtocol: "+200g sagaa (484mg Ca) + 20g simsim + fermented mala or aged cheddar.",
    foodFirstDailyKesDelta: "+KES 40–65/day",
  },
  {
    id: "ferritin",
    biomarkerGroup: "Iron Storage",
    kenyanLabTestName: "Serum Ferritin + CBC (Haemogram)",
    priorityTier: "core",
    costRangeKes: "Ferritin: KES 3,400 – 3,500 · CBC: KES 800 – 1,500",
    minCostKes: 4200,
    maxCostKes: 5000,
    turnaroundNairobi: "Same-day (4 – 6 hours)",
    turnaroundOtherCities: "Same-day to 24 hrs",
    outsourceOutsideNairobi: false,
    prepRules: "Do not test while sick, inflamed, or within 48 hours of heavy leg training.",
    kenyanLabReality:
      "Available in all 5 major cities. Illness or sore muscles falsely raise ferritin temporarily—always pair with CBC.",
    kenyaResearchPrevalence:
      "2023–2025 Kenyan Ministry of Health data shows 26%–40% anaemia/iron depletion burden among women and non-liver eaters.",
    dietaryFeasibility: "diet_moderate",
    dietaryVsSyntheticNote:
      "Diet First, Synthetic When Confirmed (<25 ng/mL): Ox/chicken liver + guava absorbs strongly. Confirmed deficiency needs alternate-day Iron Bisglycinate.",
    optimalRangeLabel: "50 – 150 ng/mL (men) · 40 – 120 (women)",
    unit: "ng/mL",
    defaultSampleValue: 88,
    foodFirstTitle: "Heme Liver + Natural Vit C Pairing",
    foodFirstProtocol: "+150g ox or chicken liver 2–3x/week paired with fresh lemon/guava. Keep tea/coffee 90 min away.",
    foodFirstDailyKesDelta: "+KES 45–75/day",
  },
  {
    id: "zinc",
    biomarkerGroup: "Trace Elements",
    kenyanLabTestName: "Serum Zinc (Metal-Free Royal Blue Tube)",
    priorityTier: "mineral",
    costRangeKes: "KES 4,790 – 5,750",
    minCostKes: 4790,
    maxCostKes: 5750,
    turnaroundNairobi: "1 – 3 days",
    turnaroundOtherCities: "2 – 4 days (Couriered to Nairobi)",
    outsourceOutsideNairobi: true,
    prepRules: "Fast overnight (10 hrs) and avoid fish/seafood for 48 hours prior. Morning draw only.",
    kenyanLabReality:
      "Requires trace-element metal-free tube. Outside Nairobi, Lancet & Metropolis draw locally and fly samples to Nairobi.",
    kenyaResearchPrevalence:
      "Kenya Ministry of Health (2025) reports >80% risk of zinc inadequacy nationwide where meat intake is low and phytate grain intake is high.",
    dietaryFeasibility: "diet_moderate",
    dietaryVsSyntheticNote:
      "Diet Priority, Short Synthetic Burst If Confirmed: Grass-fed beef/mbuzi + liver + pumpkin seeds fix mild gaps; confirmed <9.5 needs 8–12 wks Zinc Picolinate.",
    optimalRangeLabel: "12.0 – 18.0 umol/L",
    unit: "umol/L",
    defaultSampleValue: 14.2,
    foodFirstTitle: "Grass-Fed Beef/Mbuzi & Pumpkin Seed Zn",
    foodFirstProtocol: "+250g beef or mbuzi 5x/week + 150g liver 2x/week + 30g pumpkin seeds.",
    foodFirstDailyKesDelta: "+KES 90–140/day",
  },
  {
    id: "vitamin_d",
    biomarkerGroup: "Hormone & Bone Vitamin",
    kenyanLabTestName: "25-OH Vitamin D",
    priorityTier: "mineral",
    costRangeKes: "KES 3,490 – 4,250",
    minCostKes: 3490,
    maxCostKes: 4250,
    turnaroundNairobi: "Same-day to 24 hrs",
    turnaroundOtherCities: "1 – 3 days (Hub dependent)",
    outsourceOutsideNairobi: true,
    prepRules: "No fasting needed. Note your weekly outdoor midday sun exposure.",
    kenyanLabReality:
      "Widely offered at Labtest Zote, Eumake, Lancet, and Aga Khan. Do not test 1,25-OH Vit D—always order 25-OH Vitamin D.",
    kenyaResearchPrevalence:
      "2023–2025 Kenyan urban adult assessments show >70% dietary Vitamin D inadequacy despite equatorial sun due to indoor office work.",
    dietaryFeasibility: "diet_hard",
    dietaryVsSyntheticNote:
      "Synthetic + Sunlight Recommended When Low: Food alone rarely supplies >400 IU/day. Pair 20m midday sun + kienyeji yolks with Vitamin D3+K2 (2,000–4,000 IU).",
    optimalRangeLabel: "40 – 65 ng/mL",
    unit: "ng/mL",
    defaultSampleValue: 42,
    foodFirstTitle: "Midday Sun + Kienyeji Egg Yolks & Mackerel",
    foodFirstProtocol: "20 min midday equatorial sun (11am–2pm) + 4 kienyeji eggs + fatty mackerel 2x/week.",
    foodFirstDailyKesDelta: "+KES 0–80/day",
  },
  {
    id: "hs_crp",
    biomarkerGroup: "Systemic Inflammation",
    kenyanLabTestName: "CRP / Ultrasensitive hs-CRP",
    priorityTier: "metabolic",
    costRangeKes: "Standard CRP: KES 2,400 · hs-CRP: KES 2,850",
    minCostKes: 2400,
    maxCostKes: 2850,
    turnaroundNairobi: "2 – 4 hours (Same-day)",
    turnaroundOtherCities: "Same-day (Standard CRP) · 1–2d (hs-CRP)",
    outsourceOutsideNairobi: false,
    prepRules: "Skip testing if you have a cold, fever, or recent tooth/skin infection.",
    kenyanLabReality:
      "Standard CRP (KES 2,400) is everywhere; ask specifically for Ultrasensitive hs-CRP (KES 2,850 at Eumake/Lancet) to measure below 3.0 mg/L accurately.",
    kenyaResearchPrevalence:
      "Rising urban Kenyan sedentary work and refined seed-oil/sugar intake drive elevated visceral inflammation (CRP > 1.5 mg/L).",
    dietaryFeasibility: "diet_easy",
    dietaryVsSyntheticNote:
      "100% Dietary & Lifestyle Fix: No pill beats cutting refined seed oils & white flour while using 5-spice turmeric + black pepper + ginger.",
    optimalRangeLabel: "< 1.0 mg/L",
    unit: "mg/L",
    defaultSampleValue: 0.7,
    foodFirstTitle: "Zero Seed Oils + 5-Spice Curcumin Protocol",
    foodFirstProtocol: "Cut salad/corn oil & white ugali; daily Manjano + Black Pepper + Ginger + Garlic + Dhania.",
    foodFirstDailyKesDelta: "Included in plate",
  },
  {
    id: "fasting_insulin",
    biomarkerGroup: "Insulin Resistance",
    kenyanLabTestName: "Fasting Serum Insulin",
    priorityTier: "metabolic",
    costRangeKes: "KES 4,400 – 4,990",
    minCostKes: 4400,
    maxCostKes: 4990,
    turnaroundNairobi: "Same-day (4 – 6 hours)",
    turnaroundOtherCities: "1 – 3 days (Couriered to Nairobi)",
    outsourceOutsideNairobi: true,
    prepRules: "Strict 10–12 hour overnight water-only fast before 9:00am blood draw.",
    kenyanLabReality:
      "Available via Labtest Zote, Cerba Lancet & Aga Khan. Must be drawn fasting before breakfast—black coffee or chai ruins the reading.",
    kenyaResearchPrevalence:
      "Urban Kenyan office workers often carry normal fasting glucose while hiding high fasting insulin (>10 uIU/mL) and stubborn waist fat.",
    dietaryFeasibility: "diet_easy",
    dietaryVsSyntheticNote:
      "100% Dietary & Exercise Fix: Lowering net carbs (<45g–75g), cutting snacks, and lifting weights reverses insulin resistance faster than any OTC pill.",
    optimalRangeLabel: "< 6.0 uIU/mL",
    unit: "uIU/mL",
    defaultSampleValue: 5.8,
    foodFirstTitle: "Insulin Taper + Apple Cider Vinegar",
    foodFirstProtocol: "Taper carbs toward Tier 3/4 (<40g net), 1 tbsp ACV before meals, no snacking.",
    foodFirstDailyKesDelta: "KES 0 (saves snack cost)",
  },
  {
    id: "tg_hdl",
    biomarkerGroup: "Metabolic Lipid Ratio",
    kenyanLabTestName: "Lipid Profile (TG : HDL Ratio)",
    priorityTier: "core",
    costRangeKes: "KES 3,490 – 3,500",
    minCostKes: 3490,
    maxCostKes: 3500,
    turnaroundNairobi: "2 – 4 hours (Same-day)",
    turnaroundOtherCities: "2 – 4 hours (Same-day)",
    outsourceOutsideNairobi: false,
    prepRules: "Water-only fast for 10–12 hours overnight.",
    kenyanLabReality:
      "Run same-day in all 5 cities. Enter your Triglycerides divided by HDL ratio (e.g. TG 1.1 / HDL 1.3 = 0.85 mmol/L ratio).",
    kenyaResearchPrevalence:
      "Cardiometabolic reviews in Nairobi & Mombasa show high TG:HDL ratios among corporate staff drinking sugary chai/soda and eating refined carbs.",
    dietaryFeasibility: "diet_easy",
    dietaryVsSyntheticNote:
      "100% Dietary Fix: Replace refined starch & seed oils with Hass avocado, olive oil, coconut cream, and fatty fish.",
    optimalRangeLabel: "< 1.5 (mg/dL) or < 0.7 (mmol/L)",
    unit: "ratio",
    defaultSampleValue: 1.2,
    foodFirstTitle: "Avocado, Coconut & Fish Fat Swap",
    foodFirstProtocol: "Swap refined carbs for Hass avocado, olive oil, coconut cream, and fish.",
    foodFirstDailyKesDelta: "Included in tier",
  },
];

export const BIOAVAILABLE_SUPPLEMENTS: SupplementProduct[] = [
  {
    id: "mag_natural_factors",
    biomarkerId: "magnesium",
    name: "Magnesium Bisglycinate (200–400 mg/night)",
    brandExample: "Natural Factors Bisglycinate 120s (MYDAWA / Goodlife)",
    dosageProtocol: "1–2 caps (200–400 mg elemental) 45 min before sleep",
    packSizeAndCostKes: "KES 1,922 – 3,096 / 120 caps (avg KES 2,500)",
    dailyCostKes: 21,
    monthlyCostKes: 630,
    durationWeeks: "8–12 Weeks -> Re-Test -> Taper",
    kenyanPharmacyReality:
      "Skip cheap Magnesium Oxide (under 5% absorbed, causes loose stomach). Look for Bisglycinate or Glycinate at Goodlife or MYDAWA.",
    isSyntheticEssentialWhenLow: false,
  },
  {
    id: "zn_jamieson_picolinate",
    biomarkerId: "zinc",
    name: "Zinc Picolinate / Bisglycinate (15–30 mg/day)",
    brandExample: "Jamieson Zinc 25mg 100s or Natures Aid Picolinate 30s",
    dosageProtocol: "1 tablet daily with your main protein meal (never on an empty stomach)",
    packSizeAndCostKes: "Jamieson KES 1,373/100s (~KES 14/day) | Natures Aid KES 1,491/30s",
    dailyCostKes: 14,
    monthlyCostKes: 420,
    durationWeeks: "8–12 Weeks MAX -> Re-Test",
    kenyanPharmacyReality:
      "Do not take zinc pills for more than 8–12 weeks without re-testing so copper balance stays protected.",
    isSyntheticEssentialWhenLow: false,
  },
  {
    id: "k_citrate_natural",
    biomarkerId: "potassium",
    name: "Potassium Citrate 99 mg (Doctor-Cleared Only)",
    brandExample: "Natural Factors Potassium Citrate 99mg 90s",
    dosageProtocol: "1–2 tabs with meals ONLY if a doctor confirms low blood potassium",
    packSizeAndCostKes: "KES 1,700 / 90 tabs (~KES 19/tab)",
    dailyCostKes: 19,
    monthlyCostKes: 570,
    durationWeeks: "Short-Term Care -> Re-Test",
    kenyanPharmacyReality:
      "A 99 mg pill is tiny compared to your 3,500–4,700 mg daily goal. Greens (sagaa, kunde, managu) and avocado give 15x more potassium safely.",
    isSyntheticEssentialWhenLow: false,
  },
  {
    id: "fe_bisglycinate",
    biomarkerId: "ferritin",
    name: "Gentle Iron Bisglycinate (Chelated)",
    brandExample: "Chelated Iron Bisglycinate / Ferroglobin 30s",
    dosageProtocol: "1 cap every other morning with fresh lemon water (90 min away from tea or coffee)",
    packSizeAndCostKes: "KES 1,530 – 2,800 / 30 caps (avg KES 2,100)",
    dailyCostKes: 35,
    monthlyCostKes: 1050,
    durationWeeks: "8–12 Weeks -> Re-Test Ferritin",
    kenyanPharmacyReality:
      "Never take iron pills without a Ferritin test. Taking chelated iron every other day boosts absorption and avoids constipation.",
    isSyntheticEssentialWhenLow: true,
  },
  {
    id: "vit_d3_k2",
    biomarkerId: "vitamin_d",
    name: "Vitamin D3 + K2 (2,000 – 4,000 IU)",
    brandExample: "NOW Vitamin D3 2000 IU / HealthAid D3+K2 (Goodlife / MYDAWA)",
    dosageProtocol: "1 softgel daily with breakfast fat (eggs, avocado, or ghee)",
    packSizeAndCostKes: "KES 1,650 – 2,400 / 90–120 caps",
    dailyCostKes: 20,
    monthlyCostKes: 600,
    durationWeeks: "12 Weeks -> Re-Test 25-OH D",
    kenyanPharmacyReality:
      "Hard to meet through food alone for indoor office workers. Always pair with fatty breakfast + 20m midday equatorial sunlight.",
    isSyntheticEssentialWhenLow: true,
  },
];

export function classifyBiomarkerValue(
  id: LabBiomarkerRecord["id"],
  value: number | null
): DeficiencySeverity {
  if (value === null || Number.isNaN(value)) return "untested";

  switch (id) {
    case "potassium":
      if (value < 3.5) return "confirmed";
      if (value < 3.9) return "mild";
      return "optimal";
    case "magnesium":
      if (value < 0.68) return "confirmed";
      if (value < 0.78) return "mild";
      return "optimal";
    case "calcium":
      if (value < 2.1) return "confirmed";
      if (value < 2.2) return "mild";
      return "optimal";
    case "ferritin":
      if (value < 25) return "confirmed";
      if (value < 45) return "mild";
      return "optimal";
    case "zinc":
      if (value < 9.5) return "confirmed";
      if (value < 11.8) return "mild";
      return "optimal";
    case "vitamin_d":
      if (value < 20) return "confirmed";
      if (value < 32) return "mild";
      return "optimal";
    case "hs_crp":
      if (value > 3.0) return "confirmed";
      if (value >= 1.0) return "mild";
      return "optimal";
    case "fasting_insulin":
      if (value > 12.0) return "confirmed";
      if (value > 6.5) return "mild";
      return "optimal";
    case "tg_hdl":
      if (value > 2.5) return "confirmed";
      if (value > 1.5) return "mild";
      return "optimal";
    default:
      return "optimal";
  }
}
