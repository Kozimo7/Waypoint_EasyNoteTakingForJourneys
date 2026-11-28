const mongoose = require("mongoose");

const Schema = mongoose.Schema;

const transportOptionSchema = new Schema(
  {
    mode: { type: String, required: true },
    duration: { type: String, required: true },
    cost: { type: Number, default: 0 },
    currency: { type: String, default: "EUR" },
    provider: { type: String, required: true },
    departure: { type: String, default: "" },
    arrival: { type: String, default: "" },
    distanceText: { type: String, default: "" },
  },
  { _id: false }
);

const mealSchema = new Schema(
  {
    name: { type: String, required: true },
    cuisine: { type: String, default: "Local" },
    location: { type: String, default: "" },
    priceRange: { type: String, default: "$$" },
    image: { type: String, default: "" },
    sourceUrl: { type: String, default: "" },
  },
  { _id: false }
);

const weatherPointSchema = new Schema(
  {
    location: { type: String, required: true },
    time: { type: String, default: "" },
    temp: { type: Number, default: null },
    condition: { type: String, default: "" },
    icon: { type: String, default: "01d" },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const currencyConversionSchema = new Schema(
  {
    from: { type: String, default: "EUR" },
    to: { type: String, default: "EUR" },
    amount: { type: Number, default: 0 },
    convertedAmount: { type: Number, default: 0 },
    rate: { type: Number, default: 1 },
    provider: { type: String, default: "open.er-api.com" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const itinerarySchema = new Schema({
  noteId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Note",
    required: true,
    index: true,
  },
  userId: {
    type: String,
    required: true,
    index: true,
  },
  from: { type: String, default: "" },
  to: { type: String, required: true },
  date: { type: String, default: "" },
  endDate: { type: String, default: "" },
  transport: { type: [transportOptionSchema], default: [] },
  meals: { type: [mealSchema], default: [] },
  weatherPoints: { type: [weatherPointSchema], default: [] },
  currency: { type: currencyConversionSchema, default: () => ({}) },
  metadata: {
    parsedLocations: { type: [String], default: [] },
    parsedDates: { type: [String], default: [] },
    parsedTimes: { type: [String], default: [] },
    warnings: { type: [String], default: [] },
  },
  createdOn: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Itinerary", itinerarySchema);
