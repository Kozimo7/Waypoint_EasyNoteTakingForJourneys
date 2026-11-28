import React, { useState, useEffect } from "react";
import {
  MdFlight,
  MdDirectionsCar,
  MdTrain,
  MdRestaurant,
  MdWbSunny,
  MdCurrencyExchange,
  MdAutoAwesome,
  MdPostAdd,
  MdTune,
  MdExpandLess,
  MdSwapHoriz,
  MdOpenInNew,
} from "react-icons/md";
import axiosInstance from "../../../utils/axiosInstance";

const CURRENCIES = ["RON", "EUR", "USD", "GBP", "CHF", "JPY"];
const INPUT_CLS =
  "w-full min-h-[42px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40";

function toIsoDate(ddmmyyyy = "") {
  const m = String(ddmmyyyy).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return "";
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

const ItineraryView = ({ noteId, content = "", onExportToNote }) => {
  const [from, setFrom] = useState("Bucharest");
  const [to, setTo] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [budget, setBudget] = useState(500);
  const [targetCurrency, setTargetCurrency] = useState("RON");
  const [cuisine, setCuisine] = useState("");
  const [itinerary, setItinerary] = useState(null);
  const [isConfigOpen, setIsConfigOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState("");

  // Standalone currency converter state
  const [convAmount, setConvAmount] = useState(100);
  const [convFrom, setConvFrom] = useState("EUR");
  const [convTo, setConvTo] = useState("RON");
  const [convResult, setConvResult] = useState(null);
  const [isConverting, setIsConverting] = useState(false);

  const isSavedNote = Boolean(noteId && noteId !== "new");

  // Pre-fill destination and dates from note syntax on initial load
  useEffect(() => {
    if (!content) return;
    const locMatch = content.match(/@location\{([^}]+)\}/);
    if (locMatch) setTo((prev) => prev || locMatch[1].trim());

    const dateMatches = [...content.matchAll(/!date\{([^}]+)\}/g)]
      .map((m) => toIsoDate(m[1].trim()))
      .filter(Boolean);
    if (dateMatches[0]) setStartDate((prev) => prev || dateMatches[0]);
    if (dateMatches[1]) setEndDate((prev) => prev || dateMatches[1]);
  }, [content]);

  useEffect(() => {
    if (!isSavedNote) {
      setItinerary(null);
      setIsConfigOpen(true);
      return;
    }

    let cancelled = false;
    const loadExisting = async () => {
      try {
        const res = await axiosInstance.get(`/api/itineraries/note/${noteId}`);
        if (!cancelled && res.data?.itinerary) {
          setItinerary(res.data.itinerary);
          setIsConfigOpen(false);
        }
      } catch {
        // No existing itinerary yet
      }
    };
    loadExisting();
    return () => {
      cancelled = true;
    };
  }, [noteId, isSavedNote]);

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    if (!isSavedNote) {
      setError("Save the note first to generate and link an itinerary.");
      return;
    }

    setError("");
    setIsLoading(true);
    try {
      const res = await axiosInstance.post("/api/itineraries", {
        noteId,
        from,
        to,
        startDate,
        endDate,
        targetCurrency,
        budget: Number(budget) || 500,
        cuisine,
      });
      if (res.data?.itinerary) {
        setItinerary(res.data.itinerary);
        setIsConfigOpen(false);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate itinerary.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async (useLlm) => {
    if (!itinerary?._id || !onExportToNote) return;
    setIsExporting(true);
    setError("");
    try {
      const res = await axiosInstance.post(`/api/itineraries/${itinerary._id}/export-note`, { useLlm });
      if (res.data?.formattedText) {
        onExportToNote(res.data.formattedText);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to export itinerary to note.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleConvertCurrency = async (e) => {
    if (e) e.preventDefault();
    setIsConverting(true);
    try {
      const res = await axiosInstance.get("/api/currency", {
        params: { amount: convAmount, from: convFrom, to: convTo },
      });
      setConvResult(res.data);
    } catch {
      setConvResult(null);
    } finally {
      setIsConverting(false);
    }
  };

  const swapCurrencies = () => {
    setConvFrom(convTo);
    setConvTo(convFrom);
    setConvResult(null);
  };

  const renderTransportIcon = (mode) => {
    if (mode === "flight") return <MdFlight className="text-primary text-xl shrink-0" />;
    if (mode === "transit") return <MdTrain className="text-emerald-600 dark:text-emerald-400 text-xl shrink-0" />;
    return <MdDirectionsCar className="text-secondary text-xl shrink-0" />;
  };

  return (
    <div className="h-full overflow-y-auto px-2 sm:px-3 py-3 space-y-5 text-slate-900 dark:text-slate-100">
      {/* Header & Collapsible Trip Setup */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700/80">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {itinerary ? `${itinerary.from} → ${itinerary.to}` : "Trip Planner"}
            </h3>
            {itinerary && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {itinerary.date ? `${itinerary.date}${itinerary.endDate ? ` – ${itinerary.endDate}` : ""}` : "Flexible dates"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsConfigOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            {isConfigOpen ? <MdExpandLess className="text-base" /> : <MdTune className="text-base" />}
            <span>{isConfigOpen ? "Hide setup" : "Edit trip"}</span>
          </button>
        </div>

        {isConfigOpen && (
          <form onSubmit={handleGenerate} className="p-4 space-y-3 bg-slate-50/60 dark:bg-slate-900/30">
            {!isSavedNote && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                Save this note first to unlock itinerary generation.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Origin (Start)
                </label>
                <input
                  type="text"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  placeholder="Bucharest"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Destination
                </label>
                <input
                  type="text"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="e.g. Paris (or @location)"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Budget (EUR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className={`${INPUT_CLS} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Currency
                </label>
                <select
                  value={targetCurrency}
                  onChange={(e) => setTargetCurrency(e.target.value)}
                  className={INPUT_CLS}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cuisine (optional)
                </label>
                <input
                  type="text"
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  placeholder="French, Italian..."
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !isSavedNote}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-primary text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              <MdAutoAwesome className="text-base" />
              <span>{isLoading ? "Orchestrating services..." : itinerary ? "Regenerate itinerary" : "Generate itinerary"}</span>
            </button>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          </form>
        )}
      </section>

      {/* Generated Itinerary Sections (Reordered by decision priority) */}
      {itinerary && (
        <div className="space-y-5">
          {/* 1. Export Action Bar */}
          {onExportToNote && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleExport(true)}
                disabled={isExporting}
                className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-50 transition"
              >
                <MdAutoAwesome className="text-base" />
                <span>{isExporting ? "Formatting..." : "Export with AI to Note"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport(false)}
                disabled={isExporting}
                className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition"
              >
                <MdPostAdd className="text-base" />
                <span>Quick Export to Note</span>
              </button>
            </div>
          )}

          {/* 2. Budget & Currency Summary */}
          {itinerary.currency && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Trip Budget</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  1 {itinerary.currency.from} = {itinerary.currency.rate} {itinerary.currency.to}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-lg font-bold text-slate-900 dark:text-white">
                  {itinerary.currency.convertedAmount} {itinerary.currency.to}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {itinerary.currency.amount} {itinerary.currency.from}
                </div>
              </div>
            </section>
          )}

          {/* 3. Transport Options */}
          {itinerary.transport?.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/80">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Transport Options
                </h4>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {itinerary.transport.map((opt, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {renderTransportIcon(opt.mode)}
                      <div className="min-w-0">
                        <div className="text-sm font-medium capitalize text-slate-900 dark:text-white">
                          {opt.mode} · {opt.duration}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {opt.provider}
                          {opt.distanceText ? ` · ${opt.distanceText}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                      ~{opt.cost} {opt.currency || "EUR"}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 4. Weather Forecast */}
          {itinerary.weatherPoints?.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/80 flex items-center gap-2">
                <MdWbSunny className="text-secondary text-base" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Weather Forecast</h4>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {itinerary.weatherPoints.map((wp, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {wp.location}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {wp.condition || "Forecast"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {wp.icon && (
                        <img
                          src={`https://openweathermap.org/img/wn/${wp.icon}.png`}
                          alt={wp.condition}
                          className="w-8 h-8"
                        />
                      )}
                      <span className="text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                        {wp.temp !== null ? `${wp.temp}°C` : "N/A"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. Culinary Suggestions */}
          {itinerary.meals?.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/80 flex items-center gap-2">
                <MdRestaurant className="text-secondary text-base" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Culinary Suggestions
                </h4>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {itinerary.meals.map((meal, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {meal.image && (
                        <img
                          src={meal.image}
                          alt={meal.name}
                          className="w-11 h-11 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {meal.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {meal.cuisine} · {meal.location}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {meal.priceRange}
                      </span>
                      {meal.sourceUrl && (
                        <a
                          href={meal.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${meal.name}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          <MdOpenInNew className="text-base" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* 6. Standalone Quick Currency Converter (Responsive on mobile) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4 space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <MdCurrencyExchange className="text-primary text-base" />
          Quick Currency Converter
        </h4>
        <form onSubmit={handleConvertCurrency} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center">
            <input
              type="number"
              min="0"
              value={convAmount}
              onChange={(e) => setConvAmount(e.target.value)}
              aria-label="Amount"
              className="w-full min-h-[42px] px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
            />
            <div className="flex items-center gap-2">
              <select
                value={convFrom}
                onChange={(e) => setConvFrom(e.target.value)}
                aria-label="From currency"
                className="flex-1 min-h-[42px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={swapCurrencies}
                aria-label="Swap currencies"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <MdSwapHoriz className="text-lg" />
              </button>
              <select
                value={convTo}
                onChange={(e) => setConvTo(e.target.value)}
                aria-label="To currency"
                className="flex-1 min-h-[42px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={isConverting}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              {isConverting ? "..." : "Convert"}
            </button>
          </div>
        </form>
        {convResult && (
          <div className="text-sm text-slate-800 dark:text-slate-100 tabular-nums pt-1">
            <strong>
              {convResult.amount} {convResult.from} = {convResult.convertedAmount} {convResult.to}
            </strong>{" "}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              (1 {convResult.from} = {convResult.rate} {convResult.to})
            </span>
          </div>
        )}
      </section>
    </div>
  );
};

export default ItineraryView;
