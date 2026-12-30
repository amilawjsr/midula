# Visual Design System & Screen Architecture — Midula

**Version:** 1.0 | **Date:** 30 December 2026 | **Theme:** *Ceylon Dusk* (Warm Dark Primary)

---

## 1. Visual Direction & Rationale

Most travel platforms default to clinical stark white (`#FFFFFF`) or cold corporate slate-blue (`#0F172A`). **Midula** deliberately rejects both.

**Ceylon Dusk** evokes the unforgettable moment at 6:15 PM in a Sri Lankan home: the warm glow of a brass oil lamp (*pahana*) under terracotta roof tiles against deep tropical volcanic twilight.

- **Zero blue tints:** Every neutral surface sits on a warm espresso/ebony axis (hue `24°–30°`), making warm photographs of lush tea hills, golden beaches, and home-cooked Sri Lankan dishes pop like prints in a gallery.
- **Restrained, high-impact accents:** Three purposeful colors inspired by Sri Lanka's tactile heritage—**Kandyan Terracotta** (primary action), **Cinnamon Brass** (trust/ratings/radar), and **Tea-Leaf Emerald** (availability/SLTDA/WhatsApp).
- **Accessible by construction:** Every text-on-surface pair meets or exceeds WCAG 2.2 AA (`≥ 4.5:1` normal text, `≥ 3:1` large text & UI controls).

---

## 2. Artistic Logo Specification

### Concept: *The Illuminated Courtyard (Meda Midula)*

The Midula emblem abstracts the architectural plan of a traditional Sri Lankan *meda midula* home into a single, poetic calligraphic seal:

1. **Outer Terracotta Roof Silhouette:** A sculpted, gently pitched Kandyan double-eave roof frame with softly organic corners—immediately legible as *shelter / home*.
2. **Negative-Space Open Courtyard:** An arched threshold opening upward into an inner square courtyard, symbolizing open-sky Sri Lankan hospitality.
3. **Golden Courtyard Sun / Brass Lamp Spark:** A single warm **Cinnamon Brass (`#E6A94C`)** four-point petal/star suspended inside the courtyard—representing warmth, guidance, and the *home* pin on a map.

```svg
<!-- Primary Midula Emblem (48x48 viewBox) -->
<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Midula logo">
  <rect width="64" height="64" rx="16" fill="#1B1613"/>
  <!-- Outer Kandyan pitched roof silhouette -->
  <path d="M12 31L32 13L52 31" stroke="#E06B3E" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Secondary inner eave / courtyard walls -->
  <path d="M19 30V48C19 49.6569 20.3431 51 22 51H42C43.6569 51 45 49.6569 45 48V30" stroke="#F6EFE6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Arched doorway into the inner courtyard -->
  <path d="M27 51V39C27 36.2386 29.2386 34 32 34C34.7614 34 37 36.2386 37 39V51" stroke="#E06B3E" stroke-width="2.6" stroke-linecap="round"/>
  <!-- Cinnamon-brass lamp / courtyard sun spark -->
  <path d="M32 20.5L33.4 24.6L37.5 26L33.4 27.4L32 31.5L30.6 27.4L26.5 26L30.6 24.6L32 20.5Z" fill="#E6A94C"/>
</svg>
```

**Logo Lockups:**
- **Icon Mark:** 16px favicon, PWA app icon, map cluster center.
- **Horizontal Wordmark:** Emblem + **`Midula`** set in `Fraunces` (Weight 600, `SOFT 80`, `WONK 1`, tight tracking `-0.02em`) + subtle Sinhala/Tamil cultural subtitle (`මිදුල · கூடு`) on splash/about screens.

---

## 3. Semantic Design Tokens

### 3.1 Color Palette (Zero Blue · Zero Stark White)

| Token | Hex | Role | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#110E0C` | Primary app viewport (Ceylon Ebony) | Base canvas |
| `--bg-surface` | `#1B1613` | Cards, bottom sheets, nav rail (Charred Teak) | Elevated +1 |
| `--bg-elevated` | `#261F1B` | Inputs, modals, active chips (Warm Basalt) | Elevated +2 |
| `--bg-scrim` | `rgba(17,14,12,0.78)` | Map overlays & photo gradient scrims | — |
| `--border-subtle` | `#362C26` | Hairline dividers (Cinnamon Bark) | — |
| `--border-strong` | `#52433A` | Focus-adjacent & active card borders | ≥ 3:1 UI boundary |
| `--fg-primary` | `#F6EFE6` | Headlines, prices, primary copy (Handloom Linen) | **16.5:1** on canvas · **15.0:1** on surface |
| `--fg-secondary` | `#C4B7A9` | Descriptions, metadata (Warm Sand) | **8.9:1** on surface |
| `--fg-muted` | `#968779` | Captions, placeholders, inactive icons | **4.8:1** on surface (WCAG AA) |
| `--accent-primary` | `#E06B3E` | Primary CTA, active map pin, brand mark (Kandyan Terracotta) | **5.8:1** vs `#110E0C` (dark ink on terracotta) |
| `--accent-primary-hover` | `#EC7E52` | Pressed / hovered CTA | **6.9:1** vs `#110E0C` |
| `--accent-gold` | `#E6A94C` | Ratings, featured stays, radar ring (Cinnamon Brass) | **9.3:1** on canvas |
| `--accent-emerald` | `#4EA674` | Available now, SLTDA Licensed, WhatsApp CTA (Tea-Leaf) | **6.3:1** on canvas |
| `--status-error` | `#E55B5B` | Validation errors, rejection states (Chili Crimson) | **5.4:1** on canvas |
| `--focus-ring` | `#F2BE6B` | Keyboard `:focus-visible` 2px outline + 2px offset | **11.1:1** on canvas |

### 3.2 Artistic + Multi-Script Typography

| Role | Font Family | Weight / Axes | Size (Mobile → Desktop) | Line Height | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Brand / Display** | `Fraunces` (Variable WOFF2) | `600`, `opsz 72`, `SOFT 80`, `WONK 1` | `26px → 36px` | `1.12` | Sculptural, editorial warmth for headings & stay titles |
| **Section Heading** | `Fraunces` | `500`, `opsz 32`, `SOFT 50` | `19px → 22px` | `1.22` | Screen titles, neighborhood headers |
| **UI / Body** | `Plus Jakarta Sans`, `Noto Sans Sinhala`, `Noto Sans Tamil` | `400 / 500 / 600` | `15px–16px` | `1.5` | Crisp legibility; native Sinhala & Tamil glyph support |
| **Prices & Metrics** | `Plus Jakarta Sans` (`font-variant-numeric: tabular-nums`) | `600 / 700` | `15px–20px` | `1.2` | Aligned LKR/USD currency & km/mi readouts |
| **Micro Label / Chip** | `Plus Jakarta Sans` | `500` | `12px–13px` | `1.3` | Minimum `12px`; never wall-to-wall uppercase |

### 3.3 Spacing, Radius & Motion

- **Grid:** 4px base unit (`4, 8, 12, 16, 20, 24, 32`).
- **Touch Targets:** Minimum `44×44 CSS px` (`48px` for primary bottom nav & floating actions).
- **Radii:** `--r-sm: 10px` (chips/inputs), `--r-md: 16px` (cards/sheets), `--r-lg: 24px` (drawers/modals), `--r-pill: 9999px` (search bar, pins).
- **Motion:** Fast, purposeful orientation (`160ms` micro-feedback, `240ms cubic-bezier(0.22, 1, 0.36, 1)` screen transitions). Strict `@media (prefers-reduced-motion: reduce)` fallback to instant opacity crossfades.

---

## 4. Signature Navigation: Screen-by-Screen (Constitution §4)

No endless scrolling landing pages. Every primary route is a complete, `100dvh` viewport-aware workspace with clear **Overview / Back / Next** orientation.

```
[EXPLORE / RADAR HOME]  ──(tap search/filters)──▶  [SEMANTIC SEARCH & PRICE/RADIUS SHEET]
        │                                                       │
        │ (tap stay card / map pin)                             │ (apply / instant results)
        ▼                                                       ▼
[STAY INSPECTOR (4-Tab Viewport)]  ◀───────────────────  [FILTERED RESULTS DECK + MAP]
        │
        ├──▶ [1-Tap WhatsApp Inquiry / Request Stay]
        └──▶ [Verified Guest Review Composer]

[HOST STUDIO]  ──▶  [4-Step 60-Second Quick-List Wizard]  ──▶  [LIVE / PENDING LISTING CARD]

[ADMIN CONTROL TOWER]  ──▶  [Approval Queue | Properties & Hosts | Reviews & Reports]
```

### 4.1 Screen Inventory & Viewport Layout

#### Screen 1: `EXPLORE` (Opening Home — Fits `100dvh`, Zero Main-Page Scroll)
- **Mobile (`360–430px`):**
  1. **Top Floating Bar (56px):** Midula emblem + live location pill (`Near Ella · 15 km`) + currency toggle (`LKR` / `USD`).
  2. **Semantic Command Pill (52px):** *"Ask for a stay… e.g. misty tea view under $25"* + instant microphone/clear + Filter button (badge count).
  3. **Live Dark Ceylon Map Stage (flexible middle ~45% height):** Custom warm-obsidian vector map showing glowing terracotta price pins (`$18`, `$25`), user GPS pulse dot, and translucent **Cinnamon Brass radius ring** (`5 km`, `15 km`, `30 km`) that resizes smoothly as you tap quick-radius pills!
  4. **Quick Vibe Strip (36px horizontal swipe):** `Near Me`, `Misty Hills`, `Surf & Sand`, `Rice & Curry`, `Remote Work`, `Under $20`.
  5. **Swipeable Stay Deck (bottom ~196px above nav):** Compact horizontal spotlight cards (cover photo, title, town + exact distance `1.8 km`, star rating, transparent nightly price, match reason pill `✦ Home-cooked curry`). Tapping any card or map pin highlights the pair and opens **Stay Inspector**.
  6. **Persistent 4-Tab Bottom Bar (64px + safe-area):** `Explore` · `Saved` · `Host` · `Account` (Admin sees `Admin` tab automatically when logged in as Admin).
- **Desktop (`1280px+`):**
  - Left 68px Icon Rail (`Midula` mark, Explore, Saved, Host Studio, Admin, Account).
  - Left-Center 44% Panel: Command Search + Inline Radius/Price Ribbon + Paginated 2-column Stay Grid (bounded scroll inside results panel only, zero document scroll).
  - Right 56% Panel: Full-height interactive Dark Ceylon Vector Map with live radius ring & price pins.

#### Screen 2: `SEMANTIC SEARCH & REFINE` (Focused Overlay Screen)
- **Natural-Language Query Input** with live sub-30ms **Intent & Autocomplete Suggestions**:
  - Parses query into visible, removable chips (e.g., typing *"quiet Ella family home with wifi under 8000"* surfaces `Location: Ella`, `Budget: ≤ LKR 8,000`, `Amenity: Fast Wi-Fi`, `Semantic: quiet family home`).
- **Interactive Price-Distribution Histogram (Out-of-the-Box UI):**
  - 14 warm terracotta/brass vertical bars showing the exact count of available stays in each price bucket, with dual-thumb range handles (`LKR 3,000` – `LKR 25,000` or USD equivalent) and live count button: **`Show 9 homestays`**.
- **Interactive Location & Radius Dial:**
  - **`Locate Me (GPS)`** button + quick Sri Lankan region jump pills (`Ella`, `Galle`, `Mirissa`, `Kandy`, `Sigiriya`, `Jaffna`, `Arugam Bay`).
  - Segmented **`km` / `mi`** toggle + smooth radius selector (`2`, `5`, `15`, `30`, `50`, `Island-wide`).

#### Screen 3: `STAY INSPECTOR` (Tabbed Detail Viewport)
- **Top Photo Cinema (~38% height):** Swipeable gallery (up to 10 photos) with `1 / 10` counter, Back button, Save heart, and fullscreen Lightbox trigger.
- **Identity Header:** Stay Title (`Fraunces`), Town + Distance from you (`2.1 km away`), Rating (`★ 4.92 · 38 reviews`), Host Avatar + `SLTDA Licensed` badge (when verified).
- **4 Focused In-Viewport Tabs** (eliminating endless page scrolling):
  1. **`Overview`:** Semantic match highlights, Host story, quick amenity icons, room & guest capacity.
  2. **`Costs & Rules`:** Zero-surprise nightly rate in **LKR & USD**, optional home-cooked meal prices (e.g., Breakfast included, Rice & Curry Dinner LKR 1,800), airport/station tuk-tuk pickup rate, check-in/out times, house rules.
  3. **`Location`:** Mini interactive dark map showing exact neighborhood circle, distance to nearest landmarks (e.g., *900m to Nine Arch Bridge*), and 1-tap *Open in Google Maps*.
  4. **`Reviews`:** 5-axis visual bar breakdown (`Warmth`, `Cleanliness`, `Value`, `Location`, `Food`) + paginated guest reviews + **`Write a Review`** drawer for signed-in travelers.
- **Sticky Thumb Bar:** Price/night + **`WhatsApp Host`** (emerald, pre-filled message) + **`Request Stay`** (terracotta, in-app inquiry).

#### Screen 4: `HOST STUDIO` & `60-SECOND QUICK-LIST WIZARD`
Designed so any Sri Lankan homestay owner can publish from a phone in under 2 minutes:
- **Host Overview Screen:** Summary of active/pending properties, one-tap availability toggle (`Open` / `Full`), incoming guest inquiries, and a prominent **`+ List a Homestay`** button.
- **4-Step Wizard (1 complete viewport per step, progress bar `Step 1 of 4`, Back/Next, auto-saved draft in `localStorage`):**
  - **Step 1 — Photos (Max 10):** Big tap/drop zone → selects up to 10 photos → automatic client-side WebP compression (max 1600px) with live file-size savings readout → tap any photo to set as **Cover Photo**, reorder or remove.
  - **Step 2 — Pin & Place:** 1-tap **`Use My GPS Location`** (drops pin on dark map + reverse-geocodes District/Town) or tap map to adjust + Property Name + Stay Type (`Family Room`, `Garden Cottage`, `Hill Bungalow`, `Beach Cabin`, `Heritage Courtyard`) + Rooms (1–4) & Max Guests.
  - **Step 3 — Costs & Comforts:** Nightly Rate in **LKR** (live USD preview beside it) + Breakfast Included toggle + optional Dinner/Pickup add-on costs + tap-to-toggle Amenity chips (`Home-Cooked Curry`, `Hot Water`, `A/C`, `Fast Wi-Fi`, `Mountain/Sea View`, `Free Parking`, `Garden`) + short host welcome note.
  - **Step 4 — Contact & Publish:** Host Display Name + **Mobile / WhatsApp Number** (`+94 7X XXX XXXX` validated) + optional SLTDA License # + live preview card → **`Publish Homestay`**.

#### Screen 5: `ADMIN CONTROL TOWER`
Role-gated to `admin` users only (enforced server-side):
- **KPI Strip:** Pending Approvals · Live Stays · Verified Hosts · Flagged Reviews.
- **3 In-Viewport Tabs:**
  1. **`Approval Queue`:** Split inspector showing submitted photos, GPS pin, pricing, WhatsApp number, and optional SLTDA ID → 1-click **`Approve`**, **`Approve + SLTDA Badge`**, or **`Request Changes`** (with reason sent to host).
  2. **`Properties & Users`:** Search/filter all listings and accounts; toggle `Featured`, `Suspended`, or inspect host activity.
  3. **`Review Moderation`:** Triage user-flagged reviews with 1-click `Keep` or `Remove` + immutable audit log.

---

## 5. Accessibility & Edge-Case Reflow Contract (Constitution §4 & §8)

- **No-Scroll Safety Valve:** Primary screens fit `360×800`, `390×844`, `768×1024`, `1280×800`, and `1440×900` without main-document scrolling at default zoom. At **200% browser text zoom**, `320px` width, short landscape viewports, or when the mobile soft keyboard opens, containers automatically relax from fixed `100dvh` to natural accessible vertical flow (`min-h-[100dvh]`) so **zero content is ever clipped or trapped**.
- **Keyboard & Screen Reader:** Full `Tab` navigation, visible `#F2BE6B` focus rings, `Escape` closes drawers/sheets and restores trigger focus, `aria-live="polite"` announces search result counts and upload progress, and every map view offers an accessible list/card equivalent.
- **Full State Coverage:** Every screen implements explicit `loading` (warm dark shimmer skeletons), `empty` (actionable reset suggestions, e.g. *"No stays within 5 km — expand to 15 km?"*), `offline/error` (clear retry button), and `permission-denied` (graceful manual town picker if user denies GPS).
