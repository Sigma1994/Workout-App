import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, MapPin, X } from "lucide-react";
import { KenyanCity, LabBiomarkerRecord, LabHistoryEntry } from "../types";
import {
  CITY_LAB_DIRECTORIES,
  classifyBiomarkerValue,
  DIAGNOSTIC_TESTS,
} from "../data/labsAndSupplements";

interface LogLabResultsSheetProps {
  open: boolean;
  onClose: () => void;
  defaultCity: KenyanCity;
  currentRecords: Record<LabBiomarkerRecord["id"], LabBiomarkerRecord>;
  onSavePanel: (entry: LabHistoryEntry) => void;
}

export function LogLabResultsSheet({
  open,
  onClose,
  defaultCity,
  currentRecords,
  onSavePanel,
}: LogLabResultsSheetProps) {
  const [testDate, setTestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState<KenyanCity>(defaultCity);
  const [labName, setLabName] = useState(
    CITY_LAB_DIRECTORIES[defaultCity].providers[0]?.name ?? "Cerba Lancet Kenya"
  );
  const [notes, setNotes] = useState("");
  const [values, setValues] = useState<Partial<Record<LabBiomarkerRecord["id"], string>>>({});

  useEffect(() => {
    if (open) {
      setCity(defaultCity);
      setLabName(CITY_LAB_DIRECTORIES[defaultCity].providers[0]?.name ?? "Cerba Lancet Kenya");
      // Pre-fill blanks so user only enters what was actually tested today
      setValues({});
      setNotes("");
    }
  }, [open, defaultCity]);

  if (!open) return null;

  const cityDirectory = CITY_LAB_DIRECTORIES[city];

  const handleCityChange = (nextCity: KenyanCity) => {
    setCity(nextCity);
    setLabName(CITY_LAB_DIRECTORIES[nextCity].providers[0]?.name ?? "Cerba Lancet Kenya");
  };

  const handleFillCurrentValues = () => {
    const prefilled: Partial<Record<LabBiomarkerRecord["id"], string>> = {};
    for (const t of DIAGNOSTIC_TESTS) {
      const val = currentRecords[t.id]?.value;
      if (val !== null && val !== undefined) {
        prefilled[t.id] = String(val);
      }
    }
    setValues(prefilled);
  };

  const parsedCount = DIAGNOSTIC_TESTS.filter((t) => {
    const raw = values[t.id]?.trim();
    return raw !== undefined && raw !== "" && !Number.isNaN(Number(raw));
  }).length;

  const handleSubmit = () => {
    const results: Partial<Record<LabBiomarkerRecord["id"], number>> = {};
    for (const t of DIAGNOSTIC_TESTS) {
      const raw = values[t.id]?.trim();
      if (raw !== undefined && raw !== "") {
        const num = Number(raw);
        if (!Number.isNaN(num)) {
          results[t.id] = num;
        }
      }
    }
    if (Object.keys(results).length === 0) return;

    onSavePanel({
      id: `panel_${Date.now()}`,
      date: testDate,
      city,
      labName: labName.trim() || cityDirectory.providers[0].name,
      results,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  const groups: Array<{ id: "core" | "mineral" | "metabolic"; title: string }> = [
    { id: "core", title: "Essential Core Panel" },
    { id: "mineral", title: "Minerals & Vitamin D" },
    { id: "metabolic", title: "Inflammation & Insulin" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#F6F7F5] dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] overflow-hidden shadow-2xl"
      >
        <div className="w-10 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="p-5 sm:px-6 border-b border-black/[0.08] dark:border-white/[0.08] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#111612] dark:text-[#F3F6F4]">
              Log New Blood Test Results
            </h3>
            <p className="text-xs text-[#4E5D52] dark:text-[#A3B1A7] mt-1">
              Enter only the tests on your lab slip. Everything updates your test history and agent plan automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lab logger"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Date, City & Facility */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1.5">
              <span className="font-semibold text-[#111612] dark:text-[#F3F6F4] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Test Date</span>
              </span>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="font-mono-num w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-semibold text-[#111612] dark:text-[#F3F6F4]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-semibold text-[#111612] dark:text-[#F3F6F4] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#10B981]" />
                <span>City</span>
              </span>
              <select
                value={city}
                onChange={(e) => handleCityChange(e.target.value as KenyanCity)}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-semibold text-[#111612] dark:text-[#F3F6F4]"
              >
                {(Object.keys(CITY_LAB_DIRECTORIES) as KenyanCity[]).map((c) => (
                  <option key={c} value={c}>
                    {CITY_LAB_DIRECTORIES[c].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="font-semibold text-[#111612] dark:text-[#F3F6F4] block">
                Lab Provider
              </span>
              <select
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm font-semibold text-[#111612] dark:text-[#F3F6F4]"
              >
                {cityDirectory.providers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
                <option value="Other Hospital / Clinic Lab">Other Hospital / Clinic Lab</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[#4E5D52] dark:text-[#A3B1A7]">
              Leave any un-tested markers empty.
            </span>
            <button
              type="button"
              onClick={handleFillCurrentValues}
              className="font-semibold text-[#10B981] hover:underline"
            >
              Pre-fill from latest values
            </button>
          </div>

          {/* Clean Grouped Inputs */}
          {groups.map((grp) => {
            const tests = DIAGNOSTIC_TESTS.filter((t) => t.priorityTier === grp.id);
            return (
              <div key={grp.id} className="space-y-2.5">
                <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4]">
                  {grp.title}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tests.map((test) => {
                    const raw = values[test.id] ?? "";
                    const parsed = raw.trim() !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : null;
                    const previewSev = parsed !== null ? classifyBiomarkerValue(test.id, parsed) : null;

                    return (
                      <div
                        key={test.id}
                        className="rounded-2xl p-3.5 bg-white dark:bg-[#0D110E] border border-black/[0.08] dark:border-white/[0.08] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111612] dark:text-[#F3F6F4] truncate">
                              {test.kenyanLabTestName}
                            </div>
                            <div className="font-mono-num text-[11px] text-[#4E5D52] dark:text-[#A3B1A7]">
                              Optimal: {test.optimalRangeLabel}
                            </div>
                          </div>
                          {previewSev && (
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                previewSev === "optimal"
                                  ? "text-[#10B981]"
                                  : previewSev === "mild"
                                    ? "text-[#F59E0B]"
                                    : "text-[#EF4444]"
                              }`}
                            >
                              {previewSev === "optimal"
                                ? "Optimal"
                                : previewSev === "mild"
                                  ? "Borderline"
                                  : "Low"}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="0.01"
                            placeholder={`e.g. ${test.defaultSampleValue}`}
                            value={raw}
                            onChange={(e) =>
                              setValues((prev) => ({ ...prev, [test.id]: e.target.value }))
                            }
                            aria-label={`${test.kenyanLabTestName} in ${test.unit}`}
                            className="font-mono-num flex-1 px-3 py-2 rounded-xl bg-[#F6F7F5] dark:bg-[#161D18] border border-black/[0.1] dark:border-white/[0.1] text-sm font-bold text-[#111612] dark:text-[#F3F6F4]"
                          />
                          <span className="font-mono-num text-xs text-[#4E5D52] dark:text-[#A3B1A7] shrink-0">
                            {test.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <label className="block space-y-1.5 text-xs">
            <span className="font-semibold text-[#111612] dark:text-[#F3F6F4]">
              Notes (Optional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 11-hour water fast, morning draw before gym"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0D110E] border border-black/[0.1] dark:border-white/[0.1] text-sm text-[#111612] dark:text-[#F3F6F4]"
            />
          </label>
        </div>

        <div className="p-5 sm:px-6 border-t border-black/[0.08] dark:border-white/[0.08] bg-white/70 dark:bg-[#0D110E]/70">
          <button
            type="button"
            disabled={parsedCount === 0}
            onClick={handleSubmit}
            className="w-full py-3.5 rounded-2xl text-sm font-bold bg-[#10B981] text-[#05140D] hover:bg-[#0EA572] disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-[48px]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {parsedCount === 0
                ? "Enter At Least 1 Test Value"
                : `Save ${parsedCount} Test Result${parsedCount > 1 ? "s" : ""} & Update Plan`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
