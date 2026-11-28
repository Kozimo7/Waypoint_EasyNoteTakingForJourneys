# Waypoint — Easy Note Taking for Journeys

Waypoint is a web application for planning trips using **smart notes**. Each note supports a lightweight internal syntax that automatically synchronizes side panels (interactive map, calendar, weather, attachments, AI travel assistant, and an orchestrated multi-service itinerary).

## Internal Note Syntax

| Token | Meaning | Feeds |
|---|---|---|
| `!date{DD/MM/YYYY}` | Travel date | Calendar, Weather, Itinerary |
| `#time{HH:MM AM/PM}` | Time of day | Weather, business-hours check |
| `@location{Place}` | Destination / POI | Google Maps, Weather, Transport, Food |
| `$file{name}` | Attachment reference | Attachments panel (GridFS) |

## Architecture (Modular SOA)

- **Frontend (`frontend/journey-app/`)**: React + Vite + Tailwind CSS SPA (`@react-google-maps/api` for interactive map rendering, FullCalendar, dark mode).
- **Backend (`backend/`)**: Modular Express services mounted in `backend/index.js`:
  - **Auth Service** (`backend/services/auth/`): Registration, login (`scrypt` `passwordHash`), JWT access + refresh tokens (`/api/auth/*`).
  - **Notes Service** (`backend/services/notes/`): CRUD, pinning, search (`/api/notes/*`).
  - **Attachments Service** (`backend/services/attachments/`): GridFS upload, streaming, deletion (`/api/notes/:noteId/attachments`, `/api/files/:fileId`).
  - **Maps & Route Service** (`backend/services/maps/`): Backend proxy for Google Geocoding, Places Autocomplete/Details, Photos, and Directions (`/api/maps/*`).
  - **Weather Service** (`backend/services/weather/`): OpenWeather current, historical, and forecast data decoupled from geocoding (`/api/weather`).
  - **AI Assistant Service** (`backend/services/ai/`): Google Gemini travel chat (`/api/ai/chat`).
  - **Currency Service** (`backend/services/currency/`): Exchange rates and conversion via `open.er-api.com` with in-memory TTL caching (`/api/currency`).
  - **Transport Service** (`backend/services/transport/`): Multi-modal aggregator combining **Google Maps Directions** (driving, transit) with **Flight route estimation** (`/api/transport`).
  - **Food Service** (`backend/services/food/`): Culinary suggestions via **Spoonacular** with graceful fallback (`/api/food`).
  - **Itinerary Orchestrator** (`backend/services/itinerary/`): Parses note syntax and fans out in parallel to Weather, Transport, Food, and Currency services, persisting the aggregated `Itinerary` in MongoDB (`/api/itineraries`).
- **Cross-Cutting (`backend/shared/`)**: Retry-capable HTTP client (`httpClient.js`), in-memory TTL cache (`cache.js`), and structured observability (`observability.js`, `/api/health`, `/api/metrics`).

## Environment Variables

### Backend (`backend/.env`)
```env
PORT=8000
MONGODB_CONNECTION_STRING=mongodb+srv://...
ACCESS_TOKEN_SECRET=your-access-secret
REFRESH_TOKEN_SECRET=your-refresh-secret
OPEN_WEATHER_API_KEY=your-openweather-key
GOOGLE_MAPS_API_KEY=your-google-maps-key
GEMINI_API_KEY=your-gemini-key
SPOONACULAR_API_KEY=your-spoonacular-key
```
*(Note: `backend/shared/env.js` also falls back to `frontend/journey-app/.env` keys if present.)*

### Frontend (`frontend/journey-app/.env`)
```env
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API=your-google-maps-js-sdk-key
```

## Running & Testing Locally

### Backend
```bash
cd backend
npm install
npm test        # runs node --test tests/*.test.js
npm run dev     # starts API gateway on port 8000
```

### Frontend
```bash
cd frontend/journey-app
npm install
npm run dev     # starts Vite dev server
npm run build   # production build
npm run lint    # ESLint check
```
