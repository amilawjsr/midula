# System Architecture & Free Hosting Blueprint — Midula

**Version:** 1.0 | **Date:** 30 December 2026 | **Status:** Architecture Review

---

## 1. Outcome-Driven Architecture Summary

**Constraints:**
- **Zero-cost MVP hosting** (no Vercel hobby limits/commercial ban, no static-only `github.io`).
- Comfortably support **100–500+ properties**, **1,000–5,000+ high-res photos** (up to 10 per listing), and real mobile tourist traffic over 4G networks in Sri Lanka.
- Ultra-fast **hybrid semantic + geolocation search** (`< 200ms` perceived interaction).
- Clean **3-role RBAC** (`guest`, `host`, `admin`) with zero client-side secrets and strict server-side authorization.
- **Modular monolith** (single codebase, single deploy command via Cloudflare Wrangler, zero microservices overhead).

---

## 2. Hosting Platform Comparison & Free-Tier Math

| Platform Stack | Free Compute & Bandwidth | Free Database | Free Image Storage & Egress | Free Semantic Search | Verdict for Midula MVP |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **★ Cloudflare Full-Stack** (`Workers + Static Assets + D1 + R2 + Vectorize + Workers AI`) | **Unlimited** static bandwidth; 100k Worker req/day | **D1 SQLite:** 5 GB storage, 5M reads/day, 100k writes/day (**never pauses**) | **R2:** 10 GB storage, 10M reads/mo, **$0 egress forever** | **Vectorize + Workers AI:** 5M stored dims, 30M queried dims/mo, 10k Neurons/day | **★ WINNER** — Everything in one unified edge platform, zero egress fees on photos, zero sleep/cold pauses, Colombo edge PoP! |
| **Cloudflare Pages + Supabase Free** | Unlimited static bandwidth | 500 MB Postgres + `pgvector` (⚠️ **pauses after 7 days idle**) | 1 GB storage, 5 GB egress/mo (⚠️ tight for 1,000+ photos) | `pgvector` built-in (needs external embedding API) | Good backup for relational purists, but 7-day auto-pause and 5 GB image egress limit hurt real MVP traffic. |
| **Firebase Spark (Free)** | 10 GB/mo hosting transfer | Firestore 1 GiB, 50k reads/day | Storage now requires Blaze card + limited free egress | No native free vector search | Less generous image bandwidth & stricter daily read caps. |
| **Render / Fly.io Free** | Spins down after 15 min idle (30–60s cold wake) | Ephemeral / 90-day expiring DB | None native | None native | Poor mobile responsiveness due to cold starts. |

### Capacity Math for 100–500 Properties on Cloudflare Free Tier

- **Photos (R2 — 10 GB free, $0 egress):**
  - Client compresses every uploaded photo in-browser to WebP (`max 1600px`, quality `0.80` → ~`180 KB`) + thumbnail (`480px` → ~`30 KB`) = **`~210 KB` per photo**.
  - **100 properties × 10 photos = 1,000 photos ≈ `210 MB`** (**2.1%** of the 10 GB free tier).
  - Even at **1,000 properties (10,000 photos)**, storage is only **~2.1 GB** with **$0 bandwidth bills** regardless of how many tourists browse!
- **Semantic Vectors (Vectorize — 5M stored dims, 30M queried dims/mo free):**
  - Using `@cf/baai/bge-small-en-v1.5` (**384 dimensions**):
    - 100 properties = `38,400` stored dims (**0.77%** of free tier).
    - 500 properties = `192,000` stored dims (**3.8%** of free tier).
    - Monthly semantic searches at 500 properties ≈ `~500` dims overhead per query → **~150,000+ semantic searches/month** within free limits!
- **Transparent Operational Disclosure (Constitution §9.8):**
  - Cloudflare R2 requires a payment method on file to activate (billed **$0.00** while within the generous 10 GB / 10M read free allowance).
  - If traffic grows beyond free limits, Cloudflare **Workers Paid is $5/month flat** (unlocking 10M requests/mo and 25B D1 reads)—an extremely predictable, low-cost growth path.

---

## 3. C4 System Architecture

### 3.1 Context & Container Diagram

```mermaid
flowchart LR
    Guest["Traveler (Mobile / Desktop PWA)"]
    Host["Homestay Host (Mobile Wizard)"]
    Admin["Admin Moderator (Control Tower)"]

    subgraph CF["Cloudflare Global Edge (Colombo & Worldwide PoPs)"]
        SPA["React + Vite + MapLibre PWA<br/>(Workers Static Assets)"]
        API["Hono TypeScript API<br/>(Cloudflare Worker)"]
        D1[("Cloudflare D1<br/>SQLite + FTS5")]
        R2[("Cloudflare R2<br/>WebP Property Photos")]
        VEC[("Cloudflare Vectorize<br/>384-dim Embeddings")]
        WAI["Workers AI<br/>bge-small-en-v1.5"]
    end

    MAP["OpenFreeMap / Protomaps<br/>(Vector Map Tiles — No API Key)"]
    WA["WhatsApp Deep Link<br/>(wa.me Direct Host Chat)"]

    Guest --> SPA
    Host --> SPA
    Admin --> SPA
    SPA <-->|HTTPS JSON / Cookies| API
    SPA -->|Tiles| MAP
    SPA -->|1-Tap Inquiry| WA
    SPA <-->|Direct Presigned / Worker Upload & CDN Read| R2
    API <--> D1
    API <--> R2
    API <--> VEC
    API <--> WAI
```

---

## 4. Hybrid "Out-of-the-World" Semantic + Geo Search Engine

A single search method is never enough for travel. Midula combines **3 coordinated retrieval signals** in one `< 150ms` edge API call (`GET /api/search`):

1. **Instant Query Understanding & Autocomplete (`< 30ms`):**
   - Lightweight deterministic parser extracts structured constraints directly from free text before hitting the index:
     - **Price intent:** *"under $25"*, *"cheap"*, *"below 8000 lkr"* → sets `maxPriceLkr`.
     - **Place / Landmark intent:** matches 40+ Sri Lankan hubs & landmarks (*Ella, Nine Arch, Galle Fort, Mirissa, Sigiriya, Nuwara Eliya, Jaffna, Arugam Bay, Trinco, Kandy, BIA Airport*) → sets geo anchor coordinates & default radius!
     - **Amenity / Meal intent:** *"rice and curry"*, *"wifi"*, *"hot water"*, *"surf"*, *"AC"*, *"breakfast"* → boosts structured tags.
2. **Semantic Vector Retrieval (`Workers AI` + `Vectorize`):**
   - On property creation/update, the Worker composes a rich semantic document (`title + region + type + description + amenities + nearby landmarks + meal notes + guest review highlights`) and embeds it with `@cf/baai/bge-small-en-v1.5` (384-dim).
   - At query time, the user's natural-language query is embedded at the edge and matched against Vectorize (top-K cosine similarity).
   - **Automatic Fallback:** If Workers AI daily free Neurons (10,000/day) are ever saturated or offline locally, the search service transparently falls back to synonym-expanded **D1 FTS5 BM25** scoring—zero downtime.
3. **Geolocation Radius & Reciprocal Rank Fusion (RRF):**
   - Filters candidates by bounding-box + exact **Haversine distance** (`radiusKm`, supports `km` and `mi` conversion) and price range.
   - Combines `0.50 × SemanticScore + 0.30 × FTS5/TagScore + 0.20 × GeoProximityAndRatingScore`.
   - Returns **Explainable Match Pills** per stay (e.g., `✦ 1.4 km away`, `✦ Home-cooked curry`, `✦ Matches "misty tea view"`) + **live Price Histogram buckets** computed over the matched geo area so the histogram updates dynamically!

---

## 5. Core Data Model (Cloudflare D1 / SQLite)

```sql
-- 1. Users & 3-Role RBAC
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,           -- PBKDF2-SHA256 / scrypt via Web Crypto
  full_name TEXT NOT NULL,
  phone_whatsapp TEXT,                   -- E.164 format (+947XXXXXXXX)
  role TEXT NOT NULL CHECK (role IN ('guest', 'host', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- 2. Sessions (HttpOnly, Secure, SameSite=Lax)
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,                   -- SHA-256 hashed session token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 3. Homestay Properties
CREATE TABLE properties (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  stay_type TEXT NOT NULL,               -- family_room | garden_cottage | hill_bungalow | beach_cabin | heritage_courtyard
  description TEXT NOT NULL,
  district TEXT NOT NULL,
  town TEXT NOT NULL,
  address_hint TEXT NOT NULL,            -- Neighborhood / landmark distance (exact street revealed on booking)
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  price_lkr INTEGER NOT NULL,            -- Authoritative nightly rate in Sri Lankan Rupees
  breakfast_included INTEGER NOT NULL DEFAULT 0,
  dinner_price_lkr INTEGER,              -- Optional home-cooked dinner cost
  pickup_price_lkr INTEGER,              -- Optional tuk-tuk/airport pickup cost
  rooms_count INTEGER NOT NULL CHECK (rooms_count BETWEEN 1 AND 6),
  max_guests INTEGER NOT NULL CHECK (max_guests BETWEEN 1 AND 12),
  amenities_json TEXT NOT NULL,          -- JSON array of standardized amenity slugs
  whatsapp_number TEXT NOT NULL,
  sltda_license_no TEXT,
  sltda_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'suspended')),
  moderation_note TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,  -- Clearly tags dummy seed stays
  rating_avg REAL NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 4. Property Photos (Strict Max 10 per Property enforced server-side)
CREATE TABLE property_photos (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  thumb_r2_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL,           -- 0 = cover photo
  caption TEXT,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL
);

-- 5. Structured Guest Reviews (5-Axis Homestay Rubric)
CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL REFERENCES users(id),
  overall_rating REAL NOT NULL,
  warmth_score INTEGER NOT NULL CHECK (warmth_score BETWEEN 1 AND 5),
  cleanliness_score INTEGER NOT NULL CHECK (cleanliness_score BETWEEN 1 AND 5),
  value_score INTEGER NOT NULL CHECK (value_score BETWEEN 1 AND 5),
  location_score INTEGER NOT NULL CHECK (location_score BETWEEN 1 AND 5),
  food_score INTEGER NOT NULL CHECK (food_score BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  tags_json TEXT NOT NULL,               -- e.g. ["best_breakfast", "quiet_sleep"]
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'flagged', 'removed')),
  created_at TEXT NOT NULL,
  UNIQUE(property_id, guest_id)
);

-- 6. In-App Stay Inquiries & Saved Favorites
CREATE TABLE inquiries (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES users(id),
  guest_name TEXT NOT NULL,
  guest_contact TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests_count INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'confirmed', 'declined')),
  created_at TEXT NOT NULL
);

CREATE TABLE saved_properties (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, property_id)
);

-- 7. Admin Audit Log
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  detail_json TEXT,
  created_at TEXT NOT NULL
);
```

---

## 6. API Surface & Trust Boundaries

| Group | Endpoints | Auth & Authorization |
| :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public register (`guest` or `host` only; `admin` never self-assignable!). Signed `HttpOnly` cookie sessions. |
| **Discovery & Search** | `GET /api/search`, `GET /api/suggest`, `GET /api/properties/:slug`, `GET /api/properties/:id/reviews` | Public read-only (only returns `status = 'approved'`). Rate-limited at edge. |
| **Guest Actions** | `POST /api/properties/:id/reviews`, `POST /api/properties/:id/inquiries`, `PUT/DELETE /api/saved/:propertyId` | Authenticated (`guest`, `host`, or `admin`). Host cannot review own property. |
| **Host Studio** | `GET /api/host/properties`, `POST /api/host/properties`, `PATCH /api/host/properties/:id`, `POST /api/host/properties/:id/photos`, `DELETE /api/host/properties/:id/photos/:photoId` | Role `host` or `admin`. Ownership check (`property.host_id === user.id`) on every write; strict `≤ 10` photos, `≤ 2 MB` WebP/JPEG/PNG magic-byte validation! |
| **Admin Control Tower** | `GET /api/admin/queue`, `POST /api/admin/properties/:id/moderate`, `PATCH /api/admin/properties/:id/flags`, `GET /api/admin/reviews`, `POST /api/admin/reviews/:id/moderate`, `GET /api/admin/users` | Strict `role === 'admin'` server middleware + immutable `audit_logs` write on every action. |

---

## 7. Security & Privacy Controls (OWASP ASVS-Aligned)

1. **Server-Side Authorization Everywhere:** Every mutating and role-protected route validates session + role + resource ownership on the Worker. No role checks rely on client state.
2. **Safe Image Uploads:** Client compresses to WebP; server verifies actual file magic bytes (`RIFF..WEBP`, `FFD8FF`, `89504E47`), enforces `max 10 photos/property` and `max 2 MB/file`, strips EXIF GPS metadata client-side, and serves images from R2 with `Content-Security-Policy` & `X-Content-Type-Options: nosniff`.
3. **Parameterized SQL Only:** 100% prepared statements (`D1.prepare().bind(...)`) with Zod schema validation at every request boundary.
4. **Host Privacy:** Exact house GPS pin is jittered by ~150m on the public map (`address_hint` shown publicly); exact directions & WhatsApp connect are initiated intentionally by the traveler.
5. **Zero Client Secrets:** All secrets (`SESSION_SECRET`, R2 bindings, D1 bindings) live exclusively in Cloudflare Worker bindings/secrets, never in Vite `VITE_*` env vars.

---

## 8. Key Architecture Decision Records (ADRs)

- **ADR-001: Modular Monolith on Cloudflare Workers (Hono + React/Vite)**
  - *Context:* Need $0 MVP hosting for 100+ listings & 1,000+ photos without Vercel limits or cold-start servers.
  - *Decision:* Single TypeScript repository deploying frontend static assets + Hono API Worker + D1 + R2 + Vectorize together.
  - *Revisit Trigger:* If monthly active users exceed 50k or complex relational reporting requires PostGIS/Postgres, migrate D1 to Neon/Supabase Postgres behind the repository service boundary.
- **ADR-002: MapLibre GL JS + OpenFreeMap Dark Vector Style**
  - *Context:* Google Maps JavaScript API incurs per-load costs and requires billing lock-in.
  - *Decision:* Use open-source MapLibre GL JS with a custom warm-obsidian Ceylon style JSON over OpenFreeMap vector tiles.
  - *Revisit Trigger:* If offline tile caching or specialized Sri Lankan POI layers become critical, host a static Sri Lanka `.pmtiles` extract (~45 MB) directly in Cloudflare R2 for $0!
- **ADR-003: Zero-Commission Direct WhatsApp + In-App Inquiry Flow**
  - *Context:* Sri Lankan homestay hosts avoid 15–25% OTA fees and prefer WhatsApp; tourists want low honest prices.
  - *Decision:* Make 1-tap WhatsApp inquiry + structured in-app inquiry the MVP booking flow instead of integrating Stripe/PayHere escrow on Day 1.
  - *Revisit Trigger:* When hosts request verified deposits to prevent no-shows, add optional PayHere (Sri Lanka) / Stripe deposit holds.
