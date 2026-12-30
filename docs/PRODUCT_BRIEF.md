# Product Brief & Research Synthesis — Midula

**Version:** 1.0 | **Date:** 30 December 2026 | **Status:** Design Review

---

## 1. Compact Project Input (Constitution §15)

| Field | Specification |
| :--- | :--- |
| **Project Name** | **Midula** (working title; alternatives: **Koodu**, **Pila**) |
| **Problem / Audience** | **Travelers** visiting Sri Lanka (backpackers, slow travelers, couples, families, remote workers) struggle to find authentic, reasonably priced family homestays nearby without wading through hotel-heavy OTAs and 15–25% commission markups. **Sri Lankan homestay hosts** (often non-technical families using Android phones) find Airbnb/Booking.com extranets intimidating, form-heavy, and payout-complex. |
| **Primary User Outcomes & Top 3 Tasks** | 1. **Traveler:** Locate self on the island, describe the exact vibe/budget in natural language (semantic search + km/mile radius + price histogram), and contact or request a verified homestay in < 60 seconds.<br>2. **Host:** List a home from a mobile phone in 4 frictionless steps (up to 10 photos, GPS pin, transparent LKR price, WhatsApp/mobile number) in < 2 minutes.<br>3. **Admin:** Review new listings, verify SLTDA registration badges, moderate guest reviews, and manage host/guest accounts from a single Control Tower. |
| **Target Platforms & Accessibility** | Mobile-first progressive web application (primary viewport: `360×800` & `390×844` Android/iOS browsers), scaling seamlessly to `768×1024` tablet and `1280×800` / `1440×900` desktop. WCAG 2.2 AA target, 44–48px touch targets, 200% text resize, English UI with native Sinhala (`Noto Sans Sinhala`) and Tamil (`Noto Sans Tamil`) content support. |
| **Domain, Data & AI Requirements** | Hybrid semantic vector search + typo-tolerant full-text search + Haversine/bounding-box geo radius search; up to 10 compressed images per property; structured guest reviews; 3-role RBAC (`guest`, `host`, `admin`); direct WhatsApp inquiry + in-app stay request; 16 seeded Sri Lankan homestays for MVP launch. |
| **Deployment & Cost Constraints** | **$0/month MVP hosting** (no Vercel hobby restrictions, no static-only `github.io`). Must comfortably serve 100–500+ properties, 1,000–5,000+ photos, and real tourist traffic. Selected stack: **Cloudflare Workers + R2 + D1 + Vectorize + Workers AI**. |
| **Explicit Non-Goals (MVP)** | In-app international credit card processing/escrow (hosts & guests settle directly via WhatsApp / cash / bank transfer at 0% commission); instant calendar syncing with external iCal/Airbnb channel managers; native iOS/Android App Store binaries (PWA first); multi-night dynamic surge pricing algorithms. |
| **Key Risks & Mitigations** | 1. *Fake or low-quality listings:* Admin approval queue + optional SLTDA registration badge + phone verification.<br>2. *Large raw phone photos blowing up storage/bandwidth:* Mandatory client-side WebP resize & compression (~180 KB/photo) before R2 upload.<br>3. *AI embedding quota exhaustion (10k Neurons/day free):* Graceful automatic fallback to synonym-expanded D1 FTS5 + geo ranking.<br>4. *Unverified reviews:* Require signed-in guest account + rate limits + admin moderation tools. |
| **Special Visual Preferences** | Dark theme primary (**Ceylon Dusk** — warm ebony/basalt/terracotta/cinnamon-gold; **strictly NO blue/slate-blue backgrounds and NO stark white backgrounds**); artistic, memorable logo; expressive artistic typography; ultra-minimal, uncluttered, screen-by-screen viewport-aware navigation. |

---

## 2. Research Synthesis

### 2.1 Sri Lankan Homestay Ecosystem Reality

Our domain research surfaced four decisive truths that shape every product decision:

1. **Official Definition & Scale (SLTDA):** Under Sri Lanka Tourism Development Authority guidelines, a homestay is a family-occupied residence offering **1 to 4 guest rooms**, emphasizing cultural exchange and home-cooked local meals. Over 1,000 units are formally SLTDA-registered and thousands more operate informally across Ella, Kandy, Galle, Mirissa, Ahangama, Sigiriya, Nuwara Eliya, Jaffna, and Arugam Bay.
2. **Compliance as a Trust Signal (Not a Launch Blocker):** SLTDA registration is increasingly enforced, with an online portal (`eservices.sltda.gov.lk`). Forcing every new host to upload government PDFs during signup causes massive drop-off, whereas letting hosts **optionally enter their SLTDA License Number** to earn an Admin-verified **`SLTDA Licensed`** emerald badge rewards compliance while keeping onboarding effortless.
3. **WhatsApp Is the Operating System of Sri Lankan Hospitality:** Both tourists already traveling on the island and local family hosts strongly prefer WhatsApp for immediate questions (*"Can you arrange a tuk-tuk from Ella station?"*, *"Do you serve vegan rice & curry?"*, *"Can we check in early?"*). Supporting **1-tap pre-filled WhatsApp inquiry** alongside an in-app booking request eliminates the 15–25% OTA commission tax—directly delivering the user's goal of *very reasonable prices*.
4. **On-the-Move, Mobile-First Discovery:** Tourists in Sri Lanka routinely book their next town 1–3 days ahead while on a train, tuk-tuk, or café Wi-Fi over 4G mobile connections. Therefore, **GPS "Locate Me" + km/mile radius**, **instant offline-resilient photo loading**, and **thumb-zone navigation** matter far more than elaborate desktop trip planners.

### 2.2 Competitive UX Teardown (Airbnb, Booking.com, Agoda)

| Dimension | What Works Best | Pain Points to Eliminate | Midula's Out-of-the-Box Approach |
| :--- | :--- | :--- | :--- |
| **Search** | Airbnb's visual vibe pills + human language | Booking.com's rigid multi-box forms; keyword search failing on intent (*"quiet misty place with curry"*) | **Single Semantic Command Bar** that understands natural travel intent, parses chips transparently (`Ella` · `Under $25` · `Home-cooked`), and suggests landmarks + vibes in < 50ms. |
| **Price & Radius Filtering** | Agoda's interactive price-distribution histogram | Blind min/max sliders that return 0 results; hidden cleaning/service fees | **Live Price Histogram** showing actual stay counts per LKR/USD bucket + **Interactive Radar Radius Dial** (`2 / 5 / 15 / 30 / 50 km` or miles) anchored to GPS or any town. All-in transparent pricing. |
| **Map & List Switching** | Airbnb's price-pinned map | Clunky full-page reloads, disappearing pins, endless vertical feed scrolling | **Viewport-Aware Screen-by-Screen UI:** Mobile opens on a live dark map with a compact swipeable bottom stay deck (zero main-page scroll); Desktop uses a 44/56 split stage with synced price pins. |
| **Reviews & Trust** | Structured sub-scores + verified guest badges | Wall-of-text reviews, fake urgency popups (*"Only 1 room left! 14 people looking!"*) | **Honest 5-Axis Homestay Score** (`Warmth`, `Cleanliness`, `Value`, `Location`, `Food/Meals`) + concise tags (`Best Breakfast`, `Quiet Sleep`, `Great Wi-Fi`). Zero dark patterns. |
| **Host Listing** | Airbnb's empathetic step-by-step flow | Booking.com's desktop-only B2B extranet matrices; high verification drop-off | **60-Second 4-Step Mobile Wizard:** Photos (auto-compressed WebP) → GPS Pin & Basics → LKR Price & Chips → WhatsApp & Publish. One clean screen per step. |

---

## 3. Brand Name & Domain Availability Audit

Checked live on **30 December 2026** via Verisign `.com` RDAP, Google Registry `.app` RDAP, and `.lk` authoritative DNS queries (`NXDOMAIN` indicates no delegated zone; final registration confirmation must be completed at [domains.lk](https://www.domains.lk), where Economy `.lk` domains cost **LKR 5,000/year** incl. 18% VAT):

| Candidate | Length & Phonetics | Cultural Resonance | Domain Check Results | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Midula** | 6 letters (`mi-du-la`) | *Meda Midula* (මැද මිදුල) — open-sky inner courtyard of a traditional Sri Lankan home | `midula.lk` (DNS `NXDOMAIN`), `midula.app` (**RDAP Available**), `midulastay.com` (**RDAP Available**), `midustay.com` (**RDAP Available**) | **★ Primary Recommendation** — poetic, architectural, unforgettable, inherently means *Sri Lankan home*. |
| **Koodu** | 5 letters (`koo-du`) | *Nest* — shared root in both **Sinhala** (*kūduwa*) & **Tamil** (*kūdu*) | `koodu.lk` (DNS `NXDOMAIN`), `koodustay.com` (**RDAP Available**), `koodulk.com` (**RDAP Available**) (`koodu.com`/`koodu.app` taken) | **Strong Alternative A** — wonderfully pan-island & warm. |
| **Pila** | 4 letters (`pi-la`) | *පිල* — traditional Sri Lankan front verandah where guests are greeted with tea | `pila.lk` (DNS `NXDOMAIN`), `pilastay.com` (**RDAP Available**) (`pila.app` taken) | **Strong Alternative B** — ultra-short & authentic. |

---

## 4. Seed Dataset Plan (16 Realistic Sri Lankan Homestays for MVP)

To demonstrate semantic search, geo-radius discovery, and price-histogram filtering across the entire island on Day 1, the MVP ships with **16 carefully crafted dummy homestays** spanning 10 regions, priced from **LKR 4,200 ($14/night)** to **LKR 19,500 ($65/night)**, clearly labeled as sample seed listings until real hosts publish:

1. **Ella (2 stays):** *Nine Arch Mist Verandah* (LKR 7,800 · tea hills, train view, home-cooked hopper breakfast) · *Ravana Spice Courtyard* (LKR 5,400 · quiet jungle hammock, waterfall trail)
2. **Galle / Unawatuna (2 stays):** *Fort Rampart Heritage Midula* (LKR 13,500 · Dutch-era inner courtyard, 400m to sea) · *Thalpe Palm Family House* (LKR 6,800 · quiet garden, home-cooked fish ambul thiyal)
3. **Mirissa / Weligama (2 stays):** *Coconut Hill Surf Nook* (LKR 5,200 · 5 min walk to surf break, outdoor board shower) · *Bandaramulla Reef Verandah* (LKR 9,600 · ocean breeze, 100 Mbps fiber for remote work)
4. **Kandy (2 stays):** *Hanthana Ridge Tea Home* (LKR 6,200 · misty mountain slope, 10 min to Temple of the Tooth) · *Peradeniya River Terrace* (LKR 8,400 · lush botanical breeze, family-friendly 2-room suite)
5. **Sigiriya / Habarana (2 stays):** *Pidurangala Dawn Cottage* (LKR 6,500 · Lion Rock sunrise view, free bicycles) · *Kumbuk Tree Mud-House* (LKR 4,800 · traditional clay architecture, lotus lake walk)
6. **Nuwara Eliya / Haputale (2 stays):** *Lipton Mist Stone Cottage* (LKR 7,200 · fireplace, organic strawberry garden, hot water) · *Gregory Lake Cedar Room* (LKR 8,900 · warm timber interior, hill-country breakfast)
7. **Jaffna (1 stay):** *Nallur Palmyrah Courtyard* (LKR 5,900 · authentic Jaffna crab curry & thosai, quiet heritage home)
8. **Arugam Bay (1 stay):** *Pottuvil Lagoon Cabana* (LKR 5,500 · sunrise lagoon view, laid-back surf family)
9. **Trincomalee / Nilaveli (1 stay):** *Uppuveli Coral Garden Stay* (LKR 6,400 · 200m to calm East Coast beach, snorkeling host)
10. **Negombo / Airport Transit (1 stay):** *Lagoon Breeze Transit Home* (LKR 4,200 · 15 min from BIA airport, late-night pickup included)
