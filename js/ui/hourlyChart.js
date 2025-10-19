import { cToUnit } from '../utils/units.js';
import { fmtHour } from '../utils/time.js';
export { buildSlots24hUtc as buildSlots24h } from '../utils/time.js';

let chart = null;

export function ensureCompareUI(container) {
  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
      <div class="muted">Compare next 24h temperature</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <label>Series A</label>
        <select id="cmpA"></select>
        <label>Series B</label>
        <select id="cmpB"></select>
      </div>
    </div>
    <div class="hourly-wrap"><canvas id="hourly-canvas"></canvas></div>
    <div id="hourly-fallback" class="skeleton" style="margin-top:6px;"></div>
  `;
}

export function initChart(canvasEl, unit, tz) {
  if (chart) { chart.destroy(); chart = null; }
  chart = new Chart(canvasEl.getContext('2d'), {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      animation: false,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top' },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}°${unit}` } }
      },
      scales: {
        x: { title: { display: true, text: `Local time (${tz})` } },
        y: { title: { display: true, text: `Temperature (°${unit})` } }
      }
    }
  });
  return chart;
}

export function mapSeriesToSlots(hourly, slots, tz, unit) {
  const TOL = 45 * 60 * 1000;
  const MAX_GAP = 3 * 3600 * 1000;
  const arr = (hourly || []).map(h => ({ ts: h.ts, v: h.tempC })).sort((a, b) => a.ts - b.ts);

  function floorIdx(ts) {
    let lo = 0, hi = arr.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid].ts <= ts) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }

  const labels = slots.map(ts => fmtHour(ts, tz));
  const values = slots.map(ts => {
    if (!arr.length) return null;
    const i = floorIdx(ts);
    const left  = i >= 0 ? arr[i] : null;
    const right = (i + 1 < arr.length) ? arr[i + 1] : null;

    if (left  && Math.abs(left.ts  - ts) <= TOL)  return Number(cToUnit(left.v,  unit).toFixed(1));
    if (right && Math.abs(right.ts - ts) <= TOL)  return Number(cToUnit(right.v, unit).toFixed(1));

    if (left && right) {
      const gap = right.ts - left.ts;
      if (gap > 0 && gap <= MAX_GAP && left.ts <= ts && ts <= right.ts) {
        const ratio = (ts - left.ts) / gap;
        const v = left.v + (right.v - left.v) * ratio;
        return Number(cToUnit(v, unit).toFixed(1));
      }
    }
    return null;
  });

  return { labels, values };
}

export function updateHourlyChart({ unit, tz, slots, seriesA, seriesB }) {
  if (!chart) return;
  chart.data.labels = seriesA.labels;
  chart.data.datasets = [
    { label: seriesA.label, data: seriesA.values, spanGaps: true },
    { label: seriesB.label, data: seriesB.values, spanGaps: true }
  ];
  chart.options.scales.y.title.text = `Temperature (°${unit})`;
  chart.options.scales.x.title.text = `Local time (${tz})`;
  chart.update();
}
