# Midula — Sri Lankan Homestay Discovery & Direct Hosting

> **Midula** (*මැද මිදුල* — the open-sky courtyard at the heart of a Sri Lankan home) is a mobile-first, screen-by-screen homestay marketplace built exclusively for Sri Lanka. It connects travelers with authentic local family homes at honest, zero-commission prices—powered by hybrid semantic + geolocation search, an interactive dark Sri Lanka map, instant room booking, and a 60-second mobile listing experience for hosts.

## Live App

- **Production URL (Mobile & Desktop):** [https://midula.amilawjsr.workers.dev](https://midula.amilawjsr.workers.dev)
- **GitHub Repository:** [https://github.com/amilawjsr/midula](https://github.com/amilawjsr/midula)

## Demo Accounts (1-Tap Sign-In in App)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Traveler (Guest)** | `guest@midula.lk` | `guest1234` | Save homestays, book rooms with date-conflict checks, manage My Trips, write 5-axis reviews, WhatsApp hosts |
| **Homestay Host** | `host@midula.lk` | `host1234` | 60-second 4-step Quick-List Wizard (up to 10 client-side WebP photos, map pin-drop, 1–4 selectable room types), manage incoming bookings |
| **Admin** | `admin@midula.lk` | `admin1234` | Admin Control Tower: approve/reject pending stays, verify SLTDA licenses, moderate reviews, trigger Cloudflare Vectorize AI re-index |

## Key Features Shipped

- **Ceylon Dusk Warm Dark UI:** Strictly ebony/teak/basalt/terracotta/brass/emerald (`#110E0C`, `#1B1613`, `#E06B3E`, `#E6A94C`, `#4EA674`) with `Fraunces` artistic display serif + `Plus Jakarta Sans` + `Noto Sans Sinhala/Tamil`. Zero blue backgrounds, zero stark white surfaces.
- **Interactive Dark Sri Lanka Map (MapLibre GL JS + OpenFreeMap Vector):** Glowing terracotta price pins, live GPS **Locate Me** radar with dynamic `km` / `mi` radius rings, and thumb-zone swipeable stay deck on mobile.
- **Hybrid AI Semantic + Geo Search:** Cloudflare Workers AI (`@cf/baai/bge-small-en-v1.5`) + Vectorize v2 (`midula-stays`) + natural-language intent parser (extracts budget, town/hub, and amenities automatically) + instant autocomplete suggestions + 8-bucket interactive price histogram.
- **Booking.com / Agoda-Grade Uncluttered Booking Flow:** Check-in/check-out date picker, guest count, selectable room types with real overlapping-date unit availability checks, optional home-cooked dinner & tuk-tuk pickup add-ons, LKR/USD currency toggle, transparent 0% OTA fee breakdown, `MDL-XXXXXX` confirmation codes, and 1-tap pre-filled WhatsApp host messaging.
- **60-Second Mobile Host Studio:** Upload up to 10 photos (client-side WebP compression to ~100–200 KB), interactive Sri Lanka GPS pin-drop map, multi-room builder, and live incoming booking controls.
- **Admin Control Tower:** Pending listing queue (seeded with a pending Hiriketiya stay ready to review), SLTDA verification toggle, review moderation, and 1-tap Vectorize AI sync.

## Architecture (Cloudflare Edge — \$0 MVP Tier)

| Layer | Cloudflare Service | Binding / Config |
| :--- | :--- | :--- |
| **Frontend SPA** | Workers Static Assets (`React 19`, `Vite 6`, `Tailwind CSS 4`, `MapLibre GL JS`) | `ASSETS` (`dist/client`) |
| **Edge API** | Cloudflare Workers (`Hono`, Web Crypto PBKDF2 + `HttpOnly` signed cookies) | `src/worker/index.ts` |
| **Relational DB** | Cloudflare D1 (APAC) — 10 tables + indexes | `DB` (`midula-db`) |
| **Semantic Search** | Cloudflare Workers AI (`bge-small-en-v1.5`) + Vectorize v2 (384-d cosine) | `AI`, `VECTORIZE` (`midula-stays`) |
| **Photo Storage** | Dual adapter: uses R2 (`PHOTOS`) when bound, gracefully falls back to D1 `photo_blobs` with immutable `Cache-Control` (holds ~35,000+ WebP photos within 5 GB free D1) | `PHOTOS` (optional R2) / `DB` |

> **Scaling to Cloudflare R2:** Whenever you want dedicated object storage beyond D1's free 5 GB, enable R2 in the Cloudflare Dashboard, create bucket `midula-photos`, and uncomment the `r2_buckets` binding in `wrangler.jsonc`. `src/worker/index.ts` automatically routes uploads and `/api/media/:id` reads to R2 with zero code changes.

## Local Development

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

## Design & Engineering Documentation

- **[Product Brief & Research Synthesis](docs/PRODUCT_BRIEF.md)**
- **[Visual Design System & Screen Flows](docs/DESIGN.md)**
- **[System Architecture & Free Hosting Blueprint](docs/ARCHITECTURE.md)**
