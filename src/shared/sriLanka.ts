import type { StayType } from './types';

export const LKR_PER_USD = 300;

export interface SriLankaHub {
  id: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
  aliases: string[];
  vibe: string;
}

export const SRI_LANKA_HUBS: SriLankaHub[] = [
  { id: 'ella', name: 'Ella', district: 'Badulla', lat: 6.8667, lng: 81.0466, aliases: ['ella', 'nine arch', 'ravana', 'little adams peak', 'demodara'], vibe: 'Misty tea hills & scenic rail' },
  { id: 'mirissa', name: 'Mirissa', district: 'Matara', lat: 5.9483, lng: 80.4716, aliases: ['mirissa', 'mirisa', 'weligama', 'coconut hill', 'whale'], vibe: 'Surf breaks & palm coves' },
  { id: 'galle', name: 'Galle', district: 'Galle', lat: 6.0329, lng: 80.2168, aliases: ['galle', 'galle fort', 'unawatuna', 'thalpe', 'ahangama', 'hikkaduwa'], vibe: 'Dutch fort courtyards & reef beaches' },
  { id: 'kandy', name: 'Kandy', district: 'Kandy', lat: 7.2906, lng: 80.6337, aliases: ['kandy', 'hanthana', 'peradeniya', 'temple of the tooth', 'dalada'], vibe: 'Hill capital & lush botanical ridges' },
  { id: 'sigiriya', name: 'Sigiriya', district: 'Matale', lat: 7.957, lng: 80.7603, aliases: ['sigiriya', 'pidurangala', 'habarana', 'dambulla', 'lion rock'], vibe: 'Ancient rock fortress & village lakes' },
  { id: 'haputale', name: 'Haputale & Nuwara Eliya', district: 'Nuwara Eliya', lat: 6.9497, lng: 80.7891, aliases: ['nuwara eliya', 'nuwaraeliya', 'haputale', 'lipton', 'horton', 'gregory lake'], vibe: 'Cloud-level tea estates & cool nights' },
  { id: 'jaffna', name: 'Jaffna', district: 'Jaffna', lat: 9.6615, lng: 80.0255, aliases: ['jaffna', 'nallur', 'casuarina', 'delft', 'north'], vibe: 'Northern heritage courtyards & crab curry' },
  { id: 'arugam-bay', name: 'Arugam Bay', district: 'Ampara', lat: 6.8407, lng: 81.8368, aliases: ['arugam', 'arugam bay', 'pottuvil', 'east surf'], vibe: 'East Coast surf & sunrise lagoons' },
  { id: 'trincomalee', name: 'Trincomalee', district: 'Trincomalee', lat: 8.5874, lng: 81.2152, aliases: ['trinco', 'trincomalee', 'nilaveli', 'uppuveli', 'pigeon island'], vibe: 'Calm coral bays & snorkeling' },
  { id: 'negombo', name: 'Negombo & Airport', district: 'Gampaha', lat: 7.2008, lng: 79.8737, aliases: ['negombo', 'airport', 'bia', 'katunayake', 'colombo', 'transit'], vibe: '15 min to BIA Airport & lagoon breezes' },
];

export interface AmenityMeta {
  slug: string;
  label: string;
  keywords: string[];
}

export const AMENITIES: AmenityMeta[] = [
  { slug: 'rice_and_curry', label: 'Home-Cooked Curry', keywords: ['rice', 'curry', 'food', 'dinner', 'meal', 'homemade', 'sambol', 'hoppers', 'thosai', 'kitchen'] },
  { slug: 'breakfast', label: 'Free Breakfast', keywords: ['breakfast', 'morning', 'hoppers', 'roti', 'tea'] },
  { slug: 'fast_wifi', label: 'Fast Wi-Fi', keywords: ['wifi', 'wi-fi', 'internet', 'fiber', 'remote', 'work', 'nomad', 'desk'] },
  { slug: 'ac', label: 'Air Conditioning', keywords: ['ac', 'a/c', 'aircon', 'air conditioning', 'cool'] },
  { slug: 'hot_water', label: 'Hot Water', keywords: ['hot water', 'warm shower', 'heater'] },
  { slug: 'tea_view', label: 'Hill / Tea View', keywords: ['mist', 'misty', 'tea', 'hill', 'mountain', 'valley', 'view', 'sunrise'] },
  { slug: 'beach_walk', label: 'Walk to Beach', keywords: ['beach', 'surf', 'ocean', 'sea', 'sand', 'lagoon', 'swim', 'snorkel'] },
  { slug: 'quiet_garden', label: 'Quiet Courtyard', keywords: ['quiet', 'peaceful', 'garden', 'courtyard', 'midula', 'nature', 'hammock', 'birds'] },
  { slug: 'tuktuk_pickup', label: 'Tuk-Tuk / Pickup', keywords: ['pickup', 'airport', 'station', 'tuk', 'tuktuk', 'transfer', 'drop'] },
  { slug: 'free_parking', label: 'Scooter / Car Parking', keywords: ['parking', 'scooter', 'bike', 'bicycle', 'car'] },
  { slug: 'family_friendly', label: 'Family Friendly', keywords: ['family', 'kids', 'children', 'group', 'safe'] },
  { slug: 'heritage_home', label: 'Heritage Home', keywords: ['heritage', 'colonial', 'traditional', 'mud', 'clay', 'ancient', 'fort'] },
];

export const STAY_TYPE_LABELS: Record<StayType, string> = {
  family_room: 'Family Room',
  garden_cottage: 'Garden Cottage',
  hill_bungalow: 'Hill Bungalow',
  beach_cabin: 'Beach Cabin',
  heritage_courtyard: 'Heritage Courtyard',
};

export const REVIEW_TAGS = [
  'Unforgettable Breakfast',
  'Warmest Family',
  'Spotless Rooms',
  'Great Wi-Fi',
  'Peaceful Sleep',
  'Easy Tuk-Tuk Access',
  'Amazing Rice & Curry',
  'Incredible Value',
];

export function formatMoney(lkr: number, currency: 'LKR' | 'USD'): string {
  if (currency === 'LKR') {
    return `LKR ${Math.round(lkr).toLocaleString('en-US')}`;
  }
  const usd = Math.max(1, Math.round(lkr / LKR_PER_USD));
  return `$${usd}`;
}

export function formatDistance(km: number, unit: 'km' | 'mi'): string {
  if (unit === 'mi') {
    const mi = km * 0.621371;
    return mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`;
  }
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function diffNights(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 1;
  return Math.max(1, Math.min(60, Math.round((b - a) / 86400000)));
}

export function defaultDates(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const inDate = new Date(now.getTime() + 86400000 * 2);
  const outDate = new Date(now.getTime() + 86400000 * 4);
  return {
    checkIn: inDate.toISOString().slice(0, 10),
    checkOut: outDate.toISOString().slice(0, 10),
  };
}
