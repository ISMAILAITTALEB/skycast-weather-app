// SkyCast data layer — real public APIs, no API key required.
//  - Forecast:    https://api.open-meteo.com/v1/forecast
//  - Geocoding:   https://geocoding-api.open-meteo.com/v1/search
//  - Air quality: https://air-quality-api.open-meteo.com/v1/air-quality
// Responses are cached in localStorage for 10 minutes to be kind to the
// free API (and to keep the app useful if a request is rate-limited).

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const CACHE_TTL_MS = 10 * 60 * 1000;

async function fetchJson(url, { cacheKey } = {}) {
  if (cacheKey) {
    try {
      const raw = localStorage.getItem(`skycast:${cacheKey}`);
      if (raw) {
        const { at, data } = JSON.parse(raw);
        if (Date.now() - at < CACHE_TTL_MS) return data;
      }
    } catch {
      /* cache is best-effort */
    }
  }

  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('Network error — check your connection and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) {
    // Open-Meteo reports errors as { error: true, reason: "..." }
    throw new Error(data?.reason || `Weather service error (${response.status}). Please try again.`);
  }

  if (cacheKey) {
    try {
      localStorage.setItem(`skycast:${cacheKey}`, JSON.stringify({ at: Date.now(), data }));
    } catch {
      /* storage full — ignore */
    }
  }
  return data;
}

const CURRENT_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'pressure_msl',
].join(',');

/** Full forecast for one place: current + hourly (7 days) + daily (7 days). */
export function fetchForecast({ latitude, longitude }) {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: CURRENT_FIELDS,
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '7',
  });
  return fetchJson(`${FORECAST_URL}?${params}`, {
    cacheKey: `forecast:${latitude.toFixed(2)},${longitude.toFixed(2)}`,
  });
}

/**
 * Current conditions for many places in ONE request.
 * Open-Meteo accepts comma-separated coordinates and returns an array.
 */
export async function fetchCurrentBatch(places) {
  if (!places.length) return [];
  const params = new URLSearchParams({
    latitude: places.map((p) => p.latitude.toFixed(4)).join(','),
    longitude: places.map((p) => p.longitude.toFixed(4)).join(','),
    current: 'temperature_2m,is_day,weather_code',
    timezone: 'auto',
    forecast_days: '1',
  });
  const key = `batch:${places.map((p) => p.id ?? p.name).join('|')}`;
  const data = await fetchJson(`${FORECAST_URL}?${params}`, { cacheKey: key });
  // Single-location responses are objects, multi-location are arrays.
  return Array.isArray(data) ? data : [data];
}

// Common spellings the geocoding index stores differently
// (verified live: "Marrakech" returns nothing, "Marrakesh" works).
const SEARCH_ALIASES = {
  marrakech: 'Marrakesh',
  tanger: 'Tangier',
  fez: 'Fes',
  'el jadida': 'El Jadida',
};

/** City autocomplete via Open-Meteo geocoding. */
export async function searchCities(query, signal) {
  const lookup = async (name) => {
    const params = new URLSearchParams({ name, count: '6', language: 'en', format: 'json' });
    const response = await fetch(`${GEOCODING_URL}?${params}`, { signal });
    if (!response.ok) throw new Error('City search failed. Please try again.');
    return response.json();
  };
  let data = await lookup(query);
  const alias = SEARCH_ALIASES[query.trim().toLowerCase()];
  if (!data.results?.length && alias) data = await lookup(alias);
  return (data.results || []).map((r) => ({
    id: r.id,
    name: r.name,
    country: r.country || '',
    countryCode: r.country_code || '',
    admin1: r.admin1 || '',
    latitude: r.latitude,
    longitude: r.longitude,
    timezone: r.timezone || '',
  }));
}

/** European AQI + particulates. Best-effort: returns null on failure. */
export async function fetchAirQuality({ latitude, longitude }) {
  try {
    const params = new URLSearchParams({
      latitude: latitude.toFixed(4),
      longitude: longitude.toFixed(4),
      current: 'european_aqi,pm2_5,pm10',
    });
    const data = await fetchJson(`${AIR_QUALITY_URL}?${params}`, {
      cacheKey: `aqi:${latitude.toFixed(2)},${longitude.toFixed(2)}`,
    });
    return data.current || null;
  } catch {
    return null;
  }
}

/** Best-effort reverse geocode for the "my location" button (no key). */
export async function reverseGeocode(latitude, longitude) {
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
    );
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.city && !data.locality) return null;
    return {
      id: `geo:${latitude.toFixed(3)},${longitude.toFixed(3)}`,
      name: data.city || data.locality,
      country: data.countryName || '',
      countryCode: data.countryCode || '',
      admin1: data.principalSubdivision || '',
      latitude,
      longitude,
      timezone: '',
    };
  } catch {
    return null;
  }
}
