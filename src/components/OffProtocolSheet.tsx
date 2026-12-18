import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Utensils,
  X,
} from "lucide-react";
import { MealSlot, OffProtocolMealProposal } from "../types";
import { analyzeOffProtocolMealOnline } from "../services/foodRepository";

interface OffProtocolSheetProps {
  open: boolean;
  onClose: () => void;
  tierStyle: string;
  netCarbCap: number;
  remainingBudgetKes: number;
  dinnerEntries: Array<{
    instanceId: string;
    name: string;
    grams: number;
    kcal: number;
    netCarbsG: number;
    costKes: number;
  }>;
  onApproveProposal: (
    proposal: OffProtocolMealProposal,
    targetSlot: MealSlot,
    applyRebalance: boolean
  ) => void;
}

const OCCASION_PRESETS = [
  "Lunch Date",
  "Sudden Snack",
  "Nyama Choma Outing",
  "Restaurant Receipt",
];

async function resizeImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ base64: dataUrl, mimeType: file.type || "image/jpeg" });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const jpegUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve({ base64: jpegUrl, mimeType: "image/jpeg" });
      };
      img.onerror = () => resolve({ base64: dataUrl, mimeType: file.type || "image/jpeg" });
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not process recorded voice audio."));
    reader.readAsDataURL(blob);
  });
}

export function OffProtocolSheet({
  open,
  onClose,
  tierStyle,
  netCarbCap,
  remainingBudgetKes,
  dinnerEntries,
  onApproveProposal,
}: OffProtocolSheetProps) {
  const [occasion, setOccasion] = useState("Lunch Date");
  const [targetSlot, setTargetSlot] = useState<MealSlot>("lunch");
  const [textNote, setTextNote] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState<string>("audio/webm");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [proposal, setProposal] = useState<OffProtocolMealProposal | null>(null);
  const [applyRebalance, setApplyRebalance] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    }
  }, [open]);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setProposal(null);
    try {
      const resized = await resizeImageToBase64(file);
      setImagePreview(resized.base64);
      setImageMime(resized.mimeType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not read photo.");
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg(null);
    setProposal(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg("Microphone recording is not supported in this browser. Type your note below instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ["audio/webm", "audio/mp4", "audio/ogg"];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        const finalType = recorder.mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: finalType });
        const b64 = await blobToBase64(blob);
        setAudioBase64(b64);
        setAudioMime(finalType);
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg("Microphone access was blocked. Allow microphone access or type your Swahili/English note below.");
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAnalyze = async () => {
    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeOffProtocolMealOnline({
        imageBase64: imagePreview ?? undefined,
        imageMimeType: imageMime,
        audioBase64: audioBase64 ?? undefined,
        audioMimeType: audioMime,
        textNote: textNote.trim() || undefined,
        occasionContext: occasion,
        mealSlot: targetSlot,
        tierStyle,
        netCarbCap,
        remainingBudgetKes,
        dinnerEntries,
      });
      setProposal(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not analyze this meal.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setProposal(null);
    setImagePreview(null);
    setAudioBase64(null);
    setTextNote("");
    setErrorMsg(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#F6F7F5] dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] overflow-hidden shadow-2xl"
      >
        <div className="w-10 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="p-5 sm:px-6 border-b border-black/[0.08] dark:border-white/[0.08] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
              Sudden Off-Plan Meal Agent
            </h3>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1 leading-relaxed">
              For unexpected lunch dates or sudden snacks. Snap a plate/receipt or speak Swahili/English, and we rebalance tonight&apos;s dinner.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close off-plan meal sheet"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {!proposal ? (
            <>
              {/* Occasion & Meal Slot */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  What happened?
                </div>
                <div className="flex flex-wrap gap-2">
                  {OCCASION_PRESETS.map((oc) => (
                    <button
                      key={oc}
                      type="button"
                      onClick={() => setOccasion(oc)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[38px] ${
                        occasion === oc
                          ? "bg-[#10B981] text-[#05140D] border-transparent"
                          : "bg-white dark:bg-[#0D110E] text-[#4E5D52] dark:text-[#A3B1A7] border-black/[0.08] dark:border-white/[0.08]"
                      }`}
                    >
                      {oc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Photo Upload + Swahili/English Voice Recorder */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="rounded-2xl p-4 bg-white dark:bg-[#0D110E] border border-dashed border-black/[0.16] dark:border-white/[0.16] hover:border-[#10B981] cursor-pointer flex items-center gap-3 min-h-[76px] transition-colors">
                  <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {imagePreview ? "Photo Ready (Tap to Change)" : "Plate or Receipt Photo"}
                    </div>
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                      Camera or gallery image
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                  className={`rounded-2xl p-4 border text-left flex items-center gap-3 min-h-[76px] transition-colors ${
                    isRecording
                      ? "bg-[#EF4444]/15 border-[#EF4444]/50"
                      : audioBase64
                        ? "bg-[#10B981]/12 border-[#10B981]/45"
                        : "bg-white dark:bg-[#0D110E] border-black/[0.12] dark:border-white/[0.12] hover:border-[#06B6D4]"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isRecording
                        ? "bg-[#EF4444] text-white"
                        : "bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#06B6D4]"
                    }`}
                  >
                    {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {isRecording
                        ? `Recording (${recordSeconds}s) — Tap to Stop`
                        : audioBase64
                          ? `Voice Ready (${recordSeconds}s) — Tap to Redo`
                          : "Swahili / English Voice"}
                    </div>
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7] mt-0.5">
                      e.g. &ldquo;Nimekula chapati 2 na beef fry&rdquo;
                    </div>
                  </div>
                </button>
              </div>

              {imagePreview && (
                <div className="relative rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] max-h-44">
                  <img
                    src={imagePreview}
                    alt="Uploaded meal or receipt"
                    className="w-full h-44 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImagePreview(null)}
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-lg text-xs font-semibold bg-black/70 text-white"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Optional Swahili / English text note */}
              <div className="space-y-2">
                <label
                  htmlFor="offplan-note"
                  className="text-xs font-semibold text-[#111612] dark:text-[#F3F6F4] block"
                >
                  Quick Swahili or English Note (Optional)
                </label>
                <textarea
                  id="offplan-note"
                  rows={2}
                  value={textNote}
                  onChange={(e) => setTextNote(e.target.value)}
                  placeholder='Example: "Had 1 chapati, mbuzi choma, kachumbari, and Fanta Orange at a lunch date (~KES 850)"'
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm text-[#111612] dark:text-[#F3F6F4] placeholder:text-[#4E5D52]/65 dark:placeholder:text-[#A3B1A7]/60 focus:outline-none focus:border-[#10B981]"
                />
              </div>

              {/* Log Slot selector */}
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                  Save this meal under:
                </span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.05]">
                  {(["breakfast", "lunch", "dinner"] as MealSlot[]).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setTargetSlot(slot)}
                      className={`px-3 py-1.5 rounded-lg font-semibold capitalize ${
                        targetSlot === slot
                          ? "bg-[#10B981] text-[#05140D]"
                          : "text-[#4E5D52] dark:text-[#A3B1A7]"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-2xl p-3.5 bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-[#B91C1C] dark:text-[#EF4444]">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={isAnalyzing || (!imagePreview && !audioBase64 && !textNote.trim())}
                onClick={handleAnalyze}
                className="w-full py-3.5 rounded-2xl text-sm font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-[48px] transition-colors"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Reading Meal &amp; Calculating Dinner Fix...</span>
                  </>
                ) : (
                  <>
                    <Utensils className="w-4 h-4" />
                    <span>Analyze Meal &amp; Build Today&apos;s Fix</span>
                  </>
                )}
              </button>
            </>
          ) : (
            /* Analyzed Off-Plan Meal & 1-Tap Rebalance Preview */
            <div className="space-y-4">
              <div className="rounded-2xl p-4 bg-white dark:bg-[#0D110E] border border-black/[0.08] dark:border-white/[0.08] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#0891B2] dark:text-[#06B6D4]">
                      {proposal.occasionContext} · {proposal.detectedLang}
                    </div>
                    <h4 className="text-base font-bold text-[#111612] dark:text-[#F3F6F4] mt-0.5">
                      {proposal.mealTitle}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-semibold text-[#4E5D52] dark:text-[#A3B1A7] hover:underline"
                  >
                    Re-Scan
                  </button>
                </div>

                {proposal.transcript && (
                  <div className="rounded-xl p-2.5 bg-black/[0.03] dark:bg-white/[0.04] text-xs text-[#4E5D52] dark:text-[#CBD5CE]">
                    <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                      Heard:{" "}
                    </span>
                    &ldquo;{proposal.transcript}&rdquo;
                  </div>
                )}

                <div className="font-mono-num grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-xl p-2.5 bg-black/[0.03] dark:bg-white/[0.03]">
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Calories</div>
                    <div className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                      {proposal.totals.kcal} kcal
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-black/[0.03] dark:bg-white/[0.03]">
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Net Carbs</div>
                    <div className="font-bold text-[#F59E0B]">
                      {proposal.totals.net_carbs_g}g
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-black/[0.03] dark:bg-white/[0.03]">
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Protein</div>
                    <div className="font-bold text-[#10B981]">
                      {proposal.totals.protein_g}g
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-black/[0.03] dark:bg-white/[0.03]">
                    <div className="text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">Est. Cost</div>
                    <div className="font-bold text-[#111612] dark:text-[#F3F6F4]">
                      KES {proposal.totals.costKes.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] text-xs">
                  {proposal.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
                          {item.name}
                        </span>
                        <span className="text-[#4E5D52] dark:text-[#A3B1A7]"> · {item.grams}g</span>
                      </div>
                      <div className="font-mono-num text-[#4E5D52] dark:text-[#A3B1A7] shrink-0">
                        {Math.round(item.kcal)} kcal · {item.net_carbs_g}g net
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-[#4E5D52] dark:text-[#CBD5CE] leading-relaxed">
                  {proposal.impactSummary}
                </p>
              </div>

              {/* Proposed Rest-of-Day Adjustment */}
              <div className="rounded-2xl p-4 bg-[#10B981]/10 border border-[#10B981]/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#065F46] dark:text-[#10B981]">
                    Auto-Rebalance Plan for Tonight
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111612] dark:text-[#F3F6F4] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyRebalance}
                      onChange={(e) => setApplyRebalance(e.target.checked)}
                      className="accent-[#10B981] w-4 h-4"
                    />
                    <span>Apply fix automatically</span>
                  </label>
                </div>

                <ul className="space-y-1.5 text-xs text-[#111612] dark:text-[#E2EAE4]">
                  {proposal.rebalanceActions.map((act) => (
                    <li key={act.id} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">{act.label}</span>
                        <span className="text-[#4E5D52] dark:text-[#A3B1A7]"> — {act.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  onApproveProposal(proposal, targetSlot, applyRebalance);
                  handleReset();
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl text-sm font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] min-h-[48px] transition-colors"
              >
                {applyRebalance
                  ? "Approve: Log Meal & Rebalance Tonight"
                  : "Approve: Log Meal Only"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
