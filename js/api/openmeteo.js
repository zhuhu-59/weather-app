import { tzLocalToUtc } from '../utils/time.js';

const OM_BASE = 'https://api.open-meteo.com/v1/forecast';
const GEO_BASE = 'https://geocoding-api.open-meteo.com/v1/search';

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Open-Meteo HTTP ${res.status} — ${txt || 'no body'}`);
    }
    return await res.json();
  } finally { clearTimeout(t); }
}

export async function geocode(q) {
  const url = `${GEO_BASE}?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
  const j = await getJSON(url);
  const list = j.results || [];
  return list.map(r => {
    const name = r.name;
    const admin = r.admin1 ? ` · ${r.admin1}` : '';
    const country = r.country || r.country_code || '';
    return {
      name: `${name}${r.admin1 ? `, ${r.admin1}` : ''}${country ? `, ${country}` : ''}`,
      display: `${name}${admin}${country ? ` · ${country}` : ''}`,
      lat: r.latitude,
      lon: r.longitude,
      country: r.country_code || '',
      timezone: r.timezone
    };
  });
}

export async function forecast(lat, lon, tzPref = 'auto') {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timezone: tzPref,
    current: [
      'temperature_2m',
      'apparent_temperature',
      'relative_humidity_2m',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'pressure_msl',
      'uv_index'
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'pressure_msl',
      'uv_index'
    ].join(','),
    daily: [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'weather_code',
      'sunrise',
      'sunset'
    ].join(','),
    forecast_days: 7
  }).toString();

  const j = await getJSON(`${OM_BASE}?${params}`);
  const tz = j.timezone || tzPref || 'UTC';

  const toUTC = (iso) => {
    if (!iso) return null;
    const s = iso.length === 10 ? `${iso}T00:00:00` : iso;
    return tzLocalToUtc(s, tz);
  };

  const current = {
    ts: toUTC(j.current?.time),
    tempC: j.current?.temperature_2m,
    feelsC: j.current?.apparent_temperature,
    humidity: j.current?.relative_humidity_2m,
    windMS: j.current?.wind_speed_10m,
    precipMM: j.current?.precipitation ?? 0,
    code: j.current?.weather_code,
    pressureHPa: j.current?.pressure_msl,
    uvIndex: j.current?.uv_index
  };

  const H = j.hourly || {};
  const hourly = (H.time || []).map((iso, i) => ({
    ts: toUTC(iso),
    tempC: H.temperature_2m?.[i],
    precipMM: H.precipitation?.[i] ?? 0,
    windMS: H.wind_speed_10m?.[i],
    code: H.weather_code?.[i],
    pressureHPa: H.pressure_msl?.[i] ?? null,
    uvIndex: H.uv_index?.[i] ?? null
  }));

  const D = j.daily || {};
  const daily = (D.time || []).map((iso, i) => ({
    date: toUTC(iso),
    tMaxC: D.temperature_2m_max?.[i],
    tMinC: D.temperature_2m_min?.[i],
    precipMM: D.precipitation_sum?.[i] ?? 0,
    code: D.weather_code?.[i],
    sunrise: toUTC(D.sunrise?.[i]),
    sunset: toUTC(D.sunset?.[i])
  }));

  return { provider: 'Open-Meteo', tz, current, hourly, daily };
}




