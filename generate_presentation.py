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
TOTAL_SLIDES = 12


# ---------------------------------------------------------
# HELPER FUNCTIONS
# ---------------------------------------------------------
def set_slide_background(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def set_speaker_notes(slide, notes_text):
    notes_slide = slide.notes_slide
    tf = notes_slide.notes_text_frame
    tf.text = notes_text.strip()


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

    tf = add_textbox(slide, left + Inches(0.26), top + top_offset, width - Inches(0.52), height - top_offset - Inches(0.2))
    title_color = TEXT_WHITE if is_dark else TEXT_DARK
    sub_color = PRIMARY_BLUE if is_dark else TEXT_MUTED

    add_paragraph(tf, title, size=title_size, bold=True, color=title_color, space_after=3)
    if subtitle:
        add_paragraph(tf, subtitle, size=12, italic=True, color=sub_color, space_after=12)
    else:
        add_paragraph(tf, "", size=4, space_after=4)

    return tf


def draw_header_footer(slide, title, subtitle, slide_num, dark=False):
    set_slide_background(slide, DARK_BG if dark else LIGHT_BG)

    add_rect(slide, Inches(0), Inches(0), Inches(13.333), Inches(0.07), ACCENT_PURPLE, rounded=False)

    tf = add_textbox(slide, Inches(0.75), Inches(0.32), Inches(10.5), Inches(0.95))
    add_paragraph(tf, title, size=30, bold=True, color=TEXT_WHITE if dark else TEXT_DARK, space_after=2)
    add_paragraph(tf, subtitle, size=14, color=PRIMARY_BLUE, space_after=0)

    add_rect(slide, Inches(0.75), Inches(1.34), Inches(1.5), Inches(0.05), ACCENT_TEAL, rounded=False)

    add_pill(
        slide,
        Inches(11.65),
        Inches(0.45),
        Inches(0.95),
        Inches(0.36),
        f"{slide_num:02d} / {TOTAL_SLIDES:02d}",
        DARK_CARD if dark else CARD_BG,
        text_color=TEXT_LIGHT if dark else TEXT_MUTED,
        font_size=11,
        border_color=ACCENT_PURPLE if dark else CARD_BORDER,
    )

    tf_footer = add_textbox(slide, Inches(0.75), Inches(7.05), Inches(11.8), Inches(0.3))
    add_paragraph(
        tf_footer,
        "Pravasi AI  •  Generative AI Travel Planner  (Tip: Check Speaker Notes below each slide for talk track)",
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
        Inches(1.35),
        Inches(4.3),
        Inches(0.42),
        "GENERATIVE AI TRAVEL PROJECT",
        DARK_CARD,
        text_color=ACCENT_TEAL,
        font_size=11.5,
        border_color=ACCENT_TEAL,
    )

    tf = add_textbox(slide, Inches(1.1), Inches(2.0), Inches(11.0), Inches(2.5))
    add_paragraph(tf, "Pravasi AI", size=60, bold=True, color=TEXT_WHITE, space_after=2)
    add_paragraph(tf, "Smart Travel Planner Powered by Generative AI", size=30, bold=True, color=PRIMARY_BLUE, space_after=16)
    add_paragraph(
        tf,
        "Turn a single destination idea into a complete daily plan, transit guide, budget tracker, and AI chat assistant in seconds.",
        size=18,
        color=TEXT_LIGHT,
    )

    # 4 Clean Tech Pills along the bottom
    pills = [
        ("Google Gemini 2.5 Flash", ACCENT_PURPLE),
        ("React + Node + MongoDB", PRIMARY_BLUE),
        ("Live Weather & Maps", ACCENT_TEAL),
        ("24/7 AI Travel Chat", ACCENT_INDIGO),
    ]
    for i, (label, col) in enumerate(pills):
        add_pill(
            slide,
            Inches(1.1) + i * Inches(2.85),
            Inches(5.35),
            Inches(2.65),
            Inches(0.55),
            label,
            DARK_CARD,
            text_color=TEXT_WHITE,
            font_size=12,
            border_color=col,
        )

    tf_sub = add_textbox(slide, Inches(1.1), Inches(6.25), Inches(11.0), Inches(0.5))
    add_paragraph(tf_sub, "Project Presentation  •  12 Easy-to-Present Slides with Speaker Notes", size=12, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Hello everyone! Today I am presenting Pravasi AI — our Generative AI Travel Planner. "
        "Instead of spending hours searching dozens of travel websites, Pravasi uses Google Gemini 2.5 Flash and the MERN stack "
        "to generate a complete, personalized day-by-day trip plan, transport guide, weather forecast, and AI chat assistant in seconds."
    )


# ---------------------------------------------------------
# SLIDE 2: THE PROBLEM & WHY GENAI?
# ---------------------------------------------------------
def make_slide_2(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "The Problem & Why Generative AI?", "Comparing manual trip planning vs. intelligent AI generation", 2)

    top_y = Inches(1.65)
    col_w = Inches(5.7)
    col_h = Inches(4.95)

    # Left: Old Way
    tf1 = draw_card(slide, Inches(0.75), top_y, col_w, col_h, "The Old Way (Manual Planning)", "Slow, stressful, and hard to budget", accent_color=ACCENT_ROSE, title_size=20)
    old_pts = [
        ("Too Many Websites", "Jumping between hotels, blogs, weather apps, and maps."),
        ("Hours of Research", "A 3-day trip often takes 10+ hours to organize."),
        ("Hidden Costs", "Hard to estimate food, tickets, and local travel in advance."),
        ("Static Packages", "Generic tour plans ignore your personal style and budget."),
    ]
    for h, b in old_pts:
        add_paragraph(tf1, f"✗  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"     {b}", size=12.5, color=TEXT_MUTED, space_after=14)

    # Right: GenAI Way
    tf2 = draw_card(slide, Inches(6.88), top_y, col_w, col_h, "The GenAI Way (Pravasi AI)", "Fast, personalized, and always reliable", bg_color=CARD_TINT, border_color=PRIMARY_BLUE, accent_color=ACCENT_GREEN, title_size=20)
    new_pts = [
        ("One Smart Flow", "Enter your trip details once and get everything in one place."),
        ("Built in Seconds", "Gemini AI creates complete schedules almost instantly."),
        ("Budget-Aware Plans", "Tailors hotels, food, and activities to your exact INR budget."),
        ("Live Data + Chat", "Includes live weather, interactive maps, and an AI travel guide."),
    ]
    for h, b in new_pts:
        add_paragraph(tf2, f"✓  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf2, f"     {b}", size=12.5, color=TEXT_MUTED, space_after=14)

    set_speaker_notes(
        slide,
        "Why did we build this with Generative AI? On the left, traditional trip planning is frustrating — travelers open dozens of tabs, "
        "spend hours reading blogs, and still miscalculate costs. Static packages don't fit everyone's budget or style. "
        "With Generative AI on the right, our app understands your origin, destination, days, budget, and interests all at once "
        "and generates a realistic, tailored itinerary in seconds."
    )


# ---------------------------------------------------------
# SLIDE 3: BIG PICTURE SYSTEM ARCHITECTURE
# ---------------------------------------------------------
def make_slide_3(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "How It Works (System Overview)", "Four simple layers connecting your browser to Google Gemini AI", 3)

    top_y = Inches(1.85)
    col_w = Inches(2.74)
    col_h = Inches(4.55)
    gap = Inches(0.29)

    layers = [
        ("1. User App", "React 19 Frontend", PRIMARY_BLUE, [
            "Clean 4-step trip form",
            "Interactive 6-tab viewer",
            "Built-in AI chat screen",
            "User & Admin dashboards",
        ]),
        ("2. API Server", "Node.js + Express 5", ACCENT_PURPLE, [
            "Builds smart AI prompts",
            "Checks user login (JWT)",
            "Connects to external APIs",
            "Saves data to MongoDB",
        ]),
        ("3. GenAI Brain", "Gemini 2.5 Flash", ACCENT_TEAL, [
            "Creates daily schedules",
            "Finds transport routes",
            "Picks budget-fit hotels",
            "Answers travel questions",
        ]),
        ("4. Live Grounding", "Weather, Maps & Wiki", ACCENT_GREEN, [
            "Live 5-day weather",
            "Google Maps directions",
            "Real landmark photos",
            "Offline safety backups",
        ]),
    ]

    for i, (title, sub, col, pts) in enumerate(layers):
        x = Inches(0.75) + i * (col_w + gap)
        tf = draw_card(slide, x, top_y, col_w, col_h, title, sub, accent_color=col, title_size=18)
        for pt in pts:
            add_paragraph(tf, f"•  {pt}", size=13, color=TEXT_MUTED, space_after=12)

        if i < 3:
            arrow = slide.shapes.add_shape(
                MSO_SHAPE.RIGHT_ARROW,
                x + col_w + Inches(0.04),
                top_y + Inches(2.1),
                Inches(0.21),
                Inches(0.28),
            )
            arrow.fill.solid()
            arrow.fill.fore_color.rgb = PRIMARY_BLUE
            arrow.line.fill.background()

    set_speaker_notes(
        slide,
        "Here is the big-picture architecture in four easy steps. "
        "First, the React frontend collects the traveler's preferences. "
        "Second, our Express backend formats those preferences into a structured prompt. "
        "Third, Google Gemini 2.5 Flash acts as the AI brain to generate the itinerary, routes, and chat answers. "
        "Finally, we enrich the AI response with live weather, Google Maps, real landmark photos, and store it in MongoDB."
    )


# ---------------------------------------------------------
# SLIDE 4: 4-STEP TRIP BUILDER (USER JOURNEY)
# ---------------------------------------------------------
def make_slide_4(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Planning a Trip in 4 Easy Steps", "Guided wizard gathers exact context for better AI results", 4)

    col_w = Inches(2.74)
    gap = Inches(0.29)

    steps = [
        ("STEP 1", "Where & How Long?", PRIMARY_BLUE, [
            "Enter start city & destination",
            "Pick trip length (1–10 days)",
            "Simple validation checks",
        ]),
        ("STEP 2", "How Will You Travel?", ACCENT_TEAL, [
            "AI fetches real transit modes",
            "Flight, Train, Bus, or Cab",
            "Shows travel time & ticket cost",
        ]),
        ("STEP 3", "Budget & Travel Style", ACCENT_AMBER, [
            "Enter your total INR budget",
            "Choose style: Budget to Luxury",
            "Smart daily cost guidance",
        ]),
        ("STEP 4", "Pick Interests & Go!", ACCENT_PURPLE, [
            "Select favorite vibes & hobbies",
            "AI crafts full trip in seconds",
            "Confetti celebration on launch!",
        ]),
    ]

    for i, (badge, title, col, pts) in enumerate(steps):
        x = Inches(0.75) + i * (col_w + gap)
        add_pill(slide, x + Inches(0.72), Inches(1.65), Inches(1.3), Inches(0.42), badge, col, TEXT_WHITE, font_size=12)
        tf = draw_card(slide, x, Inches(2.2), col_w, Inches(4.4), title, None, accent_color=col, title_size=17)
        for pt in pts:
            add_paragraph(tf, f"▸  {pt}", size=13, color=TEXT_MUTED, space_after=14)

    set_speaker_notes(
        slide,
        "Creating a trip takes just four simple steps. "
        "In Step 1, you enter where you are starting from, where you want to go, and for how many days. "
        "In Step 2, the AI immediately suggests real ways to travel there — flights, trains, buses, or multi-leg routes. "
        "In Step 3, you set your budget and travel style, from Budget to Luxury. "
        "In Step 4, you tag your interests like Beaches, Heritage, or Food, click Generate, and get your custom plan!"
    )


# ---------------------------------------------------------
# SLIDE 5: PROMPT ENGINEERING & STRUCTURED OUTPUT
# ---------------------------------------------------------
def make_slide_5(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "How We Prompt Gemini AI", "Turning natural preferences into structured, reliable app data", 5)

    top_y = Inches(1.65)
    col_w = Inches(5.7)
    col_h = Inches(4.95)

    tf1 = draw_card(slide, Inches(0.75), top_y, col_w, col_h, "What We Tell the AI (Prompt Rules)", "Clear instructions prevent guesswork", accent_color=ACCENT_PURPLE, title_size=19)
    rules = [
        ("Full Context", "Give exact origin, destination, days, budget & interests."),
        ("Real Places Only", "Strictly instruct AI: no fake or made-up attractions."),
        ("Indian Rupee Pricing", "Keep hotel, food & ticket estimates realistic in ₹."),
        ("Strict JSON Format", "Ask for clean JSON instead of messy paragraphs."),
    ]
    for h, b in rules:
        add_paragraph(tf1, f"•  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=13)

    tf2 = draw_card(slide, Inches(6.88), top_y, col_w, col_h, "What the AI Returns (6 Sections)", "Ready for our interactive React UI", bg_color=DARK_BG, border_color=PRIMARY_BLUE, accent_color=ACCENT_TEAL, is_dark=True, title_size=19)
    outputs = [
        ("1. Trip Overview", "Catchy title and custom trip summary"),
        ("2. Day-by-Day Plan", "Morning, Afternoon & Evening activities + costs"),
        ("3. Hotel Picks", "Recommended stays with ratings & nightly prices"),
        ("4. Budget Breakdown", "Estimated hotel, food, activity & total costs"),
        ("5. Local Transit Guide", "How to get around locally (Metro, Auto, Scooter)"),
        ("6. Packing & Tips", "Smart packing list + cultural & safety advice"),
    ]
    for h, b in outputs:
        add_paragraph(tf2, h, size=13.5, bold=True, color=PRIMARY_BLUE, space_after=1)
        add_paragraph(tf2, b, size=11.8, color=TEXT_LIGHT, space_after=9)

    set_speaker_notes(
        slide,
        "A common problem with AI chatbots is getting a long wall of text that is hard to use. "
        "Instead, we engineer our Gemini prompt with four clear rules: pass full user context, forbid hallucinated places, "
        "require realistic Indian Rupee costs, and enforce JSON output mode. "
        "As a result, Gemini returns six clean structured sections that directly power our entire trip dashboard."
    )


# ---------------------------------------------------------
# SLIDE 6: SMART TRANSIT & ROUTE PLANNING
# ---------------------------------------------------------
def make_slide_6(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "GenAI Transit & Route Reasoning", "Smart inter-city travel options — even for remote destinations", 6)

    top_y = Inches(1.65)
    col_h = Inches(4.95)

    tf1 = draw_card(slide, Inches(0.75), top_y, Inches(6.0), col_h, "How AI Plans Your Journey", "Smart routing between any two cities", accent_color=PRIMARY_BLUE, title_size=19)
    pts = [
        ("Compares All Modes", "Generates realistic Flight, Train, Bus, and Cab choices."),
        ("Multi-Leg Smart Routes", "If no direct flight exists, AI connects via the nearest airport or rail hub."),
        ("Time & Fare Estimates", "Shows exact travel hours and INR cost ranges upfront."),
        ("Linked to Budget", "Selected fare flows right into Step 3 budget planning."),
    ]
    for h, b in pts:
        add_paragraph(tf1, f"▸  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=13)

    tf2 = draw_card(slide, Inches(7.05), top_y, Inches(5.53), col_h, "Example: Bengaluru → Goa", "Live options returned to the user", bg_color=DARK_BG, border_color=ACCENT_TEAL, accent_color=ACCENT_TEAL, is_dark=True, title_size=19)
    examples = [
        ("✈️  Flight (Direct)", "1h 15m to Goa Airport  •  ₹3,500 – ₹6,000"),
        ("🚆  Train (Overnight)", "11–13 hrs sleeper/AC rail  •  ₹750 – ₹2,200"),
        ("🚌  Volvo Sleeper Bus", "10–12 hrs highway coach  •  ₹1,000 – ₹1,800"),
        ("🛡️  Built-In Backup", "Offline hub resolver runs automatically if AI is unreachable."),
    ]
    for title, desc in examples:
        add_paragraph(tf2, title, size=14, bold=True, color=TEXT_WHITE, space_after=2)
        add_paragraph(tf2, desc, size=12, color=TEXT_LIGHT, space_after=13)

    set_speaker_notes(
        slide,
        "Before generating a schedule, travelers need to know how to reach their destination. "
        "Our transport endpoint asks Gemini to compare flights, trains, buses, and cabs between your start city and destination. "
        "Even better, if there is no direct train or airport, Gemini automatically suggests a multi-leg route through the nearest major hub. "
        "On the right, you can see a real example for Bengaluru to Goa — and if the API is offline, our backup hub calculator steps in."
    )


# ---------------------------------------------------------
# SLIDE 7: PRAVASI AI CHATBOT
# ---------------------------------------------------------
def make_slide_7(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Pravasi: Conversational Travel Assistant", "24/7 AI advisor for packing, weather, culture, and local tips", 7)

    top_y = Inches(1.65)
    col_h = Inches(4.95)

    tf1 = draw_card(slide, Inches(0.75), top_y, Inches(5.9), col_h, "What Pravasi Chat Can Do", "Friendly expert guidance anytime", accent_color=ACCENT_PURPLE, title_size=19)
    pts = [
        ("Travel Persona", "Trained as an expert Karnataka & India tourism guide."),
        ("One-Tap Suggestions", "Quick buttons for weather, best spots & packing queries."),
        ("Clean Formatting", "Displays neat headings, bold highlights & bullet lists."),
        ("Remembers History", "Saves past Q&A chats so you never lose advice."),
    ]
    for h, b in pts:
        add_paragraph(tf1, f"•  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=13)

    # Clean Chat Demo Mockup
    add_rect(slide, Inches(6.95), top_y, Inches(5.63), col_h, DARK_BG, border_color=PRIMARY_BLUE, rounded=True)
    tf2 = add_textbox(slide, Inches(7.25), top_y + Inches(0.28), Inches(5.03), col_h - Inches(0.5))
    add_paragraph(tf2, "LIVE CHAT EXAMPLE", size=12, bold=True, color=ACCENT_TEAL, space_after=14)

    add_paragraph(tf2, "Traveler asks:", size=12.5, bold=True, color=PRIMARY_BLUE, space_after=3)
    add_paragraph(tf2, "\"Is Goa good to visit in July?\"", size=14, italic=True, color=TEXT_WHITE, space_after=18)

    add_paragraph(tf2, "Pravasi AI replies:", size=12.5, bold=True, color=ACCENT_TEAL, space_after=6)
    add_paragraph(tf2, "•  Lush Green Scenery: Best season for Dudhsagar Waterfalls.", size=12.5, color=TEXT_LIGHT, space_after=8)
    add_paragraph(tf2, "•  Big Hotel Discounts: Off-season rates drop by 40–50%.", size=12.5, color=TEXT_LIGHT, space_after=8)
    add_paragraph(tf2, "•  Monsoon Safety: Rough seas mean water sports are closed.", size=12.5, color=TEXT_LIGHT)

    set_speaker_notes(
        slide,
        "Along with the trip planner, we built Pravasi — a 24/7 conversational travel assistant powered by Gemini 2.5 Flash. "
        "Travelers can tap quick suggestion chips or ask any question about monsoon weather, safety, or local food. "
        "Our frontend parses the AI's Markdown into clean headings and bullet points, and every conversation is saved so users can review it later."
    )


# ---------------------------------------------------------
# SLIDE 8: AI SAFETY & ZERO-ERROR RELIABILITY
# ---------------------------------------------------------
def make_slide_8(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Built for Zero Errors (AI Reliability)", "Smart safeguards keep the website working even if APIs fail", 8)

    card_w = Inches(5.75)
    card_h = Inches(2.35)
    y1 = Inches(1.65)
    y2 = Inches(4.25)

    cards = [
        (Inches(0.75), y1, "1. No Endless Waiting", "Smart timeout limits", PRIMARY_BLUE,
         "AI requests automatically time out after 15–30 seconds so the screen never freezes."),
        (Inches(6.83), y1, "2. Clean AI Output Repair", "Automatic format fixer", ACCENT_PURPLE,
         "If Gemini adds extra text or skips a field, our parser cleans the JSON and fills defaults."),
        (Inches(0.75), y2, "3. Offline AI Backup Engine", "Works without internet/quota", ACCENT_TEAL,
         "If the AI API is unreachable, a built-in curated engine generates full plans instantly."),
        (Inches(6.83), y2, "4. Database Failover Store", "In-memory backup mode", ACCENT_GREEN,
         "Even if cloud MongoDB is blocked, trips and chats save smoothly in memory with zero crashes."),
    ]

    for x, y, title, sub, col, desc in cards:
        tf = draw_card(slide, x, y, card_w, card_h, title, sub, accent_color=col, title_size=18)
        add_paragraph(tf, desc, size=13, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "One major challenge with AI projects during live demos is reliability — what happens if the internet drops, an API times out, or the database blocks access? "
        "We solved this with four safety layers: strict timeouts so nothing hangs, automatic JSON repair for messy AI responses, "
        "an offline curated itinerary generator, and an in-memory database fallback. The app stays 100% crash-free."
    )


# ---------------------------------------------------------
# SLIDE 9: GROUNDING AI WITH LIVE DATA
# ---------------------------------------------------------
def make_slide_9(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Combining AI with Real-Time Data", "AI plans become truly useful when paired with live external APIs", 9)

    col_w = Inches(3.75)
    col_h = Inches(4.95)
    top_y = Inches(1.65)

    cards = [
        ("1. Live Weather", "Open-Meteo Forecast", PRIMARY_BLUE, [
            ("5-Day Forecast", "Live temperature, humidity & wind speed for your city."),
            ("Smart Fallbacks", "Switches seamlessly to backup forecast if needed."),
        ]),
        ("2. Real Landmark Photos", "Wikipedia + Galleries", ACCENT_TEAL, [
            ("Genuine Photos", "Pulls real place thumbnails via Wikipedia API."),
            ("Verified Galleries", "Curated photo sets for Goa, Hampi, Coorg, Mysore & more."),
        ]),
        ("3. Interactive Maps", "Google Maps Embed", ACCENT_AMBER, [
            ("Visual Route", "Shows origin-to-destination directions right inside the app."),
            ("Mode Synced", "Updates map for transit, driving, walking, or cycling."),
        ]),
    ]

    for i, (title, sub, col, pts) in enumerate(cards):
        x = Inches(0.75) + i * Inches(4.04)
        tf = draw_card(slide, x, top_y, col_w, col_h, title, sub, accent_color=col, title_size=19)
        for h, b in pts:
            add_paragraph(tf, f"•  {h}", size=14, bold=True, color=TEXT_DARK, space_after=3)
            add_paragraph(tf, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=16)

    set_speaker_notes(
        slide,
        "Generative AI shouldn't work in isolation — we ground every AI itinerary with three live data sources. "
        "First, Open-Meteo gives a real 5-day weather forecast so travelers know what to pack. "
        "Second, we fetch authentic landmark photos from Wikipedia and verified destination galleries. "
        "Third, Google Maps displays the live route between your starting city and destination."
    )


# ---------------------------------------------------------
# SLIDE 10: 6-TAB TRIP WORKSPACE
# ---------------------------------------------------------
def make_slide_10(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Inside the Trip Workspace (6 Tabs)", "Everything a traveler needs in one organized view", 10)

    card_w = Inches(3.75)
    card_h = Inches(2.35)
    gx = Inches(0.29)
    gy = Inches(0.28)
    start_x = Inches(0.75)
    start_y = Inches(1.65)

    tabs = [
        ("📅  1. Daily Schedule", "Morning, Afternoon & Evening plan with real place photos and fees.", PRIMARY_BLUE),
        ("🗺️  2. Interactive Map", "Live route directions matched to your chosen transport mode.", ACCENT_TEAL),
        ("🏨  3. Stays & Hotels", "AI-picked hotels matching your budget tier, with ratings & prices.", ACCENT_PURPLE),
        ("🚇  4. Transport Guide", "Local metro, auto-rickshaw, scooter & cab tips with fares.", ACCENT_AMBER),
        ("💰  5. Budget Calculator", "Edit lodging, food & activity numbers live to track total spend.", ACCENT_GREEN),
        ("🎒  6. Packing & PDF", "Checkable packing list, local tips, Share Link & Print / Save PDF.", PRIMARY_BLUE),
    ]

    for idx, (t_title, t_desc, col) in enumerate(tabs):
        r = idx // 3
        c = idx % 3
        x = start_x + c * (card_w + gx)
        y = start_y + r * (card_h + gy)
        tf = draw_card(slide, x, y, card_w, card_h, t_title, None, accent_color=col, title_size=17)
        add_paragraph(tf, t_desc, size=12.5, color=TEXT_MUTED)

    set_speaker_notes(
        slide,
        "Once a trip is generated, users land on this clean 6-tab workspace. "
        "Tab 1 shows the Daily Schedule with photos and ticket prices. Tab 2 displays the Interactive Map. "
        "Tab 3 recommends Hotels within your budget. Tab 4 gives a Local Transport Guide. "
        "Tab 5 is a live interactive Budget Calculator, and Tab 6 provides a Packing Checklist plus one-click PDF export and sharing."
    )


# ---------------------------------------------------------
# SLIDE 11: USER ACCOUNTS & ADMIN PANEL
# ---------------------------------------------------------
def make_slide_11(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "User Workspace & Admin Control Panel", "Secure login, saved travel library, and admin moderation", 11)

    top_y = Inches(1.65)
    col_w = Inches(5.7)
    col_h = Inches(4.95)

    tf1 = draw_card(slide, Inches(0.75), top_y, col_w, col_h, "For Travelers", "Personal dashboard & secure access", accent_color=PRIMARY_BLUE, title_size=20)
    u_pts = [
        ("Easy Sign-In", "Login with Email/Password (JWT) or 1-click Google OAuth."),
        ("Travel Dashboard", "See Total Trips, Upcoming Trips & Saved Itineraries."),
        ("Saved Trip Library", "Reopen, print, share, or delete past trip plans anytime."),
        ("Profile Settings", "Manage personal details safely from your profile page."),
    ]
    for h, b in u_pts:
        add_paragraph(tf1, f"•  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf1, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=13)

    tf2 = draw_card(slide, Inches(6.88), top_y, col_w, col_h, "For Administrators", "Platform monitoring & control", accent_color=ACCENT_AMBER, title_size=20)
    a_pts = [
        ("Admin-Only Access", "Protected routes ensure only admins can view system data."),
        ("Live Platform Stats", "Track total users, generated trips & saved itineraries."),
        ("User Management", "View registered accounts and clean up inactive users."),
        ("Trip Moderation", "Review all AI-generated itineraries and remove any entry."),
    ]
    for h, b in a_pts:
        add_paragraph(tf2, f"•  {h}", size=14.5, bold=True, color=TEXT_DARK, space_after=2)
        add_paragraph(tf2, f"    {b}", size=12.5, color=TEXT_MUTED, space_after=13)

    set_speaker_notes(
        slide,
        "On the platform side, we support full user and admin workflows. "
        "Travelers can sign in with email or Google OAuth, view personal trip stats, and manage all saved itineraries. "
        "Meanwhile, administrators get a dedicated Control Panel to monitor total system users and AI-generated trips, "
        "and moderate accounts or itineraries with role-based security."
    )


# ---------------------------------------------------------
# SLIDE 12: DEMO SUMMARY & FUTURE AI ROADMAP
# ---------------------------------------------------------
def make_slide_12(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    draw_header_footer(slide, "Summary & What's Next for Pravasi AI", "Ready to run today — built to grow with next-gen AI features", 12, dark=True)

    # Top Summary Box
    add_rect(slide, Inches(0.75), Inches(1.6), Inches(11.83), Inches(1.45), DARK_CARD, border_color=ACCENT_TEAL, rounded=True)
    tf_top = add_textbox(slide, Inches(1.05), Inches(1.78), Inches(11.2), Inches(1.1))
    add_paragraph(tf_top, "READY TO LAUNCH & DEMO", size=12.5, bold=True, color=ACCENT_TEAL, space_after=6)
    add_paragraph(
        tf_top,
        "Run one command (`npm start`) to launch the React Frontend (:5173) and Express + Gemini AI Backend (:5000) together.",
        size=14.5,
        color=TEXT_WHITE,
        space_after=4,
    )
    add_paragraph(
        tf_top,
        "Frontend production build & all backend endpoints (Weather, Transport, Trip Creation & AI Chat) are tested and verified.",
        size=12.5,
        color=TEXT_LIGHT,
    )

    # Bottom 3 Future Cards
    top_y = Inches(3.35)
    col_w = Inches(3.75)
    col_h = Inches(3.4)
    roadmap = [
        ("1. RAG & Live Prices", "Vector database grounding", ACCENT_PURPLE,
         "Connect Gemini to live hotel & attraction databases for real-time pricing and availability."),
        ("2. Chat-to-Edit Trips", "Interactive AI updates", PRIMARY_BLUE,
         "Tell Pravasi 'Swap Day 2 for a waterfall trek' and watch the schedule update automatically."),
        ("3. Voice & Bookings", "Multilingual AI + Checkout", ACCENT_TEAL,
         "Add voice travel queries, offline mobile PWA support, and direct hotel & ticket booking."),
    ]

    for i, (r_title, r_sub, col, desc) in enumerate(roadmap):
        x = Inches(0.75) + i * Inches(4.04)
        tf = draw_card(
            slide,
            x,
            top_y,
            col_w,
            col_h,
            r_title,
            r_sub,
            bg_color=DARK_CARD,
            border_color=col,
            accent_color=col,
            is_dark=True,
            title_size=18,
        )
        add_paragraph(tf, desc, size=13, color=TEXT_LIGHT)

    set_speaker_notes(
        slide,
        "To wrap up: Pravasi AI is ready to demo right now with a single `npm start` command launching both servers. "
        "Looking ahead, we plan three exciting GenAI upgrades: Vector RAG for live pricing, conversational itinerary editing right inside the chat, "
        "and multilingual voice support with one-click bookings. Thank you for listening — I would be happy to take your questions or show a live demo!"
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
    make_slide_11(prs)
    make_slide_12(prs)

    output_filename = "AI_Travel_Planner_Presentation.pptx"
    prs.save(output_filename)
    print(f"Successfully generated easy-to-present '{output_filename}' with {len(prs.slides)} slides and speaker notes.")


if __name__ == "__main__":
    main()
