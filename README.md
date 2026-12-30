# Midula — Sri Lankan Homestay Discovery & Direct Hosting

> **Midula** (*මැද මිදුල* — the open-sky courtyard at the heart of a Sri Lankan home) is a mobile-first, screen-by-screen homestay marketplace built exclusively for Sri Lanka. It connects travelers with authentic local family homes at honest, zero-commission prices—powered by hybrid semantic + geolocation search and a 60-second mobile listing experience for hosts.

## Repository Status

**Phase:** Design & Architecture Complete (awaiting brand/design sign-off before Vertical Slice MVP build).

## Design & Engineering Documentation

All product, visual, and architectural decisions follow the Software Design & Engineering Constitution:

- **[Product Brief & Research Synthesis](docs/PRODUCT_BRIEF.md)** — Market research (SLTDA framework, WhatsApp-first Sri Lankan host reality), Airbnb / Booking.com / Agoda UX teardown, target tasks, non-goals, domain availability audit, and 16-stay seed dataset plan.
- **[Visual Design System & Screen Flows](docs/DESIGN.md)** — Brand identity (`Midula` + runner-ups `Koodu` & `Pila`), artistic SVG logo system, **Ceylon Dusk** dark theme tokens (zero blue, zero stark white), typography (`Fraunces` + `Plus Jakarta Sans` + `Noto Sans Sinhala/Tamil`), screen-by-screen viewport-aware navigation, 60-second host listing wizard, and WCAG 2.2 AA accessibility contract.
- **[System Architecture & Free Hosting Blueprint](docs/ARCHITECTURE.md)** — C4 diagrams, zero-cost Cloudflare Edge stack (`Workers + D1 + R2 + Vectorize + Workers AI`) capacity math for 100–500+ properties & 1,000–5,000+ images, hybrid 3-layer semantic + geo search engine, data model, RBAC auth (`guest`, `host`, `admin`), security threat model, and ADRs.

## Brand & Domain Shortlist (Verified 30 Dec 2026)

| Rank | Brand Name | Sri Lankan Meaning | `.lk` DNS Status | Global `.com` / `.app` RDAP Status |
| :--- | :--- | :--- | :--- | :--- |
| **1 (Recommended)** | **Midula** | Inner courtyard (*meda midula*) of a traditional Sri Lankan home | `midula.lk` — `NXDOMAIN` (unassigned; verify on `domains.lk`, LKR 5,000/yr) | `midula.app` — **Available** · `midulastay.com` — **Available** |
| **2** | **Koodu** | Nest — shared word in Sinhala (*kūduwa*) & Tamil (*kūdu*) | `koodu.lk` — `NXDOMAIN` | `koodustay.com` — **Available** · `koodulk.com` — **Available** |
| **3** | **Pila** | Traditional Sri Lankan front verandah where guests are welcomed | `pila.lk` — `NXDOMAIN` | `pilastay.com` — **Available** |

## Planned Next Milestone (MVP Vertical Slice)

1. Confirm brand name (`Midula`, `Koodu`, or `Pila`) and design tokens.
2. Scaffold full-stack Cloudflare Workers + React/Vite + MapLibre + D1 + R2 + Vectorize workspace.
3. Ship end-to-end vertical slice with 16 realistic Sri Lankan homestays, live GPS radius & semantic search, 3-role auth, 10-photo host wizard, reviews, and Admin Control Tower.
