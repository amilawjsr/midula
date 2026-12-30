import type {
  AdminEmailEntry,
  AuthConfig,
  BookingItem,
  PropertySummary,
  ReviewItem,
  SearchResponse,
  SuggestItem,
  User,
  UserAnchor,
} from '../shared/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any)?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  authConfig: () => request<AuthConfig>('/api/auth/config'),
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (payload: { email: string; password: string; fullName: string; phoneWhatsapp?: string; role?: 'guest' | 'host' }) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updatePreferences: (payload: {
    preferredCurrency?: 'USD' | 'LKR';
    preferredUnit?: 'km' | 'mi';
    lastAnchor?: UserAnchor | null;
    fullName?: string;
    phoneWhatsapp?: string | null;
  }) => request<{ user: User }>('/api/user/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),

  search: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== false) {
        qs.set(k, v === true ? '1' : String(v));
      }
    }
    return request<SearchResponse>(`/api/search?${qs.toString()}`);
  },
  suggest: (q: string) => request<{ suggestions: SuggestItem[] }>(`/api/suggest?q=${encodeURIComponent(q)}`),
  getProperty: (slug: string, checkIn?: string, checkOut?: string) => {
    const qs = new URLSearchParams();
    if (checkIn) qs.set('checkIn', checkIn);
    if (checkOut) qs.set('checkOut', checkOut);
    return request<{ property: PropertySummary; reviews: ReviewItem[] }>(`/api/properties/${encodeURIComponent(slug)}?${qs.toString()}`);
  },

  postReview: (
    propertyId: string,
    payload: {
      warmthScore: number;
      cleanlinessScore: number;
      valueScore: number;
      locationScore: number;
      foodScore: number;
      comment: string;
      tags: string[];
    }
  ) => request<{ ok: boolean; overallRating: number }>(`/api/properties/${propertyId}/reviews`, { method: 'POST', body: JSON.stringify(payload) }),

  createBooking: (payload: {
    propertyId: string;
    roomId: string;
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    checkIn: string;
    checkOut: string;
    guestsCount: number;
    includeDinner: boolean;
    includePickup: boolean;
    specialRequest?: string;
  }) => request<{ booking: BookingItem }>('/api/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  myBookings: () => request<{ bookings: BookingItem[] }>('/api/bookings/my'),
  updateBookingStatus: (id: string, status: 'confirmed' | 'cancelled' | 'completed') =>
    request<{ ok: boolean }>(`/api/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getSaved: () => request<{ savedIds: string[]; items: PropertySummary[] }>('/api/saved'),
  saveProperty: (id: string) => request<{ ok: boolean }>(`/api/saved/${id}`, { method: 'PUT' }),
  unsaveProperty: (id: string) => request<{ ok: boolean }>(`/api/saved/${id}`, { method: 'DELETE' }),

  hostDashboard: () => request<{ properties: PropertySummary[]; bookings: BookingItem[] }>('/api/host/dashboard'),
  createProperty: (payload: any) =>
    request<{ id: string; slug: string; status: string }>('/api/host/properties', { method: 'POST', body: JSON.stringify(payload) }),
  togglePropertyAvailability: (id: string, isAvailable: boolean) =>
    request<{ ok: boolean }>(`/api/host/properties/${id}`, { method: 'PATCH', body: JSON.stringify({ isAvailable }) }),
  uploadPhoto: (propertyId: string, payload: { dataBase64: string; mimeType: 'image/webp' | 'image/jpeg' | 'image/png'; caption?: string; sortOrder: number }) =>
    request<{ id: string; url: string; sizeBytes: number }>(`/api/host/properties/${propertyId}/photos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminOverview: () =>
    request<{
      properties: PropertySummary[];
      reviews: ReviewItem[];
      users: User[];
      bookings: BookingItem[];
      auditLogs: any[];
      adminEmails: AdminEmailEntry[];
    }>('/api/admin/overview'),
  addAdminEmail: (email: string) =>
    request<{ ok: boolean; adminEmails: AdminEmailEntry[] }>('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  removeAdminEmail: (email: string) =>
    request<{ ok: boolean; adminEmails: AdminEmailEntry[] }>(`/api/admin/admins/${encodeURIComponent(email)}`, {
      method: 'DELETE',
    }),
  moderateProperty: (id: string, payload: { status: 'approved' | 'rejected' | 'suspended'; sltdaVerified?: boolean; isFeatured?: boolean; note?: string }) =>
    request<{ ok: boolean }>(`/api/admin/properties/${id}/moderate`, { method: 'POST', body: JSON.stringify(payload) }),
  moderateReview: (id: string, status: 'published' | 'removed') =>
    request<{ ok: boolean }>(`/api/admin/reviews/${id}/moderate`, { method: 'POST', body: JSON.stringify({ status }) }),
  reindexVectors: () => request<{ ok: boolean; indexed: number }>('/api/admin/reindex', { method: 'POST' }),
};

export async function compressImageForUpload(file: File): Promise<{
  previewUrl: string;
  dataBase64: string;
  mimeType: 'image/webp' | 'image/jpeg';
  originalKb: number;
  compressedKb: number;
}> {
  const originalKb = Math.max(1, Math.round(file.size / 1024));
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let dataUrl = canvas.toDataURL('image/webp', 0.78);
  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    mimeType = 'image/jpeg';
  }
  const base64 = dataUrl.split(',')[1] || '';
  const compressedKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
  return { previewUrl: dataUrl, dataBase64: base64, mimeType, originalKb, compressedKb };
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const clean = phone.replace(/[^\d]/g, '');
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}
