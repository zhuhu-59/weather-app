export function cToUnit(c, unit) {
    if (unit === 'F') return c * 9/5 + 32;
    if (unit === 'K') return c + 273.15;
    return c;
  }
  export function formatTemp(c, unit = 'C') {
    const v = cToUnit(c, unit);
    return Math.round(v);
  }
  export function msToKmh(ms) { return ms * 3.6; }
  export function formatWind(ms) { return `${Math.round(ms)} m/s`; }
  export function formatPrecip(mm) { return `${Math.round(mm)} mm`; }
