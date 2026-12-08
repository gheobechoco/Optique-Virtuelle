/**
 * Météo locale via Open-Meteo (sans clé API). Les prévisions sont mises en cache
 * (localStorage, 1 h) pour que le Styliste fonctionne aussi hors ligne.
 *
 * ⚠️ L'API gratuite d'Open-Meteo est réservée à un usage non commercial
 * (https://open-meteo.com/en/terms). Pour une boutique en production, prenez un
 * abonnement et remplacez API par « https://customer-api.open-meteo.com » + &apikey=…
 */
export const API = 'https://api.open-meteo.com/v1/forecast';
const CACHE_KEY = 'ov-meteo';
const TTL = 60 * 60 * 1000;

export interface Place {
  name: string;
  lat: number;
  lon: number;
}

export const CITIES: Place[] = [
  { name: 'Libreville', lat: 0.39, lon: 9.45 },
  { name: 'Port-Gentil', lat: -0.72, lon: 8.78 },
  { name: 'Franceville', lat: -1.63, lon: 13.58 },
  { name: 'Oyem', lat: 1.6, lon: 11.58 },
  { name: 'Abidjan', lat: 5.36, lon: -4.01 },
  { name: 'Dakar', lat: 14.69, lon: -17.44 },
  { name: 'Lomé', lat: 6.13, lon: 1.22 },
  { name: 'Cotonou', lat: 6.37, lon: 2.39 },
  { name: 'Douala', lat: 4.05, lon: 9.77 },
  { name: 'Yaoundé', lat: 3.87, lon: 11.52 },
  { name: 'Bamako', lat: 12.64, lon: -8.0 },
  { name: 'Ouagadougou', lat: 12.37, lon: -1.52 },
  { name: 'Accra', lat: 5.6, lon: -0.19 },
  { name: 'Lagos', lat: 6.52, lon: 3.38 },
  { name: 'Kinshasa', lat: -4.32, lon: 15.31 },
  { name: 'Paris', lat: 48.86, lon: 2.35 },
  { name: 'Bruxelles', lat: 50.85, lon: 4.35 },
  { name: 'Montréal', lat: 45.5, lon: -73.57 },
];

export interface DayWeather {
  date: string; // AAAA-MM-JJ (heure locale du lieu)
  tmax: number;
  tmin: number;
  rainProb: number;
  code: number; // code météo WMO
  humidity?: number;
  wind?: number;
}

export interface Forecast {
  place: Place;
  fetchedAt: number;
  current: { temp: number; humidity: number; wind: number; code: number };
  days: DayWeather[];
}

interface Raw {
  current: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number };
  daily: {
    time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[]; relative_humidity_2m_mean?: (number | null)[]; wind_speed_10m_max?: (number | null)[];
  };
}

export function cachedForecast(): Forecast | null {
  try {
    const f = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Forecast | null;
    return f?.days?.length ? f : null;
  } catch {
    return null;
  }
}

export async function fetchForecast(place: Place, force = false): Promise<Forecast> {
  const cached = cachedForecast();
  const same = cached && Math.abs(cached.place.lat - place.lat) < 0.01 && Math.abs(cached.place.lon - place.lon) < 0.01;
  if (cached && same && !force && Date.now() - cached.fetchedAt < TTL) return cached;
  const q = new URLSearchParams({
    latitude: place.lat.toFixed(3),
    longitude: place.lon.toFixed(3),
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,relative_humidity_2m_mean,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '16',
  });
  try {
    let res = await fetch(`${API}?${q}`);
    if (res.status === 400) {
      // Variables quotidiennes facultatives refusées : on retente avec le strict minimum
      q.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
      res = await fetch(`${API}?${q}`);
    }
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const r = (await res.json()) as Raw;
    const d = r.daily;
    const f: Forecast = {
      place,
      fetchedAt: Date.now(),
      current: {
        temp: Math.round(r.current.temperature_2m), humidity: r.current.relative_humidity_2m,
        wind: Math.round(r.current.wind_speed_10m), code: r.current.weather_code,
      },
      days: d.time.map((date, i) => ({
        date,
        tmax: Math.round(d.temperature_2m_max[i]),
        tmin: Math.round(d.temperature_2m_min[i]),
        rainProb: d.precipitation_probability_max[i] ?? 0,
        code: d.weather_code[i],
        humidity: d.relative_humidity_2m_mean?.[i] ?? undefined,
        wind: d.wind_speed_10m_max?.[i] ?? undefined,
      })),
    };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(f));
    } catch {
      /* ignore */
    }
    return f;
  } catch (e) {
    // Hors ligne : dernières prévisions connues du même lieu
    if (cached && same) return cached;
    throw e;
  }
}

/** Position de l'appareil (demande l'autorisation). */
export function locate(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('geo'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ name: '', lat: p.coords.latitude, lon: p.coords.longitude }),
      reject,
      { timeout: 10000, maximumAge: 30 * 60 * 1000 },
    );
  });
}

/** Ville la plus proche de la liste (nom affiché après géolocalisation). */
export function nearestCity(lat: number, lon: number): Place {
  return CITIES.reduce((best, c) => (Math.hypot(c.lat - lat, c.lon - lon) < Math.hypot(best.lat - lat, best.lon - lon) ? c : best));
}

export type Sky = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

/** Codes WMO → type de ciel. */
export function skyOf(code: number): Sky {
  if (code <= 1) return 'clear';
  if (code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'storm';
}

/** Date locale « AAAA-MM-JJ » (sans décalage UTC). */
export const isoDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
