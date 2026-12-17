/**
 * Local Verified Travel Knowledge Base & TF-IDF / BM25-style Retrieval Engine (RAG).
 * Grounds Gemini 2.5 Flash prompts and offline fallback generators with verified timings,
 * entry fees, seasonal rules, transit options, and regional etiquette.
 */

const KNOWLEDGE_DOCUMENTS = [
  {
    id: "goa-beaches-safety",
    destination: "goa",
    category: "attractions",
    title: "Goa Beaches, Forts & Entry Details",
    tags: ["beach", "fort", "sunset", "water sports", "monsoon", "nightlife", "nature", "adventure"],
    content:
      "North Goa highlights: Fort Aguada (open 9:30 AM - 6:00 PM, entry ₹25 Indian / ₹300 foreign), Chapora Fort (free, best at sunset), Arambol & Ashwem beaches (quiet coastal walks). South Goa highlights: Palolem Beach (calm bay, free), Butterfly Beach (boat ride ₹800/boat). Dudhsagar Waterfalls jeep safari via Mollem National Park costs ~₹1,000-₹1,400/person (Oct-May; closed during heavy monsoon). Water sports are closed June-September due to rough Arabian Sea swells."
  },
  {
    id: "goa-transit-food",
    destination: "goa",
    category: "transit",
    title: "Goa Local Transit & Dining Costs",
    tags: ["scooter", "bus", "taxi", "food", "seafood", "budget", "transport"],
    content:
      "Renting a scooter in Goa costs ₹350-₹500/day (carry valid DL and helmet). Kadamba Transport (KTCL) buses link Panaji, Margao, Mapusa, and Calangute for ₹20-₹80. App taxis like GoaMiles offer metered fares vs unregulated beach cabs. Authentic Goan fish thali costs ₹180-₹350 at local eateries; beach shacks average ₹600-₹1,200/person."
  },
  {
    id: "hampi-heritage-timings",
    destination: "hampi",
    category: "attractions",
    title: "Hampi UNESCO Ruins, Temples & Coracle Rides",
    tags: ["heritage", "temple", "history", "unesco", "sunset", "culture", "photography", "trek"],
    content:
      "Virupaksha Temple opens 6:00 AM - 8:30 PM (free entry, ₹50 camera fee). Vittala Temple & iconic Stone Chariot open 8:30 AM - 5:30 PM (ASI combo ticket ₹40 Indian / ₹600 foreign, electric buggy ₹20 round trip). Matanga Hill sunrise trek is free (start by 5:30 AM with flashlight). Tungabhadra River coracle boat rides cost ₹150-₹300/person. Carry hats and 2L water; boulders radiate intense heat midday."
  },
  {
    id: "hampi-transit-stays",
    destination: "hampi",
    category: "transit",
    title: "Hampi Transit Hubs & Hippie Island Access",
    tags: ["train", "bus", "auto", "bicycle", "stay", "budget", "hospet"],
    content:
      "Nearest railway hub is Hosapete Junction (HPT), 13 km away (auto ₹250-₹350 or KSRTC bus ₹25 to Hampi Bazaar). Overnight KSRTC buses from Bengaluru take ~7 hours (₹700-₹1,400). Within Hampi, rent bicycles (₹150-₹250/day) or mopeds (₹400/day) across the ruins. Budget guesthouses near Hampi Bazaar or Sanapur cost ₹800-₹1,800/night."
  },
  {
    id: "coorg-nature-waterfalls",
    destination: "coorg",
    category: "attractions",
    title: "Coorg Coffee Estates, Waterfalls & Trekking",
    tags: ["nature", "waterfall", "coffee", "trek", "wildlife", "family", "adventure", "hills"],
    content:
      "Abbey Falls is open 9:00 AM - 5:00 PM (entry ₹15, parking ₹50). Raja's Seat garden (₹20 entry) offers sunset valley views. Dubare Elephant Camp morning bathing & rafting operates 9:00 AM - 11:00 AM (₹800-₹1,200/person). Tadiandamol Peak trek requires Karnataka Forest Dept permit (~₹350/person). Carry leech socks and rain gear June-October."
  },
  {
    id: "coorg-stays-food",
    destination: "coorg",
    category: "stays",
    title: "Coorg Homestays & Kodava Cuisine",
    tags: ["stay", "homestay", "food", "local", "budget", "luxury", "culture"],
    content:
      "Authentic Coorg coffee-estate homestays range from ₹1,500-₹3,500/night including Kodava breakfast; luxury resorts like Tamara or Evolve Back range ₹16,000-₹25,000/night. Try Pandi Curry with Akki Roti, Bamboo Shoot curry, and freshly roasted estate filter coffee (₹300-₹600/meal). KSRTC buses connect Bengaluru to Madikeri in ~6 hours (₹550-₹1,100)."
  },
  {
    id: "mysore-palace-culture",
    destination: "mysore",
    category: "attractions",
    title: "Mysore Palace, Chamundi Hills & Brindavan Gardens",
    tags: ["heritage", "palace", "temple", "culture", "family", "food", "history"],
    content:
      "Mysore Palace visits run 10:00 AM - 5:30 PM (entry ₹100 adults / ₹50 children). Illuminated Palace lighting happens Sundays and public holidays 7:00 PM - 8:00 PM. Chamundi Hill Chamundeshwari Temple opens 7:30 AM - 9:00 PM (free darshan, special entry ₹100). St. Philomena's Cathedral and Devaraja Market are free. Try authentic Mysore Pak at Guru Sweet Mart and Mylari Dosa (₹80-₹150)."
  },
  {
    id: "gokarna-treks-beaches",
    destination: "gokarna",
    category: "attractions",
    title: "Gokarna Beach Trek, Mirjan Fort & Yana Caves",
    tags: ["beach", "trek", "adventure", "budget", "temple", "nature", "sunset"],
    content:
      "The famous 5-beach coastal trek connects Belekan, Paradise, Half Moon, Om Beach, and Kudle Beach (~7 km, free, best 6:30 AM - 10:30 AM or 3:30 PM - 6:00 PM; carry 2L water). Mahabaleshwar Temple requires modest dress (no shorts/sleeveless). Mirjan Fort (22 km away, free entry) and Yana Rocks caves (45 km) make great half-day excursions. Overnight trains/buses from Bengaluru take 9-11 hours."
  },
  {
    id: "chikmagalur-peaks-coffee",
    destination: "chikmagalur",
    category: "attractions",
    title: "Chikmagalur Mullayanagiri Peak, Hebbe Falls & Estates",
    tags: ["trek", "hills", "waterfall", "coffee", "nature", "adventure", "roadtrip"],
    content:
      "Mullayanagiri (Karnataka's highest peak, 1,930m) is open 6:00 AM - 6:00 PM; start early before morning fog clears or traffic backs up on narrow ghat roads. Hebbe Falls requires a forest jeep transfer (~₹600/person shared). Baba Budangiri and Hirekolale Lake are free viewpoints. Kudremukh trek requires advance Aranya Vihara online permit (~₹550)."
  },
  {
    id: "bengaluru-city-transit",
    destination: "bengaluru",
    category: "transit",
    title: "Bengaluru Metro, Parks, Museums & Food Streets",
    tags: ["city", "metro", "food", "parks", "heritage", "shopping", "culture"],
    content:
      "Namma Metro (Purple & Green lines, ₹10-₹60/ride) connects Lalbagh Botanical Garden (₹30 entry), Cubbon Park (free), MG Road, and Vidhana Soudha without traffic delays. Bangalore Palace entry is ₹240 Indian / ₹480 foreign. For iconic food, visit VV Puram Food Street (evenings, ₹200-₹400) or MTR / Vidyarthi Bhavan for masala dosa. Airport KIA Vayu Vajra AC buses run 24x7 (~₹250-₹350)."
  },
  {
    id: "general-seasonal-india",
    destination: "general",
    category: "seasonal",
    title: "India & Karnataka Seasonal Weather & Packing Guide",
    tags: ["weather", "monsoon", "summer", "winter", "packing", "safety", "budget"],
    content:
      "Best overall season for Karnataka plains and coasts (Goa, Hampi, Gokarna, Mysore): October to February (pleasant 18°C-30°C). Hill stations (Coorg, Chikmagalur, Ooty, Wayanad): peak green waterfalls July-September (pack rain poncho & anti-leech socks), misty mornings Nov-Feb. Always carry government photo ID, UPI + ₹1,000 emergency cash for remote villages, power bank, and reusable bottle."
  },
  {
    id: "general-trek-food-activities",
    destination: "general",
    category: "activities",
    title: "Popular Universal Activity Swaps (Food, Waterfalls, Heritage, Relaxation)",
    tags: ["swap", "waterfall", "trek", "food", "street food", "temple", "heritage", "shopping", "relax", "sunset"],
    content:
      "Curated swap options across destinations: (1) Waterfall & Nature Trek: Guided morning hike to local cascades & forest viewpoint (₹200-₹600/person). (2) Local Street Food Walk: Evening culinary crawl sampling regional snacks and traditional sweets (₹250-₹500/person). (3) Heritage & Sunset Viewpoint: Historic fort/temple exploration followed by golden-hour photography (₹50-₹200/person). (4) Café & Souvenir Stroll: Relaxed handicraft market visit & specialty coffee tasting (₹300-₹700/person)."
  }
];

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "have",
  "will", "about", "what", "when", "where", "which", "would", "could", "should",
  "trip", "plan", "day", "days", "visit", "best", "good", "please", "want", "need",
  "make", "give", "some", "more", "than", "near", "around", "also", "very"
]);

function tokenize(text = "") {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 2 && !STOPWORDS.has(tok));
}

/**
 * Retrieves top-ranked verified knowledge chunks matching a user query or trip context.
 */
function retrieveRelevantContext(query = "", options = {}) {
  const { destination = "", travelStyle = "", interests = [], limit = 4 } = options;
  const queryLower = String(query).toLowerCase();
  const destLower = String(destination).toLowerCase();
  const interestList = Array.isArray(interests) ? interests.map((i) => String(i).toLowerCase()) : [];

  const combinedText = `${queryLower} ${destLower} ${String(travelStyle).toLowerCase()} ${interestList.join(" ")}`;
  const tokens = tokenize(combinedText);

  const scored = KNOWLEDGE_DOCUMENTS.map((doc) => {
    let score = 0;

    // Strong destination boost
    if (doc.destination !== "general") {
      if (destLower.includes(doc.destination) || queryLower.includes(doc.destination)) {
        score += 12;
      }
    } else {
      // General docs get mild baseline relevance
      score += 1.5;
    }

    // Tag matching
    for (const tag of doc.tags) {
      if (combinedText.includes(tag)) {
        score += 3.5;
      }
      if (interestList.some((intItem) => intItem.includes(tag) || tag.includes(intItem))) {
        score += 3;
      }
    }

    // Content & title token overlap
    const docText = `${doc.title} ${doc.content}`.toLowerCase();
    for (const tok of tokens) {
      if (docText.includes(tok)) {
        score += 1.2;
      }
    }

    return { doc, score };
  })
    .filter((item) => item.score > 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const matchedChunks = scored.map((item) => item.doc);
  const contextText = matchedChunks
    .map((d, idx) => `[Source ${idx + 1}: ${d.title}] ${d.content}`)
    .join("\n");

  const sources = matchedChunks.map((d) => ({
    id: d.id,
    title: d.title,
    category: d.category,
    destination: d.destination
  }));

  return { contextText, sources, matchedChunks };
}

module.exports = {
  KNOWLEDGE_DOCUMENTS,
  retrieveRelevantContext
};
