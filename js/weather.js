// ---------- Minimal header live weather (Open-Meteo, all WMO codes) ----------

const WEATHER_ENABLED_KEY = "kotyk-weather";
const WEATHER_PREVIEW_KEY = "kotyk-weather-preview";
const WEATHER_CACHE_KEY = "kotyk-weather-cache";
const WEATHER_CACHE_MS = 45 * 60 * 1000;

const WEATHER_LABELS = {
  "clear-day": "Ясно",
  "partly-day": "Малохмарно",
  "clear-night": "Ясна ніч",
  "partly-night": "Хмарна ніч",
  cloudy: "Похмуро",
  fog: "Туман",
  "fog-rime": "Крижаний туман",
  drizzle: "Мряка",
  "drizzle-ice": "Крижана мряка",
  rain: "Дощ",
  "rain-ice": "Крижаний дощ",
  snow: "Сніг",
  thunder: "Гроза",
  "thunder-hail": "Гроза з градом",
};

const WEATHER_SUN_SVG =
  '<svg class="wb-sun-svg" viewBox="0 0 64 64" fill="none">' +
  '<g class="wb-sun-rays">' +
  '<path d="M32 4v8M32 52v8M4 32h8M52 32h8M12.2 12.2l5.6 5.6M46.2 46.2l5.6 5.6M51.8 12.2l-5.6 5.6M17.8 46.2l-5.6 5.6" stroke-width="2.2" stroke-linecap="round"/>' +
  '</g>' +
  '<circle class="wb-sun-core" cx="32" cy="32" r="14"/>' +
  '</svg>';

const WEATHER_MOON_SVG =
  '<svg class="wb-moon-svg" viewBox="0 0 48 48" fill="none">' +
  '<path class="wb-moon-path" d="M32.5 31.2A14.5 14.5 0 0 1 16.8 15.5a14.4 14.4 0 0 1 1.4-6.2A14.5 14.5 0 1 0 38.7 29.8a14.4 14.4 0 0 1-6.2 1.4Z" stroke-width="2" stroke-linejoin="round"/>' +
  '</svg>';

const WEATHER_CLOUD_SVG =
  '<svg class="wb-cloud-svg" viewBox="0 0 96 42" fill="none">' +
  '<path class="wb-cloud-path" d="M18 36h58c8 0 14-5.4 14-12.2 0-6.2-4.8-11.3-11-12.1C76.7 5.2 70.1 1 62.5 1c-7.9 0-14.6 5-16.8 12.1a11 11 0 0 0-4.7-1c-6.2 0-11.2 4.7-11.8 10.7C22.4 23.2 18 28 18 34v2Z"/>' +
  '</svg>';

const WEATHER_BOLT_SVG =
  '<svg class="wb-bolt-svg" viewBox="0 0 28 44" fill="none">' +
  '<path class="wb-bolt-path" d="M17 2L4 23h9l-2 19 13-22h-9l2-18Z" stroke-width="1.8" stroke-linejoin="round"/>' +
  '</svg>';

const WEATHER_SNOW_SVG =
  '<svg viewBox="0 0 16 16" fill="none">' +
  '<path d="M8 1.5v13M2.4 4.8l11.2 6.4M13.6 4.8L2.4 11.2" stroke-width="1.3" stroke-linecap="round"/>' +
  '</svg>';

const weatherModeButtons = document.querySelectorAll("#weather-mode .seg");
const weatherPreviewSelect = document.getElementById("weather-preview");
const weatherRefreshBtn = document.getElementById("weather-refresh-btn");
const weatherStatusEl = document.getElementById("weather-status");
const weatherCtrlRow = document.getElementById("weather-ctrl-row");
const weatherBgNodes = document.querySelectorAll(".weather-bg");

let weatherRefreshTimer = null;
let weatherFetching = false;
let weatherLastNote = "";

function getWeatherEnabled() {
  try {
    return localStorage.getItem(WEATHER_ENABLED_KEY) !== "off";
  } catch {
    return true;
  }
}

function getWeatherPreview() {
  try {
    return localStorage.getItem(WEATHER_PREVIEW_KEY) || "auto";
  } catch {
    return "auto";
  }
}

function readWeatherCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || "null");
    if (
      raw &&
      typeof raw.code === "number" &&
      (raw.isDay === 0 || raw.isDay === 1) &&
      typeof raw.ts === "number"
    ) {
      return raw;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeWeatherCache(entry) {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // storage unavailable: cache is optional
  }
}

function mapWmoToWeather(code, isDay) {
  const day = Boolean(isDay);
  if (code === 0) {
    return { kind: day ? "clear-day" : "clear-night", sub: "", label: WEATHER_LABELS[day ? "clear-day" : "clear-night"] };
  }
  if (code === 1 || code === 2) {
    return { kind: day ? "partly-day" : "partly-night", sub: "", label: WEATHER_LABELS[day ? "partly-day" : "partly-night"] };
  }
  if (code === 3) {
    return { kind: "cloudy", sub: "", label: WEATHER_LABELS.cloudy };
  }
  if (code === 45) {
    return { kind: "fog", sub: "", label: WEATHER_LABELS.fog };
  }
  if (code === 48) {
    return { kind: "fog", sub: "rime", label: WEATHER_LABELS["fog-rime"] };
  }
  if (code === 51 || code === 53 || code === 55) {
    return { kind: "drizzle", sub: "", label: WEATHER_LABELS.drizzle };
  }
  if (code === 56 || code === 57) {
    return { kind: "drizzle", sub: "ice", label: WEATHER_LABELS["drizzle-ice"] };
  }
  if (code === 61 || code === 63 || code === 65 || code === 80 || code === 81 || code === 82) {
    return { kind: "rain", sub: "", label: WEATHER_LABELS.rain };
  }
  if (code === 66 || code === 67) {
    return { kind: "rain", sub: "ice", label: WEATHER_LABELS["rain-ice"] };
  }
  if (code === 71 || code === 73 || code === 75 || code === 77 || code === 85 || code === 86) {
    return { kind: "snow", sub: "", label: WEATHER_LABELS.snow };
  }
  if (code === 95) {
    return { kind: "thunder", sub: "", label: WEATHER_LABELS.thunder };
  }
  if (code === 96 || code === 99) {
    return { kind: "thunder", sub: "hail", label: WEATHER_LABELS["thunder-hail"] };
  }
  return { kind: day ? "partly-day" : "partly-night", sub: "", label: WEATHER_LABELS[day ? "partly-day" : "partly-night"] };
}

function previewKeyToWeather(key) {
  switch (key) {
    case "clear-day": return { kind: "clear-day", sub: "", label: WEATHER_LABELS["clear-day"] };
    case "partly-day": return { kind: "partly-day", sub: "", label: WEATHER_LABELS["partly-day"] };
    case "clear-night": return { kind: "clear-night", sub: "", label: WEATHER_LABELS["clear-night"] };
    case "partly-night": return { kind: "partly-night", sub: "", label: WEATHER_LABELS["partly-night"] };
    case "cloudy": return { kind: "cloudy", sub: "", label: WEATHER_LABELS.cloudy };
    case "fog": return { kind: "fog", sub: "", label: WEATHER_LABELS.fog };
    case "drizzle": return { kind: "drizzle", sub: "", label: WEATHER_LABELS.drizzle };
    case "rain": return { kind: "rain", sub: "", label: WEATHER_LABELS.rain };
    case "freezing-rain": return { kind: "rain", sub: "ice", label: WEATHER_LABELS["rain-ice"] };
    case "snow": return { kind: "snow", sub: "", label: WEATHER_LABELS.snow };
    case "thunder": return { kind: "thunder", sub: "", label: WEATHER_LABELS.thunder };
    case "hail": return { kind: "thunder", sub: "hail", label: WEATHER_LABELS["thunder-hail"] };
    default: return null;
  }
}

function clockFallbackWeather() {
  const hour = new Date().getHours();
  const isDay = hour >= 6 && hour < 20;
  return mapWmoToWeather(0, isDay ? 1 : 0);
}

function makeStarsMarkup(count, compact) {
  const spots = compact
    ? [[18, 22, 1], [36, 16, 0], [54, 62, 1], [70, 26, 0], [84, 52, 1], [62, 42, 0]]
    : [[18, 24, 0], [28, 62, 1], [39, 20, 1], [48, 44, 0], [58, 22, 0], [67, 64, 1], [76, 26, 1], [86, 56, 0], [92, 20, 0]];
  let out = "";
  for (let i = 0; i < Math.min(count, spots.length); i += 1) {
    const [x, y, star] = spots[i];
    const delay = (i * 0.45).toFixed(2);
    const dur = (2.4 + (i % 3) * 0.7).toFixed(1);
    const cls = star ? "wb-star" : "wb-star-dot";
    out += `<span class="${cls}" style="left:${x}%;top:${y}%;animation-delay:${delay}s;animation-duration:${dur}s"></span>`;
  }
  return out;
}

function makeDropsMarkup(count, heavy) {
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const left = Math.round(4 + (i * (92 / count)) + ((i % 2) * 2));
    const delay = ((i * 0.19) % 1.4).toFixed(2);
    const dur = (heavy ? 0.62 + (i % 3) * 0.12 : 1.05 + (i % 3) * 0.18).toFixed(2);
    const len = heavy ? 13 + (i % 2) * 5 : 9 + (i % 2) * 3;
    out += `<span class="wb-drop" style="left:${left}%;height:${len}px;animation-delay:-${delay}s;animation-duration:${dur}s"></span>`;
  }
  return out;
}

function makeRipplesMarkup(count) {
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const left = Math.round(14 + i * (74 / count));
    const delay = (i * 0.55).toFixed(2);
    out += `<span class="wb-ripple" style="left:${left}%;animation-delay:${delay}s"></span>`;
  }
  return out;
}

function makeSnowMarkup(compact) {
  const count = compact ? 8 : 14;
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const left = Math.round(5 + i * (90 / count));
    const delay = ((i * 0.42) % 3.2).toFixed(2);
    const dur = (3.4 + (i % 4) * 0.75).toFixed(2);
    const flake = i % 3 === 0;
    if (flake) {
      out += `<span class="wb-flake" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s">${WEATHER_SNOW_SVG}</span>`;
    } else {
      const size = i % 2 === 0 ? 4 : 3;
      out += `<span class="wb-snow-dot" style="left:${left}%;width:${size}px;height:${size}px;animation-delay:-${delay}s;animation-duration:${dur}s"></span>`;
    }
  }
  return out;
}

function makeHailMarkup(compact) {
  const count = compact ? 5 : 8;
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const left = Math.round(8 + i * (84 / count));
    const delay = ((i * 0.23) % 1.1).toFixed(2);
    const dur = (0.58 + (i % 3) * 0.08).toFixed(2);
    out += `<span class="wb-hail" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s"></span>`;
  }
  return out;
}

function buildWeatherMarkup(kind, sub, compact) {
  switch (kind) {
    case "clear-day":
      return `<div class="wb-sun">${WEATHER_SUN_SVG}</div><span class="wb-sun-glow"></span>`;
    case "partly-day":
      return `<div class="wb-sun wb-sun-peek">${WEATHER_SUN_SVG}</div><div class="wb-cloud wb-c1">${WEATHER_CLOUD_SVG}</div>`;
    case "clear-night":
      return `<div class="wb-moon">${WEATHER_MOON_SVG}</div>${makeStarsMarkup(9, compact)}`;
    case "partly-night":
      return `<div class="wb-moon wb-moon-peek">${WEATHER_MOON_SVG}</div>${makeStarsMarkup(6, compact)}<div class="wb-cloud wb-c1 wb-cloud-night">${WEATHER_CLOUD_SVG}</div>`;
    case "cloudy":
      return `<div class="wb-cloud wb-c1">${WEATHER_CLOUD_SVG}</div><div class="wb-cloud wb-c2">${WEATHER_CLOUD_SVG}</div><div class="wb-cloud wb-c3">${WEATHER_CLOUD_SVG}</div>`;
    case "fog":
      return (
        '<span class="wb-mist wb-m1"></span>' +
        '<span class="wb-mist wb-m2"></span>' +
        '<span class="wb-mist wb-m3"></span>' +
        (sub === "rime" ? makeStarsMarkup(4, compact) : "")
      );
    case "drizzle":
      return `<div class="wb-cloud wb-c1 wb-cloud-soft">${WEATHER_CLOUD_SVG}</div>${makeDropsMarkup(compact ? 7 : 12, false)}`;
    case "rain":
      return `<div class="wb-cloud wb-c1 wb-cloud-soft">${WEATHER_CLOUD_SVG}</div><div class="wb-cloud wb-c2 wb-cloud-soft">${WEATHER_CLOUD_SVG}</div>${makeDropsMarkup(compact ? 11 : 18, true)}${makeRipplesMarkup(compact ? 3 : 5)}`;
    case "snow":
      return makeSnowMarkup(compact);
    case "thunder":
      return (
        `<div class="wb-flash"></div>` +
        `<div class="wb-cloud wb-c1 wb-cloud-storm">${WEATHER_CLOUD_SVG}</div>` +
        `<div class="wb-cloud wb-c2 wb-cloud-storm">${WEATHER_CLOUD_SVG}</div>` +
        `<div class="wb-bolt">${WEATHER_BOLT_SVG}</div>` +
        makeDropsMarkup(compact ? 10 : 16, true) +
        (sub === "hail" ? makeHailMarkup(compact) : "")
      );
    default:
      return "";
  }
}

function renderWeatherState(info, noteText) {
  const root = document.documentElement;
  const enabled = getWeatherEnabled();
  const isMinimal = root.dataset.style === "minimal";
  root.dataset.weather = enabled ? "on" : "off";

  if (!enabled || !isMinimal || !info) {
    delete root.dataset.weatherKind;
    delete root.dataset.weatherSub;
    weatherBgNodes.forEach((node) => {
      if (node.innerHTML) node.innerHTML = "";
      node.dataset.renderedKey = "";
    });
  } else {
    root.dataset.weatherKind = info.kind;
    if (info.sub) root.dataset.weatherSub = info.sub;
    else delete root.dataset.weatherSub;
    weatherBgNodes.forEach((node) => {
      const compact = node.classList.contains("weather-bg-side");
      const markup = buildWeatherMarkup(info.kind, info.sub, compact);
      if (node.dataset.renderedKey !== `${info.kind}|${info.sub}`) {
        node.innerHTML = markup;
        node.dataset.renderedKey = `${info.kind}|${info.sub}`;
      }
    });
  }

  weatherModeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.weatherMode === (enabled ? "on" : "off"));
  });
  if (weatherPreviewSelect) {
    weatherPreviewSelect.value = getWeatherPreview();
    weatherPreviewSelect.disabled = !enabled;
  }
  if (weatherRefreshBtn) weatherRefreshBtn.disabled = !enabled || weatherFetching;
  if (weatherCtrlRow) weatherCtrlRow.classList.toggle("is-disabled", !enabled);
  if (weatherStatusEl) {
    weatherStatusEl.textContent = enabled ? noteText || weatherLastNote : "Погоду в шапці вимкнено.";
  }
}

function formatWeatherTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatLiveStatus(info, entry) {
  const temp = typeof entry.temp === "number" ? ` · ${entry.temp > 0 ? "+" : ""}${Math.round(entry.temp)}°C` : "";
  return `Зараз: ${info.label}${temp} · оновлено о ${formatWeatherTime(entry.ts)}`;
}

async function fetchOpenMeteoByCoords(lat, lon) {
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), 8000);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(3))}` +
      `&longitude=${encodeURIComponent(lon.toFixed(3))}` +
      `&current=temperature_2m,weather_code,is_day&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const current = data && data.current;
    if (!current || typeof current.weather_code !== "number") throw new Error("Invalid weather payload");
    const entry = {
      lat,
      lon,
      code: current.weather_code,
      isDay: current.is_day ? 1 : 0,
      temp: typeof current.temperature_2m === "number" ? current.temperature_2m : null,
      ts: Date.now(),
    };
    writeWeatherCache(entry);
    return entry;
  } finally {
    clearTimeout(abortTimer);
  }
}

function getCurrentPositionOnce() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("no-geo"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 30 * 60 * 1000 }
    );
  });
}

async function loadHeaderWeather(force = false) {
  if (!getWeatherEnabled()) {
    weatherLastNote = "Погоду в шапці вимкнено.";
    renderWeatherState(null, weatherLastNote);
    return;
  }
  if (document.documentElement.dataset.style !== "minimal") {
    renderWeatherState(null, weatherLastNote);
    return;
  }

  const preview = getWeatherPreview();
  const previewInfo = previewKeyToWeather(preview);
  if (previewInfo) {
    weatherLastNote = `Перегляд: ${previewInfo.label}`;
    renderWeatherState(previewInfo, weatherLastNote);
    return;
  }

  const cached = readWeatherCache();
  if (cached && !force && Date.now() - cached.ts < WEATHER_CACHE_MS) {
    const info = mapWmoToWeather(cached.code, cached.isDay);
    weatherLastNote = formatLiveStatus(info, cached);
    renderWeatherState(info, weatherLastNote);
    return;
  }

  if (weatherFetching) return;
  weatherFetching = true;
  if (cached) {
    const cachedInfo = mapWmoToWeather(cached.code, cached.isDay);
    weatherLastNote = `${formatLiveStatus(cachedInfo, cached)} (оновлення…)`;
    renderWeatherState(cachedInfo, weatherLastNote);
  } else {
    const fallback = clockFallbackWeather();
    weatherLastNote = "Визначаємо погоду…";
    renderWeatherState(fallback, weatherLastNote);
  }

  try {
    let coords = null;
    try {
      coords = await getCurrentPositionOnce();
    } catch {
      if (cached && typeof cached.lat === "number" && typeof cached.lon === "number") {
        coords = { lat: cached.lat, lon: cached.lon };
      }
    }

    if (!coords) {
      const fallback = clockFallbackWeather();
      weatherLastNote = "Немає доступу до геолокації — показано день/ніч за часом.";
      weatherFetching = false;
      renderWeatherState(fallback, weatherLastNote);
      return;
    }

    const entry = await fetchOpenMeteoByCoords(coords.lat, coords.lon);
    const info = mapWmoToWeather(entry.code, entry.isDay);
    weatherLastNote = formatLiveStatus(info, entry);
    weatherFetching = false;
    renderWeatherState(info, weatherLastNote);
  } catch {
    weatherFetching = false;
    if (cached) {
      const info = mapWmoToWeather(cached.code, cached.isDay);
      weatherLastNote = `Офлайн: ${info.label}`;
      renderWeatherState(info, weatherLastNote);
    } else {
      const fallback = clockFallbackWeather();
      weatherLastNote = "Не вдалося завантажити погоду — показано день/ніч за часом.";
      renderWeatherState(fallback, weatherLastNote);
    }
  }
}

function scheduleWeatherRefresh() {
  clearInterval(weatherRefreshTimer);
  weatherRefreshTimer = setInterval(() => {
    if (!document.hidden && getWeatherEnabled() && getWeatherPreview() === "auto" && document.documentElement.dataset.style === "minimal") {
      loadHeaderWeather(false);
    }
  }, WEATHER_CACHE_MS);
}

weatherModeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    try {
      localStorage.setItem(WEATHER_ENABLED_KEY, btn.dataset.weatherMode);
    } catch {
      // storage unavailable: preference lasts for this session
    }
    if (btn.dataset.weatherMode === "off") {
      weatherLastNote = "Погоду в шапці вимкнено.";
      renderWeatherState(null, weatherLastNote);
    } else {
      loadHeaderWeather(false);
    }
  });
});

if (weatherPreviewSelect) {
  weatherPreviewSelect.addEventListener("change", () => {
    try {
      localStorage.setItem(WEATHER_PREVIEW_KEY, weatherPreviewSelect.value);
    } catch {
      // storage unavailable
    }
    weatherBgNodes.forEach((node) => { node.dataset.renderedKey = ""; });
    loadHeaderWeather(false);
  });
}

if (weatherRefreshBtn) {
  weatherRefreshBtn.addEventListener("click", () => {
    try {
      localStorage.setItem(WEATHER_PREVIEW_KEY, "auto");
    } catch {
      // storage unavailable
    }
    if (weatherPreviewSelect) weatherPreviewSelect.value = "auto";
    weatherBgNodes.forEach((node) => { node.dataset.renderedKey = ""; });
    loadHeaderWeather(true);
  });
}

document.querySelectorAll("#style-mode .seg").forEach((btn) => {
  btn.addEventListener("click", () => {
    setTimeout(() => {
      weatherBgNodes.forEach((node) => { node.dataset.renderedKey = ""; });
      loadHeaderWeather(false);
    }, 0);
  });
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && getWeatherEnabled() && document.documentElement.dataset.style === "minimal") {
    loadHeaderWeather(false);
  }
});

scheduleWeatherRefresh();
loadHeaderWeather(false);
