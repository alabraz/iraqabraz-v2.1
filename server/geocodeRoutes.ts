import express from 'express';
import type { StructuredAddress } from '../src/utils/addressState.ts';

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const GOOGLE_PLACES_BASE = 'https://maps.googleapis.com/maps/api/place/textsearch/json';

const CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_UPSTREAM_GAP_MS = 1050; // Respect Nominatim 1 req/sec policy

interface CacheEntry {
  expiresAt: number;
  results: StructuredAddress[];
}

const geocodeCache = new Map<string, CacheEntry>();
const clientRateMap = new Map<string, { count: number; resetAt: number }>();
let lastNominatimCallAt = 0;

function checkGeocodeClientRate(ip: string): boolean {
  const now = Date.now();
  const entry = clientRateMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    clientRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 40) return false;
  entry.count += 1;
  return true;
}

function pruneCache(now: number): void {
  if (geocodeCache.size < 200) return;
  for (const [key, val] of geocodeCache.entries()) {
    if (val.expiresAt <= now) geocodeCache.delete(key);
  }
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    road?: string;
    street?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city_district?: string;
    district?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    county?: string;
    country?: string;
  };
}

function mapNominatim(item: NominatimItem): StructuredAddress | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  const displayName = typeof item.display_name === 'string' ? item.display_name.trim() : '';
  if (!displayName || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const addr = item.address || {};
  const street = [addr.house_number, addr.road || addr.street].filter(Boolean).join(' ').trim();
  const district = (addr.suburb || addr.neighbourhood || addr.city_district || addr.district || '').trim();
  const city = (addr.city || addr.town || addr.village || addr.state || addr.county || '').trim();
  const country = (addr.country || '').trim();

  return {
    displayName,
    street,
    city,
    district,
    country,
    latitude: lat,
    longitude: lng,
    provider: 'nominatim',
  };
}

export function createGeocodeRouter(): express.Router {
  const router = express.Router();

  router.get('/api/public/geocode', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const lang = req.query.lang === 'en' ? 'en' : 'ar';

    if (rawQuery.length < 3 || rawQuery.length > 140) {
      return res.json({ results: [], minChars: 3 });
    }

    const clientIp = req.ip || 'unknown';
    if (!checkGeocodeClientRate(clientIp)) {
      return res.status(429).json({
        error: lang === 'ar'
          ? 'تم تجاوز حد البحث المؤقت. يرجى الانتظار قليلاً.'
          : 'Too many address lookup requests. Please wait a moment.',
      });
    }

    const cacheKey = `${lang}:${rawQuery.toLowerCase()}`;
    const now = Date.now();
    pruneCache(now);
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return res.json({ results: cached.results, cached: true });
    }

    const googleKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || '';

    try {
      let results: StructuredAddress[] = [];

      if (googleKey) {
        const params = new URLSearchParams({
          query: rawQuery,
          language: lang,
          key: googleKey,
        });
        const upstream = await fetch(`${GOOGLE_PLACES_BASE}?${params.toString()}`, {
          signal: AbortSignal.timeout(6500),
        });
        if (!upstream.ok) {
          throw new Error(`Google Places responded with HTTP ${upstream.status}`);
        }
        const json = (await upstream.json()) as {
          results?: Array<{
            formatted_address?: string;
            name?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
          }>;
        };
        results = (json.results || [])
          .slice(0, 6)
          .map((item): StructuredAddress | null => {
            const lat = item.geometry?.location?.lat;
            const lng = item.geometry?.location?.lng;
            const displayName = item.formatted_address || item.name || '';
            if (!displayName || typeof lat !== 'number' || typeof lng !== 'number') return null;
            return {
              displayName,
              street: item.name || '',
              city: '',
              district: '',
              country: '',
              latitude: lat,
              longitude: lng,
              provider: 'google_places',
            };
          })
          .filter((v): v is StructuredAddress => v !== null);
      } else {
        // Gentle throttle for OpenStreetMap Nominatim compliance
        const elapsed = Date.now() - lastNominatimCallAt;
        if (elapsed < MIN_UPSTREAM_GAP_MS) {
          await new Promise((resolve) => setTimeout(resolve, MIN_UPSTREAM_GAP_MS - elapsed));
        }
        lastNominatimCallAt = Date.now();

        const params = new URLSearchParams({
          format: 'jsonv2',
          addressdetails: '1',
          limit: '6',
          'accept-language': lang === 'ar' ? 'ar,en' : 'en,ar',
          q: rawQuery,
        });
        const upstream = await fetch(`${NOMINATIM_BASE}?${params.toString()}`, {
          headers: {
            'User-Agent': 'ABRAZ-Platform/1.0 (https://iraqabraz.com; admin@iraqabraz.com)',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!upstream.ok) {
          throw new Error(`Nominatim responded with HTTP ${upstream.status}`);
        }
        const data = (await upstream.json()) as NominatimItem[];
        results = Array.isArray(data)
          ? data.map(mapNominatim).filter((v): v is StructuredAddress => Boolean(v))
          : [];
      }

      geocodeCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        results,
      });

      return res.json({ results });
    } catch {
      return res.status(502).json({
        error:
          lang === 'ar'
            ? 'تعذر الاتصال بخدمة البحث عن العناوين حالياً.'
            : 'Unable to reach address lookup service right now.',
        results: [],
      });
    }
  });

  return router;
}
