const BASE = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`MET Norway HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

export async function forecast(lat, lon) {
  const u = new URL(BASE);
  u.search = new URLSearchParams({ lat, lon }).toString();
  const j = await getJSON(u.toString());

  const ts = j.properties.timeseries || [];
  if (!ts.length) throw new Error('MET Norway: empty timeseries');

  const now = Date.now();
  let closest = ts[0];
  let minDiff = Math.abs(new Date(ts[0].time).getTime() - now);
  for (const x of ts) {
    const d = Math.abs(new Date(x.time).getTime() - now);
    if (d < minDiff) { minDiff = d; closest = x; }
  }

  function getPrecip(x) {
    return x.data?.next_1_hours?.details?.precipitation_amount
        ?? x.data?.next_6_hours?.details?.precipitation_amount
        ?? 0;
  }

  const current = {
    ts: new Date(closest.time).getTime(),
    tempC: closest.data?.instant?.details?.air_temperature ?? NaN,
    feelsC: closest.data?.instant?.details?.air_temperature,
    humidity: Math.round(closest.data?.instant?.details?.relative_humidity ?? 0),
    windMS: closest.data?.instant?.details?.wind_speed ?? 0,
    precipMM: getPrecip(closest),
    code: 3
  };

  const hourly = ts.map(x => ({
    ts: new Date(x.time).getTime(),
    tempC: x.data?.instant?.details?.air_temperature ?? NaN,
    precipMM: getPrecip(x),
    windMS: x.data?.instant?.details?.wind_speed ?? 0,
    code: 3
  }));

  const daily = [];

  return { provider: 'MET Norway', current, hourly, daily };
}
