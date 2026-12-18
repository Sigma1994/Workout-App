import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  AlertCircle,
} from "lucide-react";
import { FoodCategory, FoodItem, MealSlot, PriceChannel, PriceSpikeUpdate } from "../types";
import {
  lookupMissingFoodOnline,
  PriceSpikeAgentResult,
  runPriceSpikeAgentOnline,
} from "../services/foodRepository";
import { CategoryIcon } from "./CategoryIcon";

interface FoodLabViewProps {
  foods: FoodItem[];
  priceChannel: PriceChannel;
  lastPriceSyncLabel: string;
  onSaveNewFood: (food: FoodItem) => void;
  onAddToPlate: (slot: MealSlot, foodId: string, grams: number) => void;
  onApplyPriceUpdates: (updates: PriceSpikeUpdate[], displayLabel: string) => void;
  onBackToPlate?: () => void;
}

const CATEGORIES: Array<FoodCategory | "All"> = [
  "All",
  "Kenyan Greens",
  "Proteins & Organs",
  "Fats, Coconut & Spices",
  "Dairy, Nuts & Seeds",
  "Healthy Carbs & Starches",
  "Vitamin C Fruits",
  "Alert Reference",
];

export function FoodLabView({
  foods,
  priceChannel,
  lastPriceSyncLabel,
  onSaveNewFood,
  onAddToPlate,
  onApplyPriceUpdates,
  onBackToPlate,
}: FoodLabViewProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FoodCategory | "All">("All");
  const [showAllFoods, setShowAllFoods] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [draftFood, setDraftFood] = useState<FoodItem | null>(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncResult, setSyncResult] = useState<PriceSpikeAgentResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (category !== "All" && f.category !== category) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.swahili_name ?? "").toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (f.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [foods, search, category]);

  const handleWebLookup = async (customQuery?: string) => {
    const q = (customQuery ?? search).trim();
    if (q.length < 2) return;
    setLookupLoading(true);
    setLookupError(null);
    setDraftFood(null);
    try {
      const res = await lookupMissingFoodOnline(q);
      setDraftFood(res.food);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : "Failed to look up food online."
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSyncPrices = async () => {
    setSyncLoading(true);
    setSyncError(null);
    try {
      const targetIds = new Set([
        "eggs_standard",
        "beef_on_bone",
        "mbuzi_stew",
        "chicken_liver",
        "hass_avocado",
        "sukuma_wiki",
        "coconut_cream",
        "wimbi_ugali",
        "raw_guava",
        "tilapia_whole",
      ]);
      const payload = foods
        .filter((f) => targetIds.has(f.id))
        .map((f) => ({
          foodId: f.id,
          name: f.name.split(" (")[0],
          marikiti: f.price_kes_per_kg_marikiti,
          supermarket: f.price_kes_per_kg_supermarket,
        }));
      const result = await runPriceSpikeAgentOnline(payload);
      setSyncResult(result);
      onApplyPriceUpdates(result.updates, result.displayLabel || "Prices Updated Today");
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : "Unable to sync Kenyan market prices."
      );
    } finally {
      setSyncLoading(false);
    }
  };

  const handleQuickAdd = (food: FoodItem) => {
    onAddToPlate("lunch", food.id, 100);
    setAddedToast(`Added 100g ${food.name} to Meal 2`);
    setTimeout(() => setAddedToast(null), 2600);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Header & Market Price Sync */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
              Kenyan &amp; Global Food Lab
            </h1>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              {foods.length} verified foods per 100g · {lastPriceSyncLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onBackToPlate && (
              <button
                type="button"
                onClick={onBackToPlate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#10B981]/12 text-[#065F46] dark:text-[#10B981] hover:bg-[#10B981]/20 transition-colors min-h-[40px] whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to 4. Daily Plate</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSyncPrices}
              disabled={syncLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] transition-colors min-h-[40px] disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? "animate-spin" : ""}`} />
              <span>{syncLoading ? "Syncing Markets..." : "Sync Latest Market Prices"}</span>
            </button>
          </div>
        </div>

        {syncError && (
          <div className="rounded-xl p-3 bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#B91C1C] dark:text-[#EF4444] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{syncError}</span>
          </div>
        )}

        {syncResult && (
          <div className="rounded-2xl p-3.5 bg-[#10B981]/10 border border-[#10B981]/30 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#065F46] dark:text-[#10B981]">
                {syncResult.displayLabel} · Kenyan Benchmark Summary
              </span>
            </div>
            <p className="text-[#4E5D52] dark:text-[#CBD5CE]">{syncResult.marketNote}</p>
            {syncResult.updates.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {syncResult.updates.slice(0, 6).map((u, idx) => (
                  <div
                    key={idx}
                    className="font-mono-num text-[11px] text-[#111612] dark:text-[#F3F6F4] flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/70 dark:bg-[#0D110E]/60"
                  >
                    <span className="truncate pr-2">{u.name}</span>
                    <span>
                      KES {u.newMarketKesPerKg} / {u.newSupermarketKesPerKg}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search & Live Lookup Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4E5D52] dark:text-[#A3B1A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search local DB or lookup e.g. 'Ostrich steak', 'Boiled cassava', 'MCT oil'..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm text-[#111612] dark:text-[#F3F6F4] focus:outline-none focus:border-[#10B981] min-h-[44px]"
            />
          </div>

          {search.trim().length >= 2 && (
            <button
              type="button"
              onClick={() => handleWebLookup()}
              disabled={lookupLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#06B6D4] text-[#05181C] hover:bg-[#0891B2] hover:text-white transition-colors min-h-[44px] whitespace-nowrap disabled:opacity-60"
            >
              {lookupLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Globe className="w-4 h-4" />
              )}
              <span>
                {lookupLoading
                  ? "Searching Kenyan Markets..."
                  : `Search Web for "${search.trim()}"`}
              </span>
            </button>
          )}
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
                category === cat
                  ? "bg-[#10B981] text-[#05140D]"
                  : "bg-black/[0.04] dark:bg-white/[0.05] text-[#4E5D52] dark:text-[#A3B1A7] hover:text-[#111612] dark:hover:text-[#F3F6F4]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {addedToast && (
        <div className="rounded-xl px-4 py-2.5 bg-[#10B981]/15 border border-[#10B981]/40 text-xs font-semibold text-[#065F46] dark:text-[#10B981] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{addedToast}</span>
        </div>
      )}

      {lookupError && (
        <div className="rounded-2xl p-4 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Live Lookup Error</div>
            <p className="mt-0.5">{lookupError}</p>
          </div>
        </div>
      )}

      {/* Web-Verified Review & Save Card */}
      {draftFood && (
        <section className="rounded-3xl p-5 bg-white dark:bg-[#161D18] border border-[#06B6D4]/50 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                Web-Verified (Review &amp; Save) · Google Search Grounded
              </div>
              <h2 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                {draftFood.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                onSaveNewFood(draftFood);
                setDraftFood(null);
                setSearch("");
                setAddedToast(`Saved "${draftFood.name}" to your permanent Kenyan Food Database.`);
                setTimeout(() => setAddedToast(null), 3000);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[40px]"
            >
              Save to Food Database
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#4E5D52] dark:text-[#A3B1A7]">kcal / 100g</span>
              <input
                type="number"
                value={draftFood.kcal}
                onChange={(e) =>
                  setDraftFood({ ...draftFood, kcal: Number(e.target.value) || 0 })
                }
                className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Protein (g)</span>
              <input
                type="number"
                step="0.1"
                value={draftFood.protein_g}
                onChange={(e) =>
                  setDraftFood({ ...draftFood, protein_g: Number(e.target.value) || 0 })
                }
                className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Net Carbs (g)</span>
              <input
                type="number"
                step="0.1"
                value={draftFood.net_carbs_g}
                onChange={(e) =>
                  setDraftFood({ ...draftFood, net_carbs_g: Number(e.target.value) || 0 })
                }
                className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Market KES/kg</span>
              <input
                type="number"
                value={draftFood.price_kes_per_kg_marikiti}
                onChange={(e) =>
                  setDraftFood({
                    ...draftFood,
                    price_kes_per_kg_marikiti: Number(e.target.value) || 0,
                  })
                }
                className="font-mono-num w-full px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1]"
              />
            </label>
          </div>

          <div className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7]">
            Fat {draftFood.fat_g}g · Fiber {draftFood.fiber_g}g · GI {draftFood.gi_rating} · Vit C{" "}
            {draftFood.vit_c_mg}mg · Mg {draftFood.magnesium_mg}mg · K+ {draftFood.potassium_mg}mg · Zn{" "}
            {draftFood.zinc_mg}mg · Fe {draftFood.iron_mg}mg
          </div>

          {draftFood.source_urls && draftFood.source_urls.length > 0 && (
            <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.07] flex flex-wrap gap-3 text-xs">
              <span className="text-[#4E5D52] dark:text-[#A3B1A7]">Sources:</span>
              {draftFood.source_urls.slice(0, 4).map((s, idx) => (
                <a
                  key={idx}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#0891B2] dark:text-[#06B6D4] hover:underline"
                >
                  <span className="truncate max-w-[180px]">{s.title || s.url}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Missing Food CTA when search yields 0 matches */}
      {filteredFoods.length === 0 && search.trim().length >= 2 && !draftFood && (
        <div className="rounded-3xl p-6 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] text-center space-y-3">
          <p className="text-sm font-semibold text-[#111612] dark:text-[#F3F6F4]">
            "{search.trim()}" is not in your offline Kenyan database yet.
          </p>
          <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] max-w-md mx-auto leading-relaxed">
            Search online to get verified calories, Vitamin C, minerals, and current Kenyan prices for this food.
          </p>
          <button
            type="button"
            onClick={() => handleWebLookup()}
            disabled={lookupLoading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#06B6D4] text-[#05181C] hover:bg-[#0891B2] hover:text-white min-h-[44px]"
          >
            <Globe className="w-4 h-4" />
            <span>Search Web &amp; Kenyan Markets for "{search.trim()}"</span>
          </button>
        </div>
      )}

      {/* Food Cards Grid (Paginated for instant mobile performance) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(showAllFoods || search.trim().length > 0 ? filteredFoods : filteredFoods.slice(0, 24)).map((food) => {
          const kesPerKg =
            priceChannel === "marikiti"
              ? food.price_kes_per_kg_marikiti
              : food.price_kes_per_kg_supermarket;
          return (
            <div
              key={food.id}
              className="rounded-2xl p-4 bg-white dark:bg-[#161D18] border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] flex items-center justify-center shrink-0">
                    <CategoryIcon category={food.category} foodId={food.id} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111612] dark:text-[#F3F6F4] truncate">
                      {food.name}
                    </div>
                    <div className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                      {food.category} · {food.cooking_state}
                      {food.source === "web_verified" ? " · Web-Verified" : ""}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleQuickAdd(food)}
                  aria-label={`Add 100g ${food.name} to today's plate`}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#10B981]/12 text-[#10B981] hover:bg-[#10B981]/20 flex items-center justify-center shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="font-mono-num text-xs text-[#111612] dark:text-[#F3F6F4]">
                {food.kcal} kcal · {food.protein_g}g P · {food.fat_g}g F ·{" "}
                <span
                  className={
                    food.net_carbs_g <= 5
                      ? "text-[#06B6D4] font-semibold"
                      : food.net_carbs_g >= 20
                        ? "text-[#F59E0B] font-semibold"
                        : ""
                  }
                >
                  {food.net_carbs_g}g net
                </span>{" "}
                · GI {food.gi_rating}
              </div>

              <div className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                <span>
                  VitC {food.vit_c_mg}mg · Mg {food.magnesium_mg}mg · K {food.potassium_mg}mg · Zn{" "}
                  {food.zinc_mg}mg
                </span>
                <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  KES {kesPerKg}/kg
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {!showAllFoods && search.trim().length === 0 && filteredFoods.length > 24 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setShowAllFoods(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] text-[#111612] dark:text-[#F3F6F4] hover:border-[#10B981] min-h-[44px]"
          >
            Show All {filteredFoods.length} Kenyan Foods ({filteredFoods.length - 24} more)
          </button>
        </div>
      )}
    </div>
  );
}
