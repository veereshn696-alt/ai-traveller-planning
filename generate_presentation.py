import os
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
TOTAL_SLIDES = 10
ASSETS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presentation_assets")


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
        shape.adjustments[0] = 0.04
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
    add_paragraph(tf_sub, "10 Presenter-Friendly Slides  •  Includes Live Real-Time Application Screenshots", size=12, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Good morning everyone. Today I am presenting Pravasi AI — our Generative AI Travel Planner built on the MERN stack and Google Gemini 2.5 Flash. "
        "This deck covers five sections: Introduction, Problem Statement, Objectives, System Architecture, and real-time Results captured directly from our live application."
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
        "Users complete a 4-step wizard and receive a structured daily schedule, hotel suggestions, transit options, a live budget calculator, "
        "real-time weather forecast, authentic landmark photos, and a voice-enabled AI chatbot."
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
        "In our Problem Statement, travelers face four main hurdles: scattered travel research, hidden combined costs, "
        "rigid non-personalized packages that cannot be edited easily, and AI tools that return plain text or fail when external APIs or databases go offline."
    )


# ---------------------------------------------------------
# SLIDE 4: OBJECTIVE
# ---------------------------------------------------------
def make_slide_4(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "3. OBJECTIVE", "Project Objectives", "Measurable engineering and AI goals driving Pravasi AI", 4, badge_color=ACCENT_AMBER)

    col_w = Inches(2.74)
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
        "Our four project objectives address each of those gaps directly: "
        "automating structured itineraries with Gemini and RAG, unifying transit and INR budget estimation, "
        "integrating live weather/maps/photos with voice and Chat-to-Edit, and ensuring zero-error resilience across databases and APIs."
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
        "Here is our four-tier System Architecture: "
        "the React 19 PWA client, the Express 5 REST and Auth server, the Gemini 2.5 Flash + RAG reasoning engine, "
        "and the persistence plus real-time external grounding layer combining MongoDB, Open-Meteo, Google Maps, and Wikipedia."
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
        "Looking closer at the pipeline: our RAG engine retrieves verified local context first, Gemini generates typed JSON, "
        "guardrails repair any formatting anomalies, and our 3-tier failover keeps MongoDB, AI generation, weather, and photos running without errors."
    )


# ---------------------------------------------------------
# SLIDE 7: RESULTS (PART 1 — REAL-TIME TRIP WORKSPACE SCREENSHOT)
# ---------------------------------------------------------
def make_slide_7(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "5. RESULTS (LIVE UI)", "Results — Real-Time GenAI Trip Workspace", "Live capture of a generated 3-day Bengaluru -> Jaipur itinerary", 7, badge_color=ACCENT_GREEN)

    # Left: Sleek dark frame holding real-time screenshot (1024x640 aspect -> 7.52" x 4.70")
    frame_x = Inches(0.75)
    frame_y = Inches(1.85)
    img_w = Inches(7.52)
    img_h = Inches(4.70)
    add_rect(slide, frame_x - Inches(0.06), frame_y - Inches(0.06), img_w + Inches(0.12), img_h + Inches(0.12), DARK_BG, border_color=PRIMARY_BLUE, rounded=True)
    slide.shapes.add_picture(os.path.join(ASSETS_DIR, "trip_details.png"), frame_x, frame_y, width=img_w, height=img_h)

    # Right: Real-time observed highlights card
    tf_right = draw_card(
        slide,
        Inches(8.52),
        frame_y - Inches(0.06),
        Inches(4.06),
        img_h + Inches(0.12),
        "Observed Live Outputs",
        "Captured directly at /trip/:id",
        bg_color=DARK_BG,
        border_color=ACCENT_GREEN,
        accent_color=ACCENT_GREEN,
        is_dark=True,
        title_size=17.5,
    )
    highlights = [
        ("RAG Grounded", "Badge displays '4 Verified Sources' grounding the Jaipur plan."),
        ("6 Functional Tabs", "Daily Schedule, Map, Hotels, Transport, Budget & Packing."),
        ("Inline Chat-to-Edit", "Editable prompt bar with Mic voice input & preset chips."),
        ("Live Weather Widget", "Open-Meteo live reading: '21°C Clear Sky', 35% humidity."),
        ("Destination Photos", "Real Amber Fort & Hawa Mahal photos matched to Jaipur."),
    ]
    for h, b in highlights:
        add_paragraph(tf_right, f"✓  {h}", size=12, bold=True, color=PRIMARY_BLUE, space_after=1)
        add_paragraph(tf_right, b, size=10.5, color=TEXT_LIGHT, space_after=8)

    set_speaker_notes(
        slide,
        "Here is our first real-time result screenshot captured live from the running Jaipur itinerary workspace. "
        "Notice the RAG Grounded badge showing 4 verified sources, all 6 interactive tabs, the inline Chat-to-Edit bar with voice Mic button, "
        "live Open-Meteo weather at 21 degrees Celsius, and authentic Jaipur photos of Amber Fort and Hawa Mahal."
    )


# ---------------------------------------------------------
# SLIDE 8: RESULTS (PART 2 — DASHBOARD & AI CHAT SCREENSHOTS)
# ---------------------------------------------------------
def make_slide_8(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "5. RESULTS (LIVE UI)", "Results — Live Dashboard & Pravasi AI Chat", "Real-time captures from /dashboard and /chat with matched media & RAG", 8, badge_color=ACCENT_GREEN)

    # Two side-by-side screenshot cards
    card_w = Inches(5.78)
    card_h = Inches(4.85)
    img_w = Inches(5.46)
    img_h = Inches(3.4125) # exact 1024:640 ratio
    top_y = Inches(1.82)

    # Left Card: Dashboard
    left_x = Inches(0.75)
    add_rect(slide, left_x, top_y, card_w, card_h, CARD_BG, border_color=CARD_BORDER, rounded=True)
    slide.shapes.add_picture(os.path.join(ASSETS_DIR, "dashboard.png"), left_x + Inches(0.16), top_y + Inches(0.16), width=img_w, height=img_h)
    tf_l = add_textbox(slide, left_x + Inches(0.2), top_y + img_h + Inches(0.26), img_w - Inches(0.08), Inches(1.1))
    add_paragraph(tf_l, "Traveler Dashboard (/dashboard)", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
    add_paragraph(tf_l, "Displays live Total/Upcoming/Saved trip counters, Quick Actions, and the saved Jaipur card featuring a matched Hawa Mahal banner photo.", size=11, color=TEXT_MUTED)

    # Right Card: Pravasi AI Chat
    right_x = Inches(6.80)
    add_rect(slide, right_x, top_y, card_w, card_h, CARD_BG, border_color=CARD_BORDER, rounded=True)
    slide.shapes.add_picture(os.path.join(ASSETS_DIR, "ai_chat.png"), right_x + Inches(0.16), top_y + Inches(0.16), width=img_w, height=img_h)
    tf_r = add_textbox(slide, right_x + Inches(0.2), top_y + img_h + Inches(0.26), img_w - Inches(0.08), Inches(1.1))
    add_paragraph(tf_r, "Pravasi AI Travel Assistant (/chat)", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
    add_paragraph(tf_r, "Answers Jaipur sunset & entry-fee query with Markdown formatting, Voice Mic input, spoken 'Listen' TTS button, and RAG Grounded citations.", size=11, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "On this slide we see two more real-time captures from our running application. "
        "On the left is the Traveler Dashboard showing live trip statistics and our saved Jaipur card with its Hawa Mahal banner photo. "
        "On the right is the Pravasi AI Travel Assistant answering a Jaipur sunset question with structured Markdown, voice input, spoken Listen playback, and RAG citations."
    )


# ---------------------------------------------------------
# SLIDE 9: RESULTS (PART 3 — BUILD, MONGODB & E2E TEST METRICS)
# ---------------------------------------------------------
def make_slide_9(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "5. RESULTS (METRICS)", "Results — Verified Build, Database & API Tests", "Empirical engineering outcomes measured across frontend, backend & MongoDB", 9, badge_color=ACCENT_GREEN)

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
        "Rounding out our Results with verified engineering metrics: Vite built 1,818 modules in 4.35 seconds with zero ESLint errors or warnings. "
        "MongoDB connects cleanly with real ObjectId writes across trips, edits, and chats. "
        "Live Gemini 2.5 Flash Chat-to-Edit, Open-Meteo weather, all 7 resilience E2E checks, and destination-matched Wikipedia/Commons photos all passed."
    )


# ---------------------------------------------------------
# SLIDE 10: SUMMARY & Q&A
# ---------------------------------------------------------
def make_slide_10(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "SUMMARY & Q&A", "Conclusion & Live Demonstration", "Production-ready Generative AI travel planner running locally", 10, badge_color=ACCENT_TEAL, dark=True)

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

    tf_left = draw_card(slide, Inches(0.75), Inches(4.4), Inches(5.75), Inches(2.35), "How to Run Locally", "Single-command concurrent startup", bg_color=DARK_CARD, border_color=ACCENT_PURPLE, accent_color=ACCENT_PURPLE, is_dark=True, title_size=18)
    add_paragraph(tf_left, "1.  Run `npm start` (executes `node start.js`)", size=12.5, color=TEXT_LIGHT, space_after=6)
    add_paragraph(tf_left, "2.  Frontend opens at http://localhost:5173", size=12.5, color=TEXT_LIGHT, space_after=6)
    add_paragraph(tf_left, "3.  Backend & MongoDB API runs on :5000", size=12.5, color=TEXT_LIGHT)

    tf_right = draw_card(slide, Inches(6.83), Inches(4.4), Inches(5.75), Inches(2.35), "Thank You!", "Questions & Live Demo", bg_color=DARK_CARD, border_color=ACCENT_GREEN, accent_color=ACCENT_GREEN, is_dark=True, title_size=22)
    add_paragraph(tf_right, "Ready to demonstrate live trip generation, Chat-to-Edit, RAG chatbot, weather & maps.", size=13, color=TEXT_LIGHT)

    set_speaker_notes(
        slide,
        "In conclusion, Pravasi AI brings together Generative AI, RAG grounding, live APIs, voice interaction, and resilient MERN engineering. "
        "It launches with a single `npm start` command and is running live right now. Thank you — happy to take any questions!"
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
    make_slide_10(prs)

    output_filename = "AI_Travel_Planner_Presentation.pptx"
    prs.save(output_filename)
    print(f"Successfully generated '{output_filename}' with {len(prs.slides)} slides and live screenshots.")


if __name__ == "__main__":
    main()
