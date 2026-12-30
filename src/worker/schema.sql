-- Midula D1 Schema (SQLite)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone_whatsapp TEXT,
  role TEXT NOT NULL CHECK (role IN ('guest', 'host', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1,
  avatar_url TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'email',
  google_sub TEXT,
  preferred_currency TEXT NOT NULL DEFAULT 'USD',
  preferred_unit TEXT NOT NULL DEFAULT 'km',
  last_anchor_json TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_emails (
  email TEXT PRIMARY KEY,
  added_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL REFERENCES users(id),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  stay_type TEXT NOT NULL,
  description TEXT NOT NULL,
  district TEXT NOT NULL,
  town TEXT NOT NULL,
  address_hint TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  price_lkr INTEGER NOT NULL,
  breakfast_included INTEGER NOT NULL DEFAULT 1,
  dinner_price_lkr INTEGER,
  pickup_price_lkr INTEGER,
  rooms_count INTEGER NOT NULL DEFAULT 1,
  max_guests INTEGER NOT NULL DEFAULT 2,
  amenities_json TEXT NOT NULL DEFAULT '[]',
  whatsapp_number TEXT NOT NULL,
  sltda_license_no TEXT,
  sltda_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  moderation_note TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  rating_avg REAL NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  bed_config TEXT NOT NULL,
  max_guests INTEGER NOT NULL DEFAULT 2,
  price_lkr INTEGER NOT NULL,
  units_total INTEGER NOT NULL DEFAULT 1,
  amenities_json TEXT NOT NULL DEFAULT '[]',
  is_available INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS property_photos (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  caption TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS photo_blobs (
  id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  booking_code TEXT UNIQUE NOT NULL,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES users(id),
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  nights INTEGER NOT NULL,
  guests_count INTEGER NOT NULL,
  include_dinner INTEGER NOT NULL DEFAULT 0,
  include_pickup INTEGER NOT NULL DEFAULT 0,
  total_lkr INTEGER NOT NULL,
  special_request TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'pending', 'cancelled', 'completed')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL REFERENCES users(id),
  guest_name TEXT NOT NULL,
  overall_rating REAL NOT NULL,
  warmth_score INTEGER NOT NULL CHECK (warmth_score BETWEEN 1 AND 5),
  cleanliness_score INTEGER NOT NULL CHECK (cleanliness_score BETWEEN 1 AND 5),
  value_score INTEGER NOT NULL CHECK (value_score BETWEEN 1 AND 5),
  location_score INTEGER NOT NULL CHECK (location_score BETWEEN 1 AND 5),
  food_score INTEGER NOT NULL CHECK (food_score BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'flagged', 'removed')),
  created_at TEXT NOT NULL,
  UNIQUE(property_id, guest_id)
);

CREATE TABLE IF NOT EXISTS saved_properties (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, property_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  detail_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status, is_available);
CREATE INDEX IF NOT EXISTS idx_properties_geo ON properties(lat, lng);
CREATE INDEX IF NOT EXISTS idx_rooms_property ON rooms(property_id);
CREATE INDEX IF NOT EXISTS idx_photos_property ON property_photos(property_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_bookings_property_dates ON bookings(property_id, room_id, check_in, check_out, status);
CREATE INDEX IF NOT EXISTS idx_reviews_property ON reviews(property_id, status);
