export type UserRole = 'guest' | 'host' | 'admin';

export type StayType =
  | 'family_room'
  | 'garden_cottage'
  | 'hill_bungalow'
  | 'beach_cabin'
  | 'heritage_courtyard';

export type PropertyStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface UserAnchor {
  lat: number;
  lng: number;
  label: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phoneWhatsapp: string | null;
  role: UserRole;
  isActive: boolean;
  avatarUrl: string | null;
  authProvider: 'google' | 'email';
  preferredCurrency: 'USD' | 'LKR';
  preferredUnit: 'km' | 'mi';
  lastAnchor: UserAnchor | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminEmailEntry {
  email: string;
  addedBy: string | null;
  createdAt: string;
  isPrimary?: boolean;
}

export interface AuthConfig {
  googleEnabled: boolean;
  primaryAdminEmail: string;
  redirectUri: string;
}

export interface RoomType {
  id: string;
  propertyId: string;
  name: string;
  bedConfig: string;
  maxGuests: number;
  priceLkr: number;
  unitsTotal: number;
  unitsAvailable?: number;
  amenities: string[];
  isAvailable: boolean;
}

export interface PropertyPhoto {
  id: string;
  propertyId: string;
  url: string;
  sortOrder: number;
  caption: string | null;
}

export interface PropertySummary {
  id: string;
  hostId: string;
  hostName: string;
  slug: string;
  title: string;
  stayType: StayType;
  description: string;
  district: string;
  town: string;
  addressHint: string;
  lat: number;
  lng: number;
  priceLkr: number; // Lowest room nightly rate
  breakfastIncluded: boolean;
  dinnerPriceLkr: number | null;
  pickupPriceLkr: number | null;
  roomsCount: number;
  maxGuests: number;
  amenities: string[];
  whatsappNumber: string;
  sltdaLicenseNo: string | null;
  sltdaVerified: boolean;
  status: PropertyStatus;
  moderationNote: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isSample: boolean;
  ratingAvg: number;
  reviewCount: number;
  coverPhoto: string;
  photos: PropertyPhoto[];
  rooms: RoomType[];
  distanceKm?: number | null;
  matchReasons?: string[];
  semanticScore?: number;
  createdAt: string;
}

export interface ReviewItem {
  id: string;
  propertyId: string;
  propertyTitle?: string;
  guestId: string;
  guestName: string;
  overallRating: number;
  warmthScore: number;
  cleanlinessScore: number;
  valueScore: number;
  locationScore: number;
  foodScore: number;
  comment: string;
  tags: string[];
  status: 'published' | 'flagged' | 'removed';
  createdAt: string;
}

export interface BookingItem {
  id: string;
  bookingCode: string;
  propertyId: string;
  propertyTitle: string;
  propertyTown: string;
  propertyCover: string;
  hostWhatsapp: string;
  roomId: string;
  roomName: string;
  guestId: string | null;
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  includeDinner: boolean;
  includePickup: boolean;
  totalLkr: number;
  specialRequest: string | null;
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  createdAt: string;
}

export interface PriceBucket {
  minLkr: number;
  maxLkr: number;
  count: number;
}

export interface SearchResponse {
  items: PropertySummary[];
  total: number;
  parsedIntent: {
    chips: string[];
    detectedHub: string | null;
    detectedMaxLkr: number | null;
    detectedAmenities: string[];
    usedVectorAi: boolean;
  };
  histogram: PriceBucket[];
  latencyMs: number;
}

export interface SuggestItem {
  kind: 'hub' | 'vibe' | 'property';
  label: string;
  sublabel: string;
  query: string;
  lat?: number;
  lng?: number;
  slug?: string;
}
