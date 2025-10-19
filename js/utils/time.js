export function fmtHour(ts, tz) {
  return new Date(ts).toLocaleString('en-US', {
    hour: '2-digit', hour12: false, timeZone: tz
  });
}

export function fmtDate(tsOrISO, tz) {
  const d = typeof tsOrISO === 'string' ? new Date(tsOrISO) : new Date(tsOrISO);
  return d.toLocaleDateString('en-US', {
    month: 'numeric', day: 'numeric', weekday: 'short', timeZone: tz
  });
}

export function isDaylight(ts, sunriseISOorMs, sunsetISOorMs) {
  const t  = new Date(ts).getTime();
  const sr = new Date(sunriseISOorMs).getTime();
  const ss = new Date(sunsetISOorMs).getTime();
  return t >= sr && t < ss;
}

export function dateYMD(tsOrISO, tz) {
  const d = typeof tsOrISO === 'string' ? new Date(tsOrISO) : new Date(tsOrISO);
  return d.toLocaleDateString('en-CA', { timeZone: tz });
}

function getTzOffsetMs(utcMs, tz) {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(utcMs)).map(p => [p.type, p.value])
  );
  const localAsUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second)
  );
  return localAsUtc - utcMs;
}

export function tzLocalToUtc(isoLocal, tz) {
  const [d, t] = isoLocal.split('T');
  const [Y, M, D] = d.split('-').map(Number);
  const [h, m = 0, s = 0] = t.split(':').map(Number);
  const guessUtc = Date.UTC(Y, M - 1, D, h, m, s);
  const off = getTzOffsetMs(guessUtc, tz);
  return guessUtc - off;
}

export function buildSlots24hUtc(baseTs, tz) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false
  });
  const p = Object.fromEntries(f.formatToParts(baseTs).map(x => [x.type, x.value]));
  let Y = Number(p.year), M = Number(p.month), D = Number(p.day), H = Number(p.hour);
  const min = Number(p.minute), sec = Number(p.second);
  if (min > 0 || sec > 0) H += 1;
  const startUtcMs = tzLocalToUtc(
    `${Y}-${String(M).padStart(2,'0')}-${String(D).padStart(2,'0')}T${String(H).padStart(2,'0')}:00:00`,
    tz
  );
  const slots = new Array(24);
  for (let i = 0; i < 24; i++) slots[i] = startUtcMs + i * 3600_000;
  return slots;
}



  