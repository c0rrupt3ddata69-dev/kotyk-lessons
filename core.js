// ---------- Settings (easy to change) ----------

const CAL_HOURS_KEY = "kotyk-cal-hours";
const DEFAULT_CAL_START = 9;
const DEFAULT_CAL_END = 22;

function loadCalHours() {
  try {
    const raw = JSON.parse(localStorage.getItem(CAL_HOURS_KEY) || "null");
    if (
      raw &&
      Number.isInteger(raw.start) &&
      Number.isInteger(raw.end) &&
      raw.start >= 6 &&
      raw.end <= 24 &&
      raw.end - raw.start >= 4
    ) {
      return raw;
    }
  } catch {
    // ignore invalid saved value
  }
  return { start: DEFAULT_CAL_START, end: DEFAULT_CAL_END };
}

const initialCalHours = loadCalHours();
let CAL_START_HOUR = initialCalHours.start;   // calendar start hour (06..14)
let CAL_END_HOUR = initialCalHours.end;       // calendar end hour (16..24)

const desktopQuery = window.matchMedia("(min-width: 900px)");
function isDesktop() {
  return desktopQuery.matches;
}
function computeHourPx() {
  if (!isDesktop()) return 56;
  // on a laptop the hour grid stretches to fill the window height
  const hoursShown = Math.max(4, CAL_END_HOUR - CAL_START_HOUR);
  return Math.max(52, Math.min(96, Math.floor((window.innerHeight - 300) / hoursShown)));
}
let HOUR_PX = computeHourPx();   // height of one hour in the grid
const SNAP_MIN = 30;        // tapping the grid snaps to 30 minutes
const MOVE_SNAP_MIN = 15;   // moving / copying lessons snaps to 15 minutes
const LONG_PRESS_MS = 450;  // how long to hold a lesson to pick it up
const DURATIONS = [30, 45, 60, 90, 120];

const MONTHS = [
  "Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень",
  "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень",
];
const MONTHS_SHORT = [
  "січ", "лют", "бер", "кві", "тра", "чер",
  "лип", "сер", "вер", "жов", "лис", "гру",
];
const DAY_NAMES = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

// ---------- Navigation ----------

const tabs = document.querySelectorAll(".tab");
const screens = document.querySelectorAll(".screen");
const fab = document.getElementById("fab");
const quickMenu = document.getElementById("quick-menu");
const moreButton = document.getElementById("more-btn");

moreButton.addEventListener("click", () => {
  showScreen("more");
  quickMenu.classList.remove("open");
  syncFabMood();
});

const TAB_ORDER = ["calendar", "lessons", "students", "finance"];
let currentScreen = "calendar";
const tabIndicator = document.getElementById("tab-indicator");

function motionOn() {
  return document.documentElement.dataset.motion !== "off";
}

let lastIndicatorX = null;
let lastIndicatorY = null;
let earAnimTimer = null;
let earAnimRaf = null;
let earIdleTimer = null;

function playEarAnim(kind) {
  if (!tabIndicator || !motionOn() || document.body.classList.contains("shot-mode")) return;
  if (tabIndicator.style.opacity === "0") return;
  clearTimeout(earAnimTimer);
  if (earAnimRaf !== null) cancelAnimationFrame(earAnimRaf);
  tabIndicator.removeAttribute("data-ear-anim");
  earAnimRaf = requestAnimationFrame(() => {
    earAnimRaf = requestAnimationFrame(() => {
      earAnimRaf = null;
      tabIndicator.dataset.earAnim = kind;
      earAnimTimer = setTimeout(() => {
        tabIndicator.removeAttribute("data-ear-anim");
      }, 820);
    });
  });
}

function scheduleEarTwitch() {
  clearTimeout(earIdleTimer);
  const waitMs = 3200 + Math.random() * 5200;
  earIdleTimer = setTimeout(() => {
    if (!document.hidden && motionOn() && !document.body.classList.contains("shot-mode") && !tabIndicator.dataset.earAnim) {
      const roll = Math.random();
      if (roll < 0.4) playEarAnim("twitch-left");
      else if (roll < 0.8) playEarAnim("twitch-right");
      else playEarAnim("twitch-both");
    }
    scheduleEarTwitch();
  }, waitMs);
}

function updateTabIndicator() {
  const active = document.querySelector(isDesktop() ? ".tab.active" : ".tab.active:not(.desktop-only)");
  if (!active) {
    tabIndicator.style.opacity = "0";
    lastIndicatorX = null;
    lastIndicatorY = null;
    return;
  }
  const nextX = active.offsetLeft;
  const nextY = active.offsetTop;
  const movedX = lastIndicatorX !== null ? nextX - lastIndicatorX : 0;
  const movedY = lastIndicatorY !== null ? nextY - lastIndicatorY : 0;

  tabIndicator.style.opacity = "1";
  tabIndicator.style.width = `${active.offsetWidth}px`;
  tabIndicator.style.height = isDesktop() ? `${active.offsetHeight}px` : "";
  tabIndicator.style.transform = isDesktop()
    ? `translate3d(${nextX}px, ${nextY}px, 0)`
    : `translate3d(${nextX}px, 0, 0)`;

  if (lastIndicatorX !== null && (Math.abs(movedX) > 4 || Math.abs(movedY) > 4)) {
    if (isDesktop() && Math.abs(movedY) > Math.abs(movedX)) {
      playEarAnim(movedY > 0 ? "move-down" : "move-up");
    } else if (Math.abs(movedX) > 4) {
      playEarAnim(movedX > 0 ? "move-right" : "move-left");
    }
  }
  updateFabLook(active.dataset.screen);
  lastIndicatorX = nextX;
  lastIndicatorY = nextY;
}

let fabEyeTimer = null;
let fabEyeIdleTimer = null;

function updateFabLook(screenName) {
  if (!fab) return;
  if (screenName === "calendar" || screenName === "lessons") fab.dataset.catLook = "left";
  else if (screenName === "students" || screenName === "finance") fab.dataset.catLook = "right";
  else fab.dataset.catLook = "center";
}

function playFabEyeAnim(kind) {
  if (!fab || !motionOn() || document.body.classList.contains("shot-mode")) return;
  if (fab.classList.contains("is-happy")) return;
  clearTimeout(fabEyeTimer);
  fab.removeAttribute("data-eye-anim");
  void fab.offsetWidth;
  fab.dataset.eyeAnim = kind;
  fabEyeTimer = setTimeout(() => {
    fab.removeAttribute("data-eye-anim");
  }, 640);
}

function scheduleFabBlink() {
  clearTimeout(fabEyeIdleTimer);
  const waitMs = 2600 + Math.random() * 3800;
  fabEyeIdleTimer = setTimeout(() => {
    if (!document.hidden && motionOn() && !document.body.classList.contains("shot-mode") && !fab.classList.contains("is-happy")) {
      const roll = Math.random();
      if (roll < 0.62) playFabEyeAnim("blink");
      else if (roll < 0.84) playFabEyeAnim("double-blink");
      else playFabEyeAnim("wink");
    }
    scheduleFabBlink();
  }, waitMs);
}

function syncFabMood() {
  if (!fab || !quickMenu) return;
  fab.classList.toggle("is-happy", quickMenu.classList.contains("open"));
}

scheduleEarTwitch();
scheduleFabBlink();

function showScreen(name) {
  const previous = currentScreen;
  currentScreen = name;

  moreButton.classList.toggle("active", name === "more");
  screens.forEach((screen) => {
    screen.classList.toggle("active", screen.id === `screen-${name}`);
  });
  tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.screen === name);
  });
  updateTabIndicator();

  if (name !== previous && motionOn()) {
    const fromIndex = TAB_ORDER.indexOf(previous);
    const toIndex = TAB_ORDER.indexOf(name);
    let direction = "up";
    if (fromIndex >= 0 && toIndex >= 0) direction = toIndex > fromIndex ? "right" : "left";

    const screen = document.getElementById(`screen-${name}`);
    screen.dataset.dir = direction;
    screen.classList.remove("entering");
    void screen.offsetWidth;
    screen.classList.add("entering");
    setTimeout(() => screen.classList.remove("entering"), 700);

    if (name === "finance") {
      financeFrom = { earned: 0, paid: 0, debt: 0 };
      renderFinance();
    }
  }
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    showScreen(tab.dataset.screen);
    quickMenu.classList.remove("open");
    syncFabMood();
  });
});

fab.addEventListener("click", () => {
  quickMenu.classList.toggle("open");
  syncFabMood();
  if (motionOn()) {
    fab.classList.remove("bounce");
    void fab.offsetWidth;
    fab.classList.add("bounce");
    setTimeout(() => fab.classList.remove("bounce"), 520);
  }
});

quickMenu.querySelectorAll("button").forEach((button) => {
  button.addEventListener("click", () => {
    quickMenu.classList.remove("open");
    syncFabMood();
    const action = button.dataset.action;

    if (action === "student") {
      setMode("students");
      showScreen("students");
      openStudentForm();
    } else if (action === "lesson") {
      showScreen("calendar");
      openLessonForm(null, {
        date: toDateKey(new Date()),
        startTime: defaultStartTime(),
      });
    } else if (action === "payment") {
      showScreen("finance");
      openPaymentForm();
    }
  });
});

// ---------- Shared helpers ----------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function pluralStudents(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} учень`;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} учні`;
  return `${count} учнів`;
}

function pad(number) {
  return String(number).padStart(2, "0");
}

function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

function startOfWeek(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const shift = (result.getDay() + 6) % 7; // Monday = 0
  result.setDate(result.getDate() - shift);
  return result;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  return `${pad(Math.floor(totalMinutes / 60))}:${pad(totalMinutes % 60)}`;
}

function durationLabel(minutes) {
  if (minutes < 60) return `${minutes} хв`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} год ${rest} хв` : `${hours} год`;
}

function defaultStartTime() {
  const nextHour = new Date().getHours() + 1;
  const hour = nextHour < CAL_START_HOUR || nextHour > CAL_END_HOUR - 2 ? 16 : nextHour;
  return `${pad(hour)}:00`;
}

// ---------- State ----------

const studentsList = document.getElementById("students-list");
const studentsTitle = document.getElementById("students-title");
const toggleArchiveButton = document.getElementById("toggle-archive");
const modeButtons = document.querySelectorAll("#students-mode .seg");
const studentsSearchInput = document.getElementById("students-search");
const studentsSearchClear = document.getElementById("students-search-clear");
const studentsLevelFilter = document.getElementById("students-level-filter");
const studentsLevelChips = document.querySelectorAll("#students-level-filter .chip");

let students = [];
let groups = [];
let lessons = [];
let payments = [];
let studentsById = new Map();
let groupsById = new Map();
let mode = "students";
let showArchived = false;
let studentQuery = "";
let studentLevel = "all";
let calView = "month";                 // "month", "week" or "day"
let lastPop = null;                    // lessons that just appeared / moved (for a small animation)
let lastPopTimer = null;
let calBack = "month";                 // where the Back button leads from the day view
let calDate = startOfDay(new Date());  // the date the calendar is "looking at"

function setLastPop(value) {
  clearTimeout(lastPopTimer);
  lastPop = value;
  lastPopTimer = setTimeout(() => {
    lastPop = null;
    lastPopTimer = null;
  }, 700);
}

async function safeDbWrite(action, errorMessage) {
  try {
    await action();
    return true;
  } catch (error) {
    console.error(error);
    if (document.querySelector("dialog[open]")) {
      await askAlert(errorMessage, "Помилка збереження");
    } else {
      showToast(errorMessage);
    }
    return false;
  }
}

async function loadAll() {
  try {
    students = await dbGetAll("students");
    groups = await dbGetAll("groups");
    lessons = await dbGetAll("lessons");
    payments = await dbGetAll("payments");
  } catch (error) {
    console.error(error);
    showToast("Не вдалося завантажити дані. Спробуй оновити сторінку.");
    return;
  }
  studentsById = new Map(students.map((student) => [student.id, student]));
  groupsById = new Map(groups.map((group) => [group.id, group]));
  renderList();
  renderCalendar();
  renderFinance();
  renderLessonsList();
  renderMore();
}

function setMode(newMode) {
  mode = newMode;
  studentsTitle.textContent = mode === "students" ? "Учні" : "Групи";
  modeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  studentsLevelFilter.hidden = mode !== "students";
  studentsSearchInput.placeholder = mode === "students"
    ? "Пошук за ім'ям, телефоном, рівнем..."
    : "Пошук групи...";
  renderList();
}

function renderList() {
  if (mode === "students") {
    renderStudents();
  } else {
    renderGroups();
  }
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

toggleArchiveButton.addEventListener("click", () => {
  showArchived = !showArchived;
  toggleArchiveButton.textContent = showArchived ? "Активні" : "Архів";
  renderList();
});

studentsSearchInput.addEventListener("input", () => {
  studentQuery = studentsSearchInput.value.trim().toLowerCase();
  studentsSearchClear.hidden = !studentsSearchInput.value;
  renderList();
});

studentsSearchClear.addEventListener("click", () => {
  studentsSearchInput.value = "";
  studentQuery = "";
  studentsSearchClear.hidden = true;
  studentsSearchInput.focus();
  renderList();
});

studentsLevelChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    studentLevel = chip.dataset.level;
    studentsLevelChips.forEach((item) => item.classList.toggle("active", item === chip));
    renderList();
  });
});

document.getElementById("add-student-btn").addEventListener("click", () => {
  if (mode === "students") {
    openStudentForm();
  } else {
    openGroupForm();
  }
});
