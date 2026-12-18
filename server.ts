import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { runBackendRecompCalculator, type RecompCalculatorInput } from "./server/recompCalculator.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractCitations(steps: unknown): Array<{ url: string; title?: string }> {
  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return sources;

  for (const step of steps) {
    if (step && typeof step === "object" && (step as { type?: string }).type === "model_output") {
      const content = (step as { content?: unknown[] }).content ?? [];
      for (const block of content) {
        if (block && typeof block === "object" && (block as { type?: string }).type === "text") {
          const annotations = (block as { annotations?: unknown[] }).annotations ?? [];
          for (const ann of annotations) {
            if (
              ann &&
              typeof ann === "object" &&
              (ann as { type?: string }).type === "url_citation" &&
              typeof (ann as { url?: string }).url === "string"
            ) {
              const url = (ann as { url: string }).url;
              if (!seen.has(url)) {
                seen.add(url);
                sources.push({
                  url,
                  title: typeof (ann as { title?: string }).title === "string" ? (ann as { title: string }).title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(getGeminiClient()),
      timestamp: new Date().toISOString(),
    });
  });

  // Live Missing-Food Lookup using Gemini API with Google Search Grounding
  app.post("/api/lookup-food", async (req, res) => {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    if (!query || query.length < 2 || query.length > 120) {
      res.status(400).json({ error: "Please provide a valid food name (2-120 characters)." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable live Kenyan market & nutrition lookup.",
      });
      return;
    }

    try {
      const prompt = [
        `Search USDA/nutrition databases and current 2026 Kenyan retail and open-market prices (Naivas, Carrefour Kenya, Quickmart, and local open markets across Kenya) for: "${query}".`,
        `Return exact nutritional values PER 100g edible portion (specify whether cooked or raw in cooking_state) and realistic Kenyan prices in KES per kg.`,
        `Valid categories (choose the closest exact string): "Kenyan Greens", "Proteins & Organs", "Fats, Coconut & Spices", "Dairy, Nuts & Seeds", "Healthy Carbs & Starches", "Vitamin C Fruits", "Alert Reference".`,
        `Ensure net_carbs_g = max(0, carbs_g - fiber_g). Keep gi_rating 0-100. Set is_keto_safe = true if net_carbs_g <= 8 and not a refined grain/seed oil.`,
        `Set is_anti_inflammatory = false if it is a refined seed oil (corn/soy/canola/sunflower/salad oil), refined sugar, or white wheat/sifted maize.`,
      ].join(" ");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: prompt,
        tools: [{ type: "google_search" }],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              name: { type: "string", description: "Clean food display name" },
              swahili_name: { type: "string", description: "Swahili or local Kenyan name if applicable, else empty string" },
              cooking_state: { type: "string", description: "cooked, raw, or ready" },
              category: { type: "string" },
              kcal: { type: "number" },
              protein_g: { type: "number" },
              fat_g: { type: "number" },
              carbs_g: { type: "number" },
              fiber_g: { type: "number" },
              net_carbs_g: { type: "number" },
              gi_rating: { type: "number" },
              vit_c_mg: { type: "number" },
              magnesium_mg: { type: "number" },
              potassium_mg: { type: "number" },
              zinc_mg: { type: "number" },
              iron_mg: { type: "number" },
              calcium_mg: { type: "number" },
              price_kes_per_kg_marikiti: { type: "number" },
              price_kes_per_kg_supermarket: { type: "number" },
              unit_hint: { type: "string", description: "Typical Kenyan portion or unit e.g. 150g fillet or 100g bunch" },
              is_keto_safe: { type: "boolean" },
              is_anti_inflammatory: { type: "boolean" },
              notes: { type: "string", description: "Short Kenyan market & nutrition note" },
            },
            required: [
              "name",
              "cooking_state",
              "category",
              "kcal",
              "protein_g",
              "fat_g",
              "carbs_g",
              "fiber_g",
              "net_carbs_g",
              "gi_rating",
              "vit_c_mg",
              "magnesium_mg",
              "potassium_mg",
              "zinc_mg",
              "iron_mg",
              "calcium_mg",
              "price_kes_per_kg_marikiti",
              "price_kes_per_kg_supermarket",
              "is_keto_safe",
              "is_anti_inflammatory",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty response. Please try again." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const sources = extractCitations(interaction.steps);

      res.json({
        food: parsed,
        sources,
        verifiedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to query Gemini Search Grounding.";
      console.error("[/api/lookup-food] error:", message);
      res.status(502).json({ error: message });
    }
  });

  // Off-Protocol Sudden Meal Agent: Plate Photo, Receipt & Swahili/English Voice
  app.post("/api/off-protocol-meal", async (req, res) => {
    const ai = getGeminiClient();
    const audioAi = getAudioGeminiClient();
    if (!ai || !audioAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to analyze meal photos, receipts, and voice notes.",
      });
      return;
    }

    const {
      imageBase64,
      imageMimeType,
      audioBase64,
      audioMimeType,
      textNote,
      occasionContext = "Sudden Off-Plan Meal",
      tierStyle = "Kenyan Low-Carb",
      netCarbCap = 45,
      remainingBudgetKes = 500,
      dinnerEntries = [],
    } = req.body ?? {};

    if (!imageBase64 && !audioBase64 && (!textNote || typeof textNote !== "string" || !textNote.trim())) {
      res.status(400).json({
        error: "Please upload a plate or receipt photo, record a Swahili/English voice note, or type what you ate.",
      });
      return;
    }

    try {
      let transcript = "";
      if (typeof audioBase64 === "string" && audioBase64.trim().length > 20) {
        const cleanAudioBase64 = audioBase64.includes(",") ? audioBase64.split(",")[1] : audioBase64;
        const rawMime = typeof audioMimeType === "string" ? audioMimeType.split(";")[0].trim() : "audio/webm";
        const allowedAudio = ["audio/webm", "audio/mp4", "audio/wav", "audio/mpeg", "audio/mp3", "audio/ogg", "audio/aac"];
        const safeAudioMime = allowedAudio.includes(rawMime) ? rawMime : "audio/webm";

        const transcription = await audioAi.interactions.create({
          model: "gemini-3.5-transcribe",
          input: [
            {
              type: "audio",
              data: cleanAudioBase64,
              mime_type: safeAudioMime,
            },
          ],
        });
        transcript = transcription.output_text?.trim() ?? "";
      }

      const combinedNote = [
        typeof textNote === "string" ? textNote.trim() : "",
        transcript ? `Voice transcript: "${transcript}"` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const dinnerContext = Array.isArray(dinnerEntries) && dinnerEntries.length > 0
        ? JSON.stringify(dinnerEntries.slice(0, 8))
        : "No dinner items scheduled yet";

      const promptText = [
        `You are a practical Kenyan nutrition & budget assistant helping ONLY with a sudden off-protocol meal (such as a lunch date, sudden snack, nyama choma outing, or restaurant receipt).`,
        `Occasion: ${occasionContext}. User tier: ${tierStyle} (Daily net carb limit: ${netCarbCap}g; remaining daily budget: KES ${remainingBudgetKes}).`,
        combinedNote ? `User description (may include Swahili, Sheng, or English): ${combinedNote}` : "Analyze the uploaded plate photo or receipt image.",
        `Planned dinner items right now (use exact instanceId if proposing a dinner trim): ${dinnerContext}.`,
        `Tasks:`,
        `1. Identify every food or drink from the photo, receipt, or Swahili/English note (e.g. chapati, mandazi, nyama choma, soda, fries, rice, stew, pilau, mocha).`,
        `2. Estimate realistic grams, kcal, protein_g, fat_g, carbs_g, fiber_g, net_carbs_g, vit_c_mg, and Kenyan KES cost for each item.`,
        `3. Write impactSummary in 1-2 short, clear plain-English sentences (no jargon).`,
        `4. Suggest practical remaining-day rebalance actions: e.g. reduce a specific high-cal dinner item by grams (include exact targetInstanceId and reduced newGrams), add sukuma/guava to blunt the spike, or add a 25-30 min walk.`,
      ].join("\n");

      const inputParts: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [{ type: "text", text: promptText }];

      if (typeof imageBase64 === "string" && imageBase64.trim().length > 20) {
        const cleanImgBase64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        const rawImgMime = typeof imageMimeType === "string" ? imageMimeType.split(";")[0].trim() : "image/jpeg";
        const safeImgMime = ["image/jpeg", "image/png", "image/webp"].includes(rawImgMime) ? rawImgMime : "image/jpeg";
        inputParts.push({
          type: "image",
          mime_type: safeImgMime,
          data: cleanImgBase64,
        });
      }

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: inputParts,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              mealTitle: { type: "string" },
              detectedLang: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    grams: { type: "number" },
                    kcal: { type: "number" },
                    protein_g: { type: "number" },
                    fat_g: { type: "number" },
                    carbs_g: { type: "number" },
                    fiber_g: { type: "number" },
                    net_carbs_g: { type: "number" },
                    vit_c_mg: { type: "number" },
                    estimatedCostKes: { type: "number" },
                    is_anti_inflammatory: { type: "boolean" },
                  },
                  required: [
                    "name",
                    "grams",
                    "kcal",
                    "protein_g",
                    "fat_g",
                    "carbs_g",
                    "fiber_g",
                    "net_carbs_g",
                    "vit_c_mg",
                    "estimatedCostKes",
                    "is_anti_inflammatory",
                  ],
                },
              },
              impactSummary: { type: "string" },
              dinnerTrim: {
                type: "object",
                properties: {
                  targetInstanceId: { type: "string" },
                  label: { type: "string" },
                  detail: { type: "string" },
                  newGrams: { type: "number" },
                },
                required: ["label", "detail"],
              },
              walkTip: { type: "string" },
            },
            required: ["mealTitle", "detectedLang", "items", "impactSummary", "walkTip"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty meal analysis." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const items = Array.isArray(parsed.items) ? parsed.items : [];

      const totals = items.reduce(
        (acc: {
          grams: number;
          kcal: number;
          protein_g: number;
          fat_g: number;
          carbs_g: number;
          fiber_g: number;
          net_carbs_g: number;
          vit_c_mg: number;
          costKes: number;
          hasInflammatory: boolean;
        }, item: Record<string, unknown>) => {
          acc.grams += Math.max(0, Number(item.grams) || 0);
          acc.kcal += Math.max(0, Number(item.kcal) || 0);
          acc.protein_g += Math.max(0, Number(item.protein_g) || 0);
          acc.fat_g += Math.max(0, Number(item.fat_g) || 0);
          acc.carbs_g += Math.max(0, Number(item.carbs_g) || 0);
          acc.fiber_g += Math.max(0, Number(item.fiber_g) || 0);
          acc.net_carbs_g += Math.max(0, Number(item.net_carbs_g) || 0);
          acc.vit_c_mg += Math.max(0, Number(item.vit_c_mg) || 0);
          acc.costKes += Math.max(0, Number(item.estimatedCostKes) || 0);
          if (item.is_anti_inflammatory === false) acc.hasInflammatory = true;
          return acc;
        },
        {
          grams: 0,
          kcal: 0,
          protein_g: 0,
          fat_g: 0,
          carbs_g: 0,
          fiber_g: 0,
          net_carbs_g: 0,
          vit_c_mg: 0,
          costKes: 0,
          hasInflammatory: false,
        }
      );

      totals.kcal = Math.round(totals.kcal);
      totals.protein_g = Number(totals.protein_g.toFixed(1));
      totals.fat_g = Number(totals.fat_g.toFixed(1));
      totals.carbs_g = Number(totals.carbs_g.toFixed(1));
      totals.fiber_g = Number(totals.fiber_g.toFixed(1));
      totals.net_carbs_g = Number(totals.net_carbs_g.toFixed(1));
      totals.vit_c_mg = Math.round(totals.vit_c_mg);
      totals.costKes = Math.round(totals.costKes);

      const rebalanceActions = [];
      if (parsed.dinnerTrim?.label && parsed.dinnerTrim?.targetInstanceId && Number(parsed.dinnerTrim?.newGrams) > 0) {
        rebalanceActions.push({
          id: "trim_dinner_1",
          type: "trim_dinner",
          label: String(parsed.dinnerTrim.label),
          detail: String(parsed.dinnerTrim.detail || "Lightens dinner to offset this meal."),
          targetInstanceId: String(parsed.dinnerTrim.targetInstanceId),
          targetSlot: "dinner",
          newGrams: Math.max(30, Math.round(Number(parsed.dinnerTrim.newGrams))),
        });
      }
      if (totals.vit_c_mg < 40 || totals.net_carbs_g > 20) {
        rebalanceActions.push({
          id: "add_greens_guava_1",
          type: "add_greens_guava",
          label: "Add 150g Sukuma Wiki + 85g Guava at Dinner",
          detail: "Adds fiber, potassium, and +194mg Vitamin C to steady blood sugar.",
          targetSlot: "dinner",
          addFoodId: "raw_guava",
          addGrams: 85,
        });
      }
      rebalanceActions.push({
        id: "add_walk_1",
        type: "add_walk",
        label: parsed.walkTip ? String(parsed.walkTip) : "Walk 25 minutes after this meal",
        detail: "Uses extra blood sugar in your leg muscles right away.",
      });

      res.json({
        proposal: {
          mealTitle: String(parsed.mealTitle || "Sudden Off-Plan Meal"),
          occasionContext,
          detectedLang: String(parsed.detectedLang || "English / Swahili"),
          transcript: transcript || undefined,
          items,
          totals,
          impactSummary: String(parsed.impactSummary || "Logged as a one-off meal. Adjust dinner tonight and stay back on plan tomorrow."),
          rebalanceActions,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to analyze off-protocol meal.";
      console.error("[/api/off-protocol-meal] error:", message);
      res.status(502).json({ error: message });
    }
  });

  // Autonomous Market & Price-Spike Agent using Gemini Search Grounding
  app.post("/api/price-spike-agent", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to run live market price checks.",
      });
      return;
    }

    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 12) : [];
    if (items.length === 0) {
      res.status(400).json({ error: "No shopping items provided to check." });
      return;
    }

    try {
      const listSummary = items
        .map(
          (x: { foodId?: string; name?: string; marikiti?: number; supermarket?: number }) =>
            `${x.foodId} | ${x.name} (baseline market KES ${x.marikiti}/kg, supermarket KES ${x.supermarket}/kg)`
        )
        .join("; ");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: [
          `Search current Kenyan retail supermarket (Naivas, Carrefour Kenya, Quickmart) and local open-market KES/kg prices for these foods: ${listSummary}.`,
          `Return exact foodId from the list, realistic updated KES/kg prices for open Market and Supermarket, percentage change from baseline, and a short 1-sentence reason for any price jump >8%.`,
        ].join(" "),
        tools: [{ type: "google_search" }],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              marketNote: { type: "string" },
              updates: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    foodId: { type: "string" },
                    name: { type: "string" },
                    newMarketKesPerKg: { type: "number" },
                    newSupermarketKesPerKg: { type: "number" },
                    spikeReason: { type: "string" },
                  },
                  required: ["foodId", "name", "newMarketKesPerKg", "newSupermarketKesPerKg"],
                },
              },
            },
            required: ["marketNote", "updates"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      const parsed = rawText ? JSON.parse(rawText) : { marketNote: "Market prices verified.", updates: [] };
      const sources = extractCitations(interaction.steps);

      const itemById = new Map<string, { marikiti: number; supermarket: number }>();
      for (const it of items) {
        if (it?.foodId) {
          itemById.set(String(it.foodId), {
            marikiti: Number(it.marikiti) || 300,
            supermarket: Number(it.supermarket) || 380,
          });
        }
      }

      const updates = (Array.isArray(parsed.updates) ? parsed.updates : [])
        .filter((u: { foodId?: string }) => itemById.has(String(u.foodId)))
        .map((u: { foodId: string; name: string; newMarketKesPerKg: number; newSupermarketKesPerKg: number; spikeReason?: string }) => {
          const base = itemById.get(u.foodId)!;
          const newMarket = Math.max(20, Math.round(Number(u.newMarketKesPerKg) || base.marikiti));
          const newSuper = Math.max(25, Math.round(Number(u.newSupermarketKesPerKg) || base.supermarket));
          const pctChange = base.marikiti > 0 ? Math.round(((newMarket - base.marikiti) / base.marikiti) * 100) : 0;
          return {
            foodId: u.foodId,
            name: String(u.name),
            oldMarketKesPerKg: base.marikiti,
            newMarketKesPerKg: newMarket,
            oldSupermarketKesPerKg: base.supermarket,
            newSupermarketKesPerKg: newSuper,
            pctChange,
            spikeReason: u.spikeReason ? String(u.spikeReason) : undefined,
          };
        });

      res.json({
        marketNote: String(parsed.marketNote || "Kenyan market & supermarket prices updated."),
        updates,
        sources,
        syncedAt: new Date().toISOString(),
        displayLabel: "Prices Checked Today",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to run market price-spike check.";
      console.error("[/api/price-spike-agent] error:", message);
      res.status(502).json({ error: message });
    }
  });

  // Plateau & Workout Adjustment Coach Insight
  app.post("/api/recomp-coach", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets for AI coach notes.",
      });
      return;
    }

    const {
      goal,
      physiqueFocus,
      weightKg,
      targetWeightKg,
      weeklyWeightRateKg,
      weeklyWaistRateCm,
      kcalTarget,
      trainingDaysPerWeek,
    } = req.body ?? {};

    const focusText = Array.isArray(physiqueFocus)
      ? physiqueFocus.join(", ")
      : String(physiqueFocus || "v_taper");

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: [
          `Give crisp, plain-English Kenyan fitness & nutrition coaching for this member:`,
          `Goal: ${goal}, Physique Focus: ${focusText}, Weight: ${weightKg}kg -> Target: ${targetWeightKg}kg.`,
          `Weekly trends: Weight ${weeklyWeightRateKg} kg/wk, Waist ${weeklyWaistRateCm} cm/wk.`,
          `Current plan: ${kcalTarget} kcal/day, ${trainingDaysPerWeek} gym days/wk, Kenyan whole foods.`,
          `Return 3 short, ultra-clear fields (max 2 sentences each, no fluff).`,
        ].join("\n"),
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              coachAdvice: { type: "string" },
              mealTip: { type: "string" },
              gymTip: { type: "string" },
            },
            required: ["coachAdvice", "mealTip", "gymTip"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Coach returned empty output." });
        return;
      }
      res.json(JSON.parse(rawText));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate coach note.";
      console.error("[/api/recomp-coach] error:", message);
      res.status(502).json({ error: message });
    }
  });

  // High-Accuracy Server-Side Metabolic, Body-Composition & Physique Calculator
  app.post("/api/recomp-calculator", (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object") {
      res.status(400).json({ error: "Request body must be a JSON object." });
      return;
    }

    const weightKg = Number(body.weightKg);
    const heightCm = Number(body.heightCm);
    const age = Number(body.age);
    if (
      !Number.isFinite(weightKg) ||
      weightKg < 35 ||
      weightKg > 250 ||
      !Number.isFinite(heightCm) ||
      heightCm < 120 ||
      heightCm > 235 ||
      !Number.isFinite(age) ||
      age < 16 ||
      age > 95
    ) {
      res.status(400).json({
        error: "Invalid anthropometric bounds: age (16-95), heightCm (120-235), weightKg (35-250).",
      });
      return;
    }

    const validGoals = new Set(["fat_loss", "recomp", "lean_gain"]);
    const validFocuses = new Set([
      "v_taper",
      "glutes_lower",
      "balanced",
      "upper_chest_arms",
      "waist_shred_athletic",
    ]);
    const validLifestyles = new Set([
      "sedentary_desk",
      "light_mixed",
      "active_standing",
      "physical_labor",
    ]);
    const validControlModes = new Set(["preset_rate", "manual_kcal", "manual_delta"]);
    const validCities = new Set(["nairobi", "mombasa", "kisumu", "nakuru", "eldoret"]);

    const safeBiometrics = Array.isArray(body.biometrics)
      ? body.biometrics
          .slice(0, 60)
          .filter(
            (b: unknown) =>
              b &&
              typeof b === "object" &&
              typeof (b as { date?: unknown }).date === "string" &&
              Number.isFinite(Number((b as { weightKg?: unknown }).weightKg))
          )
          .map((b: { date: string; weightKg: number; waistCm?: number }) => ({
            date: String(b.date).slice(0, 10),
            weightKg: Number(b.weightKg),
            waistCm: Number.isFinite(Number(b.waistCm)) ? Number(b.waistCm) : undefined,
          }))
      : [];

    const payload: RecompCalculatorInput = {
      sex: body.sex === "female" ? "female" : "male",
      age,
      heightCm,
      weightKg,
      targetWeightKg: Number.isFinite(Number(body.targetWeightKg))
        ? Number(body.targetWeightKg)
        : weightKg,
      waistCm: Number.isFinite(Number(body.waistCm)) ? Number(body.waistCm) : undefined,
      neckCm: Number.isFinite(Number(body.neckCm)) ? Number(body.neckCm) : undefined,
      hipCm: Number.isFinite(Number(body.hipCm)) ? Number(body.hipCm) : undefined,
      bodyFatPctOverride: Number.isFinite(Number(body.bodyFatPctOverride))
        ? Number(body.bodyFatPctOverride)
        : null,
      lifestyleActivity: validLifestyles.has(body.lifestyleActivity)
        ? body.lifestyleActivity
        : "light_mixed",
      dailySteps: Number.isFinite(Number(body.dailySteps)) ? Number(body.dailySteps) : 8000,
      trainingDaysPerWeek: Number.isFinite(Number(body.trainingDaysPerWeek))
        ? Number(body.trainingDaysPerWeek)
        : 5,
      sessionDurationMin: Number.isFinite(Number(body.sessionDurationMin))
        ? Number(body.sessionDurationMin)
        : 60,
      cardioMinutesPerWeek: Number.isFinite(Number(body.cardioMinutesPerWeek))
        ? Number(body.cardioMinutesPerWeek)
        : 75,
      goal: validGoals.has(body.goal) ? body.goal : "recomp",
      physiqueFocus: (() => {
        if (validFocuses.has(body.physiqueFocus)) return body.physiqueFocus;
        if (Array.isArray(body.physiqueFocuses)) {
          const first = body.physiqueFocuses.find(
            (f: unknown) => typeof f === "string" && validFocuses.has(f)
          );
          if (first) return first;
        }
        return "v_taper";
      })(),
      physiqueFocuses: (() => {
        if (Array.isArray(body.physiqueFocuses)) {
          const clean = Array.from(
            new Set(
              body.physiqueFocuses.filter(
                (f: unknown): f is RecompCalculatorInput["physiqueFocus"] =>
                  typeof f === "string" && validFocuses.has(f)
              )
            )
          ).slice(0, 5);
          if (clean.length > 0) return clean;
        }
        return [validFocuses.has(body.physiqueFocus) ? body.physiqueFocus : "v_taper"];
      })(),
      customPhysiqueNotes:
        typeof body.customPhysiqueNotes === "string"
          ? body.customPhysiqueNotes.slice(0, 140)
          : undefined,
      calorieControlMode: validControlModes.has(body.calorieControlMode)
        ? body.calorieControlMode
        : "preset_rate",
      targetRateKgPerWeek: Number.isFinite(Number(body.targetRateKgPerWeek))
        ? Number(body.targetRateKgPerWeek)
        : undefined,
      customCalorieDelta: Number.isFinite(Number(body.customCalorieDelta))
        ? Number(body.customCalorieDelta)
        : undefined,
      manualKcalTarget: Number.isFinite(Number(body.manualKcalTarget))
        ? Number(body.manualKcalTarget)
        : null,
      proteinPerKgLbm: Number.isFinite(Number(body.proteinPerKgLbm))
        ? Number(body.proteinPerKgLbm)
        : undefined,
      enableCalorieCycling:
        typeof body.enableCalorieCycling === "boolean" ? body.enableCalorieCycling : true,
      mealsPerDay: Number.isFinite(Number(body.mealsPerDay)) ? Number(body.mealsPerDay) : 3,
      coachKcalOffset: Number.isFinite(Number(body.coachKcalOffset))
        ? Number(body.coachKcalOffset)
        : 0,
      coachCarbOffset: Number.isFinite(Number(body.coachCarbOffset))
        ? Number(body.coachCarbOffset)
        : 0,
      tierId: [1, 2, 3, 4].includes(Number(body.tierId)) ? Number(body.tierId) as 1 | 2 | 3 | 4 : 4,
      baseTierNetCarbCapG: Number.isFinite(Number(body.baseTierNetCarbCapG))
        ? Number(body.baseTierNetCarbCapG)
        : 40,
      baseTierRestCarbCapG: Number.isFinite(Number(body.baseTierRestCarbCapG))
        ? Number(body.baseTierRestCarbCapG)
        : undefined,
      baseTierHeavyCarbCapG: Number.isFinite(Number(body.baseTierHeavyCarbCapG))
        ? Number(body.baseTierHeavyCarbCapG)
        : undefined,
      selectedCity: validCities.has(body.selectedCity) ? body.selectedCity : "nairobi",
      biometrics: safeBiometrics,
      observedAvgIntakeKcal: Number.isFinite(Number(body.observedAvgIntakeKcal))
        ? Number(body.observedAvgIntakeKcal)
        : null,
    };

    const result = runBackendRecompCalculator(payload);
    res.json(result);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Keto-Kenya Recomp server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
