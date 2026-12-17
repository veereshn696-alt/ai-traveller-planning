from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# ---------------------------------------------------------
# COLOR PALETTE & THEME CONSTANTS
# ---------------------------------------------------------
DARK_BG = RGBColor(11, 15, 25)         # #0B0F19
DARK_CARD = RGBColor(20, 28, 46)       # #141C2E
LIGHT_BG = RGBColor(245, 248, 252)     # #F5F8FC
CARD_BG = RGBColor(255, 255, 255)      # #FFFFFF
CARD_TINT = RGBColor(239, 246, 255)    # #EFF6FF
CARD_BORDER = RGBColor(218, 226, 238)  # #DAE2EE

TEXT_WHITE = RGBColor(255, 255, 255)
TEXT_LIGHT = RGBColor(215, 223, 234)   # #D7DFEA
TEXT_DARK = RGBColor(15, 23, 42)       # #0F172A
TEXT_MUTED = RGBColor(71, 85, 105)     # #475569

PRIMARY_BLUE = RGBColor(14, 165, 233)  # #0EA5E9
ACCENT_TEAL = RGBColor(20, 184, 166)   # #14B8A6
ACCENT_INDIGO = RGBColor(99, 102, 241) # #6366F1
ACCENT_PURPLE = RGBColor(139, 92, 246) # #8B5CF6
ACCENT_AMBER = RGBColor(245, 158, 11)  # #F59E0B
ACCENT_GREEN = RGBColor(16, 185, 129)  # #10B981
ACCENT_ROSE = RGBColor(244, 63, 94)    # #F43F5E

FONT_MAIN = "Segoe UI"
TOTAL_SLIDES = 9


# ---------------------------------------------------------
# HELPER FUNCTIONS
# ---------------------------------------------------------
def set_slide_background(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def set_speaker_notes(slide, notes_text):
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = notes_text.strip()


def add_textbox(slide, left, top, width, height, margin=0):
    tb = slide.shapes.add_textbox(left, top, width, height)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(margin)
    tf.margin_right = Inches(margin)
    tf.margin_top = Inches(margin)
    tf.margin_bottom = Inches(margin)
    return tf


def add_paragraph(
    tf,
    text,
    size=14,
    bold=False,
    color=TEXT_DARK,
    align=PP_ALIGN.LEFT,
    space_after=6,
    italic=False,
):
    if len(tf.paragraphs) == 1 and tf.paragraphs[0].text == "":
        p = tf.paragraphs[0]
    else:
        p = tf.add_paragraph()
    p.text = text
    p.font.name = FONT_MAIN
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.italic = italic
    p.font.color.rgb = color
    p.alignment = align
    p.space_after = Pt(space_after)
    return p


def add_rect(slide, left, top, width, height, fill_color, border_color=None, rounded=True):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, left, top, width, height)
    if rounded:
        shape.adjustments[0] = 0.05
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if border_color:
        shape.line.color.rgb = border_color
        shape.line.width = Pt(1.4)
    else:
        shape.line.fill.background()
    return shape


def add_pill(slide, left, top, width, height, text, bg_color, text_color=TEXT_WHITE, font_size=11, border_color=None):
    shape = add_rect(slide, left, top, width, height, bg_color, border_color=border_color, rounded=True)
    shape.adjustments[0] = 0.45
    tf = shape.text_frame
    tf.word_wrap = False
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.text = text
    p.font.name = FONT_MAIN
    p.font.size = Pt(font_size)
    p.font.bold = True
    p.font.color.rgb = text_color
    p.alignment = PP_ALIGN.CENTER
    return shape


def draw_card(
    slide,
    left,
    top,
    width,
    height,
    title,
    subtitle=None,
    bg_color=CARD_BG,
    border_color=CARD_BORDER,
    accent_color=None,
    is_dark=False,
    title_size=18,
):
    add_rect(slide, left, top, width, height, bg_color, border_color=border_color, rounded=True)

    if accent_color:
        add_rect(slide, left + Inches(0.24), top + Inches(0.2), Inches(0.55), Inches(0.06), accent_color, rounded=False)
        top_offset = Inches(0.36)
    else:
        top_offset = Inches(0.24)

    tf = add_textbox(slide, left + Inches(0.26), top + top_offset, width - Inches(0.52), height - top_offset - Inches(0.18))
    title_color = TEXT_WHITE if is_dark else TEXT_DARK
    sub_color = PRIMARY_BLUE if is_dark else TEXT_MUTED

    add_paragraph(tf, title, size=title_size, bold=True, color=title_color, space_after=3)
    if subtitle:
        add_paragraph(tf, subtitle, size=12, italic=True, color=sub_color, space_after=10)
    else:
        add_paragraph(tf, "", size=4, space_after=4)

    return tf


def draw_header_footer(slide, section_badge, title, subtitle, slide_num, badge_color=PRIMARY_BLUE, dark=False):
    set_slide_background(slide, DARK_BG if dark else LIGHT_BG)

    add_rect(slide, Inches(0), Inches(0), Inches(13.333), Inches(0.07), badge_color, rounded=False)

    add_pill(
        slide,
        Inches(0.75),
        Inches(0.24),
        Inches(2.5),
        Inches(0.3),
        section_badge,
        badge_color,
        text_color=TEXT_WHITE,
        font_size=10,
    )

    tf = add_textbox(slide, Inches(0.75), Inches(0.6), Inches(10.6), Inches(0.95))
    add_paragraph(tf, title, size=28, bold=True, color=TEXT_WHITE if dark else TEXT_DARK, space_after=2)
    add_paragraph(tf, subtitle, size=13, color=PRIMARY_BLUE, space_after=0)

    add_rect(slide, Inches(0.75), Inches(1.56), Inches(1.4), Inches(0.045), ACCENT_TEAL, rounded=False)

    add_pill(
        slide,
        Inches(11.65),
        Inches(0.4),
        Inches(0.95),
        Inches(0.36),
        f"{slide_num:02d} / {TOTAL_SLIDES:02d}",
        DARK_CARD if dark else CARD_BG,
        text_color=TEXT_LIGHT if dark else TEXT_MUTED,
        font_size=11,
        border_color=badge_color if dark else CARD_BORDER,
    )

    tf_footer = add_textbox(slide, Inches(0.75), Inches(7.05), Inches(11.8), Inches(0.3))
    add_paragraph(
        tf_footer,
        "Pravasi AI — Generative AI Travel Planner  |  MERN Stack + Google Gemini 2.5 Flash",
        size=10,
        color=TEXT_MUTED,
    )


# ---------------------------------------------------------
# SLIDE 1: TITLE SLIDE
# ---------------------------------------------------------
def make_slide_1(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_background(slide, DARK_BG)

    add_rect(slide, Inches(0), Inches(0), Inches(0.28), Inches(7.5), ACCENT_PURPLE, rounded=False)
    add_rect(slide, Inches(0.28), Inches(0), Inches(0.08), Inches(7.5), PRIMARY_BLUE, rounded=False)

    add_pill(
        slide,
        Inches(1.1),
        Inches(1.25),
        Inches(4.3),
        Inches(0.42),
        "PROJECT PRESENTATION  •  GENAI & MERN",
        DARK_CARD,
        text_color=ACCENT_TEAL,
        font_size=11,
        border_color=ACCENT_TEAL,
    )

    tf = add_textbox(slide, Inches(1.1), Inches(1.9), Inches(11.2), Inches(2.5))
    add_paragraph(tf, "Pravasi AI", size=60, bold=True, color=TEXT_WHITE, space_after=0)
    add_paragraph(tf, "Generative AI Travel Planner", size=34, bold=True, color=PRIMARY_BLUE, space_after=14)
    add_paragraph(
        tf,
        "An intelligent MERN web application powered by Google Gemini 2.5 Flash, RAG grounding, live weather & maps, and voice-enabled trip editing.",
        size=17,
        color=TEXT_LIGHT,
    )

    # 5 Required Component Pills
    components = [
        ("1. Introduction", PRIMARY_BLUE),
        ("2. Problem Statement", ACCENT_ROSE),
        ("3. Objective", ACCENT_AMBER),
        ("4. System Architecture", ACCENT_PURPLE),
        ("5. Results", ACCENT_GREEN),
    ]
    for i, (label, col) in enumerate(components):
        add_pill(
            slide,
            Inches(1.1) + i * Inches(2.28),
            Inches(5.25),
            Inches(2.14),
            Inches(0.52),
            label,
            DARK_CARD,
            text_color=TEXT_WHITE,
            font_size=11,
            border_color=col,
        )

    tf_sub = add_textbox(slide, Inches(1.1), Inches(6.15), Inches(11.0), Inches(0.4))
    add_paragraph(tf_sub, "9 Presenter-Friendly Slides  •  Speaker Notes Included", size=12, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Good morning everyone. Today I am presenting Pravasi AI — our Generative AI Travel Planner built on the MERN stack and Google Gemini 2.5 Flash. "
        "In this presentation, I will cover five key sections: Introduction, Problem Statement, Objectives, System Architecture, and Project Results."
    )


# ---------------------------------------------------------
# SLIDE 2: INTRODUCTION
# ---------------------------------------------------------
def make_slide_2(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "1. INTRODUCTION", "Introduction to Pravasi AI", "What the platform is and how Generative AI powers modern travel planning", 2, badge_color=PRIMARY_BLUE)

    top_y = Inches(1.85)
    col_h = Inches(4.8)

    tf1 = draw_card(slide, Inches(0.75), top_y, Inches(7.1), col_h, "What is Pravasi AI?", "All-in-one AI itinerary builder & travel assistant", accent_color=PRIMARY_BLUE, title_size=20)
    intro_pts = [
        ("Generative AI Core", "Uses Google Gemini 2.5 Flash to create tailored multi-day travel schedules in seconds."),
        ("4-Step Trip Wizard", "Collects origin, destination, days (1–10), transit mode, INR budget, travel style & interests."),
        ("6-Tab Interactive Workspace", "Displays Daily Schedule, Maps, Hotels, Local Transit, Budget Calculator & Packing Checklist."),
        ("Voice + Chat-to-Edit + PWA", "Supports conversational itinerary edits, voice queries, RAG knowledge grounding & offline access."),
    ]
    for h, b in intro_pts:
        add_paragraph(tf1, f"▸  {h}", size=14, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12.2, color=TEXT_MUTED, space_after=11)

    tf2 = draw_card(slide, Inches(8.15), top_y, Inches(4.43), col_h, "Core Tech Stack", "Verified production technologies", bg_color=DARK_BG, border_color=PRIMARY_BLUE, accent_color=ACCENT_TEAL, is_dark=True, title_size=19)
    stack = [
        ("Frontend", "React 19, Vite 8, React Router v7, PWA"),
        ("Backend", "Node.js, Express 5 REST APIs"),
        ("GenAI Engine", "Google Gemini 2.5 Flash (JSON + Chat)"),
        ("Database", "MongoDB + Mongoose 9 (+ Local/Memory Failover)"),
        ("Live Grounding", "Open-Meteo Weather, Google Maps, Wikipedia API"),
    ]
    for k, v in stack:
        add_paragraph(tf2, k, size=12.5, bold=True, color=PRIMARY_BLUE, space_after=1)
        add_paragraph(tf2, v, size=11.5, color=TEXT_LIGHT, space_after=10)

    set_speaker_notes(
        slide,
        "Starting with the Introduction: Pravasi AI is an intelligent travel planning web application powered by Google Gemini 2.5 Flash and the MERN stack. "
        "Instead of static lists, users complete a 4-step wizard and immediately receive a structured daily schedule, hotel suggestions, transit options, "
        "a live budget calculator, weather forecast, authentic landmark photos, and a voice-enabled AI chatbot."
    )


# ---------------------------------------------------------
# SLIDE 3: PROBLEM STATEMENT
# ---------------------------------------------------------
def make_slide_3(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "2. PROBLEM STATEMENT", "Problem Statement", "Key pain points in existing manual and static travel planning workflows", 3, badge_color=ACCENT_ROSE)

    col_w = Inches(5.75)
    card_h = Inches(2.25)
    y1 = Inches(1.85)
    y2 = Inches(4.35)

    problems = [
        (Inches(0.75), y1, "1. Scattered Information & Time Waste", "Too many disconnected websites",
         "Travelers switch between hotel sites, blogs, maps, and weather apps, spending hours researching a single trip."),
        (Inches(6.83), y1, "2. Budget & Transit Blindspots", "Unpredictable overall trip costs",
         "Estimating inter-city fares (flight/train/bus) alongside hotels, daily food, and entry tickets often causes overspending."),
        (Inches(0.75), y2, "3. Rigid & Generic Itineraries", "Poor personalization & no live editing",
         "Static tour templates fail to match individual budgets, travel styles, or interests — and cannot adapt on demand."),
        (Inches(6.83), y2, "4. Hallucinations & API Downtime", "Unreliable apps during failures",
         "Raw AI chatbots emit unstructured text or mismatched photos, and standard apps crash if databases or APIs go offline."),
    ]

    for x, y, title, sub, desc in problems:
        tf = draw_card(slide, x, y, col_w, card_h, title, sub, accent_color=ACCENT_ROSE, title_size=17)
        add_paragraph(tf, desc, size=12.5, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Moving to the Problem Statement — travelers today face four clear challenges. "
        "First, information is scattered across dozens of websites. Second, calculating real combined costs of transit, hotels, and activities is hard. "
        "Third, generic packages don't adapt to personal budgets or allow easy updates. Fourth, typical AI tools return unstructured walls of text "
        "or crash when cloud APIs or databases are unreachable."
    )


# ---------------------------------------------------------
# SLIDE 4: OBJECTIVE
# ---------------------------------------------------------
def make_slide_4(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "3. OBJECTIVE", "Project Objectives", "Measurable engineering and AI goals driving Pravasi AI", 4, badge_color=ACCENT_AMBER)

    top_y = Inches(1.85)
    col_w = Inches(2.74)
    col_h = Inches(4.8)
    gap = Inches(0.29)

    objectives = [
        ("OBJ 1", "Automated GenAI Planning", PRIMARY_BLUE, [
            "Generate structured multi-day itineraries in seconds",
            "Enforce JSON schema output via Gemini 2.5 Flash",
            "Eliminate fake places using RAG grounding",
        ]),
        ("OBJ 2", "Smart Transit & Budgeting", ACCENT_TEAL, [
            "Compare Flight, Train, Bus, Cab & multi-leg hubs",
            "Calibrate hotels & activities to INR budgets",
            "Provide a live interactive expense calculator",
        ]),
        ("OBJ 3", "Interactive AI & Live Data", ACCENT_PURPLE, [
            "Enable Chat-to-Edit updates & voice input",
            "Show live 5-day Open-Meteo weather forecasts",
            "Fetch authentic destination photos & route maps",
        ]),
        ("OBJ 4", "Zero-Error Resilience", ACCENT_GREEN, [
            "Add Atlas -> Local MongoDB -> Memory failover",
            "Provide offline AI mock & hub route backups",
            "Support offline-first PWA trip caching",
        ]),
    ]

    for i, (pill_txt, title, col, pts) in enumerate(objectives):
        x = Inches(0.75) + i * (col_w + gap)
        add_pill(slide, x + Inches(0.77), Inches(1.82), Inches(1.2), Inches(0.38), pill_txt, col, TEXT_WHITE, font_size=11)
        tf = draw_card(slide, x, Inches(2.32), col_w, Inches(4.35), title, None, accent_color=col, title_size=16.5)
        for pt in pts:
            add_paragraph(tf, f"✓  {pt}", size=12.5, color=TEXT_MUTED, space_after=13)

    set_speaker_notes(
        slide,
        "Our project has four clear objectives. "
        "Objective 1: Automate itinerary generation using Gemini 2.5 Flash in structured JSON mode, grounded with verified RAG context. "
        "Objective 2: Provide realistic multi-modal transit estimates and INR budget planning. "
        "Objective 3: Combine live weather, maps, Wikipedia landmark photos, voice chat, and Chat-to-Edit features. "
        "Objective 4: Guarantee zero-error reliability through MongoDB failover, offline fallbacks, and PWA caching."
    )


# ---------------------------------------------------------
# SLIDE 5: SYSTEM ARCHITECTURE (HIGH-LEVEL OVERVIEW)
# ---------------------------------------------------------
def make_slide_5(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "4. SYSTEM ARCHITECTURE", "System Architecture — Layered Overview", "Four-tier MERN + Generative AI architecture with live external grounding", 5, badge_color=ACCENT_PURPLE)

    top_y = Inches(1.9)
    col_w = Inches(2.74)
    col_h = Inches(4.75)
    gap = Inches(0.29)

    layers = [
        ("1. Client PWA Layer", "React 19 + Vite 8", PRIMARY_BLUE, [
            "4-step CreateTrip wizard",
            "6-tab TripDetails workspace",
            "Voice & ChatAssistant UI",
            "Service Worker offline cache",
            "User & Admin dashboards",
        ]),
        ("2. API & Auth Layer", "Node.js + Express 5", ACCENT_PURPLE, [
            "6 modular REST routers",
            "JWT + Google OAuth verify",
            "Role-based Admin guard",
            "AbortController timeouts",
            "JSON regex & schema repair",
        ]),
        ("3. GenAI & RAG Layer", "Gemini 2.5 Flash", ACCENT_TEAL, [
            "RAG knowledge retriever",
            "Structured JSON itineraries",
            "Multi-leg hub transit AI",
            "Chat-to-Edit AI modifier",
            "Offline curated AI fallback",
        ]),
        ("4. Data & Live APIs", "MongoDB + External APIs", ACCENT_GREEN, [
            "Atlas -> Local MongoDB",
            "In-Memory backup store",
            "Open-Meteo 5-day weather",
            "Wikipedia & Commons photos",
            "Google Maps route embed",
        ]),
    ]

    for i, (title, sub, col, pts) in enumerate(layers):
        x = Inches(0.75) + i * (col_w + gap)
        tf = draw_card(slide, x, top_y, col_w, col_h, title, sub, accent_color=col, title_size=16.5)
        for pt in pts:
            add_paragraph(tf, f"•  {pt}", size=12.2, color=TEXT_MUTED, space_after=10)

        if i < 3:
            arrow = slide.shapes.add_shape(
                MSO_SHAPE.RIGHT_ARROW,
                x + col_w + Inches(0.04),
                top_y + Inches(2.2),
                Inches(0.21),
                Inches(0.26),
            )
            arrow.fill.solid()
            arrow.fill.fore_color.rgb = ACCENT_PURPLE
            arrow.line.fill.background()

    set_speaker_notes(
        slide,
        "Here is our four-tier System Architecture. "
        "On the left, the React 19 PWA handles user interaction, voice input, and offline caching. "
        "Second, Express 5 handles REST routes, JWT and Google OAuth security, and timeouts. "
        "Third, our GenAI and RAG layer retrieves verified local facts and calls Gemini 2.5 Flash for itineraries, transit, and Chat-to-Edit. "
        "Fourth, data persists across MongoDB Atlas or Local MongoDB with real-time grounding from Open-Meteo, Google Maps, and Wikipedia."
    )


# ---------------------------------------------------------
# SLIDE 6: SYSTEM ARCHITECTURE (GENAI & RESILIENCE PIPELINE)
# ---------------------------------------------------------
def make_slide_6(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "4. SYSTEM ARCHITECTURE", "System Architecture — GenAI & Data Pipeline", "End-to-end request flow from RAG prompt grounding to database persistence", 6, badge_color=ACCENT_PURPLE)

    top_y = Inches(1.85)
    col_w = Inches(5.7)
    col_h = Inches(4.8)

    tf1 = draw_card(slide, Inches(0.75), top_y, col_w, col_h, "GenAI Processing Pipeline", "How itineraries & edits are synthesized", accent_color=PRIMARY_BLUE, title_size=19)
    pipe_pts = [
        ("Step 1 — RAG Context Retrieval", "Scores destination, travel style & interest tags against verified knowledge chunks."),
        ("Step 2 — Grounded Prompting", "Injects verified fees, timings & schema rules into Gemini 2.5 Flash (JSON mode)."),
        ("Step 3 — Guardrails & Repair", "Regex extracts clean JSON; normalizer guarantees all required UI fields exist."),
        ("Step 4 — Chat-to-Edit Loop", "POST /api/trips/:id/ai-edit applies natural-language schedule changes cleanly."),
    ]
    for h, b in pipe_pts:
        add_paragraph(tf1, f"▸  {h}", size=13.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12, color=TEXT_MUTED, space_after=11)

    tf2 = draw_card(slide, Inches(6.88), top_y, col_w, col_h, "3-Tier Failover & Media Grounding", "Built for uninterrupted operation", bg_color=DARK_BG, border_color=ACCENT_TEAL, accent_color=ACCENT_TEAL, is_dark=True, title_size=19)
    res_pts = [
        ("Database Failover Chain", "Atlas (4s timeout) → Local MongoDB (127.0.0.1:27017) → In-Memory store."),
        ("AI Inference Failover", "Gemini 2.5 Flash → Curated mock itinerary, smart edit & hub route engines."),
        ("Weather Failover Chain", "Open-Meteo API → OpenWeatherMap API → Regional climate simulator."),
        ("Photo Matching Engine", "Canonical Wikipedia article images + Commons search filtered by destination."),
    ]
    for h, b in res_pts:
        add_paragraph(tf2, f"✓  {h}", size=13.5, bold=True, color=PRIMARY_BLUE, space_after=2)
        add_paragraph(tf2, f"    {b}", size=12, color=TEXT_LIGHT, space_after=11)

    set_speaker_notes(
        slide,
        "Diving deeper into our System Architecture: on the left is the GenAI pipeline. "
        "Before calling Gemini, our RAG engine retrieves verified attraction timings and fees. Gemini returns structured JSON, our parser validates every field, "
        "and users can later modify specific days using our Chat-to-Edit endpoint. "
        "On the right is our 3-tier failover design covering MongoDB persistence, AI generation, live weather, and accurate Wikipedia/Commons destination photography."
    )


# ---------------------------------------------------------
# SLIDE 7: RESULTS (IMPLEMENTED FEATURES FROM THE PROJECT)
# ---------------------------------------------------------
def make_slide_7(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "5. RESULTS", "Results — Delivered Application Modules", "Completed features verified inside the live Pravasi AI platform", 7, badge_color=ACCENT_GREEN)

    card_w = Inches(3.75)
    card_h = Inches(2.25)
    gx = Inches(0.29)
    gy = Inches(0.26)
    start_x = Inches(0.75)
    start_y = Inches(1.85)

    modules = [
        ("1. AI Trip Wizard & Transit", "4-step CreateTrip flow with real-time Flight, Train, Bus, Cab & multi-leg routes.", PRIMARY_BLUE),
        ("2. 6-Tab Trip Workspace", "Daily Schedule, Google Maps, Hotels, Local Transit, Budget Calculator & PDF Export.", ACCENT_TEAL),
        ("3. RAG + Chat-to-Edit AI", "Prompts grounded with verified sources + live natural-language trip updates.", ACCENT_PURPLE),
        ("4. Voice & Pravasi Chat", "Web Speech mic input, spoken TTS replies, markdown formatting & saved logs.", ACCENT_INDIGO),
        ("5. Matched Photos & Weather", "Canonical Wikipedia/Commons destination photos + Open-Meteo 5-day forecasts.", ACCENT_AMBER),
        ("6. Offline PWA & Admin Panel", "Service Worker offline mode, cached trips & role-protected Admin moderation.", ACCENT_GREEN),
    ]

    for idx, (m_title, m_desc, col) in enumerate(modules):
        r = idx // 3
        c = idx % 3
        x = start_x + c * (card_w + gx)
        y = start_y + r * (card_h + gy)
        tf = draw_card(slide, x, y, card_w, card_h, m_title, None, accent_color=col, title_size=16)
        add_paragraph(tf, m_desc, size=12, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Now let's look at the Results achieved in this project. All six core modules are implemented and working together: "
        "the 4-step AI trip and transit wizard, the 6-tab interactive workspace, RAG knowledge grounding with live Chat-to-Edit modifications, "
        "voice-enabled Pravasi chatbot, accurate destination photo galleries with live weather, and offline PWA support plus the Admin Control Panel."
    )


# ---------------------------------------------------------
# SLIDE 8: RESULTS (VERIFIED METRICS, TESTS & OBSERVED OUTPUTS)
# ---------------------------------------------------------
def make_slide_8(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "5. RESULTS", "Results — Build, Database & E2E Test Results", "Measured engineering outcomes verified directly from our project runs", 8, badge_color=ACCENT_GREEN)

    col_w = Inches(5.75)
    card_h = Inches(2.25)
    y1 = Inches(1.85)
    y2 = Inches(4.35)

    results = [
        (Inches(0.75), y1, "Frontend Build & Code Quality", "Vite 8 + ESLint verification", PRIMARY_BLUE, [
            "vite build: 1,818 modules built in 4.35s (0 errors)",
            "ESLint (eslint .): Passed with 0 errors, 0 warnings",
            "PWA manifest + Service Worker registered cleanly",
        ]),
        (Inches(6.83), y1, "MongoDB & Persistence Results", "Live Local MongoDB connection", ACCENT_GREEN, [
            "Connected to mongodb://127.0.0.1:27017/ai-travel-planner",
            "Seeded users collection + valid 24-hex ObjectIds",
            "Verified writes: Trip (201), Chat (201), Edit (200)",
        ]),
        (Inches(0.75), y2, "GenAI & API Endpoint Results", "Live Gemini 2.5 Flash + E2E checks", ACCENT_PURPLE, [
            "Live Gemini Chat-to-Edit returned 200 OK with summary",
            "7/7 offline-resilience E2E tests passed (RAG, Chat, CRUD)",
            "Open-Meteo live weather verified (Goa, Paris -> 200 OK)",
        ]),
        (Inches(6.83), y2, "Accurate Media Matching Results", "Wikipedia & Wikimedia Commons", ACCENT_AMBER, [
            "Jaipur -> Hawa Mahal, Albert Hall, Amber Fort",
            "Goa -> Fort Aguada & Goa beaches; Paris -> Eiffel Tower",
            "Mysore -> Mysore Palace & Chamundeshwari Temple",
        ]),
    ]

    for x, y, title, sub, col, pts in results:
        tf = draw_card(slide, x, y, col_w, card_h, title, sub, accent_color=col, title_size=16.5)
        for pt in pts:
            add_paragraph(tf, f"✓  {pt}", size=11.8, color=TEXT_MUTED, space_after=4)

    set_speaker_notes(
        slide,
        "Here are our concrete verified test results. First, the Vite production build compiled 1,818 modules in 4.35 seconds with zero errors and zero ESLint warnings. "
        "Second, MongoDB connects cleanly via our local fallback and persists trips, itineraries, and chats with real ObjectIds. "
        "Third, live Gemini 2.5 Flash Chat-to-Edit returned 200 OK, all 7 resilience E2E checks passed, and Open-Meteo fetched real weather. "
        "Finally, Wikipedia and Commons lookups return authentic destination-matched photos such as Hawa Mahal for Jaipur, Fort Aguada for Goa, and the Eiffel Tower for Paris."
    )


# ---------------------------------------------------------
# SLIDE 9: CONCLUSION & LIVE LAUNCH SUMMARY
# ---------------------------------------------------------
def make_slide_9(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "SUMMARY & Q&A", "Conclusion & Live Demonstration", "Production-ready Generative AI travel planner running locally", 9, badge_color=ACCENT_TEAL, dark=True)

    # Summary Box
    add_rect(slide, Inches(0.75), Inches(1.85), Inches(11.83), Inches(2.25), DARK_CARD, border_color=PRIMARY_BLUE, rounded=True)
    tf_sum = add_textbox(slide, Inches(1.05), Inches(2.05), Inches(11.2), Inches(1.9))
    add_paragraph(tf_sum, "KEY TAKEAWAYS", size=12, bold=True, color=ACCENT_TEAL, space_after=8)
    takeaways = [
        "•  Successfully delivered an end-to-end GenAI Travel Planner covering every architecture and product phase.",
        "•  Combines Gemini 2.5 Flash + RAG grounding + Voice + Chat-to-Edit with real weather, maps, and destination photos.",
        "•  Engineered with multi-tier resilience (MongoDB failover, offline AI fallback, and PWA caching) for zero-crash execution.",
    ]
    for t in takeaways:
        add_paragraph(tf_sum, t, size=13.5, color=TEXT_WHITE, space_after=8)

    # Launch & Thank You Row
    tf_left = draw_card(slide, Inches(0.75), Inches(4.4), Inches(5.75), Inches(2.35), "How to Run Locally", "Single-command concurrent startup", bg_color=DARK_CARD, border_color=ACCENT_PURPLE, accent_color=ACCENT_PURPLE, is_dark=True, title_size=18)
    add_paragraph(tf_left, "1.  Run `npm start` (executes `node start.js`)", size=12.5, color=TEXT_LIGHT, space_after=6)
    add_paragraph(tf_left, "2.  Frontend opens at http://localhost:5173", size=12.5, color=TEXT_LIGHT, space_after=6)
    add_paragraph(tf_left, "3.  Backend & MongoDB API runs on :5000", size=12.5, color=TEXT_LIGHT)

    tf_right = draw_card(slide, Inches(6.83), Inches(4.4), Inches(5.75), Inches(2.35), "Thank You!", "Questions & Live Demo", bg_color=DARK_CARD, border_color=ACCENT_GREEN, accent_color=ACCENT_GREEN, is_dark=True, title_size=22)
    add_paragraph(tf_right, "Ready to demonstrate live trip generation, Chat-to-Edit, RAG chatbot, weather & maps.", size=13, color=TEXT_LIGHT)

    set_speaker_notes(
        slide,
        "In conclusion, Pravasi AI successfully brings together Generative AI, RAG grounding, live external APIs, voice interaction, and fault-tolerant MERN engineering. "
        "The entire system launches with a single `npm start` command and is running live right now. Thank you all — I am happy to answer any questions or show a live demo!"
    )


# ---------------------------------------------------------
# MAIN COMPILER
# ---------------------------------------------------------
def main():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    make_slide_1(prs)
    make_slide_2(prs)
    make_slide_3(prs)
    make_slide_4(prs)
    make_slide_5(prs)
    make_slide_6(prs)
    make_slide_7(prs)
    make_slide_8(prs)
    make_slide_9(prs)

    output_filename = "AI_Travel_Planner_Presentation.pptx"
    prs.save(output_filename)
    print(f"Successfully generated component-aligned '{output_filename}' with {len(prs.slides)} slides.")


if __name__ == "__main__":
    main()
