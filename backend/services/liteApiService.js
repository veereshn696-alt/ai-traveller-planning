const LITEAPI_DATA_BASE = "https://api.liteapi.travel/v3.0";
const LITEAPI_BOOK_BASE = "https://book.liteapi.travel/v3.0";

const KNOWN_CITY_COUNTRIES = {
  goa: "IN",
  bengaluru: "IN",
  bangalore: "IN",
  mysuru: "IN",
  mysore: "IN",
  coorg: "IN",
  madikeri: "IN",
  hampi: "IN",
  mangaluru: "IN",
  mangalore: "IN",
  udupi: "IN",
  gokarna: "IN",
  chikmagalur: "IN",
  chikkamagaluru: "IN",
  dharmasthala: "IN",
  mumbai: "IN",
  delhi: "IN",
  "new delhi": "IN",
  jaipur: "IN",
  udaipur: "IN",
  kochi: "IN",
  munnar: "IN",
  ooty: "IN",
  chennai: "IN",
  hyderabad: "IN",
  pune: "IN",
  kolkata: "IN",
  agra: "IN",
  varanasi: "IN",
  shimla: "IN",
  manali: "IN",
  paris: "FR",
  london: "GB",
  tokyo: "JP",
  kyoto: "JP",
  osaka: "JP",
  dubai: "AE",
  singapore: "SG",
  bangkok: "TH",
  bali: "ID",
  "new york": "US",
  rome: "IT",
  barcelona: "ES",
  zurich: "CH",
  amsterdam: "NL",
};

const isPlaceholder = (value) => {
  if (!value || typeof value !== "string") return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith("your_") ||
    trimmed.startsWith("sand_your_") ||
    trimmed.includes("<") ||
    trimmed.includes("placeholder")
  );
};

function getLiteApiConfig() {
  const apiKey = process.env.LITEAPI_API_KEY?.trim();
  const configured = !isPlaceholder(apiKey);
  const mode = !configured
    ? "unconfigured"
    : apiKey.startsWith("sand_")
    ? "sandbox"
    : "live";

  return {
    configured,
    apiKey: configured ? apiKey : null,
    mode,
  };
}

function resolveCityAndCountry(destination, explicitCountry) {
  const raw = String(destination || "").trim();
  const firstSegment = raw.split(",")[0].trim();
  const normalized = firstSegment.toLowerCase();

  let cityName = firstSegment || "Bengaluru";
  if (normalized === "bangalore") cityName = "Bengaluru";
  if (normalized === "mysore") cityName = "Mysuru";
  if (normalized === "mangalore") cityName = "Mangaluru";
  if (normalized === "coorg") cityName = "Madikeri";

  const countryCode = (
    explicitCountry ||
    KNOWN_CITY_COUNTRIES[normalized] ||
    "IN"
  )
    .trim()
    .toUpperCase()
    .slice(0, 2);

  return { cityName, countryCode };
}

function buildOccupancies(rooms = 1, guests = 2) {
  const safeRooms = Math.max(1, Math.min(8, Number(rooms) || 1));
  const safeGuests = Math.max(safeRooms, Math.min(24, Number(guests) || safeRooms));
  const baseAdults = Math.floor(safeGuests / safeRooms);
  let remainder = safeGuests % safeRooms;

  const occupancies = [];
  for (let i = 0; i < safeRooms; i++) {
    const adults = baseAdults + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    occupancies.push({ adults, children: [] });
  }
  return occupancies;
}

function extractOfferAmount(roomType) {
  // LiteAPI v3.0 returns retailRate.total as [{ amount, currency }] or rates[].retailRate.total
  const offerTotal = roomType?.offerRetailRate?.amount;
  if (typeof offerTotal === "number" && offerTotal > 0) {
    return {
      amount: Math.round(offerTotal),
      currency: roomType?.offerRetailRate?.currency || "INR",
    };
  }

  let sum = 0;
  let currency = "INR";
  const rates = Array.isArray(roomType?.rates) ? roomType.rates : [];
  for (const rate of rates) {
    const retailTotal = rate?.retailRate?.total;
    if (Array.isArray(retailTotal) && retailTotal[0]?.amount) {
      sum += Number(retailTotal[0].amount);
      currency = retailTotal[0].currency || currency;
    } else if (typeof rate?.price?.public === "number") {
      sum += Number(rate.price.public);
      currency = rate.price.currency || currency;
    } else if (Array.isArray(rate?.price?.total) && typeof rate.price.total[0] === "number") {
      sum += Number(rate.price.total[0]);
      currency = rate.price.currency || currency;
    } else if (typeof rate?.price === "number") {
      sum += Number(rate.price);
      currency = rate.currency || currency;
    }
  }

  return { amount: Math.round(sum), currency };
}

function extractCancellationSummary(rate) {
  const tag = rate?.cancellationPolicies?.refundableTag;
  const infos = rate?.cancellationPolicies?.cancelPolicyInfos;
  if (tag === "RFN" || rate?.cancellationPolicies?.refundable === true) {
    const cancelTime = infos?.[0]?.cancelTime || rate?.cancellationPolicies?.cancelBefore;
    return {
      refundable: true,
      label: cancelTime
        ? `Free cancellation before ${new Date(cancelTime).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}`
        : "Refundable",
    };
  }
  return {
    refundable: false,
    label: "Non-refundable",
  };
}

async function liteApiFetch(url, options = {}) {
  const { configured, apiKey } = getLiteApiConfig();
  if (!configured) {
    const err = new Error(
      "LiteAPI is not configured yet. Add LITEAPI_API_KEY (free sandbox key from dashboard.liteapi.travel) to backend/.env."
    );
    err.code = "LITEAPI_NOT_CONFIGURED";
    err.statusCode = 503;
    throw err;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 18000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        ...(options.headers || {}),
      },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg =
        data?.error?.message ||
        data?.error?.description ||
        data?.message ||
        `LiteAPI request failed (HTTP ${response.status})`;
      const err = new Error(msg);
      err.statusCode = response.status;
      err.liteApiCode = data?.error?.code;
      err.raw = data;
      throw err;
    }

    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      const timeoutErr = new Error("Hotel supplier timed out. Please try again.");
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function searchLiveHotels({
  destination,
  countryCode: explicitCountry,
  checkInDate,
  checkOutDate,
  rooms = 1,
  guests = 2,
  currency = "INR",
}) {
  const { cityName, countryCode } = resolveCityAndCountry(destination, explicitCountry);

  // Step 1: Fetch hotel metadata & IDs for the city
  const hotelsQuery = new URLSearchParams({
    countryCode,
    cityName,
    limit: "15",
  });
  const hotelsRes = await liteApiFetch(`${LITEAPI_DATA_BASE}/data/hotels?${hotelsQuery.toString()}`, {
    method: "GET",
  });

  const rawHotels = Array.isArray(hotelsRes?.data) ? hotelsRes.data : [];
  if (rawHotels.length === 0) {
    return { cityName, countryCode, hotels: [] };
  }

  const hotelMap = new Map();
  const hotelIds = [];
  for (const h of rawHotels) {
    const id = h.id || h.hotelId;
    if (!id) continue;
    hotelMap.set(id, h);
    hotelIds.push(id);
  }

  // Step 2: Fetch real-time rates & offerIds for those hotels
  const occupancies = buildOccupancies(rooms, guests);
  const ratesRes = await liteApiFetch(`${LITEAPI_DATA_BASE}/hotels/rates`, {
    method: "POST",
    body: JSON.stringify({
      hotelIds,
      checkin: checkInDate,
      checkout: checkOutDate,
      currency,
      guestNationality: "IN",
      occupancies,
      maxRatesPerHotel: 3,
    }),
  });

  const ratedHotels = Array.isArray(ratesRes?.data) ? ratesRes.data : [];
  const results = [];

  for (const entry of ratedHotels) {
    const meta = hotelMap.get(entry.hotelId) || {};
    const roomTypes = Array.isArray(entry.roomTypes) ? entry.roomTypes : [];
    const offers = [];

    for (const rt of roomTypes) {
      if (!rt?.offerId) continue;
      const firstRate = Array.isArray(rt.rates) ? rt.rates[0] : null;
      const { amount, currency: offerCurrency } = extractOfferAmount(rt);
      if (!amount || amount <= 0) continue;

      const cancelInfo = extractCancellationSummary(firstRate);
      offers.push({
        offerId: rt.offerId,
        roomName: firstRate?.name || rt?.name || "Standard Room",
        boardName: firstRate?.boardName || firstRate?.boardType || "Room Only",
        supplier: rt.supplier || "LiteAPI",
        totalAmount: amount,
        currency: offerCurrency || currency,
        refundable: cancelInfo.refundable,
        cancellationPolicy: cancelInfo.label,
        maxOccupancy: firstRate?.maxOccupancy || guests,
      });
    }

    if (offers.length === 0) continue;
    offers.sort((a, b) => a.totalAmount - b.totalAmount);

    results.push({
      hotelId: entry.hotelId,
      name: meta.name || `Hotel ${entry.hotelId}`,
      address: meta.address || meta.city || cityName,
      city: meta.city || cityName,
      description: meta.hotelDescription
        ? String(meta.hotelDescription).replace(/<[^>]+>/g, "").slice(0, 220)
        : "Verified real-time stay available via LiteAPI.",
      rating: meta.rating ? String(meta.rating) : meta.stars ? String(meta.stars) : "4.3",
      stars: meta.stars || null,
      reviewCount: meta.reviewCount || 0,
      photo: meta.main_photo || meta.thumbnail || null,
      lowestPrice: offers[0].totalAmount,
      currency: offers[0].currency,
      offers: offers.slice(0, 3),
    });
  }

  results.sort((a, b) => a.lowestPrice - b.lowestPrice);
  return { cityName, countryCode, hotels: results };
}

async function prebookOffer(offerId) {
  if (!offerId || typeof offerId !== "string") {
    const err = new Error("A valid offerId is required to prebook.");
    err.statusCode = 400;
    throw err;
  }

  const res = await liteApiFetch(`${LITEAPI_BOOK_BASE}/rates/prebook`, {
    method: "POST",
    body: JSON.stringify({
      offerId,
      usePaymentSdk: false,
    }),
    timeoutMs: 25000,
  });

  const data = res?.data || res;
  const prebookId = data?.prebookId;
  if (!prebookId) {
    const err = new Error("Supplier did not return a prebookId. Please search again.");
    err.statusCode = 502;
    throw err;
  }

  const roomType = Array.isArray(data?.roomTypes) ? data.roomTypes[0] : null;
  const firstRate = roomType && Array.isArray(roomType.rates) ? roomType.rates[0] : null;
  const extracted = roomType ? extractOfferAmount(roomType) : { amount: 0, currency: "INR" };

  const totalAmount =
    Math.round(Number(data?.price)) ||
    Math.round(Number(data?.total)) ||
    extracted.amount;
  const currency = data?.currency || extracted.currency || "INR";

  if (!totalAmount || totalAmount <= 0) {
    const err = new Error("Unable to determine verified room total from supplier prebook.");
    err.statusCode = 502;
    throw err;
  }

  const cancelInfo = extractCancellationSummary(firstRate);

  return {
    prebookId,
    offerId: data?.offerId || offerId,
    hotelId: data?.hotelId || null,
    totalAmount,
    currency,
    roomName: firstRate?.name || roomType?.name || "Selected Room",
    boardName: firstRate?.boardName || firstRate?.boardType || "Room Only",
    supplier: roomType?.supplier || "LiteAPI",
    cancellationPolicy: cancelInfo.label,
    refundable: cancelInfo.refundable,
    raw: data,
  };
}

function splitName(fullName) {
  const parts = String(fullName || "Guest Traveler")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = parts[0] || "Guest";
  const lastName = parts.slice(1).join(" ") || "Traveler";
  return { firstName, lastName };
}

async function bookPrebookedOffer({ prebookId, guestDetails, rooms = 1 }) {
  const { firstName, lastName } = splitName(guestDetails?.fullName);
  const email = guestDetails?.email?.trim();
  const safeRooms = Math.max(1, Number(rooms) || 1);

  const guests = [];
  for (let i = 1; i <= safeRooms; i++) {
    guests.push({
      occupancyNumber: i,
      firstName,
      lastName,
      email,
      ...(guestDetails?.specialRequests ? { remarks: guestDetails.specialRequests } : {}),
    });
  }

  const res = await liteApiFetch(`${LITEAPI_BOOK_BASE}/rates/book`, {
    method: "POST",
    body: JSON.stringify({
      prebookId,
      holder: {
        firstName,
        lastName,
        email,
      },
      payment: {
        method: "ACC_CREDIT_CARD",
      },
      guests,
    }),
    timeoutMs: 30000,
  });

  const data = res?.data || res;
  const bookingId = data?.bookingId || data?.id || null;
  if (!bookingId) {
    const err = new Error("Supplier did not return a confirmed bookingId.");
    err.statusCode = 502;
    err.raw = data;
    throw err;
  }

  return {
    bookingId: String(bookingId),
    hotelConfirmationCode: data?.hotelConfirmationCode
      ? String(data.hotelConfirmationCode)
      : String(bookingId),
    status: data?.status || "CONFIRMED",
    supplierName: data?.supplier?.name || data?.supplierName || "LiteAPI",
    raw: data,
  };
}

async function cancelSupplierBooking(liteApiBookingId) {
  const res = await liteApiFetch(
    `${LITEAPI_BOOK_BASE}/bookings/${encodeURIComponent(liteApiBookingId)}`,
    {
      method: "PUT",
      timeoutMs: 20000,
    }
  );

  const data = res?.data || res;
  return {
    bookingId: data?.bookingId || liteApiBookingId,
    status: data?.status || "CANCELLED",
    cancellationFee: Number(data?.cancellation_fee) || 0,
    refundAmount: Number(data?.refund_amount) || 0,
  };
}

module.exports = {
  getLiteApiConfig,
  searchLiveHotels,
  prebookOffer,
  bookPrebookedOffer,
  cancelSupplierBooking,
};
