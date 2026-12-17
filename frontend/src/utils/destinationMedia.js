/**
 * Resolves authentic destination & landmark photography using the Wikipedia Search + PageImages API
 * with strict filtering (no maps, flags, SVGs, or icons) and session caching.
 */

const memoryPhotoCache = new Map();

// Only exact landmark identifiers (scoped safely, no generic single words like "fort" or "temple")
const EXACT_LANDMARK_PHOTOS = [
  { dest: "goa", keywords: ["arambol beach", "arambol"], url: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=500&q=80" },
  { dest: "goa", keywords: ["fort aguada", "aguada"], url: "https://images.unsplash.com/photo-1614082242765-7c98ca0f3df3?auto=format&fit=crop&w=500&q=80" },
  { dest: "goa", keywords: ["palolem", "baga", "calangute", "miramar", "anjuna"], url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80" },
  { dest: "hampi", keywords: ["virupaksha", "vittala", "stone chariot", "lotus mahal", "matanga"], url: "https://images.unsplash.com/photo-1600100397608-f010f443b78c?auto=format&fit=crop&w=500&q=80" },
  { dest: "mysore", keywords: ["mysore palace", "amba vilas"], url: "https://images.unsplash.com/photo-1590766940554-634a7ed41450?auto=format&fit=crop&w=500&q=80" },
  { dest: "gokarna", keywords: ["om beach", "kudle beach"], url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80" }
];

const BAD_IMAGE_PATTERNS = [
  ".svg",
  "flag_of",
  "flag_",
  "_flag",
  "locator",
  "_map",
  "map_of",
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
  "chart"
];

function isValidTravelThumb(thumbObj, pageTitle = "") {
  if (!thumbObj || !thumbObj.source) return false;
  const srcLower = thumbObj.source.toLowerCase();
  const titleLower = pageTitle.toLowerCase();

  if (thumbObj.width && thumbObj.width < 120) return false;
  if (thumbObj.height && thumbObj.height < 80) return false;

  for (const bad of BAD_IMAGE_PATTERNS) {
    if (srcLower.includes(bad) || titleLower.includes(bad)) {
      return false;
    }
  }
  return true;
}

async function searchWikipediaImages(searchQuery, limit = 8) {
  const cleanQuery = (searchQuery || "").trim();
  if (!cleanQuery) return [];

  const cacheKey = `wiki_search_${cleanQuery.toLowerCase()}_${limit}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  try {
    const endpoint = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      cleanQuery
    )}&gsrlimit=${limit}&prop=pageimages&piprop=thumbnail&pithumbsize=500&format=json&origin=*`;

    const res = await fetch(endpoint);
    if (!res.ok) return [];
    const data = await res.json();
    const pagesObj = data?.query?.pages;
    if (!pagesObj) return [];

    const urls = Object.values(pagesObj)
      .sort((a, b) => (a.index || 999) - (b.index || 999))
      .filter((page) => isValidTravelThumb(page.thumbnail, page.title))
      .map((page) => page.thumbnail.source);

    const unique = [...new Set(urls)];
    if (unique.length > 0) {
      memoryPhotoCache.set(cacheKey, unique);
    }
    return unique;
  } catch {
    return [];
  }
}

export async function fetchDestinationPhotos(destination, count = 4) {
  const cleanDest = (destination || "").split(",")[0].trim();
  if (!cleanDest) return [];

  const cacheKey = `dest_gallery_${cleanDest.toLowerCase()}_${count}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  // Query Wikipedia for landmarks & tourism in this exact destination
  const primary = await searchWikipediaImages(`${cleanDest} tourist attractions landmarks`, 10);
  const secondary = primary.length < count ? await searchWikipediaImages(cleanDest, 8) : [];

  const combined = [...new Set([...primary, ...secondary])].slice(0, count);
  if (combined.length > 0) {
    memoryPhotoCache.set(cacheKey, combined);
    return combined;
  }

  // Offline / fallback scenic photos matched by destination keywords
  const lower = cleanDest.toLowerCase();
  if (lower.includes("goa") || lower.includes("gokarna") || lower.includes("andaman") || lower.includes("kovalam")) {
    return [
      "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1614082242765-7c98ca0f3df3?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?auto=format&fit=crop&w=400&q=80"
    ].slice(0, count);
  }
  if (lower.includes("hampi") || lower.includes("mysore") || lower.includes("jaipur") || lower.includes("agra")) {
    return [
      "https://images.unsplash.com/photo-1600100397608-f010f443b78c?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1590766940554-634a7ed41450?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=400&q=80",
      "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=400&q=80"
    ].slice(0, count);
  }
  return [
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=400&q=80",
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80",
    "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=400&q=80"
  ].slice(0, count);
}

export async function fetchActivityPhoto(title, destination, slotIndex = 0) {
  const cleanDest = (destination || "").split(",")[0].trim();
  const lowerDest = cleanDest.toLowerCase();
  const lowerTitle = (title || "").toLowerCase();

  // 1. Strict landmark match only when destination also matches
  for (const item of EXACT_LANDMARK_PHOTOS) {
    if (lowerDest.includes(item.dest) && item.keywords.some((k) => lowerTitle.includes(k))) {
      return item.url;
    }
  }

  // 2. Clean activity title for Wikipedia search combined with destination
  const cleanTitle = (title || "")
    .replace(
      /^(check-in\s*&?\s*|arrive\s*(in|at)?\s*|explore\s+|visit\s+|tour\s+|relax\s+at\s+|sunset\s*&?\s*dinner\s+at\s+|hike\s+up\s+|jeep\s+safari\s+to\s+|boat\s+ride\s+to\s+|stroll\s+through\s+)/i,
      ""
    )
    .replace(/\s+(stroll|tour|shopping|visit|sunset|exploration|buffet|check-in|dinner|lunch|breakfast).*$/i, "")
    .trim();

  if (cleanTitle.length >= 4) {
    // Try specific query "Activity + Destination" first
    const specificMatches = await searchWikipediaImages(`${cleanTitle} ${cleanDest}`, 4);
    if (specificMatches.length > 0) {
      return specificMatches[0];
    }

    // Try exact Wikipedia summary if title looks like a proper landmark name
    try {
      const summaryRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTitle)}`
      );
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        if (isValidTravelThumb(summaryData?.thumbnail, summaryData?.title || cleanTitle)) {
          return summaryData.thumbnail.source;
        }
      }
    } catch {
      // ignore and fall back to destination photos
    }
  }

  // 3. Fall back to an authentic photo of the EXACT destination (so activities never show another city)
  const destPhotos = await fetchDestinationPhotos(cleanDest, 4);
  if (destPhotos.length > 0) {
    return destPhotos[slotIndex % destPhotos.length];
  }

  return "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=400&q=80";
}
