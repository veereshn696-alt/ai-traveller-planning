/**
 * Resolves authentic, destination-accurate photography directly from Wikipedia articles
 * and Wikimedia Commons bitmap search, with filename deduplication and strict filtering.
 */

const memoryPhotoCache = new Map();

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
  "chart",
  "montage",
  "collage",
  "baedeker",
  "portrait",
  "painting",
  "british museum",
  "agence_france_presse",
  "infosys",
  "airport",
  "college",
  "university",
  "school",
  "hospital",
  "fox",
  "macaque",
  "canis",
  "daboia",
  "russelii",
  "snake",
  "chamu",
  "census",
  "taluk",
  "district_map",
  "tehsil",
  "subdivision",
  "krumbiegel",
  "glacis",
  "fort_george",
  "namma_metro",
  "rly_station",
  "1914",
  "1725"
];

function getBaseFileName(url = "") {
  const file = String(url).split("/").pop().split("?")[0];
  return file.replace(/^\d+px-/, "").toLowerCase();
}

function isValidTravelImage(url = "", titleOrFile = "", width = 500, height = 400) {
  if (!url) return false;
  const combined = `${url} ${titleOrFile}`.toLowerCase();
  if (width && width < 140) return false;
  if (height && height < 90) return false;

  for (const bad of BAD_IMAGE_PATTERNS) {
    if (combined.includes(bad)) {
      return false;
    }
  }
  return /\.(jpe?g|png|webp)(\?|$)/i.test(url);
}

function pushUniquePhoto(list, seenFiles, url) {
  if (!url) return;
  const key = getBaseFileName(url);
  if (!seenFiles.has(key)) {
    seenFiles.add(key);
    list.push(url);
  }
}

async function resolveCanonicalPage(query) {
  const clean = (query || "").trim();
  if (!clean) return null;

  try {
    const sumRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean)}`
    );
    if (sumRes.ok) {
      const data = await sumRes.json();
      if (data && data.type !== "disambiguation" && data.title) {
        return data;
      }
    }
  } catch {
    // fallback to search
  }

  try {
    const searchQ = clean.toLowerCase() === "gokarna" ? "Gokarna, Karnataka" : `${clean} tourism OR Karnataka OR city`;
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        searchQ
      )}&srlimit=3&format=json&origin=*`
    );
    if (searchRes.ok) {
      const sData = await searchRes.json();
      const topTitle = sData?.query?.search?.[0]?.title;
      if (topTitle) {
        const sumRes2 = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`
        );
        if (sumRes2.ok) {
          const data2 = await sumRes2.json();
          if (data2 && data2.type !== "disambiguation") return data2;
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function getArticleImages(pageTitle, limit = 8) {
  if (!pageTitle) return [];
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      pageTitle
    )}&generator=images&gimlimit=30&prop=imageinfo&iiprop=url|size&iiurlwidth=500&format=json&origin=*`;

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

async function searchCommonsPhotos(query, limit = 6) {
  if (!query) return [];
  try {
    const biasedQuery = query.toLowerCase().includes("gokarna")
      ? "Gokarna beach"
      : `${query} landmark OR beach OR temple OR fort OR hills`;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `filetype:bitmap ${biasedQuery}`
    )}&gsrlimit=14&prop=imageinfo&iiprop=url|size&iiurlwidth=500&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort(
      (a, b) => (a.index || 999) - (b.index || 999)
    );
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

async function searchExactLandmarkImage(cleanTitle, cleanDest) {
  if (!cleanTitle || cleanTitle.length < 3) return null;
  const searchQuery = cleanDest ? `${cleanTitle} ${cleanDest}` : cleanTitle;
  const titleWords = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !["walk", "tour", "visit", "explore", "mysore", "local"].includes(w));

  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        searchQuery
      )}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=500&format=json&origin=*`
    );
    if (res.ok) {
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {}).sort(
        (a, b) => (a.index || 999) - (b.index || 999)
      );
      for (const p of pages) {
        const pTitle = (p.title || "").toLowerCase();
        if (pTitle.startsWith("list of")) continue;
        // Require the Wikipedia page title to match a core keyword from the landmark name
        if (titleWords.length > 0 && !titleWords.some((w) => pTitle.includes(w))) {
          continue;
        }
        if (isValidTravelImage(p.thumbnail?.source, p.title, p.thumbnail?.width, p.thumbnail?.height)) {
          return p.thumbnail.source;
        }
      }
    }
  } catch {
    // ignore
  }

  // Secondary lookup on Wikimedia Commons file search with exact phrase
  const commonsHits = await searchCommonsPhotos(searchQuery, 2);
  return commonsHits[0] || null;
}

export async function fetchDestinationPhotos(destination, count = 4) {
  const cleanDest = (destination || "").split(",")[0].trim();
  if (!cleanDest) return [];

  const cacheKey = `dest_gallery_v3_${cleanDest.toLowerCase()}_${count}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  const collected = [];
  const seenFiles = new Set();

  const summary = await resolveCanonicalPage(cleanDest);
  if (summary) {
    if (
      summary.thumbnail?.source &&
      isValidTravelImage(summary.thumbnail.source, summary.title, summary.thumbnail.width, summary.thumbnail.height)
    ) {
      pushUniquePhoto(collected, seenFiles, summary.thumbnail.source);
    }

    const articlePhotos = await getArticleImages(summary.title, count + 6);
    for (const u of articlePhotos) {
      pushUniquePhoto(collected, seenFiles, u);
    }
  }

  // Supplement small-town galleries with Wikimedia Commons photos of that exact destination
  if (collected.length < count) {
    const commonsPhotos = await searchCommonsPhotos(cleanDest, count + 4);
    for (const u of commonsPhotos) {
      pushUniquePhoto(collected, seenFiles, u);
    }
  }

  const finalPhotos = collected.slice(0, count);
  if (finalPhotos.length > 0) {
    memoryPhotoCache.set(cacheKey, finalPhotos);
    return finalPhotos;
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
  const cacheKey = `act_v3_${cleanDest.toLowerCase()}_${(title || "").toLowerCase()}`;
  if (memoryPhotoCache.has(cacheKey)) {
    return memoryPhotoCache.get(cacheKey);
  }

  const cleanTitle = (title || "")
    .replace(
      /^(check-in\s*&?\s*|arrive\s*(in|at)?\s*|explore\s+|visit\s+|tour\s+|relax\s+at\s+|sunset\s*&?\s*dinner\s+at\s+|hike\s+up\s+|jeep\s+safari\s+to\s+|boat\s+ride\s+to\s+|stroll\s+through\s+)/i,
      ""
    )
    .replace(/\s+(stroll|tour|shopping|visit|sunset|exploration|buffet|check-in|dinner|lunch|breakfast).*$/i, "")
    .trim();

  if (cleanTitle.length >= 4) {
    // 1. Direct exact landmark summary
    const directSummary = await resolveCanonicalPage(cleanTitle);
    if (
      directSummary?.thumbnail?.source &&
      isValidTravelImage(
        directSummary.thumbnail.source,
        directSummary.title,
        directSummary.thumbnail.width,
        directSummary.thumbnail.height
      )
    ) {
      memoryPhotoCache.set(cacheKey, directSummary.thumbnail.source);
      return directSummary.thumbnail.source;
    }

    // 2. Landmark + Destination search match
    const searched = await searchExactLandmarkImage(cleanTitle, cleanDest);
    if (searched) {
      memoryPhotoCache.set(cacheKey, searched);
      return searched;
    }
  }

  // 3. Strictly fall back to real photos of the EXACT destination
  const destPhotos = await fetchDestinationPhotos(cleanDest, 6);
  if (destPhotos.length > 0) {
    const picked = destPhotos[slotIndex % destPhotos.length];
    memoryPhotoCache.set(cacheKey, picked);
    return picked;
  }

  return "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=400&q=80";
}
