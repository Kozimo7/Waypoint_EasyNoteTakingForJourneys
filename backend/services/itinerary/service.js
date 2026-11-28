const Note = require("../../models/note.model");
const Itinerary = require("../../models/itinerary.model");
const { parseNoteSyntax } = require("../../shared/noteParser");
const { getWeatherForecast } = require("../weather/service");
const { getTransportOptions } = require("../transport/service");
const { getFoodSuggestions } = require("../food/service");
const { convertCurrency } = require("../currency/service");
const { sendChatMessage } = require("../ai/service");

function toWaypointDate(dateStr = "") {
  if (!dateStr) return "";
  // Convert YYYY-MM-DD (HTML date input) to DD/MM/YYYY for !date{}
  const iso = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return dateStr;
}

async function generateItineraryForNote({
  noteId,
  userId,
  from = "Bucharest",
  to = "",
  startDate = "",
  endDate = "",
  targetCurrency = "RON",
  budget = 500,
  cuisine = "",
}) {
  const note = await Note.findOne({ _id: noteId, userId });
  if (!note) {
    const err = new Error("Note not found");
    err.status = 404;
    throw err;
  }

  const parsed = parseNoteSyntax(note.content);
  const destination = (to && to.trim()) || parsed.locations[0] || note.title || "Paris";
  const travelDate = toWaypointDate(startDate) || parsed.dates[0] || "";
  const formattedEndDate = toWaypointDate(endDate) || parsed.dates[1] || "";
  const travelTime = parsed.times[0] || "12:00 PM";
  const timeContext = travelDate ? `${travelDate} ${travelTime}` : "";

  const locationSet = Array.from(new Set([destination, ...parsed.locations])).slice(0, 3);

  // Parallel fan-out orchestration (secv2.png)
  const [weatherResults, transportRes, foodRes, currencyRes] = await Promise.allSettled([
    Promise.allSettled(
      locationSet.map(async (loc) => {
        const w = await getWeatherForecast({ location: loc, timeContext });
        return {
          location: loc,
          time: timeContext || "Current",
          temp: w.temperature ?? null,
          condition: w.description || w.condition || "",
          icon: w.icon || "01d",
          note: w.note || "",
        };
      })
    ),
    getTransportOptions({ from, to: destination, date: travelDate }),
    getFoodSuggestions({ location: destination, cuisine }),
    convertCurrency({ amount: budget, from: "EUR", to: targetCurrency }),
  ]);

  const warnings = [];

  const weatherPoints =
    weatherResults.status === "fulfilled"
      ? weatherResults.value.filter((r) => r.status === "fulfilled").map((r) => r.value)
      : [];
  if (weatherPoints.length === 0) warnings.push("Weather data unavailable");

  let transport = [];
  if (transportRes.status === "fulfilled") {
    transport = transportRes.value.options || [];
  } else {
    warnings.push(`Transport error: ${transportRes.reason?.message || "unavailable"}`);
  }

  let meals = [];
  if (foodRes.status === "fulfilled") {
    meals = foodRes.value.meals || [];
  } else {
    warnings.push(`Food error: ${foodRes.reason?.message || "unavailable"}`);
  }

  let currency = {
    from: "EUR",
    to: String(targetCurrency || "RON").toUpperCase(),
    amount: Number(budget) || 500,
    convertedAmount: Number(budget) || 500,
    rate: 1,
    provider: "open.er-api.com",
    timestamp: new Date(),
  };
  if (currencyRes.status === "fulfilled") {
    currency = currencyRes.value;
  } else {
    warnings.push(`Currency error: ${currencyRes.reason?.message || "unavailable"}`);
  }

  const itinerary = new Itinerary({
    noteId: note._id,
    userId,
    from,
    to: destination,
    date: travelDate,
    endDate: formattedEndDate,
    transport,
    meals,
    weatherPoints,
    currency,
    metadata: {
      parsedLocations: parsed.locations,
      parsedDates: parsed.dates,
      parsedTimes: parsed.times,
      warnings,
    },
  });

  await itinerary.save();

  note.itineraryId = itinerary._id;
  await note.save();

  return itinerary;
}

function buildDeterministicNoteText(itinerary) {
  const dateTag = itinerary.date ? `!date{${itinerary.date}}` : "!date{15/06/2026}";
  const endPart = itinerary.endDate ? ` to !date{${itinerary.endDate}}` : "";
  const lines = [
    `${dateTag}${endPart} Trip: @location{${itinerary.from}} to @location{${itinerary.to}}`,
    `#time{09:00 AM} -- @location{${itinerary.from}} Departure`,
  ];

  if (itinerary.transport?.length > 0) {
    lines.push("Transport options:");
    for (const t of itinerary.transport) {
      lines.push(`- ${t.mode}: ${t.duration}, ~${t.cost} ${t.currency || "EUR"} (${t.provider})`);
    }
  }

  lines.push(`#time{02:00 PM} -- @location{${itinerary.to}} Arrival & Check-in`);

  if (itinerary.weatherPoints?.length > 0) {
    const w = itinerary.weatherPoints[0];
    lines.push(`Weather: ${w.temp !== null ? `${w.temp}°C` : "N/A"}, ${w.condition}`);
  }

  if (itinerary.meals?.length > 0) {
    lines.push(`#time{07:30 PM} -- @location{${itinerary.to}} Dinner suggestions:`);
    for (const m of itinerary.meals.slice(0, 3)) {
      lines.push(`- ${m.name} (${m.cuisine}, ${m.priceRange})`);
    }
  }

  if (itinerary.currency) {
    lines.push(
      `Budget: ${itinerary.currency.amount} ${itinerary.currency.from} = ${itinerary.currency.convertedAmount} ${itinerary.currency.to}`
    );
  }

  return lines.join("\n");
}

async function formatItineraryForNote(itinerary, { useLlm = true } = {}) {
  const fallbackText = buildDeterministicNoteText(itinerary);
  if (!useLlm) {
    return { formattedText: fallbackText, usedLlm: false };
  }

  try {
    const prompt = `Convert this structured trip data into a concise, actionable day-by-day Waypoint itinerary using ONLY Waypoint syntax (!date{DD/MM/YYYY}, #time{HH:MM AM/PM}, @location{Place}) and plain text (no markdown * or **).
Trip data:
${JSON.stringify({
  from: itinerary.from,
  to: itinerary.to,
  startDate: itinerary.date,
  endDate: itinerary.endDate,
  weather: itinerary.weatherPoints,
  transport: itinerary.transport,
  meals: itinerary.meals?.slice(0, 4),
  budget: itinerary.currency,
})}`;
    const reply = await sendChatMessage({ message: prompt, history: [] });
    return { formattedText: reply, usedLlm: true };
  } catch {
    return { formattedText: fallbackText, usedLlm: false };
  }
}

module.exports = {
  generateItineraryForNote,
  formatItineraryForNote,
  buildDeterministicNoteText,
  toWaypointDate,
};
