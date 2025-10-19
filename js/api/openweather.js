import { OWM_API_KEY } from './owm-config.js';

const BASE = 'https://api.openweathermap.org/data/2.5';

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`OpenWeather HTTP ${res.status} — ${txt || 'no body'}`);
    }
    return await res.json();
  } finally { clearTimeout(t); }
}

export async function forecast(lat, lon) {
  const qs = `lat=${lat}&lon=${lon}&units=metric&appid=${OWM_API_KEY}`;

  const cur = await getJSON(`${BASE}/weather?${qs}`);
  const f5 = await getJSON(`${BASE}/forecast?${qs}`);

  const current = {
    ts: cur.dt * 1000,
    tempC: cur.main.temp,
    feelsC: cur.main.feels_like,
    humidity: cur.main.humidity,
    windMS: cur.wind?.speed ?? 0,
    precipMM: (cur.rain?.['1h'] ?? 0) + (cur.snow?.['1h'] ?? 0),
    code: (cur.weather?.[0]?.id ?? 803)
  };

  const hourly = (f5.list || []).map(x => ({
    ts: x.dt * 1000,
    tempC: x.main.temp,
    precipMM: ((x.rain?.['3h'] ?? 0) + (x.snow?.['3h'] ?? 0)) / 3,
    windMS: x.wind?.speed ?? 0,
    code: (x.weather?.[0]?.id ?? 803)
  }));

  const tzOffsetSec = f5.city?.timezone ?? 0;
  const byDay = new Map();
  for (const h of hourly) {
    const localMs = h.ts + tzOffsetSec * 1000;
    const ymd = new Date(localMs).toISOString().slice(0, 10);
    const cur = byDay.get(ymd) || { date: new Date(ymd).getTime(), tMaxC: -Infinity, tMinC: Infinity, precipMM: 0, code: h.code };
    cur.tMaxC = Math.max(cur.tMaxC, h.tempC);
    cur.tMinC = Math.min(cur.tMinC, h.tempC);
    cur.precipMM += h.precipMM * 3;
    cur.code = h.code;
    byDay.set(ymd, cur);
  }
  const daily = Array.from(byDay.values()).slice(0, 7);

  return { provider: 'OpenWeather', current, hourly, daily };
}


