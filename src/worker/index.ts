import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import {
  clearSession,
  createSession,
  getCurrentUser,
  hashPassword,
  isAdminEmail,
  mapUserRow,
  PRIMARY_ADMIN_EMAIL,
  randomToken,
  verifyPassword,
  type WorkerEnv,
} from './auth';
import { hydrateProperties, indexPropertyVector, runHybridSearch, runSuggestions } from './search';
import { ensureSeeded } from './seed';
import { diffNights } from '../shared/sriLanka';
import type { BookingItem, ReviewItem, StayType } from '../shared/types';

const app = new Hono<{ Bindings: WorkerEnv }>();

app.onError((err, c) => {
  console.error('Midula Worker Error:', err);
  return c.json({ error: err.message || 'Internal server error' }, 500);
});

const VALID_STAY_TYPES = new Set<StayType>([
  'family_room',
  'garden_cottage',
  'hill_bungalow',
  'beach_cabin',
  'heritage_courtyard',
]);

const isEmail = (v: unknown): v is string => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) && v.length <= 120;
const isDateStr = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const str = (v: unknown, min: number, max: number): string | null =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max ? v.trim() : null;
const intIn = (v: unknown, min: number, max: number): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

app.use('/api/*', async (c, next) => {
  if (c.req.path !== '/api/health') {
    await ensureSeeded(c.env, false);
  }
  await next();
});

app.get('/api/health', async (c) => {
  const row = await c.env.DB.prepare('SELECT COUNT(*) as stays FROM properties').first<{ stays: number }>();
  return c.json({ ok: true, service: 'midula', stays: row?.stays ?? 0, timestamp: new Date().toISOString() });
});

// ================= AUTH & GOOGLE OAUTH =================
function getOrigin(c: { env: WorkerEnv; req: { url: string } }): string {
  return (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(/\/$/, '');
}

app.get('/api/auth/config', (c) => {
  const origin = getOrigin(c);
  return c.json({
    googleEnabled: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    redirectUri: `${origin}/api/auth/google/callback`,
  });
});

app.get('/api/auth/google', (c) => {
  if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.redirect('/?auth_error=google_not_configured');
  }
  const state = randomToken(24);
  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, 'midula_oauth_state', state, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 600,
  });
  const redirectUri = `${getOrigin(c)}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (c) => {
  if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.redirect('/?auth_error=google_not_configured');
  }
  const code = c.req.query('code');
  const state = c.req.query('state');
  const expectedState = getCookie(c, 'midula_oauth_state');
  deleteCookie(c, 'midula_oauth_state', { path: '/' });

  if (!code || !state || !expectedState || state !== expectedState) {
    return c.redirect('/?auth_error=google_state_mismatch');
  }

  const redirectUri = `${getOrigin(c)}/api/auth/google/callback`;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!tokenRes.ok) {
    return c.redirect('/?auth_error=google_token_failed');
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return c.redirect('/?auth_error=google_token_failed');
  }

  const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!infoRes.ok) {
    return c.redirect('/?auth_error=google_profile_failed');
  }
  const profile = (await infoRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  if (!profile.email || !profile.sub || profile.email_verified === false) {
    return c.redirect('/?auth_error=google_unverified_email');
  }

  const email = profile.email.trim().toLowerCase();
  const fullName = (profile.name || email.split('@')[0]).slice(0, 80);
  const avatarUrl = profile.picture || null;
  const shouldBeAdmin = await isAdminEmail(c.env.DB, email);
  const now = new Date().toISOString();

  const existing = await c.env.DB.prepare('SELECT id, role, is_active FROM users WHERE lower(email) = ?')
    .bind(email)
    .first<{ id: string; role: string; is_active: number }>();

  let userId: string;
  if (existing) {
    if (existing.is_active !== 1) {
      return c.redirect('/?auth_error=account_disabled');
    }
    userId = existing.id;
    const nextRole = shouldBeAdmin ? 'admin' : existing.role === 'admin' ? 'host' : existing.role;
    await c.env.DB.prepare(
      `UPDATE users SET full_name = ?, avatar_url = COALESCE(?, avatar_url), auth_provider = 'google',
       google_sub = ?, role = ?, last_login_at = ? WHERE id = ?`
    )
      .bind(fullName, avatarUrl, profile.sub, nextRole, now, userId)
      .run();
  } else {
    userId = `usr-${crypto.randomUUID()}`;
    const randomPwHash = await hashPassword(randomToken(24));
    const role = shouldBeAdmin ? 'admin' : 'guest';
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, is_active, avatar_url, auth_provider, google_sub, preferred_currency, preferred_unit, last_login_at, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, 'google', ?, 'USD', 'km', ?, ?)`
    )
      .bind(userId, email, randomPwHash, fullName, role, avatarUrl, profile.sub, now, now)
      .run();
  }

  await createSession(c, userId);
  return c.redirect('/');
});

app.post('/api/auth/register', async (c) => {
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return c.json({ error: 'Invalid request body.' }, 400);
  const email = isEmail(b.email) ? b.email.trim().toLowerCase() : null;
  const password = str(b.password, 6, 100);
  const fullName = str(b.fullName, 2, 80);
  const requestedRole = b.role === 'host' ? 'host' : 'guest';
  const phoneWhatsapp = typeof b.phoneWhatsapp === 'string' && b.phoneWhatsapp.trim() ? b.phoneWhatsapp.trim().slice(0, 25) : null;
  if (!email || !password || !fullName) {
    return c.json({ error: 'Please provide valid name, email, and password (6+ chars).' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
  if (existing) return c.json({ error: 'An account with this email already exists.' }, 409);

  if (await isAdminEmail(c.env.DB, email)) {
    return c.json({ error: 'Admin accounts must sign in with Google.' }, 403);
  }
  const role = requestedRole;
  const id = `usr-${crypto.randomUUID()}`;
  const pwHash = await hashPassword(password);
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, phone_whatsapp, role, is_active, auth_provider, preferred_currency, preferred_unit, last_login_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'email', 'USD', 'km', ?, ?)`
  )
    .bind(id, email, pwHash, fullName, phoneWhatsapp, role, now, now)
    .run();

  await createSession(c, id);
  const userRow = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<any>();
  return c.json({ user: mapUserRow(userRow) }, 201);
});

app.post('/api/auth/login', async (c) => {
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !isEmail(b.email) || typeof b.password !== 'string' || !b.password) {
    return c.json({ error: 'Enter a valid email and password.' }, 400);
  }
  const email = b.email.trim().toLowerCase();
  if (await isAdminEmail(c.env.DB, email)) {
    return c.json({ error: 'Admin accounts must sign in with Google.' }, 403);
  }
  const row = await c.env.DB.prepare('SELECT * FROM users WHERE lower(email) = ?').bind(email).first<any>();

  if (!row || row.is_active !== 1 || !(await verifyPassword(b.password, row.password_hash))) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }
  const syncedRole = row.role === 'admin' ? 'host' : row.role;
  const now = new Date().toISOString();
  await c.env.DB.prepare('UPDATE users SET role = ?, last_login_at = ? WHERE id = ?')
    .bind(syncedRole, now, row.id)
    .run();
  await createSession(c, row.id);
  return c.json({ user: mapUserRow({ ...row, role: syncedRole, last_login_at: now }) });
});

app.post('/api/auth/logout', async (c) => {
  await clearSession(c);
  return c.json({ ok: true });
});

app.get('/api/auth/me', async (c) => {
  const user = await getCurrentUser(c);
  return c.json({ user });
});

app.patch('/api/user/preferences', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Please sign in first.' }, 401);
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return c.json({ error: 'Invalid request.' }, 400);

  const preferredCurrency = b.preferredCurrency === 'LKR' || b.preferredCurrency === 'USD' ? b.preferredCurrency : user.preferredCurrency;
  const preferredUnit = b.preferredUnit === 'mi' || b.preferredUnit === 'km' ? b.preferredUnit : user.preferredUnit;
  const fullName = str(b.fullName, 2, 80) || user.fullName;
  const phoneWhatsapp =
    b.phoneWhatsapp === null
      ? null
      : typeof b.phoneWhatsapp === 'string'
        ? b.phoneWhatsapp.trim().slice(0, 25) || null
        : user.phoneWhatsapp;

  let lastAnchorJson: string | null | undefined = undefined;
  if (b.lastAnchor === null) {
    lastAnchorJson = null;
  } else if (b.lastAnchor && typeof b.lastAnchor === 'object') {
    const a = b.lastAnchor as Record<string, unknown>;
    if (typeof a.lat === 'number' && typeof a.lng === 'number' && typeof a.label === 'string') {
      lastAnchorJson = JSON.stringify({ lat: a.lat, lng: a.lng, label: a.label.slice(0, 80) });
    }
  }

  if (lastAnchorJson !== undefined) {
    await c.env.DB.prepare(
      `UPDATE users SET preferred_currency = ?, preferred_unit = ?, full_name = ?, phone_whatsapp = ?, last_anchor_json = ? WHERE id = ?`
    )
      .bind(preferredCurrency, preferredUnit, fullName, phoneWhatsapp, lastAnchorJson, user.id)
      .run();
  } else {
    await c.env.DB.prepare(
      `UPDATE users SET preferred_currency = ?, preferred_unit = ?, full_name = ?, phone_whatsapp = ? WHERE id = ?`
    )
      .bind(preferredCurrency, preferredUnit, fullName, phoneWhatsapp, user.id)
      .run();
  }

  const updated = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<any>();
  return c.json({ user: mapUserRow(updated) });
});

// ================= DISCOVERY & SEARCH =================
app.get('/api/search', async (c) => {
  const num = (k: string) => {
    const v = c.req.query(k);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const amenitiesRaw = c.req.query('amenities') || '';
  const result = await runHybridSearch(c.env, {
    q: c.req.query('q') || undefined,
    lat: num('lat'),
    lng: num('lng'),
    radiusKm: num('radiusKm'),
    minPriceLkr: num('minPriceLkr'),
    maxPriceLkr: num('maxPriceLkr'),
    guests: num('guests'),
    checkIn: c.req.query('checkIn') || undefined,
    checkOut: c.req.query('checkOut') || undefined,
    stayType: c.req.query('stayType') || undefined,
    sltdaOnly: c.req.query('sltdaOnly') === '1',
    amenities: amenitiesRaw ? amenitiesRaw.split(',').filter(Boolean) : [],
    sort: (c.req.query('sort') as any) || 'relevance',
  });
  return c.json(result);
});

app.get('/api/suggest', async (c) => {
  const suggestions = await runSuggestions(c.env.DB, c.req.query('q') || '');
  return c.json({ suggestions });
});

app.get('/api/properties/:slug', async (c) => {
  const slug = c.req.param('slug');
  const row = await c.env.DB.prepare(
    `SELECT p.*, u.full_name AS host_name FROM properties p JOIN users u ON u.id = p.host_id WHERE (p.slug = ? OR p.id = ?)`
  )
    .bind(slug, slug)
    .first<any>();
  if (!row) return c.json({ error: 'Homestay not found.' }, 404);
  const currentUser = await getCurrentUser(c);
  if (row.status !== 'approved' && currentUser?.role !== 'admin' && currentUser?.id !== row.host_id) {
    return c.json({ error: 'Homestay not found.' }, 404);
  }
  const [property] = await hydrateProperties(c.env.DB, [row], c.req.query('checkIn') || undefined, c.req.query('checkOut') || undefined);
  const reviewsRes = await c.env.DB.prepare(
    `SELECT * FROM reviews WHERE property_id = ? AND status = 'published' ORDER BY created_at DESC LIMIT 30`
  )
    .bind(property.id)
    .all<any>();
  const reviews: ReviewItem[] = (reviewsRes.results || []).map((r) => ({
    id: r.id,
    propertyId: r.property_id,
    guestId: r.guest_id,
    guestName: r.guest_name,
    overallRating: Number(r.overall_rating),
    warmthScore: r.warmth_score,
    cleanlinessScore: r.cleanliness_score,
    valueScore: r.value_score,
    locationScore: r.location_score,
    foodScore: r.food_score,
    comment: r.comment,
    tags: JSON.parse(r.tags_json || '[]'),
    status: r.status,
    createdAt: r.created_at,
  }));
  return c.json({ property, reviews });
});

// ================= REVIEWS =================
app.post('/api/properties/:id/reviews', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Please sign in to post a review.' }, 401);
  const propertyId = c.req.param('id');
  const prop = await c.env.DB.prepare('SELECT id, host_id FROM properties WHERE id = ? AND status = ?')
    .bind(propertyId, 'approved')
    .first<{ id: string; host_id: string }>();
  if (!prop) return c.json({ error: 'Property not found.' }, 404);
  if (prop.host_id === user.id && user.role !== 'admin') return c.json({ error: 'Hosts cannot review their own homestay.' }, 403);

  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const w = intIn(b?.warmthScore, 1, 5);
  const cl = intIn(b?.cleanlinessScore, 1, 5);
  const v = intIn(b?.valueScore, 1, 5);
  const l = intIn(b?.locationScore, 1, 5);
  const f = intIn(b?.foodScore, 1, 5);
  const comment = str(b?.comment, 8, 1000);
  if (!w || !cl || !v || !l || !f || !comment) {
    return c.json({ error: 'Complete all 5 scores and write at least 8 characters.' }, 400);
  }
  const tags = Array.isArray(b?.tags) ? b.tags.filter((t): t is string => typeof t === 'string').slice(0, 4) : [];
  const overall = Number(((w + cl + v + l + f) / 5).toFixed(2));
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO reviews (
      id, property_id, guest_id, guest_name, overall_rating,
      warmth_score, cleanliness_score, value_score, location_score, food_score,
      comment, tags_json, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)
    ON CONFLICT(property_id, guest_id) DO UPDATE SET
      overall_rating = excluded.overall_rating, warmth_score = excluded.warmth_score,
      cleanliness_score = excluded.cleanliness_score, value_score = excluded.value_score,
      location_score = excluded.location_score, food_score = excluded.food_score,
      comment = excluded.comment, tags_json = excluded.tags_json, status = 'published', created_at = excluded.created_at`
  )
    .bind(`rev-${crypto.randomUUID()}`, propertyId, user.id, user.fullName, overall, w, cl, v, l, f, comment, JSON.stringify(tags), now)
    .run();

  await recalculatePropertyRating(c.env.DB, propertyId);
  return c.json({ ok: true, overallRating: overall }, 201);
});

async function recalculatePropertyRating(db: D1Database, propertyId: string): Promise<void> {
  const agg = await db
    .prepare(`SELECT AVG(overall_rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE property_id = ? AND status = 'published'`)
    .bind(propertyId)
    .first<{ avg_r: number | null; cnt: number }>();
  await db
    .prepare('UPDATE properties SET rating_avg = ?, review_count = ? WHERE id = ?')
    .bind(Number((agg?.avg_r ?? 0).toFixed(2)), agg?.cnt ?? 0, propertyId)
    .run();
}

// ================= BOOKINGS =================
app.post('/api/bookings', async (c) => {
  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const propertyId = str(b?.propertyId, 1, 80);
  const roomId = str(b?.roomId, 1, 80);
  const guestName = str(b?.guestName, 2, 80);
  const guestPhone = str(b?.guestPhone, 6, 30);
  const checkIn = isDateStr(b?.checkIn) ? b.checkIn : null;
  const checkOut = isDateStr(b?.checkOut) ? b.checkOut : null;
  const guestsCount = intIn(b?.guestsCount, 1, 12);
  if (!propertyId || !roomId || !guestName || !guestPhone || !checkIn || !checkOut || !guestsCount) {
    return c.json({ error: 'Please complete your stay dates, room, name, and phone.' }, 400);
  }
  if (checkOut <= checkIn) return c.json({ error: 'Check-out date must be after check-in date.' }, 400);

  const room = await c.env.DB.prepare(
    `SELECT r.*, p.title AS prop_title, p.town AS prop_town, p.whatsapp_number, p.dinner_price_lkr, p.pickup_price_lkr, p.status AS prop_status
     FROM rooms r JOIN properties p ON p.id = r.property_id WHERE r.id = ? AND r.property_id = ?`
  )
    .bind(roomId, propertyId)
    .first<any>();
  if (!room || room.prop_status !== 'approved' || room.is_available !== 1) {
    return c.json({ error: 'Selected room is no longer available.' }, 404);
  }
  if (guestsCount > room.max_guests) return c.json({ error: `This room accommodates up to ${room.max_guests} guests.` }, 400);

  const overlap = await c.env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM bookings WHERE room_id = ? AND status IN ('confirmed', 'pending') AND check_in < ? AND check_out > ?`
  )
    .bind(roomId, checkOut, checkIn)
    .first<{ cnt: number }>();
  if ((overlap?.cnt || 0) >= room.units_total) {
    return c.json({ error: 'This room is already booked for those dates. Please pick another room or dates.' }, 409);
  }

  const user = await getCurrentUser(c);
  const nights = diffNights(checkIn, checkOut);
  const includeDinner = Boolean(b?.includeDinner);
  const includePickup = Boolean(b?.includePickup);
  const dinnerTotal = includeDinner && room.dinner_price_lkr ? room.dinner_price_lkr * nights * guestsCount : 0;
  const pickupTotal = includePickup && room.pickup_price_lkr ? room.pickup_price_lkr : 0;
  const totalLkr = room.price_lkr * nights + dinnerTotal + pickupTotal;
  const id = `bk-${crypto.randomUUID()}`;
  const bookingCode = `MDL-${randomToken(3).toUpperCase()}`;
  const now = new Date().toISOString();
  const specialRequest = typeof b?.specialRequest === 'string' && b.specialRequest.trim() ? b.specialRequest.trim().slice(0, 400) : null;

  await c.env.DB.prepare(
    `INSERT INTO bookings (
      id, booking_code, property_id, room_id, guest_id, guest_name, guest_phone, guest_email,
      check_in, check_out, nights, guests_count, include_dinner, include_pickup,
      total_lkr, special_request, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`
  )
    .bind(
      id, bookingCode, propertyId, roomId, user?.id || null, guestName, guestPhone,
      isEmail(b?.guestEmail) ? b.guestEmail.trim() : user?.email || null,
      checkIn, checkOut, nights, guestsCount, includeDinner ? 1 : 0, includePickup ? 1 : 0,
      totalLkr, specialRequest, now
    )
    .run();

  return c.json(
    {
      booking: {
        id, bookingCode, propertyId, propertyTitle: room.prop_title, propertyTown: room.prop_town,
        propertyCover: 'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=900&q=80',
        hostWhatsapp: room.whatsapp_number, roomId, roomName: room.name, guestId: user?.id || null,
        guestName, guestPhone, guestEmail: user?.email || null, checkIn, checkOut, nights, guestsCount,
        includeDinner, includePickup, totalLkr, specialRequest, status: 'confirmed', createdAt: now,
      },
    },
    201
  );
});

app.get('/api/bookings/my', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ bookings: [] });
  const rows = await c.env.DB.prepare(
    `SELECT b.*, p.title AS prop_title, p.town AS prop_town, p.whatsapp_number AS host_wa, r.name AS room_name,
            (SELECT url FROM property_photos WHERE property_id = p.id ORDER BY sort_order ASC LIMIT 1) AS prop_cover
     FROM bookings b JOIN properties p ON p.id = b.property_id JOIN rooms r ON r.id = b.room_id
     WHERE b.guest_id = ? ORDER BY b.created_at DESC LIMIT 40`
  )
    .bind(user.id)
    .all<any>();
  return c.json({ bookings: (rows.results || []).map(mapBookingRow) });
});

app.patch('/api/bookings/:id/status', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as { status?: string };
  if (!['confirmed', 'cancelled', 'completed'].includes(body.status || '')) return c.json({ error: 'Invalid status.' }, 400);
  const bk = await c.env.DB.prepare(
    `SELECT b.id, b.guest_id, p.host_id FROM bookings b JOIN properties p ON p.id = b.property_id WHERE b.id = ?`
  )
    .bind(id)
    .first<{ id: string; guest_id: string | null; host_id: string }>();
  if (!bk) return c.json({ error: 'Booking not found.' }, 404);
  if (!(user.role === 'admin' || bk.host_id === user.id || (bk.guest_id === user.id && body.status === 'cancelled'))) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  await c.env.DB.prepare('UPDATE bookings SET status = ? WHERE id = ?').bind(body.status, id).run();
  return c.json({ ok: true });
});

function mapBookingRow(r: any): BookingItem {
  return {
    id: r.id, bookingCode: r.booking_code, propertyId: r.property_id, propertyTitle: r.prop_title,
    propertyTown: r.prop_town, propertyCover: r.prop_cover || 'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=900&q=80',
    hostWhatsapp: r.host_wa, roomId: r.room_id, roomName: r.room_name, guestId: r.guest_id,
    guestName: r.guest_name, guestPhone: r.guest_phone, guestEmail: r.guest_email,
    checkIn: r.check_in, checkOut: r.check_out, nights: r.nights, guestsCount: r.guests_count,
    includeDinner: r.include_dinner === 1, includePickup: r.include_pickup === 1,
    totalLkr: r.total_lkr, specialRequest: r.special_request, status: r.status, createdAt: r.created_at,
  };
}

// ================= SAVED =================
app.get('/api/saved', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ savedIds: [], items: [] });
  const rows = await c.env.DB.prepare(
    `SELECT p.*, u.full_name AS host_name FROM saved_properties sp
     JOIN properties p ON p.id = sp.property_id JOIN users u ON u.id = p.host_id
     WHERE sp.user_id = ? AND p.status = 'approved' ORDER BY sp.created_at DESC`
  )
    .bind(user.id)
    .all<any>();
  const items = await hydrateProperties(c.env.DB, rows.results || []);
  return c.json({ savedIds: items.map((i) => i.id), items });
});

app.put('/api/saved/:propertyId', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Sign in to save homestays.' }, 401);
  await c.env.DB.prepare('INSERT OR IGNORE INTO saved_properties (user_id, property_id, created_at) VALUES (?, ?, ?)')
    .bind(user.id, c.req.param('propertyId'), new Date().toISOString())
    .run();
  return c.json({ ok: true });
});

app.delete('/api/saved/:propertyId', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  await c.env.DB.prepare('DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?')
    .bind(user.id, c.req.param('propertyId'))
    .run();
  return c.json({ ok: true });
});

// ================= HOST STUDIO & PHOTOS =================
app.get('/api/host/dashboard', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Please sign in first.' }, 401);
  const propRows = await c.env.DB.prepare(
    `SELECT p.*, u.full_name AS host_name FROM properties p JOIN users u ON u.id = p.host_id WHERE p.host_id = ? ORDER BY p.created_at DESC`
  )
    .bind(user.id)
    .all<any>();
  const properties = await hydrateProperties(c.env.DB, propRows.results || []);
  const bkRows = await c.env.DB.prepare(
    `SELECT b.*, p.title AS prop_title, p.town AS prop_town, p.whatsapp_number AS host_wa, r.name AS room_name,
            (SELECT url FROM property_photos WHERE property_id = p.id ORDER BY sort_order ASC LIMIT 1) AS prop_cover
     FROM bookings b JOIN properties p ON p.id = b.property_id JOIN rooms r ON r.id = b.room_id
     WHERE p.host_id = ? ORDER BY b.created_at DESC LIMIT 50`
  )
    .bind(user.id)
    .all<any>();
  return c.json({ properties, bookings: (bkRows.results || []).map(mapBookingRow) });
});

app.post('/api/host/properties', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Please sign in to list a homestay.' }, 401);
  const b = (await c.req.json().catch(() => null)) as Record<string, any> | null;
  const title = str(b?.title, 3, 90);
  const stayType = VALID_STAY_TYPES.has(b?.stayType) ? (b?.stayType as StayType) : null;
  const description = str(b?.description, 15, 1200);
  const district = str(b?.district, 2, 50);
  const town = str(b?.town, 2, 50);
  const addressHint = str(b?.addressHint, 3, 140);
  const whatsappNumber = str(b?.whatsappNumber, 8, 25);
  const lat = Number(b?.lat);
  const lng = Number(b?.lng);
  const rawRooms = Array.isArray(b?.rooms) ? b.rooms.slice(0, 5) : [];
  if (!title || !stayType || !description || !district || !town || !addressHint || !whatsappNumber || !Number.isFinite(lat) || !Number.isFinite(lng) || rawRooms.length === 0) {
    return c.json({ error: 'Please complete all required property and room details.' }, 400);
  }
  const rooms = rawRooms.map((r: any) => ({
    name: str(r?.name, 2, 60) || 'Guest Room',
    bedConfig: str(r?.bedConfig, 2, 80) || '1 Queen Bed',
    maxGuests: intIn(r?.maxGuests, 1, 12) || 2,
    priceLkr: intIn(r?.priceLkr, 1500, 250000) || 6000,
    unitsTotal: intIn(r?.unitsTotal, 1, 6) || 1,
  }));

  const id = `stay-${crypto.randomUUID().slice(0, 12)}`;
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42)}-${randomToken(2)}`;
  const lowestPrice = Math.min(...rooms.map((r: any) => r.priceLkr));
  const maxGuests = Math.max(...rooms.map((r: any) => r.maxGuests));
  const now = new Date().toISOString();
  const initialStatus = user.role === 'admin' ? 'approved' : 'pending';
  const amenities = Array.isArray(b?.amenities) ? b.amenities.filter((a: any) => typeof a === 'string').slice(0, 15) : [];

  await c.env.DB.prepare(
    `INSERT INTO properties (
      id, host_id, slug, title, stay_type, description, district, town, address_hint,
      lat, lng, price_lkr, breakfast_included, dinner_price_lkr, pickup_price_lkr,
      rooms_count, max_guests, amenities_json, whatsapp_number, sltda_license_no,
      sltda_verified, status, is_available, is_featured, is_sample, rating_avg, review_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, 0, 0, 0, 0, ?, ?)`
  )
    .bind(
      id, user.id, slug, title, stayType, description, district, town, addressHint,
      lat, lng, lowestPrice, b?.breakfastIncluded ? 1 : 0,
      b?.dinnerPriceLkr ? Number(b.dinnerPriceLkr) : null,
      b?.pickupPriceLkr ? Number(b.pickupPriceLkr) : null,
      rooms.length, maxGuests, JSON.stringify(amenities), whatsappNumber,
      typeof b?.sltdaLicenseNo === 'string' && b.sltdaLicenseNo.trim() ? b.sltdaLicenseNo.trim().slice(0, 40) : null,
      initialStatus, now, now
    )
    .run();

  for (const rm of rooms) {
    await c.env.DB.prepare(
      `INSERT INTO rooms (id, property_id, name, bed_config, max_guests, price_lkr, units_total, amenities_json, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, '[]', 1)`
    )
      .bind(`rm-${crypto.randomUUID().slice(0, 10)}`, id, rm.name, rm.bedConfig, rm.maxGuests, rm.priceLkr, rm.unitsTotal)
      .run();
  }
  return c.json({ id, slug, status: initialStatus }, 201);
});

app.patch('/api/host/properties/:id', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const id = c.req.param('id');
  const prop = await c.env.DB.prepare('SELECT host_id FROM properties WHERE id = ?').bind(id).first<{ host_id: string }>();
  if (!prop) return c.json({ error: 'Property not found.' }, 404);
  if (prop.host_id !== user.id && user.role !== 'admin') return c.json({ error: 'Forbidden' }, 403);
  const body = (await c.req.json().catch(() => ({}))) as { isAvailable?: boolean };
  if (typeof body.isAvailable === 'boolean') {
    await c.env.DB.prepare('UPDATE properties SET is_available = ?, updated_at = ? WHERE id = ?')
      .bind(body.isAvailable ? 1 : 0, new Date().toISOString(), id)
      .run();
  }
  return c.json({ ok: true });
});

app.post('/api/host/properties/:id/photos', async (c) => {
  const user = await getCurrentUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const propertyId = c.req.param('id');
  const prop = await c.env.DB.prepare('SELECT host_id FROM properties WHERE id = ?').bind(propertyId).first<{ host_id: string }>();
  if (!prop) return c.json({ error: 'Property not found.' }, 404);
  if (prop.host_id !== user.id && user.role !== 'admin') return c.json({ error: 'Forbidden' }, 403);

  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM property_photos WHERE property_id = ?')
    .bind(propertyId)
    .first<{ c: number }>();
  if ((countRow?.c || 0) >= 10) return c.json({ error: 'Maximum 10 photos allowed per homestay.' }, 400);

  const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const dataBase64 = typeof b?.dataBase64 === 'string' && b.dataBase64.length >= 20 && b.dataBase64.length <= 950000 ? b.dataBase64 : null;
  const mimeType = b?.mimeType === 'image/webp' || b?.mimeType === 'image/jpeg' || b?.mimeType === 'image/png' ? b.mimeType : null;
  if (!dataBase64 || !mimeType) return c.json({ error: 'Invalid photo payload.' }, 400);

  const rawBytes = Uint8Array.from(atob(dataBase64), (ch) => ch.charCodeAt(0));
  const validMagic =
    (mimeType === 'image/webp' && rawBytes[0] === 0x52 && rawBytes[1] === 0x49 && rawBytes[8] === 0x57 && rawBytes[9] === 0x45) ||
    (mimeType === 'image/jpeg' && rawBytes[0] === 0xff && rawBytes[1] === 0xd8) ||
    (mimeType === 'image/png' && rawBytes[0] === 0x89 && rawBytes[1] === 0x50 && rawBytes[2] === 0x4e && rawBytes[3] === 0x47);
  if (!validMagic) return c.json({ error: 'Unsupported or corrupted image file.' }, 400);

  const mediaId = `img-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  if (c.env.PHOTOS) {
    await c.env.PHOTOS.put(mediaId, rawBytes, { httpMetadata: { contentType: mimeType } });
  } else {
    await c.env.DB.prepare('INSERT INTO photo_blobs (id, mime_type, data_base64, size_bytes, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(mediaId, mimeType, dataBase64, rawBytes.byteLength, now)
      .run();
  }
  const url = `/api/media/${mediaId}`;
  const order = intIn(b?.sortOrder, 0, 9) ?? countRow?.c ?? 0;
  await c.env.DB.prepare('INSERT INTO property_photos (id, property_id, url, sort_order, caption, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(mediaId, propertyId, url, order, typeof b?.caption === 'string' ? b.caption.slice(0, 120) : null, now)
    .run();
  return c.json({ id: mediaId, url, sortOrder: order, sizeBytes: rawBytes.byteLength }, 201);
});

app.get('/api/media/:id', async (c) => {
  const id = c.req.param('id');
  if (c.env.PHOTOS) {
    const obj = await c.env.PHOTOS.get(id);
    if (obj) {
      return new Response(obj.body, {
        headers: { 'Content-Type': obj.httpMetadata?.contentType || 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
      });
    }
  }
  const row = await c.env.DB.prepare('SELECT mime_type, data_base64 FROM photo_blobs WHERE id = ?')
    .bind(id)
    .first<{ mime_type: string; data_base64: string }>();
  if (!row) return c.text('Not found', 404);
  const bytes = Uint8Array.from(atob(row.data_base64), (ch) => ch.charCodeAt(0));
  return new Response(bytes, {
    headers: { 'Content-Type': row.mime_type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
});

// ================= ADMIN CONTROL TOWER =================
async function listAdminEmails(db: D1Database) {
  const res = await db.prepare('SELECT email, added_by, created_at FROM admin_emails ORDER BY created_at ASC').all<any>();
  return (res.results || []).map((r) => ({
    email: r.email,
    addedBy: r.added_by ?? null,
    createdAt: r.created_at,
    isPrimary: r.email.toLowerCase() === PRIMARY_ADMIN_EMAIL,
  }));
}

app.get('/api/admin/overview', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const [propsRes, revsRes, usersRes, bookingsRes, logsRes, adminEmails] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.*, u.full_name AS host_name FROM properties p JOIN users u ON u.id = p.host_id ORDER BY CASE p.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, p.created_at DESC`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT r.*, p.title AS property_title FROM reviews r JOIN properties p ON p.id = r.property_id ORDER BY r.created_at DESC LIMIT 40`
    ).all<any>(),
    c.env.DB.prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 80').all<any>(),
    c.env.DB.prepare(
      `SELECT b.*, p.title AS prop_title, p.town AS prop_town, p.whatsapp_number AS host_wa, r.name AS room_name,
              (SELECT url FROM property_photos WHERE property_id = p.id ORDER BY sort_order ASC LIMIT 1) AS prop_cover
       FROM bookings b JOIN properties p ON p.id = b.property_id JOIN rooms r ON r.id = b.room_id ORDER BY b.created_at DESC LIMIT 40`
    ).all<any>(),
    c.env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 25').all<any>(),
    listAdminEmails(c.env.DB),
  ]);

  const properties = await hydrateProperties(c.env.DB, propsRes.results || []);
  const reviews: ReviewItem[] = (revsRes.results || []).map((r) => ({
    id: r.id, propertyId: r.property_id, propertyTitle: r.property_title, guestId: r.guest_id,
    guestName: r.guest_name, overallRating: Number(r.overall_rating), warmthScore: r.warmth_score,
    cleanlinessScore: r.cleanliness_score, valueScore: r.value_score, locationScore: r.location_score,
    foodScore: r.food_score, comment: r.comment, tags: JSON.parse(r.tags_json || '[]'),
    status: r.status, createdAt: r.created_at,
  }));
  return c.json({
    properties,
    reviews,
    users: (usersRes.results || []).map(mapUserRow),
    bookings: (bookingsRes.results || []).map(mapBookingRow),
    auditLogs: logsRes.results || [],
    adminEmails,
  });
});

app.get('/api/admin/admins', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  return c.json({ adminEmails: await listAdminEmails(c.env.DB) });
});

app.post('/api/admin/admins', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const b = (await c.req.json().catch(() => null)) as { email?: string } | null;
  const email = isEmail(b?.email) ? b.email.trim().toLowerCase() : null;
  if (!email) return c.json({ error: 'Enter a valid Gmail or email address.' }, 400);

  const now = new Date().toISOString();
  await c.env.DB.prepare('INSERT OR IGNORE INTO admin_emails (email, added_by, created_at) VALUES (?, ?, ?)')
    .bind(email, user.email, now)
    .run();
  await c.env.DB.prepare(`UPDATE users SET role = 'admin' WHERE lower(email) = ?`).bind(email).run();
  await c.env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json, created_at) VALUES (?, ?, 'admin:add', 'admin_email', ?, ?, ?)`
  )
    .bind(`log-${crypto.randomUUID()}`, user.id, email, JSON.stringify({ addedBy: user.email }), now)
    .run();

  return c.json({ ok: true, adminEmails: await listAdminEmails(c.env.DB) }, 201);
});

app.delete('/api/admin/admins/:email', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const targetEmail = decodeURIComponent(c.req.param('email')).trim().toLowerCase();
  if (targetEmail === PRIMARY_ADMIN_EMAIL) {
    return c.json({ error: 'Primary owner admin cannot be removed.' }, 400);
  }
  if (targetEmail === user.email.toLowerCase()) {
    return c.json({ error: 'You cannot remove your own admin access.' }, 400);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare('DELETE FROM admin_emails WHERE lower(email) = ?').bind(targetEmail).run();
  await c.env.DB.prepare(`UPDATE users SET role = 'host' WHERE lower(email) = ? AND role = 'admin'`).bind(targetEmail).run();
  await c.env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json, created_at) VALUES (?, ?, 'admin:remove', 'admin_email', ?, ?, ?)`
  )
    .bind(`log-${crypto.randomUUID()}`, user.id, targetEmail, JSON.stringify({ removedBy: user.email }), now)
    .run();

  return c.json({ ok: true, adminEmails: await listAdminEmails(c.env.DB) });
});

app.post('/api/admin/properties/:id/moderate', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as { status: 'approved' | 'rejected' | 'suspended'; sltdaVerified?: boolean; isFeatured?: boolean; note?: string };
  if (!['approved', 'rejected', 'suspended'].includes(body.status)) return c.json({ error: 'Invalid status.' }, 400);
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE properties SET status = ?, sltda_verified = COALESCE(?, sltda_verified), is_featured = COALESCE(?, is_featured), moderation_note = ?, updated_at = ? WHERE id = ?`
  )
    .bind(body.status, typeof body.sltdaVerified === 'boolean' ? (body.sltdaVerified ? 1 : 0) : null, typeof body.isFeatured === 'boolean' ? (body.isFeatured ? 1 : 0) : null, body.note || null, now, id)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json, created_at) VALUES (?, ?, ?, 'property', ?, ?, ?)`
  )
    .bind(`log-${crypto.randomUUID()}`, user.id, `moderate:${body.status}`, id, JSON.stringify(body), now)
    .run();
  if (body.status === 'approved') {
    const row = await c.env.DB.prepare(`SELECT p.*, u.full_name AS host_name FROM properties p JOIN users u ON u.id = p.host_id WHERE p.id = ?`).bind(id).first<any>();
    if (row) {
      const [prop] = await hydrateProperties(c.env.DB, [row]);
      c.executionCtx.waitUntil(indexPropertyVector(c.env, prop));
    }
  }
  return c.json({ ok: true });
});

app.post('/api/admin/reviews/:id/moderate', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as { status: 'published' | 'removed' };
  if (!['published', 'removed'].includes(body.status)) return c.json({ error: 'Invalid status.' }, 400);
  const rv = await c.env.DB.prepare('SELECT property_id FROM reviews WHERE id = ?').bind(id).first<{ property_id: string }>();
  if (!rv) return c.json({ error: 'Review not found.' }, 404);
  await c.env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(body.status, id).run();
  await recalculatePropertyRating(c.env.DB, rv.property_id);
  return c.json({ ok: true });
});

app.post('/api/admin/reindex', async (c) => {
  const user = await getCurrentUser(c);
  if (!user || user.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  const res = await ensureSeeded(c.env, true);
  return c.json({ ok: true, ...res });
});

app.all('*', async (c) => {
  if (c.env.ASSETS) return c.env.ASSETS.fetch(c.req.raw);
  return c.text('Midula API Worker is running.', 200);
});

export default app;
