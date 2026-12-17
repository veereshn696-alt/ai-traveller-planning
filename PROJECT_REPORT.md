# Pravasi AI — Generative AI Travel Planner
### Comprehensive Project Report

> **Project Overview:** **Pravasi AI** is a full-stack **MERN + Generative AI** travel planning platform powered by **Google Gemini 2.5 Flash**, **RAG (Retrieval-Augmented Generation)** grounding, live weather/maps/media integrations, voice interaction, **Chat-to-Edit** itinerary updates, and an **offline-first PWA** layer (payment/Razorpay features intentionally omitted per project scope).

---

## Abstract

Planning a multi-day trip traditionally requires cross-referencing fragmented blogs, hotel portals, transit schedules, weather apps, and map tools—often leading to hours of manual research and budget blindspots. **Pravasi AI** solves this by transforming a traveler's origin, destination, duration, INR budget, travel style, and personal interests into a structured, actionable travel plan within seconds.

Built on **React 19**, **Vite 8**, **Node.js**, **Express 5**, and **MongoDB / Mongoose 9**, the platform uses **Google Gemini 2.5 Flash** (`responseMimeType: "application/json"`) grounded by a local **RAG knowledge retriever** ([backend/utils/ragKnowledge.js](./backend/utils/ragKnowledge.js)). To guarantee zero-error reliability in production and offline scenarios, the backend implements a **3-tier database failover chain** (`MongoDB Atlas -> Local MongoDB -> In-Memory Store`), timeout-guarded LLM calls with regex JSON repair, deterministic mock/hub fallbacks, real-time **Open-Meteo** weather forecasts, **Wikipedia & Wikimedia Commons** destination photography, **Google Maps** directions, Web Speech **voice controls**, and **PWA** installability/offline caching.

---

## 1. Introduction

**Pravasi AI** (branded for the *Pravasi — Karnataka Tourism AI* portal while supporting domestic and international destinations) provides an end-to-end digital travel workspace:

- **4-Step AI Trip Builder ([CreateTrip.jsx](./frontend/src/pages/CreateTrip.jsx)):** Captures origin, destination, trip duration (`1–10` days), inter-city transit selection, INR budget, travel tier (`Budget`, `Standard`, `Luxury`, `Adventure`, `Family`), and personal interests.
- **6-Tab Interactive Workspace ([TripDetails.jsx](./frontend/src/pages/TripDetails.jsx)):** Renders Gemini's structured JSON output across **Daily Schedule**, **Interactive Map**, **Stays & Hotels**, **Transport Guide**, **Budget Calculator**, and **Packing & Tips** (plus **Share Link** and **Print / Save PDF**).
- **Conversational AI & Chat-to-Edit ([ChatAssistant.jsx](./frontend/src/pages/ChatAssistant.jsx)):** Offers Markdown-formatted, RAG-grounded travel Q&A alongside natural-language itinerary modifications (`POST /api/trips/:id/ai-edit`), Web Speech voice input, and spoken **Listen** playback.
- **Offline-First PWA & Role Governance:** Installable standalone web app with service worker asset caching, `localStorage` offline itinerary backup, and a role-guarded **Admin Control Panel** ([AdminDashboard.jsx](./frontend/src/pages/AdminDashboard.jsx)).

---

## 2. Problem Statement

Traditional and naive AI travel tools suffer from four key gaps:

1. **Fragmented Research & Planning Fatigue:** Travelers switch across separate sites for sightseeing spots, stays, transit fares, and weather reports, spending hours to organize a single 3-day vacation.
2. **Budget & Multi-Leg Transit Blindspots:** Calculating combined inter-city transport costs alongside nightly stays, daily meals, and entry fees in INR frequently results in unexpected overspending.
3. **Rigid Templates & Non-Editable Plans:** Static tour packages ignore personalized vibes (e.g., *Heritage*, *Foodie*, *Treks*) and cannot adapt conversationally when plans change.
4. **Unstructured AI Outputs & Single Points of Failure:** Plain-text chatbots are difficult to translate into interactive schedules/calculators, show mismatched placeholder images, and crash when cloud APIs or database clusters reject connections.

---

## 3. Project Objectives

1. **Automate Structured GenAI Planning:** Synthesize realistic multi-day itineraries in typed JSON using **Google Gemini 2.5 Flash**, conditioned by verified **RAG** context to prevent hallucinated landmarks and prices.
2. **Unify Multi-Modal Transit & INR Budgeting:** Estimate Flight, Train, Bus, Cab, and Multi-Leg hub routes upfront and feed fares directly into trip budgeting and a live interactive expense calculator.
3. **Deliver Real-Time Grounding & Conversational Editing:** Pair AI plans with live **Open-Meteo** 5-day weather forecasts, **Google Maps** directions, authentic **Wikipedia/Wikimedia Commons** landmark photography, voice queries, and **Chat-to-Edit** schedule updates.
4. **Guarantee Zero-Error Fault Tolerance:** Maintain seamless operation under network blocks or timeouts via a 3-tier database failover (`Atlas -> Local MongoDB -> In-Memory`), offline AI/route fallbacks, and an **offline-first PWA** layer.

---

## 4. Technology Stack

| Layer | Technologies & Libraries | Purpose |
| :--- | :--- | :--- |
| **Frontend SPA** | `React 19.2.6`, `Vite 8`, `React Router v7`, `Axios 1.17`, `Lucide React`, `Canvas Confetti` | Component UI, routing, 401 token interceptor, animations |
| **Authentication** | `bcryptjs 3.0`, `jsonwebtoken 9.0`, `@react-oauth/google`, `google-auth-library` | Email/password hashing, JWT sessions, Google Sign-In |
| **Backend API** | `Node.js`, `Express 5.2`, `cors`, `dotenv` | Modular REST API server on port `5000` |
| **Generative AI & RAG** | `Google Gemini 2.5 Flash` REST API, custom TF/BM25-style RAG ([ragKnowledge.js](./backend/utils/ragKnowledge.js)) | Structured JSON itineraries, transit reasoning, Chat-to-Edit, travel Q&A |
| **Database** | `MongoDB`, `Mongoose 9.6` (`User`, `Trip`, `Itinerary`, `Chat`) | Persistent storage with Local MongoDB & In-Memory failovers |
| **External APIs** | `Open-Meteo API`, `OpenWeatherMap` fallback, `Google Maps Embed`, `Wikipedia` & `Wikimedia Commons` | Live 5-day weather, route directions, authentic landmark & city photos |
| **PWA & Voice** | `manifest.webmanifest`, `sw.js`, `localStorage` cache, Web Speech API (`SpeechRecognition`, `speechSynthesis`) | App installation, offline itinerary access, voice input & read-aloud |

---

## 5. System Architecture & Data Flow

```mermaid
flowchart TD
    User["Traveler / Admin Browser"] --> PWA["React 19 + Vite 8 PWA Client (:5173)"]
    PWA --> SW["Service Worker (sw.js) & Offline Cache"]
    PWA -->|"Axios REST + JWT Bearer"| Express["Express 5 REST API Server (:5000)"]

    Express --> Auth["Resilient Auth & Admin Middleware"]
    Express --> RAG["RAG Knowledge Retriever (ragKnowledge.js)"]
    Express --> Gemini["Google Gemini 2.5 Flash API"]
    Express --> Weather["Open-Meteo / OpenWeather / Simulator"]
    Express --> DB{"3-Tier DB Failover"}

    DB -->|"Primary (4s timeout)"| Atlas["MongoDB Atlas"]
    DB -->|"Fallback 1"| LocalMongo["Local MongoDB (127.0.0.1:27017)"]
    DB -->|"Fallback 2"| InMem["In-Memory Store"]

    PWA -->|"Direct Client Media & Maps"| Wiki["Wikipedia & Wikimedia Commons APIs"]
    PWA -->|"Directions Frame"| Maps["Google Maps Embed API"]
```

---

## 6. Core Modules & Implementation

### 6.1 Generative AI Itinerary Engine & Guardrails
- **Endpoint:** `POST /api/trips` ([backend/controllers/tripController.js](./backend/controllers/tripController.js))
- **Prompt Engineering:** Injects `destination`, `startLocation`, `daysNum`, `budgetNum`, `travelStyle`, `interests`, and retrieved RAG context with explicit instructions for real existing places and INR (`₹`) pricing.
- **Output Hardening:** Uses `generationConfig: { responseMimeType: "application/json" }`, `AbortController` timeouts (`30s` itinerary, `25s` AI edit, `20s` chat, `15s` transport), regex JSON extraction (`/\{[\s\S]*\}/` and `/\[[\s\S]*\]/`), and defensive schema normalization guaranteeing `tripTitle`, `summary`, `days[]`, `hotelRecommendations[]`, `packingList[]`, `localTips[]`, `budgetEstimation{}`, and `transportGuide[]`.
- **Budget Calibration:** Relaxes strict daily tier blocks down to a reasonable `₹300/day` safety floor on both [CreateTrip.jsx](./frontend/src/pages/CreateTrip.jsx) and [tripController.js](./backend/controllers/tripController.js).

### 6.2 RAG Knowledge Grounding
- Implemented in [backend/utils/ragKnowledge.js](./backend/utils/ragKnowledge.js) using structured verified documents covering attractions, INR entry fees, opening hours, seasonal advisories, stays, and local transit across Goa, Hampi, Coorg, Mysore, Gokarna, Chikmagalur, Bengaluru, and general guidelines.
- `retrieveRelevantContext()` scores documents by destination match, interest/tag overlap, and tokenized query terms, attaching provenance metadata (`ragSources[]`) to generated trips and chat responses.

### 6.3 Chat-to-Edit & Voice Assistant
- **Chat-to-Edit:** Implemented via `POST /api/trips/:id/ai-edit` ([backend/routes/tripRoutes.js](./backend/routes/tripRoutes.js)) with both an inline editor in [TripDetails.jsx](./frontend/src/pages/TripDetails.jsx) and a Trip Selector inside [ChatAssistant.jsx](./frontend/src/pages/ChatAssistant.jsx). Includes `applySmartItineraryEdit()` fallback parsing day numbers, time slots (`Morning`/`Afternoon`/`Evening`), and themes.
- **Voice Features:** Uses browser Web Speech `SpeechRecognition` / `webkitSpeechRecognition` (`en-IN`) for hands-free voice queries/edits and `window.speechSynthesis` (**Listen** button) to read Pravasi AI responses aloud.

### 6.4 Real-Time Grounding: Transit, Weather, Maps & Destination Media
- **Inter-City Transit (`POST /api/trips/transport-options`):** Queries Gemini 2.5 Flash for direct or multi-leg hub routes (`Flight`, `Train`, `Bus`, `Cab`) with `getIntercityTransportOptions()` fallback.
- **Weather (`GET /api/weather/:city`):** Implemented in [backend/controllers/weatherController.js](./backend/controllers/weatherController.js) using keyless **Open-Meteo** Geocoding + Forecast APIs, falling back to OpenWeatherMap and regional climate simulation.
- **Destination & Landmark Media ([frontend/src/utils/destinationMedia.js](./frontend/src/utils/destinationMedia.js)):** Resolves canonical Wikipedia articles (including disambiguation such as `Gokarna -> Gokarna, Karnataka`), extracts article photos (`generator=images`), supplements with **Wikimedia Commons** bitmap searches, deduplicates by base filename, and filters out maps, SVGs, flags, collages, and portraits.
- **Interactive Map:** Embeds Google Maps directions synced to the user's selected transit mode (`transit`, `driving`, `walking`, `bicycling`).

### 6.5 Database Models, Failover & Admin Control Panel
- **Schemas:** `User` ([User.js](./backend/models/User.js)), `Trip` ([Trip.js](./backend/models/Trip.js)), `Itinerary` ([Itinerary.js](./backend/models/Itinerary.js)), and `Chat` ([Chat.js](./backend/models/Chat.js)).
- **3-Tier Failover ([backend/config/db.js](./backend/config/db.js)):** Tries `MONGO_URI` (Atlas, 4s timeout) -> automatically connects to Local MongoDB (`mongodb://127.0.0.1:27017/ai-travel-planner`) and seeds default demo (`64a000000000000000000101`) & admin (`64a000000000000000000102`) accounts -> falls back to in-memory stores if no MongoDB instance is reachable.
- **Admin Dashboard ([AdminDashboard.jsx](./frontend/src/pages/AdminDashboard.jsx)):** Role-gated via `adminMiddleware`, reporting `totalUsers`, `totalTrips`, and `totalItineraries` with user/trip moderation and cascading deletions.

### 6.6 Offline-First PWA Layer
- **Manifest & Icons:** [manifest.webmanifest](./frontend/public/manifest.webmanifest) with exact `192x192` ([pwa-192x192.png](./frontend/public/pwa-192x192.png)) and `512x512` ([pwa-512x512.png](./frontend/public/pwa-512x512.png)) icons, plus one-click **Install App** (`beforeinstallprompt`) and **Offline Mode** status pill in [Navbar.jsx](./frontend/src/components/Navbar.jsx).
- **Service Worker & Local Cache:** [sw.js](./frontend/public/sw.js) precaches the app shell (`pravasi-ai-pwa-v2`) with network-first fallback, while [offlineCache.js](./frontend/src/utils/offlineCache.js) caches saved trips in `localStorage`.

---

## 7. API & Route Summary

| Route Group | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Authentication** | `/api/auth` | `POST /register`, `POST /login`, `POST /google-login`, `GET /profile` |
| **Trips & AI Edit** | `/api/trips` | `POST /transport-options` *(public)*, `POST /`, `GET /`, `GET /:id`, `POST /:id/ai-edit`, `DELETE /:id` |
| **AI Chat** | `/api/ai` | `POST /chat`, `GET /chat`, `POST /generate-itinerary` |
| **Weather** | `/api/weather` | `GET /:city` |
| **Users** | `/api/users` | `GET /profile`, `PUT /profile` |
| **Admin** | `/api/admin` | `GET /stats`, `GET /users`, `DELETE /users/:id`, `GET /trips` *(Admin Role)* |

---

## 8. Results, Live UI Captures & Verification

### 8.1 Real-Time Application Screenshots

**1. Generated Trip Workspace (`/trip/:id` — Bengaluru to Jaipur, 3 Days):**
![Live TripDetails Workspace](./presentation_assets/trip_details.png)

**2. Traveler Dashboard (`/dashboard`) & Pravasi AI Assistant (`/chat`):**
![Live Traveler Dashboard](./presentation_assets/dashboard.png)

![Live Pravasi AI Chat Assistant](./presentation_assets/ai_chat.png)

### 8.2 Build, Database & Functional Verification Summary

| Verification Check | Observed Result |
| :--- | :--- |
| **Frontend Production Build** | `vite build` transformed **1,818 modules** in **3.33s** (`dist/assets/index-CbyZIAxg.js`, `0` errors) |
| **Code Quality / Linter** | `eslint .` passed with **0 errors and 0 warnings** |
| **Database Connectivity** | `node check-db.js` confirmed connection to **Local MongoDB** (`127.0.0.1:27017/ai-travel-planner`) with `users` (`2` seeded docs) |
| **Live MongoDB CRUD + Gemini Edit** | `POST /api/trips` (`201`, ObjectId), `POST /api/trips/:id/ai-edit` (`200` via Gemini 2.5 Flash), `POST /api/ai/chat` (`201`), `DELETE /api/trips/:id` (`200`) |
| **Offline-Resilience E2E Suite** | **7 / 7 checks passed** (Weather `200`, Transport `200`, RAG Trip Create `201` with `4` sources, Chat-to-Edit `200`, Persisted Edit check `200`, RAG Chat `201` with `3` sources, Delete `200`) |
| **End-to-End Browser QA** | Verified Landing, Login, Dashboard, Create Trip, all 6 Trip Details tabs, Chat-to-Edit, AI Chat, Saved Trips, and Profile with **0 console errors** and **0 failed HTTP requests** |

---

## 9. How to Run Locally

1. Configure `backend/.env` (`PORT=5000`, `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, optional `OPENWEATHER_API_KEY`).
2. Start both backend (`:5000`) and frontend (`:5173`) concurrently from the root folder:
   ```bash
   npm start
   ```
3. Open `http://localhost:5173` in Chrome/Edge (click **⚡ Quick Demo User** on `/login` or **Install App** in the navbar to install as a standalone PWA).

---

## 10. Conclusion & Future Scope

**Pravasi AI** successfully integrates **Google Gemini 2.5 Flash**, **RAG knowledge grounding**, **Chat-to-Edit** natural-language updates, **Voice input/playback**, real-time **Open-Meteo** weather, **Wikipedia/Wikimedia** photography, **Google Maps**, and **offline-first PWA** caching into a cohesive MERN application.

**Future Enhancements:**
- Embedding a vector database (e.g., MongoDB Atlas Vector Search) for large-scale dynamic RAG retrieval across live attraction timings and crowd metrics.
- Real-time collaborative group trip rooms with shared activity voting and expense splitting.
- Multi-language regional voice translation and optional payment/booking integrations.
