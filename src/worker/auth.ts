import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { User, UserRole } from '../shared/types';

export interface WorkerEnv {
  DB: D1Database;
  VECTORIZE?: VectorizeIndex;
  AI?: Ai;
  PHOTOS?: R2Bucket;
  ASSETS?: Fetcher;
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APP_ORIGIN?: string;
}

export const PRIMARY_ADMIN_EMAIL = 'amilawjsrxeon@gmail.com';
const SESSION_COOKIE = 'midula_session';
const SESSION_DAYS = 14;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(hex.length / 2);
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256' },
    key,
    256
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = hexToBytes(parts[1]);
  const expected = hexToBytes(parts[2]);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256' },
    key,
    256
  );
  return timingSafeEqual(new Uint8Array(bits), expected);
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export function randomToken(byteLen = 24): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLen)));
}

export async function createSession(
  c: Context<{ Bindings: WorkerEnv }>,
  userId: string
): Promise<void> {
  const rawToken = randomToken(32);
  const hashedId = await sha256Hex(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400000);
  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  )
    .bind(hashedId, userId, expires.toISOString(), now.toISOString())
    .run();

  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSession(c: Context<{ Bindings: WorkerEnv }>): Promise<void> {
  const rawToken = getCookie(c, SESSION_COOKIE);
  if (rawToken) {
    const hashedId = await sha256Hex(rawToken);
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(hashedId).run();
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

export async function isAdminEmail(db: D1Database, email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (normalized === PRIMARY_ADMIN_EMAIL) return true;
  const row = await db.prepare('SELECT email FROM admin_emails WHERE lower(email) = ?').bind(normalized).first();
  return Boolean(row);
}

export function mapUserRow(row: any): User {
  let lastAnchor: User['lastAnchor'] = null;
  if (row.last_anchor_json) {
    try {
      const parsed = JSON.parse(row.last_anchor_json);
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && typeof parsed.label === 'string') {
        lastAnchor = { lat: parsed.lat, lng: parsed.lng, label: parsed.label };
      }
    } catch {
      lastAnchor = null;
    }
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phoneWhatsapp: row.phone_whatsapp ?? null,
    role: row.role as UserRole,
    isActive: row.is_active === 1,
    avatarUrl: row.avatar_url ?? null,
    authProvider: row.auth_provider === 'google' ? 'google' : 'email',
    preferredCurrency: row.preferred_currency === 'LKR' ? 'LKR' : 'USD',
    preferredUnit: row.preferred_unit === 'mi' ? 'mi' : 'km',
    lastAnchor,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at,
  };
}

export async function getCurrentUser(
  c: Context<{ Bindings: WorkerEnv }>
): Promise<User | null> {
  const rawToken = getCookie(c, SESSION_COOKIE);
  if (!rawToken) return null;
  const hashedId = await sha256Hex(rawToken);
  const row = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.phone_whatsapp, u.role, u.is_active,
            u.avatar_url, u.auth_provider, u.preferred_currency, u.preferred_unit,
            u.last_anchor_json, u.last_login_at, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`
  )
    .bind(hashedId)
    .first<any>();

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now() || row.is_active !== 1) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(hashedId).run();
    return null;
  }

  const adminAllowed = row.auth_provider === 'google' && (await isAdminEmail(c.env.DB, row.email));
  const effectiveRole: UserRole = adminAllowed ? 'admin' : row.role === 'admin' ? 'host' : (row.role as UserRole);
  if (effectiveRole !== row.role) {
    await c.env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(effectiveRole, row.id).run();
  }

  return mapUserRow({ ...row, role: effectiveRole });
}
