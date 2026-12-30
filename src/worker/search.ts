import { AMENITIES, LKR_PER_USD, SRI_LANKA_HUBS, STAY_TYPE_LABELS, haversineKm } from '../shared/sriLanka';
import type { PriceBucket, PropertyPhoto, PropertySummary, RoomType, SearchResponse, StayType, SuggestItem } from '../shared/types';
import type { WorkerEnv } from './auth';

interface RawPropertyRow {
  id: string;
  host_id: string;
  host_name: string;
  slug: string;
  title: string;
  stay_type: StayType;
  description: string;
  district: string;
  town: string;
  address_hint: string;
  lat: number;
  lng: number;
  price_lkr: number;
  breakfast_included: number;
  dinner_price_lkr: number | null;
  pickup_price_lkr: number | null;
  rooms_count: number;
  max_guests: number;
  amenities_json: string;
  whatsapp_number: string;
  sltda_license_no: string | null;
  sltda_verified: number;
  status: PropertySummary['status'];
  moderation_note: string | null;
  is_available: number;
  is_featured: number;
  is_sample: number;
  rating_avg: number;
  review_count: number;
  created_at: string;
}

export async function hydrateProperties(
  db: D1Database,
  rows: RawPropertyRow[],
  checkIn?: string,
  checkOut?: string
): Promise<PropertySummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const [photosRes, roomsRes, bookedRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, property_id, url, sort_order, caption FROM property_photos WHERE property_id IN (${placeholders}) ORDER BY sort_order ASC`
      )
      .bind(...ids)
      .all<{ id: string; property_id: string; url: string; sort_order: number; caption: string | null }>(),
    db
      .prepare(
        `SELECT id, property_id, name, bed_config, max_guests, price_lkr, units_total, amenities_json, is_available FROM rooms WHERE property_id IN (${placeholders}) ORDER BY price_lkr ASC`
      )
      .bind(...ids)
      .all<{
        id: string;
        property_id: string;
        name: string;
        bed_config: string;
        max_guests: number;
        price_lkr: number;
        units_total: number;
        amenities_json: string;
        is_available: number;
      }>(),
    checkIn && checkOut
      ? db
          .prepare(
            `SELECT room_id, COUNT(*) as booked_count
             FROM bookings
             WHERE property_id IN (${placeholders})
               AND status IN ('confirmed', 'pending')
               AND check_in < ? AND check_out > ?
             GROUP BY room_id`
          )
          .bind(...ids, checkOut, checkIn)
          .all<{ room_id: string; booked_count: number }>()
      : Promise.resolve({ results: [] as { room_id: string; booked_count: number }[] }),
  ]);

  const photosByProp = new Map<string, PropertyPhoto[]>();
  for (const p of photosRes.results || []) {
    const arr = photosByProp.get(p.property_id) || [];
    arr.push({ id: p.id, propertyId: p.property_id, url: p.url, sortOrder: p.sort_order, caption: p.caption });
    photosByProp.set(p.property_id, arr);
  }

  const bookedByRoom = new Map<string, number>();
  for (const b of bookedRes.results || []) {
    bookedByRoom.set(b.room_id, b.booked_count);
  }

  const roomsByProp = new Map<string, RoomType[]>();
  for (const rm of roomsRes.results || []) {
    const booked = bookedByRoom.get(rm.id) || 0;
    const avail = Math.max(0, rm.units_total - booked);
    const arr = roomsByProp.get(rm.property_id) || [];
    arr.push({
      id: rm.id,
      propertyId: rm.property_id,
      name: rm.name,
      bedConfig: rm.bed_config,
      maxGuests: rm.max_guests,
      priceLkr: rm.price_lkr,
      unitsTotal: rm.units_total,
      unitsAvailable: rm.is_available === 1 ? avail : 0,
      amenities: safeJsonArray(rm.amenities_json),
      isAvailable: rm.is_available === 1 && avail > 0,
    });
    roomsByProp.set(rm.property_id, arr);
  }

  return rows.map((r) => {
    const photos = photosByProp.get(r.id) || [];
    const rooms = roomsByProp.get(r.id) || [];
    const lowestRoom = rooms.length > 0 ? Math.min(...rooms.map((rm) => rm.priceLkr)) : r.price_lkr;
    return {
      id: r.id,
      hostId: r.host_id,
      hostName: r.host_name,
      slug: r.slug,
      title: r.title,
      stayType: r.stay_type,
      description: r.description,
      district: r.district,
      town: r.town,
      addressHint: r.address_hint,
      lat: r.lat,
      lng: r.lng,
      priceLkr: lowestRoom,
      breakfastIncluded: r.breakfast_included === 1,
      dinnerPriceLkr: r.dinner_price_lkr,
      pickupPriceLkr: r.pickup_price_lkr,
      roomsCount: rooms.length || r.rooms_count,
      maxGuests: r.max_guests,
      amenities: safeJsonArray(r.amenities_json),
      whatsappNumber: r.whatsapp_number,
      sltdaLicenseNo: r.sltda_license_no,
      sltdaVerified: r.sltda_verified === 1,
      status: r.status,
      moderationNote: r.moderation_note,
      isAvailable: r.is_available === 1,
      isFeatured: r.is_featured === 1,
      isSample: r.is_sample === 1,
      ratingAvg: Number(r.rating_avg || 0),
      reviewCount: Number(r.review_count || 0),
      coverPhoto: photos[0]?.url || 'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=900&q=80',
      photos,
      rooms,
      createdAt: r.created_at,
    };
  });
}

function safeJsonArray(str: string): string[] {
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function buildPropertySemanticText(p: PropertySummary): string {
  const amenityLabels = p.amenities
    .map((slug) => AMENITIES.find((a) => a.slug === slug)?.label || slug)
    .join(', ');
  const roomNames = p.rooms.map((r) => `${r.name} (${r.bedConfig})`).join(', ');
  return [
    `${p.title} — ${STAY_TYPE_LABELS[p.stayType] || p.stayType} in ${p.town}, ${p.district}, Sri Lanka.`,
    p.addressHint,
    p.description,
    `Amenities: ${amenityLabels}.`,
    `Rooms: ${roomNames}.`,
    p.breakfastIncluded ? 'Free Sri Lankan breakfast included.' : '',
    p.dinnerPriceLkr ? 'Home-cooked Sri Lankan rice and curry dinner available.' : '',
    `Price: LKR ${p.priceLkr} (~$${Math.round(p.priceLkr / LKR_PER_USD)} USD) per night.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export async function indexPropertyVector(env: WorkerEnv, property: PropertySummary): Promise<boolean> {
  if (!env.AI || !env.VECTORIZE) return false;
  try {
    const text = buildPropertySemanticText(property);
    const emb = (await env.AI.run('@cf/baai/bge-small-en-v1.5', { text: [text] })) as {
      data?: number[][];
    };
    const values = emb?.data?.[0];
    if (!values || values.length !== 384) return false;
    await env.VECTORIZE.upsert([
      {
        id: property.id,
        values,
        metadata: { town: property.town, district: property.district, priceLkr: property.priceLkr },
      },
    ]);
    return true;
  } catch {
    return false;
  }
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'at', 'on', 'to', 'of', 'for', 'and', 'or', 'with', 'near',
  'stay', 'stays', 'homestay', 'homestays', 'place', 'room', 'rooms', 'night', 'lanka', 'sri',
  'under', 'below', 'less', 'than', 'around', 'find', 'me', 'good', 'best', 'nice', 'want', 'looking',
]);

export interface SearchQueryInput {
  q?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  minPriceLkr?: number;
  maxPriceLkr?: number;
  guests?: number;
  checkIn?: string;
  checkOut?: string;
  amenities?: string[];
  stayType?: string;
  sltdaOnly?: boolean;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'rating' | 'distance';
}

export async function runHybridSearch(env: WorkerEnv, input: SearchQueryInput): Promise<SearchResponse> {
  const started = Date.now();
  const rawQ = (input.q || '').trim();
  const qLower = rawQ.toLowerCase();

  // 1. Parse natural-language intent
  const chips: string[] = [];
  let detectedHub: typeof SRI_LANKA_HUBS[number] | null = null;
  for (const hub of SRI_LANKA_HUBS) {
    if (hub.aliases.some((alias) => qLower.includes(alias))) {
      detectedHub = hub;
      break;
    }
  }

  let detectedMaxLkr: number | null = null;
  const usdMatch = qLower.match(/(?:under|below|max|<)\s*\$?\s*(\d{1,3})\b(?:\s*usd|\s*dollars?)?/);
  const lkrMatch = qLower.match(/(?:under|below|max|<)\s*(?:lkr|rs\.?)?\s*(\d{4,6})\b/);
  if (lkrMatch) {
    detectedMaxLkr = parseInt(lkrMatch[1], 10);
    chips.push(`Budget ≤ LKR ${detectedMaxLkr.toLocaleString()}`);
  } else if (usdMatch) {
    const usd = parseInt(usdMatch[1], 10);
    if (usd >= 5 && usd <= 250) {
      detectedMaxLkr = usd * LKR_PER_USD;
      chips.push(`Budget ≤ $${usd}`);
    }
  } else if (/\b(cheap|budget|affordable|low\s*cost|backpacker)\b/.test(qLower)) {
    detectedMaxLkr = 6800;
    chips.push('Budget-friendly');
  }

  const detectedAmenities: string[] = [];
  for (const am of AMENITIES) {
    if (am.keywords.some((kw) => qLower.includes(kw))) {
      detectedAmenities.push(am.slug);
      chips.push(am.label);
    }
  }

  if (detectedHub) {
    chips.unshift(`Near ${detectedHub.name}`);
  }

  // 2. Semantic Vector Retrieval via Workers AI + Vectorize (with graceful fallback)
  const vectorScores = new Map<string, number>();
  let usedVectorAi = false;
  if (rawQ.length >= 3 && env.AI && env.VECTORIZE) {
    try {
      const emb = (await env.AI.run('@cf/baai/bge-small-en-v1.5', { text: [rawQ] })) as {
        data?: number[][];
      };
      const vec = emb?.data?.[0];
      if (vec && vec.length === 384) {
        const matches = await env.VECTORIZE.query(vec, { topK: 20 });
        for (const m of matches.matches || []) {
          vectorScores.set(m.id, m.score);
        }
        usedVectorAi = (matches.matches?.length || 0) > 0;
      }
    } catch {
      usedVectorAi = false;
    }
  }

  // 3. Fetch approved stays + rooms + photos + availability for dates
  const rowsRes = await env.DB.prepare(
    `SELECT p.*, u.full_name AS host_name
     FROM properties p
     JOIN users u ON u.id = p.host_id
     WHERE p.status = 'approved' AND p.is_available = 1`
  ).all<RawPropertyRow>();

  const allProperties = await hydrateProperties(env.DB, rowsRes.results || [], input.checkIn, input.checkOut);

  // Anchor coordinates: explicit GPS > detected hub > none
  const hasExplicitGeo = typeof input.lat === 'number' && typeof input.lng === 'number' && Number.isFinite(input.lat) && Number.isFinite(input.lng);
  const anchorLat = hasExplicitGeo ? input.lat! : detectedHub?.lat ?? null;
  const anchorLng = hasExplicitGeo ? input.lng! : detectedHub?.lng ?? null;
  const activeRadius = hasExplicitGeo
    ? input.radiusKm ?? 50
    : detectedHub
    ? 60
    : null;

  const queryTokens = qLower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !/^\d+$/.test(w));

  // Score every property
  const scoredBase = allProperties.map((p) => {
    const distanceKm =
      anchorLat !== null && anchorLng !== null ? haversineKm(anchorLat, anchorLng, p.lat, p.lng) : null;

    const hay = [
      p.title,
      p.town,
      p.district,
      p.addressHint,
      p.description,
      STAY_TYPE_LABELS[p.stayType] || '',
      p.amenities.join(' '),
      p.amenities.map((s) => AMENITIES.find((a) => a.slug === s)?.label || '').join(' '),
      p.rooms.map((r) => `${r.name} ${r.bedConfig}`).join(' '),
    ]
      .join(' ')
      .toLowerCase();

    let lexicalScore = 0;
    const matchReasons: string[] = [];

    for (const tok of queryTokens) {
      if (p.town.toLowerCase().includes(tok) || p.district.toLowerCase().includes(tok)) {
        lexicalScore += 3.5;
      } else if (p.title.toLowerCase().includes(tok)) {
        lexicalScore += 3;
      } else if (hay.includes(tok)) {
        lexicalScore += 1.6;
      }
    }

    for (const slug of detectedAmenities) {
      if (p.amenities.includes(slug)) {
        lexicalScore += 2.5;
        const lbl = AMENITIES.find((a) => a.slug === slug)?.label;
        if (lbl && matchReasons.length < 3) matchReasons.push(lbl);
      }
    }

    const vecScore = vectorScores.get(p.id) || 0;
    if (vecScore >= 0.62 && rawQ && matchReasons.length < 3) {
      matchReasons.unshift('Semantic match');
    }
    if (distanceKm !== null && distanceKm <= 12 && matchReasons.length < 3) {
      matchReasons.unshift(`${distanceKm.toFixed(1)} km away`);
    }
    if (p.sltdaVerified && matchReasons.length < 3) {
      matchReasons.push('SLTDA Licensed');
    }
    if (matchReasons.length === 0) {
      matchReasons.push(p.breakfastIncluded ? 'Breakfast included' : STAY_TYPE_LABELS[p.stayType]);
    }

    const geoBonus = distanceKm !== null ? Math.max(0, 12 - distanceKm * 0.15) : 0;
    const totalScore =
      vecScore * 42 +
      lexicalScore * 4.5 +
      geoBonus +
      p.ratingAvg * 1.8 +
      (p.isFeatured ? 1.5 : 0);

    return {
      ...p,
      distanceKm,
      matchReasons: [...new Set(matchReasons)].slice(0, 3),
      semanticScore: Number(totalScore.toFixed(2)),
      _lexical: lexicalScore,
      _vec: vecScore,
    };
  });

  // Pre-price filter (geo, guests, dates, amenities, stayType, sltda, text) -> used to compute accurate Price Histogram!
  const prePriceFiltered = scoredBase.filter((p) => {
    if (activeRadius !== null && p.distanceKm !== null && p.distanceKm > activeRadius) {
      return false;
    }
    if (input.guests && input.guests > 1) {
      const canFit = p.rooms.some((r) => r.isAvailable && r.maxGuests >= input.guests!) || p.maxGuests >= input.guests;
      if (!canFit) return false;
    }
    if (input.checkIn && input.checkOut) {
      const anyRoomFree = p.rooms.length === 0 ? p.isAvailable : p.rooms.some((r) => r.isAvailable);
      if (!anyRoomFree) return false;
    }
    if (input.stayType && input.stayType !== 'all' && p.stayType !== input.stayType) {
      return false;
    }
    if (input.sltdaOnly && !p.sltdaVerified) {
      return false;
    }
    if (input.amenities && input.amenities.length > 0) {
      for (const reqAmenity of input.amenities) {
        if (!p.amenities.includes(reqAmenity)) return false;
      }
    }
    // If user typed semantic text (and not only a hub/budget), filter out unrelated stays when lexical/vector is too weak
    if (queryTokens.length > 0 && !detectedHub) {
      const strongEnough = p._lexical > 0 || (usedVectorAi && p._vec >= 0.56);
      if (!strongEnough) return false;
    }
    return true;
  });

  // Compute 8-bucket price histogram across prePriceFiltered (or allProperties if empty)
  const histSource = prePriceFiltered.length > 0 ? prePriceFiltered : allProperties;
  const bucketEdges = [3000, 5000, 6500, 8000, 10000, 12500, 16000, 22000, 35000];
  const histogram: PriceBucket[] = [];
  for (let i = 0; i < bucketEdges.length - 1; i++) {
    const minLkr = bucketEdges[i];
    const maxLkr = bucketEdges[i + 1];
    const count = histSource.filter(
      (p) => p.priceLkr >= minLkr && (i === bucketEdges.length - 2 ? p.priceLkr <= maxLkr : p.priceLkr < maxLkr)
    ).length;
    histogram.push({ minLkr, maxLkr, count });
  }

  // Apply price bounds
  const effectiveMaxLkr =
    typeof input.maxPriceLkr === 'number' && detectedMaxLkr !== null
      ? Math.min(input.maxPriceLkr, detectedMaxLkr)
      : input.maxPriceLkr ?? detectedMaxLkr;

  const finalItems = prePriceFiltered
    .filter((p) => {
      if (typeof input.minPriceLkr === 'number' && p.priceLkr < input.minPriceLkr) return false;
      if (typeof effectiveMaxLkr === 'number' && p.priceLkr > effectiveMaxLkr) return false;
      return true;
    })
    .sort((a, b) => {
      switch (input.sort) {
        case 'price_asc':
          return a.priceLkr - b.priceLkr;
        case 'price_desc':
          return b.priceLkr - a.priceLkr;
        case 'rating':
          return b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;
        case 'distance':
          return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
        default:
          return (b.semanticScore ?? 0) - (a.semanticScore ?? 0);
      }
    })
    .map(({ _lexical, _vec, ...clean }) => clean);

  return {
    items: finalItems,
    total: finalItems.length,
    parsedIntent: {
      chips: chips.slice(0, 5),
      detectedHub: detectedHub?.name || null,
      detectedMaxLkr,
      detectedAmenities,
      usedVectorAi,
    },
    histogram,
    latencyMs: Math.max(1, Date.now() - started),
  };
}

export async function runSuggestions(db: D1Database, rawQ: string): Promise<SuggestItem[]> {
  const q = rawQ.trim().toLowerCase();
  const out: SuggestItem[] = [];

  // Matching hubs
  for (const h of SRI_LANKA_HUBS) {
    if (!q || h.name.toLowerCase().includes(q) || h.aliases.some((a) => a.includes(q))) {
      out.push({
        kind: 'hub',
        label: h.name,
        sublabel: `${h.district} · ${h.vibe}`,
        query: h.name,
        lat: h.lat,
        lng: h.lng,
      });
    }
    if (out.length >= 4) break;
  }

  // Curated semantic vibe suggestions
  const vibes: SuggestItem[] = [
    { kind: 'vibe', label: 'Misty tea hills with home-cooked rice & curry', sublabel: 'Semantic vibe · Under $25', query: 'misty tea view with rice and curry under $25' },
    { kind: 'vibe', label: 'Walkable surf homestay with fast Wi-Fi', sublabel: 'Remote work & surf · South Coast', query: 'surf beach fast wifi' },
    { kind: 'vibe', label: 'Authentic heritage courtyard & family meals', sublabel: 'Galle Fort & Jaffna', query: 'heritage courtyard quiet' },
    { kind: 'vibe', label: 'Affordable BIA Airport transit stay with pickup', sublabel: 'Negombo · 15 min to airport', query: 'airport transit pickup cheap' },
  ];
  for (const v of vibes) {
    if (!q || v.label.toLowerCase().includes(q) || v.query.includes(q)) {
      out.push(v);
    }
  }

  // Matching live properties
  if (q.length >= 2) {
    const props = await db
      .prepare(
        `SELECT slug, title, town, district, price_lkr FROM properties
         WHERE status = 'approved' AND (LOWER(title) LIKE ? OR LOWER(town) LIKE ? OR LOWER(description) LIKE ?)
         LIMIT 4`
      )
      .bind(`%${q}%`, `%${q}%`, `%${q}%`)
      .all<{ slug: string; title: string; town: string; district: string; price_lkr: number }>();

    for (const p of props.results || []) {
      out.push({
        kind: 'property',
        label: p.title,
        sublabel: `${p.town}, ${p.district} · LKR ${p.price_lkr.toLocaleString()}/nt`,
        query: p.title,
        slug: p.slug,
      });
    }
  }

  return out.slice(0, 8);
}
