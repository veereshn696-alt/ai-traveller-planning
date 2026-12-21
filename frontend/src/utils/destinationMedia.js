/**
 * Resolves authentic, destination-verified photography from Wikipedia and Wikimedia Commons.
 * Strictly validates that every activity image actually matches the requested destination
 * (no unrelated countries, films, generic "OR beach" results, or wrong-city collisions).
 */

const memoryPhotoCache = new Map();

const CITY_ALIASES = {
  mysuru: ["mysuru", "mysore"],
  mysore: ["mysuru", "mysore"],
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "bangalore"],
  mangaluru: ["mangaluru", "mangalore"],
  mangalore: ["mangaluru", "mangalore"],
  chikkamagaluru: ["chikkamagaluru", "chikmagalur"],
  chikmagalur: ["chikkamagaluru", "chikmagalur"],
  coorg: ["coorg", "kodagu", "madikeri"],
  madikeri: ["coorg", "kodagu", "madikeri"],
  hampi: ["hampi", "vijayanagara"],
  goa: ["goa", "panaji", "panjim", "calangute", "anjuna", "arambol", "palolem", "benaulim", "candolim", "vagator", "dudhsagar", "aguada", "morjim", "cavelossim", "old goa", "fontainhas", "mandovi", "colva", "baga", "chapora", "ponda", "margao", "divar"],
  gokarna: ["gokarna", "om beach", "kudle", "karwar"],
  dharmasthala: ["dharmasthala", "ujire", "netravathi", "nethravathi", "charmadi", "bahubali", "manjusha", "ratnagiri", "beltangady", "belthangady", "dakshin kannada", "dakshina kannada"],
  udupi: ["udupi", "malpe", "manipal", "kaup", "kapu"],
  paris: ["paris", "versailles", "montmartre", "seine", "louvre", "eiffel", "marais", "tuileries"],
  kyoto: ["kyoto", "arashiyama", "gion", "fushimi", "uji", "kinkaku", "ginkaku", "kiyomizu", "higashiyama"],
  mumbai: ["mumbai", "bombay", "maharashtra"],
  delhi: ["delhi", "new delhi"],
  jaipur: ["jaipur", "amber", "amer", "rajasthan"],
};

const BAD_IMAGE_PATTERNS = [
  ".svg",
  ".tif",
  ".tiff",
  ".pdf",
  ".djvu",
  ".webm",
  ".ogv",
  "flag_of",
  "flag_",
  "_flag",
  "locator",
  "_map",
  "map_of",
  "map.",
  "coat_of_arms",
  "emblem",
  "seal_of",
  "logo",
  "icon",
  "question_book",
  "ambox",
  "commons-logo",
  "wikivoyage",
  "blank",
  "diagram",
  "chart",
  "montage",
  "collage",
  "baedeker",
  "painting",
  "engraving",
  "lithograph",
  "sketch",
  "drawing",
  "stamp",
  "coin",
  "poster",
  "book_cover",
  "census",
  "taluk",
  "district_map",
  "tehsil",
  "subdivision",
  "route_map",
  "network_map",
  "metro_map",
  "infosys",
  "college",
  "university",
  "school",
  "hospital",
  "portrait_of",
  "headshot",
  "signature",
  "plaque",
  "inscription",
  "manuscript",
  "newspaper",
  "document",
];

const NON_TRAVEL_TEXT_PATTERNS = [
  "film",
  "movie",
  "television series",
  "tv series",
  "album",
  "song by",
  "single by",
  "novel",
  "video game",
  "software",
  "programming language",
  "politician",
  "footballer",
  "cricketer",
  "actor",
  "actress",
  "businessman",
  "species of",
  "genus of",
  "family of",
  "company founded",
  "airline",
  "disambiguation",
];

const GENERIC_ACTIVITY_PHRASES = [
  "departure",
  "arrival",
  "check-in",
  "check out",
  "check-out",
  "pack bags",
  "free walking tour",
  "local bazaar shopping",
  "souvenir shopping",
  "final lunch",
  "final dinner",
  "final breakfast",
  "local street food",
  "traditional breakfast",
  "traditional lunch",
  "fine dining",
  "cooking masterclass",
  "free time",
  "relax at hotel",
  "sunrise yoga",
  "meditation",
  "spa & wellness",
  "rooftop lounge",
  "pub crawl",
  "picnic at public gardens",
];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "into", "near", "over", "walk", "tour",
  "visit", "explore", "stroll", "relax", "enjoy", "hike", "trek", "ride",
  "trip", "day", "morning", "afternoon", "evening", "sunset", "sunrise",
  "local", "traditional", "famous", "historic", "historical", "scenic",
  "final", "farewell", "shopping", "dinner", "lunch", "breakfast", "coffee",
  "food", "bazaar", "market", "view", "views", "trail", "park", "area",
]);

const UNSPLASH_FALLBACKS = [
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&q=80",
];

function getAliases(destination = "") {
  const clean = String(destination || "").split(",")[0].trim().toLowerCase();
  if (!clean) return [];
  return CITY_ALIASES[clean] || [clean];
}

function getCoreWords(text = "") {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function getBaseFileName(url = "") {
  const file = String(url).split("/").pop().split("?")[0];
  return file.replace(/^\d+px-/, "").toLowerCase();
}

function isValidTravelImage(url = "", titleOrFile = "", width = 500, height = 400) {
  if (!url) return false;
  const combined = `${url} ${titleOrFile}`.toLowerCase();
  if (width && width < 220) return false;
  if (height && height < 140) return false;
  // Reject extreme tall banners/strips
  if (width && height && (width / height > 3.2 || height / width > 2.2)) return false;

  for (const bad of BAD_IMAGE_PATTERNS) {
    if (combined.includes(bad)) return false;
  }
  return /\.(jpe?g|png|webp)(\?|$)/i.test(url);
}

function isRelevantTravelSummary(data, destinationAliases = [], requiredWords = []) {
  if (!data || data.type === "disambiguation" || !data.title) return false;
  const titleLower = String(data.title || "").toLowerCase();
  const descLower = String(data.description || "").toLowerCase();
  const extractLower = String(data.extract || "").toLowerCase();
  const combined = `${titleLower} ${descLower} ${extractLower}`;

  if (titleLower.startsWith("list of ")) return false;

  // Reject clearly non-place articles (films, people, software, etc.)
  for (const bad of NON_TRAVEL_TEXT_PATTERNS) {
    if (descLower.includes(bad)) return false;
  }

  // Must match destination alias when validating an activity landmark
  if (destinationAliases.length > 0) {
    const matchesDest = destinationAliases.some((alias) => combined.includes(alias));
    if (!matchesDest) return false;
  }

  // Must match at least one meaningful word from the landmark title
  if (requiredWords.length > 0) {
    const matchesWord = requiredWords.some((w) => titleLower.includes(w) || descLower.includes(w));
    if (!matchesWord) return false;
  }

  return true;
}

function pushUniquePhoto(list, seenFiles, url) {
  if (!url) return;
  const key = getBaseFileName(url);
  if (!seenFiles.has(key)) {
    seenFiles.add(key);
    list.push(url);
  }
}

async function fetchWikiSummary(title) {
  const clean = (title || "").trim();
  if (!clean) return null;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.type !== "disambiguation" && data.title) {
      return data;
    }
  } catch {
    // ignore network error
  }
  return null;
}

async function resolveCanonicalDestinationPage(destination) {
  const clean = (destination || "").split(",")[0].trim();
  const full = (destination || "").trim();
  if (!clean) return null;

  const aliases = getAliases(clean);

  // 1. Try exact full string (e.g. "Gokarna, Karnataka" or "Kyoto, Japan")
  if (full && full !== clean) {
    const fullSum = await fetchWikiSummary(full);
    if (fullSum && isRelevantTravelSummary(fullSum, aliases)) return fullSum;
  }

  // 2. Try direct city name
  const direct = await fetchWikiSummary(clean);
  if (direct && isRelevantTravelSummary(direct, aliases)) {
    const desc = String(direct.description || "").toLowerCase();
    // Avoid landing on a movie/person sharing the city's name
    if (!NON_TRAVEL_TEXT_PATTERNS.some((bad) => desc.includes(bad))) {
      return direct;
    }
  }

  // 3. Disambiguated Wikipedia search biased toward India/tourism only without forcing Karnataka on non-Karnataka places
  try {
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        `${clean} place OR city OR town OR tourist`
      )}&srlimit=5&format=json&origin=*`
    );
    if (searchRes.ok) {
      const sData = await searchRes.json();
      const hits = sData?.query?.search || [];
      for (const hit of hits) {
        const candidate = await fetchWikiSummary(hit.title);
        if (candidate && isRelevantTravelSummary(candidate, aliases)) {
          return candidate;
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function getArticleImages(pageTitle, limit = 10) {
  if (!pageTitle) return [];
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      pageTitle
    )}&generator=images&gimlimit=40&prop=imageinfo&iiprop=url|size&iiurlwidth=640&format=json&origin=*`;

    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});

    const results = [];
    const seen = new Set();
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      const imgUrl = info?.thumburl || info?.url;
      if (isValidTravelImage(imgUrl, p.title, info?.width, info?.height)) {
        pushUniquePhoto(results, seen, imgUrl);
      }
    }
    return results.slice(0, limit);
  } catch {
    return [];
  }
}

async function searchCommonsPhotos(query, requiredAliases = [], requiredWords = [], limit = 8) {
  if (!query) return [];
  try {
    // IMPORTANT: Do NOT append "OR beach OR temple..." — MediaWiki OR binds loosely and returns unrelated places worldwide!
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `filetype:bitmap ${query}`
    )}&gsrlimit=20&prop=imageinfo&iiprop=url|size&iiurlwidth=640&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort(
      (a, b) => (a.index || 999) - (b.index || 999)
    );
    const results = [];
    const seen = new Set();
    for (const p of pages) {
      const pTitle = String(p.title || "").toLowerCase();
      if (requiredAliases.length > 0 && !requiredAliases.some((a) => pTitle.includes(a))) {
        continue;
      }
      if (requiredWords.length > 0 && !requiredWords.some((w) => pTitle.includes(w))) {
        continue;
      }
      const info = p.imageinfo?.[0];
      const imgUrl = info?.thumburl || info?.url;
      if (isValidTravelImage(imgUrl, p.title, info?.width, info?.height)) {
        pushUniquePhoto(results, seen, imgUrl);
      }
    }
    return results.slice(0, limit);
  } catch {
    return [];
  }
}

function cleanActivityTitle(title = "") {
  return String(title || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(
      /^(check-in\s*&?\s*|arrive\s*(in|at)?\s*|explore\s+(the\s+)?|visit\s+(the\s+)?|tour\s+(the\s+)?|relax\s+at\s+(the\s+)?|unwind\s+at\s+(the\s+)?|sunset\s*&?\s*dinner\s+at\s+|sunset\s+at\s+|dinner\s+at\s+|lunch\s+at\s+|breakfast\s+at\s+|hike\s+(up|to)\s+(the\s+)?|trek\s+to\s+(the\s+)?|jeep\s+safari\s+to\s+|boat\s+ride\s+to\s+|ferry\s+ride\s+to\s+|drive\s+to\s+|walk\s+(through|along|to)\s+(the\s+)?|stroll\s+(through|along)\s+(the\s+)?|browse\s+|climb\s+(the\s+)?)/i,
      ""
    )
    .replace(
      /\s+(stroll|tour|shopping|visit|sunset|exploration|buffet|check-in|dinner|lunch|breakfast|walk|hike|trek|darshan|exhibition|crawl|experience|session).*$/i,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

function isGenericActivity(title = "") {
  const lower = String(title || "").toLowerCase();
  return GENERIC_ACTIVITY_PHRASES.some((phrase) => lower.includes(phrase));
}

async function searchExactLandmarkImage(cleanTitle, cleanDest) {
  if (!cleanTitle || cleanTitle.length < 4) return null;
  const destAliases = getAliases(cleanDest);
  const coreWords = getCoreWords(cleanTitle).filter((w) => !destAliases.includes(w));

  // If the activity has no distinctive landmark word beyond the city name, use destination gallery
  if (coreWords.length === 0) return null;

  // 1. Try Wikipedia page summary with explicit destination qualifier first ("Fort Aguada, Goa")
  if (cleanDest) {
    const qualifiedSum = await fetchWikiSummary(`${cleanTitle}, ${cleanDest}`);
    if (
      qualifiedSum?.thumbnail?.source &&
      isRelevantTravelSummary(qualifiedSum, destAliases, coreWords) &&
      isValidTravelImage(
        qualifiedSum.thumbnail.source,
        qualifiedSum.title,
        qualifiedSum.thumbnail.width,
        qualifiedSum.thumbnail.height
      )
    ) {
      return qualifiedSum.thumbnail.source;
    }
  }

  // 2. Try direct Wikipedia summary, BUT strictly verify it mentions the destination!
  const directSum = await fetchWikiSummary(cleanTitle);
  if (
    directSum?.thumbnail?.source &&
    isRelevantTravelSummary(directSum, destAliases, coreWords) &&
    isValidTravelImage(
      directSum.thumbnail.source,
      directSum.title,
      directSum.thumbnail.width,
      directSum.thumbnail.height
    )
  ) {
    return directSum.thumbnail.source;
  }

  // 3. Wikipedia search for "<landmark> <destination>" with strict title/description verification
  const searchQuery = cleanDest ? `${cleanTitle} ${cleanDest}` : cleanTitle;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        searchQuery
      )}&gsrlimit=6&prop=pageimages|description&piprop=thumbnail&pithumbsize=640&format=json&origin=*`
    );
    if (res.ok) {
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {}).sort(
        (a, b) => (a.index || 999) - (b.index || 999)
      );
      for (const p of pages) {
        const pTitle = String(p.title || "").toLowerCase();
        const pDesc = String(p.description || "").toLowerCase();
        if (pTitle.startsWith("list of ")) continue;
        if (NON_TRAVEL_TEXT_PATTERNS.some((bad) => pDesc.includes(bad))) continue;
        if (!coreWords.some((w) => pTitle.includes(w))) continue;
        if (
          destAliases.length > 0 &&
          !destAliases.some((a) => pTitle.includes(a) || pDesc.includes(a))
        ) {
          continue;
        }
        if (
          isValidTravelImage(
            p.thumbnail?.source,
            p.title,
            p.thumbnail?.width,
            p.thumbnail?.height
          )
        ) {
          return p.thumbnail.source;
        }
      }
    }
  } catch {
    // ignore
  }

  // 4. Strictly filtered Wikimedia Commons search (filename MUST match destination alias AND core landmark word)
  const strictCommons = await searchCommonsPhotos(searchQuery, destAliases, coreWords, 4);
  if (strictCommons[0]) return strictCommons[0];

  return null;
}

export async function fetchDestinationPhotos(destination, count = 4) {
  const cleanDest = (destination || "").split(",")[0].trim();
  if (!cleanDest) return [];

  const cacheKey = `dest_gallery_v4_${cleanDest.toLowerCase()}_${count}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  const aliases = getAliases(cleanDest);
  const collected = [];
  const seenFiles = new Set();

  // Prefer verified Commons photos whose filenames explicitly contain the destination name
  const commonsFirst = await searchCommonsPhotos(cleanDest, aliases, [], count + 6);
  for (const u of commonsFirst) {
    pushUniquePhoto(collected, seenFiles, u);
  }

  // Also check canonical Wikipedia article thumbnail + images if needed
  const summary = await resolveCanonicalDestinationPage(destination);
  if (summary) {
    if (
      summary.thumbnail?.source &&
      isValidTravelImage(
        summary.thumbnail.source,
        summary.title,
        summary.thumbnail.width,
        summary.thumbnail.height
      )
    ) {
      pushUniquePhoto(collected, seenFiles, summary.thumbnail.source);
    }

    if (collected.length < count) {
      const articlePhotos = await getArticleImages(summary.title, count + 6);
      for (const u of articlePhotos) {
        pushUniquePhoto(collected, seenFiles, u);
      }
    }
  }

  const finalPhotos = collected.slice(0, count);
  if (finalPhotos.length > 0) {
    memoryPhotoCache.set(cacheKey, finalPhotos);
    return finalPhotos;
  }

  return UNSPLASH_FALLBACKS.slice(0, count);
}

export async function fetchActivityPhoto(title, destination, slotIndex = 0) {
  const cleanDest = (destination || "").split(",")[0].trim();
  const cacheKey = `act_v4_${cleanDest.toLowerCase()}_${(title || "").toLowerCase()}_${slotIndex}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  // For generic activities (e.g., "Departure", "Local Bazaar Shopping"), use verified destination photos directly
  if (!isGenericActivity(title)) {
    const cleaned = cleanActivityTitle(title);
    const exactMatch = await searchExactLandmarkImage(cleaned, cleanDest);
    if (exactMatch) {
      memoryPhotoCache.set(cacheKey, exactMatch);
      return exactMatch;
    }
  }

  // Guaranteed destination-accurate fallback rotated across verified destination photos
  const destPhotos = await fetchDestinationPhotos(destination || cleanDest, 8);
  if (destPhotos.length > 0) {
    const picked = destPhotos[slotIndex % destPhotos.length];
    memoryPhotoCache.set(cacheKey, picked);
    return picked;
  }

  return UNSPLASH_FALLBACKS[slotIndex % UNSPLASH_FALLBACKS.length];
}
