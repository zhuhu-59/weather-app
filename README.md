# Weather Pro

Multi-source weather web app (course Project 2).  
Built with vanilla JS + Chart.js, aligned hourly forecasts across providers, PWA offline cache, favorites, and responsive UI.

**Live:** https://<zhuhu-59>.github.io/weather-app/

---

## Features

- **Three providers:** Open-Meteo, MET Norway, OpenWeather (free endpoints)
- **Hour alignment:** compares next 24h temperature from two providers on the same local-time axis
- **Forecasts:** current weather, next 24h list, next 7 days
- **Timezone aware:** converts provider times to the city’s local timezone
- **Theming:** background color by condition (clear/cloud/rain/snow)
- **Favorites:** save/load cities (localStorage)
- **PWA:** installable, offline snapshot fallback, static/API caching via Service Worker
- **Responsive:** 4-column desktop → 1-column mobile
- **Accessibility basics:** labels, roles, reduced-motion friendly

---

## Tech Stack

- HTML5, CSS3
- JavaScript (no framework)
- Chart.js 4 for the comparison chart
- Service Worker + Cache Storage API
- Open-Meteo Geocoding & Forecast, MET Norway LocationForecast, OpenWeather

---

## Project Structure

/assets
/css/styles.css
/icons/icon-192.png
/icons/icon-512.png
/manifest/manifest.json
/js
/api/metno.js
/api/openmeteo.js
/api/openweather.js
/api/owm-config.js <-- put your OpenWeather API key here
/ui/hourlyChart.js
/utils/time.js
/utils/units.js
main.js
index.html
sw.js

yaml



Configuration
OpenWeather API key

File: js/api/owm-config.js (front-end, visible in code)

Restrict the key in OpenWeather console by domain (e.g., https://<username>.github.io).

Chart.js CDN

If your network blocks CDNs, download the UMD build and reference it locally, and update sw.js cache list.

PWA & Offline
sw.js precaches static assets and uses:

Cache-first for static files

Network-first for API calls, fallback to cache if offline

When all providers fail, the app shows the last saved snapshot from localStorage.

Testing:

Open site over HTTPS

DevTools → Application → Service Workers (should be “activated”)

Toggle offline in Network panel and reload – you should still see the last data

Data Sources & Credits
Open-Meteo: https://open-meteo.com/

MET Norway LocationForecast: https://api.met.no/

OpenWeather: https://openweathermap.org/

Chart.js: https://www.chartjs.org/

For educational use only. Data terms follow each provider.

Accessibility & Responsiveness
Keyboard focusable controls, semantic headings, ARIA roles

Reduced motion respected via prefers-reduced-motion

Grid layout scales from 4 columns (desktop) to 1 column (mobile)

Troubleshooting
404 on GitHub Pages: ensure index.html is in repo root, not inside a nested folder.

Service Worker not updating: DevTools → Application → Service Workers → Unregister, then hard refresh.

API errors: check console; free endpoints have rate limits; restrict or rotate keys if needed.

Icons not showing: verify assets/icons/icon-192.png and icon-512.png exist and match manifest.json.

MIT © Gongze Li