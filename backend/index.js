const buffer = require("buffer");
if (!buffer.SlowBuffer) {
  buffer.SlowBuffer = buffer.Buffer;
}

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const env = require("./shared/env");
const { sharedCache } = require("./shared/cache");
const { getMetrics } = require("./shared/observability");

const { createAuthRouter } = require("./services/auth/routes");
const { createNotesRouter } = require("./services/notes/routes");
const { createAttachmentsRouter } = require("./services/attachments/routes");
const { createMapsRouter } = require("./services/maps/routes");
const { createWeatherRouter } = require("./services/weather/routes");
const { createAiRouter } = require("./services/ai/routes");
const { createCurrencyRouter } = require("./services/currency/routes");
const { createTransportRouter } = require("./services/transport/routes");
const { createFoodRouter } = require("./services/food/routes");
const { createItineraryRouter } = require("./services/itinerary/routes");

let gridfsBucket = null;

function createApp() {
  const app = express();
  const getGridfsBucket = () => gridfsBucket;

  app.use(express.json());
  app.use(cors({ origin: "*" }));

  app.get("/", (req, res) => {
    res.json({ service: "waypoint-api-gateway", status: "ok" });
  });

  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      dbState: mongoose.connection.readyState,
      gridfsReady: Boolean(gridfsBucket),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get("/api/metrics", (req, res) => {
    res.json({
      providers: getMetrics(),
      cache: sharedCache.stats(),
    });
  });

  // Mount modular SOA services
  app.use(createAuthRouter());
  app.use(createNotesRouter({ getGridfsBucket }));
  app.use(createAttachmentsRouter({ getGridfsBucket }));
  app.use(createMapsRouter());
  app.use(createWeatherRouter());
  app.use(createAiRouter());
  app.use(createCurrencyRouter());
  app.use(createTransportRouter());
  app.use(createFoodRouter());
  app.use(createItineraryRouter());

  return app;
}

if (require.main === module) {
  const app = createApp();
  const conn = mongoose.connection;

  mongoose
    .connect(env.mongoUri)
    .then(() => console.log("MongoDB connected successfully."))
    .catch((err) => console.error("MongoDB connection error:", err));

  conn.once("open", () => {
    gridfsBucket = new mongoose.mongo.GridFSBucket(conn.db, {
      bucketName: "uploads",
    });
    console.log("GridFS Bucket Initialized.");
  });

  conn.on("error", (err) => {
    console.error("MongoDB connection error event:", err);
  });

  const PORT = env.port;
  app.listen(PORT, () => {
    console.log(`Waypoint modular backend listening on port ${PORT}`);
  });
}

module.exports = { createApp };
