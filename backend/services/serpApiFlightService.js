const crypto = require("crypto");

const SERPAPI_BASE = "https://serpapi.com/search.json";

// Short-lived in-memory cache mapping server-generated offerId -> authoritative fare
// so Razorpay order creation always uses the exact live price returned by SerpApi
const offerCache = new Map();
const OFFER_TTL_MS = 30 * 60 * 1000;

const CITY_TO_IATA = {
  bengaluru: "BLR",
  bangalore: "BLR",
  goa: "GOI",
  dabolim: "GOI",
  mopa: "GOX",
  mumbai: "BOM",
  bombay: "BOM",
  delhi: "DEL",
  "new delhi": "DEL",
  chennai: "MAA",
  hyderabad: "HYD",
  kolkata: "CCU",
  pune: "PNQ",
  kochi: "COK",
  cochin: "COK",
  mangaluru: "IXE",
  mangalore: "IXE",
  dharmasthala: "IXE",
  udupi: "IXE",
  gokarna: "GOI",
  mysuru: "MYQ",
  mysore: "MYQ",
  coorg: "CNN",
  madikeri: "CNN",
  hampi: "VDY",
  hubballi: "HBX",
  hubli: "HBX",
  belagavi: "IXG",
  belgaum: "IXG",
  chikmagalur: "IXE",
  chikkamagaluru: "IXE",
  jaipur: "JAI",
  udaipur: "UDR",
  ahmedabad: "AMD",
  coimbatore: "CJB",
  ooty: "CJB",
  madurai: "IXM",
  thiruvananthapuram: "TRV",
  trivandrum: "TRV",
  varanasi: "VNS",
  agra: "AGR",
  amritsar: "ATQ",
  lucknow: "LKO",
  guwahati: "GAU",
  srinagar: "SXR",
  leh: "IXL",
  paris: "CDG",
  london: "LHR",
  tokyo: "HND",
  kyoto: "KIX",
  osaka: "KIX",
  dubai: "DXB",
  singapore: "SIN",
  bangkok: "BKK",
  bali: "DPS",
  "new york": "JFK",
  rome: "FCO",
  barcelona: "BCN",
  zurich: "ZRH",
  amsterdam: "AMS",
};

const CABIN_TO_CLASS = {
  economy: "1",
  premium_economy: "2",
  business: "3",
  first: "4",
};

const CABIN_LABELS = {
  economy: "Economy",
  premium_economy: "Premium Economy",
  business: "Business",
  first: "First",
};

const isPlaceholder = (value) => {
  if (!value || typeof value !== "string") return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith("your_") ||
    trimmed.includes("<") ||
    trimmed.includes("placeholder")
  );
};

function getSerpApiConfig() {
  const apiKey = process.env.SERPAPI_API_KEY?.trim();
  const configured = !isPlaceholder(apiKey);
  return {
    configured,
    apiKey: configured ? apiKey : null,
    mode: configured ? "live_search" : "unconfigured",
  };
}

function resolveAirportCode(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const firstSegment = raw.split(",")[0].trim().toLowerCase();
  if (CITY_TO_IATA[firstSegment]) {
    return CITY_TO_IATA[firstSegment];
  }
  if (/^[A-Za-z]{3}$/.test(raw)) {
    return raw.toUpperCase();
  }
  return firstSegment.slice(0, 3).toUpperCase();
}

function formatMinutes(mins) {
  const total = Number(mins) || 0;
  if (total <= 0) return "—";
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h ? `${h}h` : ""} ${m ? `${m}m` : ""}`.trim() || "—";
}

function toIsoLikeTime(rawTime) {
  // SerpApi returns "2026-12-27 08:30"
  if (!rawTime || typeof rawTime !== "string") return null;
  return rawTime.replace(" ", "T");
}

function buildGoogleFlightsFallbackUrl({ originCode, destCode, departureDate, returnDate }) {
  const q = returnDate
    ? `Flights from ${originCode} to ${destCode} on ${departureDate} returning ${returnDate}`
    : `One way flights from ${originCode} to ${destCode} on ${departureDate}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=INR&hl=en&gl=in`;
}

function pruneOfferCache() {
  const now = Date.now();
  for (const [key, entry] of offerCache.entries()) {
    if (now - entry.cachedAt > OFFER_TTL_MS) {
      offerCache.delete(key);
    }
  }
}

function normalizeFlightItem({
  item,
  originCode,
  destCode,
  adults,
  cabinClass,
  googleFlightsUrl,
  isBest,
}) {
  const legs = Array.isArray(item?.flights) ? item.flights : [];
  if (legs.length === 0) return null;

  const totalPrice = Math.round(Number(item?.price) || 0);
  if (totalPrice <= 0) return null;

  const firstLeg = legs[0];
  const lastLeg = legs[legs.length - 1];
  const flightNumbers = legs.map((l) => l.flight_number).filter(Boolean);
  const airlineName = firstLeg?.airline || "Airline";
  const airlineLogo = item?.airline_logo || firstLeg?.airline_logo || null;
  const airlineCode = (flightNumbers[0] || "").split(/\s+/)[0] || "";

  const offerId = `gf_${crypto
    .createHash("sha256")
    .update(`${originCode}|${destCode}|${firstLeg?.departure_airport?.time}|${flightNumbers.join("-")}|${totalPrice}|${adults}`)
    .digest("hex")
    .slice(0, 18)}`;

  const normalized = {
    offerId,
    isBest: Boolean(isBest),
    airlineName,
    airlineCode,
    airlineLogo,
    cabinClass: firstLeg?.travel_class || CABIN_LABELS[cabinClass] || "Economy",
    totalAmountInr: totalPrice,
    supplierAmount: String(totalPrice),
    supplierCurrency: "INR",
    adults,
    passengers: Array.from({ length: adults }, (_, idx) => ({
      id: `pax_${idx + 1}`,
      type: "adult",
    })),
    outbound: {
      origin: firstLeg?.departure_airport?.id || originCode,
      originCity: firstLeg?.departure_airport?.name || originCode,
      destination: lastLeg?.arrival_airport?.id || destCode,
      destinationCity: lastLeg?.arrival_airport?.name || destCode,
      departingAt: toIsoLikeTime(firstLeg?.departure_airport?.time),
      arrivingAt: toIsoLikeTime(lastLeg?.arrival_airport?.time),
      duration: formatMinutes(item?.total_duration),
      stops: Math.max(0, legs.length - 1),
      flightNumbers,
      carrierName: airlineName,
    },
    inbound: null,
    bookingUrl: googleFlightsUrl,
    carbonKg: item?.carbon_emissions?.this_flight
      ? Math.round(item.carbon_emissions.this_flight / 1000)
      : null,
    refundable: false,
    changeable: true,
    extensions: Array.isArray(firstLeg?.extensions) ? firstLeg.extensions.slice(0, 2) : [],
  };

  offerCache.set(offerId, { offer: normalized, cachedAt: Date.now() });
  return normalized;
}

async function searchGoogleFlights({
  origin,
  destination,
  departureDate,
  returnDate,
  adults = 1,
  cabinClass = "economy",
}) {
  const { configured, apiKey } = getSerpApiConfig();
  if (!configured) {
    const err = new Error(
      "SerpApi is not configured yet. Sign up free at serpapi.com, paste SERPAPI_API_KEY into backend/.env, and restart the server."
    );
    err.code = "SERPAPI_NOT_CONFIGURED";
    err.statusCode = 503;
    throw err;
  }

  const originCode = resolveAirportCode(origin);
  const destCode = resolveAirportCode(destination);
  if (!originCode || !destCode || originCode === destCode) {
    const err = new Error("Please select two different valid airports or cities.");
    err.statusCode = 400;
    throw err;
  }

  const safeAdults = Math.max(1, Math.min(9, Number(adults) || 1));
  const safeCabin = CABIN_TO_CLASS[cabinClass] ? cabinClass : "economy";

  const params = new URLSearchParams({
    engine: "google_flights",
    departure_id: originCode,
    arrival_id: destCode,
    outbound_date: departureDate,
    type: returnDate ? "1" : "2",
    travel_class: CABIN_TO_CLASS[safeCabin],
    adults: String(safeAdults),
    currency: "INR",
    hl: "en",
    gl: "in",
    api_key: apiKey,
  });

  if (returnDate) {
    params.set("return_date", returnDate);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);

  let data;
  try {
    const response = await fetch(`${SERPAPI_BASE}?${params.toString()}`, {
      signal: controller.signal,
    });
    data = await response.json().catch(() => ({}));

    if (!response.ok || data?.error) {
      const msg = data?.error || `SerpApi request failed (HTTP ${response.status})`;
      const err = new Error(msg);
      err.statusCode = response.status === 200 ? 404 : response.status;
      throw err;
    }
  } catch (err) {
    if (err.name === "AbortError") {
      const timeoutErr = new Error("Google Flights search timed out. Please try again.");
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  pruneOfferCache();

  const googleFlightsUrl =
    data?.search_metadata?.google_flights_url ||
    buildGoogleFlightsFallbackUrl({ originCode, destCode, departureDate, returnDate });

  const bestFlights = Array.isArray(data?.best_flights) ? data.best_flights : [];
  const otherFlights = Array.isArray(data?.other_flights) ? data.other_flights : [];

  const offers = [
    ...bestFlights.map((item) =>
      normalizeFlightItem({
        item,
        originCode,
        destCode,
        adults: safeAdults,
        cabinClass: safeCabin,
        googleFlightsUrl,
        isBest: true,
      })
    ),
    ...otherFlights.map((item) =>
      normalizeFlightItem({
        item,
        originCode,
        destCode,
        adults: safeAdults,
        cabinClass: safeCabin,
        googleFlightsUrl,
        isBest: false,
      })
    ),
  ]
    .filter(Boolean)
    .sort((a, b) => a.totalAmountInr - b.totalAmountInr)
    .slice(0, 15);

  return {
    originCode,
    destinationCode: destCode,
    googleFlightsUrl,
    priceInsights: data?.price_insights || null,
    offers,
  };
}

function getCachedFlightOffer(offerId) {
  pruneOfferCache();
  return offerCache.get(offerId)?.offer || null;
}

module.exports = {
  getSerpApiConfig,
  resolveAirportCode,
  searchGoogleFlights,
  getCachedFlightOffer,
  buildGoogleFlightsFallbackUrl,
};
