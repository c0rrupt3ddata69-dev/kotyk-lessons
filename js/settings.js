// ---------- Theme (auto / light / dark) ----------

const THEME_KEY = "kotyk-theme";
const themeButtons = document.querySelectorAll("#theme-mode .seg");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const lightQuery = window.matchMedia("(prefers-color-scheme: light)");

function getThemeMode() {
  try {
    return localStorage.getItem(THEME_KEY) || "auto";
  } catch {
    return "auto";
  }
}

function getStyleMode() {
  try {
    return localStorage.getItem("kotyk-style") === "minimal" ? "minimal" : "classic";
  } catch {
    return "classic";
  }
}

function updateThemeColorMeta(light, styleMode) {
  if (!themeColorMeta) return;
  themeColorMeta.content = styleMode === "minimal"
    ? (light ? "#fdf5f8" : "#1e161d")
    : (light ? "#c93573" : "#0f0f11");
}

function applyTheme() {
  const mode = getThemeMode();
  const light = mode === "light" || (mode === "auto" && lightQuery.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  updateThemeColorMeta(light, getStyleMode());
  themeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.themeMode === mode);
  });
}

themeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(THEME_KEY, button.dataset.themeMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyTheme();
  });
});
lightQuery.addEventListener("change", applyTheme);
applyTheme();

// ---------- Visual style (classic / minimal) ----------

const STYLE_KEY = "kotyk-style";
const styleButtons = document.querySelectorAll("#style-mode .seg");

function applyStyle(syncCat = true) {
  const styleMode = getStyleMode();
  document.documentElement.dataset.style = styleMode;
  const light = document.documentElement.dataset.theme === "light";
  updateThemeColorMeta(light, styleMode);
  styleButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.styleMode === styleMode);
  });
  if (syncCat) updateCat();
  if (typeof updateTabIndicator === "function") updateTabIndicator();
}

styleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(STYLE_KEY, button.dataset.styleMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyStyle();
  });
});
applyStyle(false);

// ---------- Minimal fine-tuning: corner shape & glass effect ----------

const SHAPE_SCALE_KEY = "kotyk-shape-scale";
const SHAPE_PRESETS = { sharp: 30, soft: 100, round: 145 };
const shapeButtons = document.querySelectorAll("#shape-mode .seg");
const shapeRange = document.getElementById("shape-range");
const shapeValueEl = document.getElementById("shape-value");

const GLASS_MODE_KEY = "kotyk-glass-mode";
const GLASS_AMT_KEY = "kotyk-glass-amt";
const GLASS_PRESETS = { off: 0, soft: 55, strong: 90 };
const glassButtons = document.querySelectorAll("#glass-mode .seg");
const glassRange = document.getElementById("glass-range");
const glassValueEl = document.getElementById("glass-value");
const glassTuneRow = document.getElementById("glass-tune-row");

function clampNum(value, min, max, fallback) {
  const n = value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}

function getShapeScale() {
  try {
    return clampNum(localStorage.getItem(SHAPE_SCALE_KEY), 0, 160, SHAPE_PRESETS.soft);
  } catch {
    return SHAPE_PRESETS.soft;
  }
}

function shapePresetFor(scale) {
  if (scale <= 55) return "sharp";
  if (scale >= 125) return "round";
  return "soft";
}

function applyShape(scaleValue) {
  const scale = clampNum(scaleValue, 0, 160, SHAPE_PRESETS.soft);
  const preset = shapePresetFor(scale);
  const root = document.documentElement;
  root.dataset.shape = preset;
  root.style.setProperty("--min-r-scale", (scale / 100).toFixed(2));
  shapeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.shapeMode === preset);
  });
  if (shapeRange) shapeRange.value = String(scale);
  if (shapeValueEl) shapeValueEl.textContent = `${scale}%`;
}

shapeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const scale = SHAPE_PRESETS[button.dataset.shapeMode] ?? SHAPE_PRESETS.soft;
    try {
      localStorage.setItem(SHAPE_SCALE_KEY, String(scale));
    } catch {
      // storage unavailable: applies for this session only
    }
    applyShape(scale);
  });
});
if (shapeRange) {
  shapeRange.addEventListener("input", () => {
    const scale = clampNum(shapeRange.value, 0, 160, SHAPE_PRESETS.soft);
    try {
      localStorage.setItem(SHAPE_SCALE_KEY, String(scale));
    } catch {
      // storage unavailable
    }
    applyShape(scale);
  });
}
applyShape(getShapeScale());

function getGlassMode() {
  try {
    const mode = localStorage.getItem(GLASS_MODE_KEY);
    return mode === "soft" || mode === "strong" ? mode : "off";
  } catch {
    return "off";
  }
}

function getGlassAmt(mode) {
  try {
    const stored = clampNum(localStorage.getItem(GLASS_AMT_KEY), 10, 100, NaN);
    if (Number.isFinite(stored)) return stored;
  } catch {
    // ignore storage read errors
  }
  return mode === "strong" ? GLASS_PRESETS.strong : GLASS_PRESETS.soft;
}

function glassModeForAmt(amt) {
  return amt >= 75 ? "strong" : "soft";
}

function applyGlass(mode, amt) {
  const safeMode = mode === "soft" || mode === "strong" ? mode : "off";
  const safeAmt = safeMode === "off" ? 0 : clampNum(amt, 10, 100, GLASS_PRESETS[safeMode]);
  const root = document.documentElement;
  root.dataset.glass = safeMode;
  root.style.setProperty("--min-glass-amt", String(safeAmt));
  glassButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.glassMode === safeMode);
  });
  if (glassRange) {
    glassRange.disabled = safeMode === "off";
    glassRange.value = String(safeMode === "off" ? getGlassAmt("soft") : safeAmt);
  }
  if (glassValueEl) glassValueEl.textContent = `${safeAmt}%`;
  if (glassTuneRow) glassTuneRow.classList.toggle("is-disabled", safeMode === "off");
}

glassButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const mode = button.dataset.glassMode;
    const amt = mode === "off" ? 0 : GLASS_PRESETS[mode];
    try {
      localStorage.setItem(GLASS_MODE_KEY, mode);
      if (mode !== "off") localStorage.setItem(GLASS_AMT_KEY, String(amt));
    } catch {
      // storage unavailable
    }
    applyGlass(mode, amt);
  });
});
if (glassRange) {
  glassRange.addEventListener("input", () => {
    const amt = clampNum(glassRange.value, 10, 100, GLASS_PRESETS.soft);
    const mode = glassModeForAmt(amt);
    try {
      localStorage.setItem(GLASS_MODE_KEY, mode);
      localStorage.setItem(GLASS_AMT_KEY, String(amt));
    } catch {
      // storage unavailable
    }
    applyGlass(mode, amt);
  });
}
{
  const initialGlass = getGlassMode();
  applyGlass(initialGlass, initialGlass === "off" ? 0 : getGlassAmt(initialGlass));
}

// ---------- Calendar working hours ----------

const calStartSelect = document.getElementById("cal-start-select");
const calEndSelect = document.getElementById("cal-end-select");
const calHoursHint = document.getElementById("cal-hours-hint");

function formatHourOption(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function updateCalHoursHint() {
  if (!calHoursHint) return;
  const hiddenCount = lessons.filter((lesson) => {
    const startMin = timeToMinutes(lesson.startTime);
    return startMin < CAL_START_HOUR * 60 || startMin + lesson.durationMin > CAL_END_HOUR * 60;
  }).length;
  calHoursHint.textContent = hiddenCount > 0
    ? `Поза діапазоном зараз ${hiddenCount} урок(ів) — вони збережені, але приховані з сітки.`
    : "Уроки поза цим діапазоном зберігаються, але не показуються в сітці.";
}

function initCalHoursControls() {
  if (!calStartSelect || !calEndSelect) return;
  calStartSelect.innerHTML = "";
  for (let h = 6; h <= 14; h += 1) {
    calStartSelect.append(new Option(formatHourOption(h), String(h)));
  }
  calEndSelect.innerHTML = "";
  for (let h = 16; h <= 24; h += 1) {
    calEndSelect.append(new Option(formatHourOption(h), String(h)));
  }
  calStartSelect.value = String(CAL_START_HOUR);
  calEndSelect.value = String(CAL_END_HOUR);
  updateCalHoursHint();

  function applyCalHoursChange() {
    let start = Number(calStartSelect.value);
    let end = Number(calEndSelect.value);
    if (end - start < 4) {
      if (this === calStartSelect) end = Math.min(24, start + 4);
      else start = Math.max(6, end - 4);
      calStartSelect.value = String(start);
      calEndSelect.value = String(end);
    }
    CAL_START_HOUR = start;
    CAL_END_HOUR = end;
    HOUR_PX = computeHourPx();
    try {
      localStorage.setItem(CAL_HOURS_KEY, JSON.stringify({ start, end }));
    } catch {
      // storage unavailable: applies for this session only
    }
    updateCalHoursHint();
    renderCalendar();
    showToast(`Години календаря: ${formatHourOption(start)}–${formatHourOption(end)}`);
  }

  calStartSelect.addEventListener("change", applyCalHoursChange);
  calEndSelect.addEventListener("change", applyCalHoursChange);
}
initCalHoursControls();

// ---------- Page zoom (allowed / locked) ----------

const ZOOM_KEY = "kotyk-zoom";
const zoomButtons = document.querySelectorAll("#zoom-mode .seg");
const viewportMeta = document.querySelector('meta[name="viewport"]');
const VIEWPORT_BASE = "width=device-width, initial-scale=1, viewport-fit=cover";

function zoomLocked() {
  return document.documentElement.dataset.zoom === "off";
}

function applyZoom(value) {
  const off = value === "off";
  document.documentElement.dataset.zoom = off ? "off" : "on";
  viewportMeta.content = off
    ? `${VIEWPORT_BASE}, maximum-scale=1, user-scalable=no`
    : VIEWPORT_BASE;
  zoomButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.zoomMode === (off ? "off" : "on"));
  });
}

zoomButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(ZOOM_KEY, button.dataset.zoomMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyZoom(button.dataset.zoomMode);
  });
});

// iOS Safari ignores user-scalable=no, so the pinch gesture is blocked here too
function blockZoom(event) {
  if (zoomLocked()) event.preventDefault();
}
document.addEventListener("gesturestart", blockZoom, { passive: false });
document.addEventListener("gesturechange", blockZoom, { passive: false });
document.addEventListener("touchmove", (event) => {
  if (event.touches.length > 1) blockZoom(event);
}, { passive: false });
// laptop: trackpad pinch and Ctrl + wheel arrive as wheel events with ctrlKey
document.addEventListener("wheel", (event) => {
  if (event.ctrlKey) blockZoom(event);
}, { passive: false });

let storedZoom = null;
try {
  storedZoom = localStorage.getItem(ZOOM_KEY);
} catch {
  storedZoom = null;
}
applyZoom(storedZoom);

// ---------- Cat mascot ----------

const CAT_KEY = "kotyk-cat";
const catLayer = document.getElementById("cat-layer");
const catActor = document.getElementById("cat-actor");
const catHop = document.getElementById("cat-hop");
const catFlip = document.getElementById("cat-flip");
const catSvg = document.getElementById("cat-mascot");
const catBall = document.getElementById("cat-ball");
const catModeButtons = document.querySelectorAll("#cat-mode .seg");

// what the cat does next (weights), and for how long (ms)
const CAT_PLAN = {
  walk: [["walk", 3], ["sit", 3], ["run", 1.2], ["play", 1.3]],
  run: [["walk", 3], ["sit", 1]],
  sit: [["lick", 3], ["wash", 3], ["walk", 3], ["sleep", 0.8]],
  lick: [["sit", 2], ["walk", 3]],
  wash: [["sit", 2], ["walk", 3]],
  play: [["walk", 1]],
  hunt: [["sit", 2], ["walk", 2]],
  sleep: [["walk", 1]],
};
const CAT_DURATION = {
  walk: [4000, 9000],
  run: [1800, 3200],
  sit: [2500, 4500],
  lick: [3200, 5200],
  wash: [3200, 5200],
  play: [3400, 3400],
  hunt: [3000, 3000],
  sleep: [6000, 11000],
};

const cat = { x: 12, dir: 1, state: "sit", speed: 0, raf: null, last: 0, timer: null, running: false };
let catMode = "front";

function catWidth() {
  return isDesktop() ? 150 : 112;
}

function catBounds() {
  const min = isDesktop() ? 262 : 6;
  return { min, max: Math.max(min, window.innerWidth - catWidth() - 6) };
}

function placeCat() {
  catActor.style.transform = `translateX(${Math.round(cat.x)}px)`;
  catFlip.style.transform = cat.dir < 0 ? "scaleX(-1)" : "";
}

function setCatPose(pose, speed = "walk") {
  catSvg.dataset.pose = pose;
  catSvg.dataset.speed = speed;
  catActor.dataset.pose = pose;
}

function weightedPick(list) {
  const total = list.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [name, weight] of list) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return list[0][0];
}

function catTick(now) {
  const seconds = Math.min(0.05, (now - cat.last) / 1000);
  cat.last = now;
  const { min, max } = catBounds();
  cat.x += cat.dir * cat.speed * seconds;
  if (cat.x <= min) {
    cat.x = min;
    cat.dir = 1;
  } else if (cat.x >= max) {
    cat.x = max;
    cat.dir = -1;
  }
  placeCat();
  cat.raf = requestAnimationFrame(catTick);
}

function startCatMoving() {
  if (cat.raf) return;
  cat.last = performance.now();
  cat.raf = requestAnimationFrame(catTick);
}

function stopCatMoving() {
  if (cat.raf) cancelAnimationFrame(cat.raf);
  cat.raf = null;
}

function resetCatProps() {
  cat.round = (cat.round || 0) + 1; // cancels delayed steps of the previous action
  catHop.classList.remove("hopping");
  catBall.classList.remove("show", "roll");
}

// run a step later, unless the cat has switched to something else
function catLater(ms, step) {
  const round = cat.round;
  setTimeout(() => {
    if (cat.running && cat.round === round) step();
  }, ms);
}

const LEAP_MS = 750; // the same as cat-hop and leap-tilt in style.css

function catLeap() {
  setCatPose("jump");
  catHop.classList.add("hopping");
  cat.speed = (catWidth() * 1.1) / (LEAP_MS / 1000);
  startCatMoving();
  catLater(LEAP_MS, () => {
    stopCatMoving();
    catHop.classList.remove("hopping");
    setCatPose("sit");
  });
}

// ----- butterflies -----

const BUTTERFLY_SVG =
  '<svg viewBox="0 0 26 22"><g class="wing"><path d="M13,10 C8,0 0,1 2,8 C3,12 9,12 13,11 C8,12 4,15 6,19 C9,22 12,17 13,12"/>' +
  '<path d="M13,10 C18,0 26,1 24,8 C23,12 17,12 13,11 C18,12 22,15 20,19 C17,22 14,17 13,12"/></g>' +
  '<path d="M13,7 V16 M13,7 L10,3 M13,7 L16,3"/></svg>';

// points are [x, height above the bottom, moment 0..1]
function flyButterfly(points, duration) {
  const node = el("div", "butterfly");
  node.innerHTML = BUTTERFLY_SVG;
  catLayer.append(node);
  const flight = node.animate(
    points.map(([x, y, offset]) => ({ transform: `translate(${x}px, ${-y}px)`, offset })),
    { duration, fill: "both", easing: "linear" }
  );
  flight.onfinish = () => node.remove();
}

// just passing by, fluttering up and down
function passingButterfly() {
  const fromLeft = Math.random() < 0.5;
  const start = fromLeft ? -40 : window.innerWidth + 10;
  const end = fromLeft ? window.innerWidth + 10 : -40;
  const points = [];
  for (let i = 0; i <= 8; i++) {
    points.push([start + ((end - start) * i) / 8, 50 + (i % 2) * 35 + Math.random() * 30, i / 8]);
  }
  flyButterfly(points, 8000 + Math.random() * 3000);
}

// the butterfly hovers in front of the cat, the cat crouches and leaps, the butterfly escapes upwards
function catHuntSequence() {
  const { min, max } = catBounds();
  const width = catWidth();
  if ((cat.dir > 0 ? max - cat.x : cat.x - min) < width * 1.2) cat.dir *= -1;
  placeCat();
  const x = cat.x + width / 2 + cat.dir * width * 1.2;
  const high = width * 0.8;
  const edge = cat.dir > 0 ? window.innerWidth + 10 : -40;
  flyButterfly([
    [edge, high + 50, 0],
    [x + cat.dir * 40, high - 15, 0.25],
    [x, high, 0.42],
    [x - cat.dir * 8, high + 10, 0.52],
    [x + cat.dir * 20, high + 110, 0.68],
    [edge, high + 170, 1],
  ], 4200);
  setCatPose("play");
  catLater(1750, catLeap);
}

function scheduleButterfly() {
  setTimeout(() => {
    if (cat.running && !catLayer.querySelector(".butterfly")) {
      const awake = cat.state === "walk" || cat.state === "sit";
      if (awake && Math.random() < 0.5) startCatState("hunt");
      else passingButterfly();
    }
    scheduleButterfly();
  }, 9000 + Math.random() * 14000);
}
scheduleButterfly();

// the cat chases a ball of yarn, crouches, pounces and the ball rolls away
function catPlaySequence() {
  const { min, max } = catBounds();
  const room = cat.dir > 0 ? max - cat.x : cat.x - min;
  if (room < 190) cat.dir *= -1;
  const width = catWidth();
  const ballX = cat.dir > 0 ? cat.x + width + 26 : cat.x - 26 - 22;

  catBall.classList.remove("roll");
  catBall.style.left = `${Math.max(0, ballX)}px`;
  catBall.classList.add("show");
  setCatPose("play", "walk");

  catLater(1700, () => {
    catBall.style.setProperty("--roll", `${cat.dir * 90}px`);
    catBall.style.setProperty("--spin", `${cat.dir * 520}deg`);
    catBall.classList.add("roll");
    catLeap();
  });
  return CAT_DURATION.play[0];
}

function startCatState(name) {
  clearTimeout(cat.timer);
  resetCatProps();
  cat.state = name;
  const [shortest, longest] = CAT_DURATION[name];
  let duration = shortest + Math.random() * (longest - shortest);

  if (name === "walk" || name === "run") {
    if (name === "walk" && Math.random() < 0.35) cat.dir *= -1;
    setCatPose("walk", name);
    cat.speed = name === "run" ? 105 : 34;
    startCatMoving();
  } else {
    stopCatMoving();
    if (name === "sleep") cat.dir = 1;
    if (name === "play") duration = catPlaySequence();
    else if (name === "hunt") catHuntSequence();
    else setCatPose(name);
  }
  placeCat();
  cat.timer = setTimeout(() => startCatState(weightedPick(CAT_PLAN[name])), duration);
}

function updateCat() {
  const minimal = document.documentElement.dataset.style === "minimal";
  const active = !minimal && catMode !== "off" && motionOn() && !document.hidden && !shotMode;
  if (active && !cat.running) {
    cat.running = true;
    const { min, max } = catBounds();
    cat.x = Math.max(min, Math.min(max, cat.x));
    startCatState(cat.state === "play" || cat.state === "hunt" ? "sit" : cat.state);
  } else if (!active && cat.running) {
    cat.running = false;
    clearTimeout(cat.timer);
    stopCatMoving();
    resetCatProps();
    catLayer.querySelectorAll(".butterfly").forEach((node) => node.remove());
  }
}

function applyCatMode() {
  let stored = null;
  try {
    stored = localStorage.getItem(CAT_KEY);
  } catch {
    stored = null;
  }
  catMode = stored === "off" || stored === "back" || stored === "front" ? stored : "front";
  document.documentElement.dataset.cat = catMode;
  catModeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.catMode === catMode);
  });
  updateCat();
}

catModeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(CAT_KEY, button.dataset.catMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyCatMode();
  });
});
document.addEventListener("visibilitychange", updateCat);
window.addEventListener("resize", () => {
  const { min, max } = catBounds();
  cat.x = Math.max(min, Math.min(max, cat.x));
  placeCat();
});
applyCatMode();

// ---------- Motion: swipes, sheets, toast, count-up ----------

let toastTimer = null;

function hideToast() {
  document.getElementById("toast").hidden = true;
  clearTimeout(toastTimer);
}

function showToast(text, onUndo, actionLabel = "Повернути", durationMs = 4500) {
  const toast = document.getElementById("toast");
  const undo = document.getElementById("toast-undo");
  document.getElementById("toast-text").textContent = text;
  undo.textContent = actionLabel;
  undo.hidden = !onUndo;
  undo.onclick = async () => {
    hideToast();
    if (onUndo) await onUndo();
  };
  toast.hidden = false;
  toast.style.animation = "none";
  void toast.offsetWidth;
  toast.style.animation = "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, durationMs);
}

async function changeLessonStatus(lesson, newStatus, message) {
  const previousStatus = lesson.status;
  const saved = await safeDbWrite(
    () => dbPut("lessons", { ...lesson, status: newStatus }),
    "Не вдалося змінити статус уроку. Спробуй ще раз."
  );
  if (!saved) return;
  await loadAll();
  showToast(message, async () => {
    const reverted = await safeDbWrite(
      () => dbPut("lessons", { ...lesson, status: previousStatus }),
      "Не вдалося скасувати зміну статусу. Спробуй ще раз."
    );
    if (!reverted) return;
    await loadAll();
  });
}

function countUp(element, to, format, from, duration = 520) {
  if (!motionOn() || from === to) {
    element.textContent = format(to);
    return;
  }
  const startedAt = performance.now();
  element.textContent = format(from);
  function frame(now) {
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = format(from + (to - from) * eased);
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function playCalAnim(name) {
  if (!motionOn()) return;
  calElement.classList.remove("anim-next", "anim-prev", "anim-zoom-in", "anim-zoom-out", "anim-fade");
  void calElement.offsetWidth;
  calElement.classList.add(`anim-${name}`);
  setTimeout(() => calElement.classList.remove(`anim-${name}`), 450);
}

// finger swipe left / right on an element (mouse is left for dragging lessons)
function attachSwipe(element, onSwipe, options = {}) {
  let startX = 0;
  let startY = 0;
  let startedAt = 0;
  let tracking = false;

  element.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    if (options.ignore && options.ignore(event)) return;
    tracking = true;
    startX = event.clientX;
    startY = event.clientY;
    startedAt = performance.now();
  });
  element.addEventListener("pointerup", (event) => {
    if (!tracking) return;
    tracking = false;
    if (longPressActive) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    const notTooSlow = performance.now() - startedAt < 1500;
    const minDistance = Math.max(60, window.innerWidth * 0.05);
    if (notTooSlow && Math.abs(dx) > minDistance && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onSwipe(dx < 0 ? 1 : -1);
    }
  });
  element.addEventListener("pointercancel", () => { tracking = false; });
}

function swipeTab(direction) {
  const index = TAB_ORDER.indexOf(currentScreen);
  if (index < 0) return;
  const next = TAB_ORDER[index + direction];
  if (next) showScreen(next);
}

function swipeIgnored(event) {
  return (
    currentScreen === "more" ||
    shotMode ||
    Boolean(event.target.closest(
      "dialog, .tabbar, .quick, .toast, .lesson-row, input, select, textarea"
    ))
  );
}

// a finger swipe anywhere on the page: the calendar turns its period, other tabs switch tab
attachSwipe(document, (direction) => {
  if (currentScreen === "calendar") shiftCalendar(direction);
  else swipeTab(direction);
}, { ignore: swipeIgnored });

// a two-finger sideways swipe on a trackpad (it arrives as horizontal "wheel" events)
function attachWheelSwipe(onSwipe, shouldIgnore) {
  let sum = 0;
  let locked = false;
  let idleTimer = null;

  document.addEventListener("wheel", (event) => {
    if (shouldIgnore(event)) return;
    const dx = event.deltaMode === 1 ? event.deltaX * 16 : event.deltaX;
    const dy = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    if (Math.abs(dx) <= Math.abs(dy) * 1.2) return;   // vertical scrolling stays normal

    event.preventDefault();
    clearTimeout(idleTimer);
    // one gesture = one step; the momentum tail of the same gesture is ignored
    idleTimer = setTimeout(() => { sum = 0; locked = false; }, 170);
    if (locked) return;
    sum += dx;
    if (Math.abs(sum) > 90) {
      locked = true;
      onSwipe(sum > 0 ? 1 : -1);
      sum = 0;
    }
  }, { passive: false });
}

attachWheelSwipe(
  (direction) => shiftCalendar(direction),
  (event) => currentScreen !== "calendar" || shotMode || Boolean(event.target.closest("dialog"))
);

// swipe a lesson row: right = done, left = cancel
let rowWheelLock = false;
let rowWheelIdle = null;
function attachRowSwipe(wrap, row, lesson) {
  const THRESHOLD = 90;
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let active = false;
  let horizontal = false;

  row.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    active = true;
    horizontal = false;
    dx = 0;
    startX = event.clientX;
    startY = event.clientY;
  });

  row.addEventListener("pointermove", (event) => {
    if (!active) return;
    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;
    if (!horizontal) {
      if (Math.abs(moveX) > 10 && Math.abs(moveX) > Math.abs(moveY) * 1.4) {
        horizontal = true;
        row.style.transition = "none";
        try {
          row.setPointerCapture(event.pointerId);
        } catch {
          // capture is only a convenience
        }
      } else {
        return;
      }
    }
    dx = Math.max(-150, Math.min(150, moveX));
    row.style.transform = `translateX(${dx}px)`;
    wrap.dataset.side = dx > 0 ? "right" : "left";
    wrap.classList.toggle("armed", Math.abs(dx) > THRESHOLD);
  });

  function finish() {
    if (!active) return;
    active = false;
    if (!horizontal) return;

    wrap.dataset.swiped = "1";
    setTimeout(() => { delete wrap.dataset.swiped; }, 400);

    const passed = Math.abs(dx) > THRESHOLD;
    const side = dx > 0 ? "right" : "left";
    row.style.transition = "";
    row.style.transform = "";
    wrap.classList.remove("armed");
    delete wrap.dataset.side;
    if (!passed) return;

    if (side === "right") {
      if (lesson.status === "done") changeLessonStatus(lesson, "planned", "Урок повернуто в заплановані");
      else changeLessonStatus(lesson, "done", "Урок позначено проведеним");
    } else {
      if (lesson.status === "cancelled") changeLessonStatus(lesson, "planned", "Урок повернуто в заплановані");
      else changeLessonStatus(lesson, "cancelled", "Урок скасовано");
    }
  }
  row.addEventListener("pointerup", finish);
  row.addEventListener("pointercancel", finish);

  // trackpad: two fingers sideways over the row
  let wheelSum = 0;
  let wheelTimer = null;
  row.addEventListener("wheel", (event) => {
    const dx = event.deltaMode === 1 ? event.deltaX * 16 : event.deltaX;
    const dy = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    if (Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    event.preventDefault();

    // the list is redrawn after an action, so the lock lives outside the row:
    // the momentum tail of one gesture must not act on the new row
    clearTimeout(rowWheelIdle);
    rowWheelIdle = setTimeout(() => { rowWheelLock = false; }, 170);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelSum = 0;
      row.style.transition = "";
      row.style.transform = "";
      wrap.classList.remove("armed");
      delete wrap.dataset.side;
    }, 170);
    if (rowWheelLock) return;

    wheelSum = Math.max(-150, Math.min(150, wheelSum - dx));   // fingers right = positive
    row.style.transition = "none";
    row.style.transform = `translateX(${wheelSum}px)`;
    wrap.dataset.side = wheelSum > 0 ? "right" : "left";
    wrap.classList.toggle("armed", Math.abs(wheelSum) > THRESHOLD);

    if (Math.abs(wheelSum) > THRESHOLD) {
      rowWheelLock = true;
      const rightSwipe = wheelSum > 0;
      wrap.dataset.swiped = "1";
      setTimeout(() => { delete wrap.dataset.swiped; }, 400);
      if (rightSwipe) {
        if (lesson.status === "done") changeLessonStatus(lesson, "planned", "Урок повернуто в заплановані");
        else changeLessonStatus(lesson, "done", "Урок позначено проведеним");
      } else {
        if (lesson.status === "cancelled") changeLessonStatus(lesson, "planned", "Урок повернуто в заплановані");
        else changeLessonStatus(lesson, "cancelled", "Урок скасовано");
      }
    }
  }, { passive: false });
}

// dialogs as bottom sheets: animated close, backdrop tap, drag the handle down
const nativeDialogClose = HTMLDialogElement.prototype.close;

function closeDialogNow(dialog) {
  dialog.classList.remove("closing");
  dialog.style.transform = "";
  dialog.style.transition = "";
  nativeDialogClose.call(dialog);
}

HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  if (!motionOn() || this.classList.contains("closing")) {
    closeDialogNow(this);
    return;
  }
  this.classList.add("closing");
  setTimeout(() => closeDialogNow(this), 220);
};

function setupSheet(dialog) {
  const grabber = el("div", "sheet-grabber");
  dialog.prepend(grabber);

  let startY = 0;
  let offset = 0;
  let dragging = false;

  grabber.addEventListener("pointerdown", (event) => {
    dragging = true;
    startY = event.clientY;
    offset = 0;
    dialog.style.transition = "none";
    try {
      grabber.setPointerCapture(event.pointerId);
    } catch {
      // capture is only a convenience
    }
  });
  grabber.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    offset = Math.max(0, event.clientY - startY);
    dialog.style.transform = `translateY(${offset}px)`;
  });
  function release() {
    if (!dragging) return;
    dragging = false;
    if (offset > 110) {
      dialog.style.transition = "transform 0.2s ease-in";
      dialog.style.transform = "translateY(100%)";
      setTimeout(() => closeDialogNow(dialog), motionOn() ? 200 : 0);
    } else {
      dialog.style.transition = "transform 0.25s cubic-bezier(0.2, 0.9, 0.2, 1)";
      dialog.style.transform = "";
    }
  }
  grabber.addEventListener("pointerup", release);
  grabber.addEventListener("pointercancel", release);

  dialog.addEventListener("click", (event) => {
    const box = dialog.getBoundingClientRect();
    const outside =
      event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
    if (outside) dialog.close();
  });
}
document.querySelectorAll("dialog").forEach(setupSheet);

// Custom glass confirm / alert dialog (replaces native browser popups)
const confirmDialog = document.getElementById("confirm-dialog");
const confirmTitle = document.getElementById("confirm-title");
const confirmMessage = document.getElementById("confirm-message");
const confirmOkButton = document.getElementById("confirm-ok-btn");
const confirmCancelButton = document.getElementById("confirm-cancel-btn");

let confirmResolve = null;
let confirmResult = false;

confirmOkButton.addEventListener("click", () => {
  if (confirmDialog.classList.contains("closing")) return;
  confirmResult = true;
  confirmDialog.close();
});

confirmCancelButton.addEventListener("click", () => {
  if (confirmDialog.classList.contains("closing")) return;
  confirmResult = false;
  confirmDialog.close();
});

confirmDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (confirmDialog.classList.contains("closing")) return;
  confirmResult = false;
  confirmDialog.close();
});

confirmDialog.addEventListener("close", () => {
  const resolve = confirmResolve;
  const result = confirmResult;
  confirmResolve = null;
  confirmResult = false;
  if (resolve) resolve(result);
});

function openConfirmDialog(message, { title = "Підтвердження", okText = "Добре", cancelText = "Скасувати", danger = false, showCancel = true } = {}) {
  if (confirmResolve) {
    const staleResolve = confirmResolve;
    confirmResolve = null;
    confirmResult = false;
    staleResolve(false);
    closeDialogNow(confirmDialog);
  } else if (confirmDialog.open) {
    closeDialogNow(confirmDialog);
  }

  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmOkButton.textContent = okText;
  confirmOkButton.classList.toggle("confirm-danger", Boolean(danger));
  confirmCancelButton.textContent = cancelText;
  confirmCancelButton.hidden = !showCancel;
  confirmResult = false;

  return new Promise((resolve) => {
    confirmResolve = resolve;
    confirmDialog.showModal();
    if (showCancel) confirmTitle.focus();
    else confirmOkButton.focus();
  });
}

function askConfirm(message, options = {}) {
  return openConfirmDialog(message, {
    title: options.title || "Підтвердження",
    okText: options.okText || "Продовжити",
    cancelText: options.cancelText || "Скасувати",
    danger: Boolean(options.danger),
    showCancel: true,
  });
}

function askAlert(message, title = "Повідомлення") {
  return openConfirmDialog(message, {
    title,
    okText: "Зрозуміло",
    danger: false,
    showCancel: false,
  });
}

// ---------- Animations on / off ----------

const MOTION_KEY = "kotyk-motion";
const motionButtons = document.querySelectorAll("#motion-mode .seg");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

function getMotionSetting() {
  try {
    return localStorage.getItem(MOTION_KEY);
  } catch {
    return null;
  }
}

function applyMotion() {
  const stored = getMotionSetting();
  const on = stored ? stored === "on" : !reducedMotionQuery.matches;
  document.documentElement.dataset.motion = on ? "on" : "off";
  motionButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.motionMode === (on ? "on" : "off"));
  });
  updateCat();
}

motionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(MOTION_KEY, button.dataset.motionMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyMotion();
  });
});
reducedMotionQuery.addEventListener("change", applyMotion);
applyMotion();

// ---------- Header garland on / off ----------

const GARLAND_KEY = "kotyk-garland";
const garlandButtons = document.querySelectorAll("#garland-mode .seg");

function getGarlandSetting() {
  try {
    return localStorage.getItem(GARLAND_KEY);
  } catch {
    return null;
  }
}

function applyGarland() {
  const stored = getGarlandSetting();
  const on = stored !== "off";
  document.documentElement.dataset.garland = on ? "on" : "off";
  garlandButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.garlandMode === (on ? "on" : "off"));
  });
}

garlandButtons.forEach((button) => {
  button.addEventListener("click", () => {
    try {
      localStorage.setItem(GARLAND_KEY, button.dataset.garlandMode);
    } catch {
      // storage unavailable: the choice just won't be remembered
    }
    applyGarland();
  });
});
applyGarland();

// ---------- Splash (only on a cold start) ----------

const splash = document.getElementById("splash");
if (splash) {
  let seen = false;
  try {
    seen = sessionStorage.getItem("kotyk-splash") === "1";
    sessionStorage.setItem("kotyk-splash", "1");
  } catch {
    seen = false;
  }
  if (seen || !motionOn()) {
    splash.remove();
  } else {
    setTimeout(() => splash.remove(), 2650);
  }
}

// ---------- Start ----------

// Ask for persistent storage once (protects IndexedDB from eviction).
// The result is remembered so the permission prompt is never repeated.
if (navigator.storage && navigator.storage.persist) {
  try {
    if (localStorage.getItem("kotyk-persist-asked") !== "1") {
      localStorage.setItem("kotyk-persist-asked", "1");
      navigator.storage.persist().then((granted) => {
        try {
          localStorage.setItem("kotyk-persist-granted", granted ? "1" : "0");
        } catch {
          // storage unavailable: nothing to record
        }
      });
    }
  } catch {
    // storage unavailable: skip persistence request
  }
}

desktopQuery.addEventListener("change", () => {
  HOUR_PX = computeHourPx();
  renderCalendar();
  updateTabIndicator();
});

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const next = computeHourPx();
    if (next !== HOUR_PX) {
      HOUR_PX = next;
      renderCalendar();
    }
    updateTabIndicator();
  }, 120);
});

// keyboard shortcuts (laptop)
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector("dialog[open]")) return;
  const tag = document.activeElement ? document.activeElement.tagName : "";
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
  if (shotMode) return;

  if (event.code === "KeyN") {
    event.preventDefault();
    showScreen("calendar");
    openLessonForm(null, { date: toDateKey(new Date()), startTime: defaultStartTime() });
    return;
  }
  if (currentScreen !== "calendar") return;

  if (event.code === "ArrowLeft") shiftCalendar(-1);
  else if (event.code === "ArrowRight") shiftCalendar(1);
  else if (event.code === "KeyT") {
    calDate = startOfDay(new Date());
    renderCalendar();
    playCalAnim("fade");
  } else if (event.code === "Digit1") setCalView("month");
  else if (event.code === "Digit2") setCalView("week");
});

loadAll();
updateTabIndicator();
window.addEventListener("resize", updateTabIndicator);
window.addEventListener("load", updateTabIndicator);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateTabIndicator);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then((registration) => {
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            showToast(
              "Доступна нова версія застосунку",
              () => location.reload(),
              "Оновити",
              10000
            );
          }
        });
      });
    }).catch(() => {
      // offline mode is optional: the app still works without it
    });
  });
}
