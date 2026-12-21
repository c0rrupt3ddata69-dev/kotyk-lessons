// ---------- Settings (easy to change) ----------

const CAL_START_HOUR = 9;   // calendar starts at 09:00
const CAL_END_HOUR = 22;    // calendar ends at 22:00
const desktopQuery = window.matchMedia("(min-width: 900px)");
function isDesktop() {
  return desktopQuery.matches;
}
function computeHourPx() {
  if (!isDesktop()) return 56;
  // on a laptop the hour grid stretches to fill the window height (13 hours are shown)
  return Math.max(60, Math.min(96, Math.floor((window.innerHeight - 300) / 13)));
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

let students = [];
let groups = [];
let lessons = [];
let payments = [];
let studentsById = new Map();
let groupsById = new Map();
let mode = "students";
let showArchived = false;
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

document.getElementById("add-student-btn").addEventListener("click", () => {
  if (mode === "students") {
    openStudentForm();
  } else {
    openGroupForm();
  }
});

// ---------- Students ----------

const studentDialog = document.getElementById("student-dialog");
const studentForm = document.getElementById("student-form");
const dialogTitle = document.getElementById("dialog-title");
const archiveButton = document.getElementById("archive-btn");

let editingStudent = null;

function renderStudents() {
  const visible = students
    .filter((student) => student.isArchived === showArchived)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  studentsList.innerHTML = "";

  if (visible.length === 0) {
    const text = showArchived
      ? "Архів порожній"
      : "Поки немає учнів. Натисни «+ Додати».";
    studentsList.append(el("p", "empty", text));
    return;
  }

  visible.forEach((student) => {
    const card = el("button", "student-card");
    const info = el("div", "info");
    const meta = [
      student.englishLevel,
      student.defaultPrice ? `${student.defaultPrice} ₴` : "",
    ].filter(Boolean).join(" · ");

    info.append(el("div", "name", student.name));
    if (meta) info.append(el("div", "meta", meta));

    card.append(el("div", "avatar", student.name[0].toUpperCase()), info);
    card.addEventListener("click", () => openStudentForm(student));
    studentsList.append(card);
  });
}

function openStudentForm(student = null) {
  editingStudent = student;
  const fields = studentForm.elements;

  dialogTitle.textContent = student ? "Редагувати учня" : "Новий учень";
  fields.fullName.value = student ? student.name : "";
  fields.phone.value = student ? student.phone : "";
  fields.englishLevel.value = student ? student.englishLevel : "";
  fields.parentContact.value = student ? student.parentContact : "";
  fields.defaultPrice.value = student && student.defaultPrice ? student.defaultPrice : "";
  fields.note.value = student ? student.note : "";

  archiveButton.hidden = !student;
  if (student) {
    archiveButton.textContent = student.isArchived ? "Повернути з архіву" : "В архів";
  }

  studentDialog.showModal();
}

studentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = studentForm.elements;

  const student = {
    ...(editingStudent || {}),
    name: fields.fullName.value.trim(),
    phone: fields.phone.value.trim(),
    englishLevel: fields.englishLevel.value,
    parentContact: fields.parentContact.value.trim(),
    defaultPrice: Number(fields.defaultPrice.value) || 0,
    note: fields.note.value.trim(),
    isArchived: editingStudent ? editingStudent.isArchived : false,
    createdAt: editingStudent ? editingStudent.createdAt : Date.now(),
  };

  const saved = await safeDbWrite(
    () => dbPut("students", student),
    "Не вдалося зберегти учня. Спробуй ще раз."
  );
  if (!saved) return;
  studentDialog.close();
  await loadAll();
});

archiveButton.addEventListener("click", async () => {
  const updated = { ...editingStudent, isArchived: !editingStudent.isArchived };
  const saved = await safeDbWrite(
    () => dbPut("students", updated),
    "Не вдалося оновити статус учня. Спробуй ще раз."
  );
  if (!saved) return;
  editingStudent = updated;
  studentDialog.close();
  await loadAll();
});

document.getElementById("cancel-btn").addEventListener("click", () => {
  studentDialog.close();
});

// ---------- Groups ----------

const groupDialog = document.getElementById("group-dialog");
const groupForm = document.getElementById("group-form");
const groupDialogTitle = document.getElementById("group-dialog-title");
const groupArchiveButton = document.getElementById("group-archive-btn");
const groupMembers = document.getElementById("group-members");

let editingGroup = null;

function renderGroups() {
  const visible = groups
    .filter((group) => group.isArchived === showArchived)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  studentsList.innerHTML = "";

  if (visible.length === 0) {
    const text = showArchived
      ? "Архів порожній"
      : "Поки немає груп. Натисни «+ Додати».";
    studentsList.append(el("p", "empty", text));
    return;
  }

  visible.forEach((group) => {
    const card = el("button", "student-card");
    const info = el("div", "info");
    const meta = [
      pluralStudents(group.studentIds.length),
      group.price ? `${group.price} ₴ з людини` : "",
    ].filter(Boolean).join(" · ");

    info.append(el("div", "name", group.name));
    info.append(el("div", "meta", meta));

    card.append(el("div", "avatar group", group.name[0].toUpperCase()), info);
    card.addEventListener("click", () => openGroupForm(group));
    studentsList.append(card);
  });
}

function renderMemberChecks(selectedIds) {
  groupMembers.innerHTML = "";

  const available = students
    .filter((student) => !student.isArchived || selectedIds.includes(student.id))
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  if (available.length === 0) {
    groupMembers.append(el("p", "empty", "Спочатку додай учнів."));
    return;
  }

  available.forEach((student) => {
    const row = el("label", "check");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = student.id;
    checkbox.checked = selectedIds.includes(student.id);
    row.append(checkbox, el("span", "", student.name));
    groupMembers.append(row);
  });
}

function openGroupForm(group = null) {
  editingGroup = group;
  const fields = groupForm.elements;

  groupDialogTitle.textContent = group ? "Редагувати групу" : "Нова група";
  fields.groupName.value = group ? group.name : "";
  fields.groupPrice.value = group && group.price ? group.price : "";
  renderMemberChecks(group ? group.studentIds : []);

  groupArchiveButton.hidden = !group;
  if (group) {
    groupArchiveButton.textContent = group.isArchived ? "Повернути з архіву" : "В архів";
  }

  groupDialog.showModal();
}

groupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = groupForm.elements;

  const selectedIds = Array.from(groupMembers.querySelectorAll("input:checked"))
    .map((checkbox) => Number(checkbox.value));

  const group = {
    ...(editingGroup || {}),
    name: fields.groupName.value.trim(),
    price: Number(fields.groupPrice.value) || 0,
    studentIds: selectedIds,
    isArchived: editingGroup ? editingGroup.isArchived : false,
    createdAt: editingGroup ? editingGroup.createdAt : Date.now(),
  };

  const saved = await safeDbWrite(
    () => dbPut("groups", group),
    "Не вдалося зберегти групу. Спробуй ще раз."
  );
  if (!saved) return;
  if (group.id) {
    const synced = await safeDbWrite(
      () => syncGroupLessons(group),
      "Групу збережено, але не вдалося оновити майбутні уроки."
    );
    if (!synced) {
      groupDialog.close();
      await loadAll();
      return;
    }
  }
  groupDialog.close();
  await loadAll();
});

// future planned lessons get the new member list; past and conducted ones stay as they were
async function syncGroupLessons(group) {
  const prevGroup = groupsById.get(group.id);
  groupsById.set(group.id, group);
  const today = toDateKey(new Date());
  const updated = lessons
    .filter((lesson) =>
      lesson.targetType === "group" &&
      lesson.targetId === group.id &&
      lesson.status === "planned" &&
      lesson.date >= today)
    .map((lesson) => ({
      ...lesson,
      attendances: buildAttendances("group", group.id, lesson.price, lesson.attendances),
    }));
  try {
    if (updated.length > 0) await dbPutMany("lessons", updated);
  } catch (error) {
    if (prevGroup) groupsById.set(group.id, prevGroup);
    else groupsById.delete(group.id);
    throw error;
  }
}

groupArchiveButton.addEventListener("click", async () => {
  const updated = { ...editingGroup, isArchived: !editingGroup.isArchived };
  const saved = await safeDbWrite(
    () => dbPut("groups", updated),
    "Не вдалося оновити статус групи. Спробуй ще раз."
  );
  if (!saved) return;
  editingGroup = updated;
  groupDialog.close();
  await loadAll();
});

document.getElementById("group-cancel-btn").addEventListener("click", () => {
  groupDialog.close();
});

// ---------- Calendar ----------

const calElement = document.getElementById("cal");
const calTitle = document.getElementById("cal-title");
const calRange = document.getElementById("cal-range");

function lessonTitle(lesson) {
  const source = lesson.targetType === "student" ? studentsById : groupsById;
  const target = source.get(lesson.targetId);
  return target ? target.name : "—";
}

const calViewSwitch = document.getElementById("cal-view");
const calViewButtons = document.querySelectorAll("#cal-view .seg");
const calBackButton = document.getElementById("cal-back");

const DAY_FULL = ["Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота", "Неділя"];
const MONTHS_GEN = [
  "січня", "лютого", "березня", "квітня", "травня", "червня",
  "липня", "серпня", "вересня", "жовтня", "листопада", "грудня",
];

function pluralLessons(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} урок`;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} уроки`;
  return `${count} уроків`;
}

function renderCalendar() {
  calViewButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.view === calView);
  });
  calViewSwitch.hidden = calView === "day";
  calBackButton.hidden = calView !== "day";
  if (calView === "day") {
    calBackButton.textContent = calBack === "week" ? "‹ Тиждень" : "‹ Місяць";
  }
  calElement.classList.toggle("wide", calView === "day" || isDesktop());
  calElement.classList.toggle("single-day", calView === "day");

  if (calView === "month") {
    renderMonthView();
  } else {
    renderTimeGrid();
  }
}

function openDay(date, from) {
  calDate = startOfDay(date);
  calBack = from;
  calView = "day";
  renderCalendar();
  playCalAnim("zoom-in");
  window.scrollTo(0, 0);
}

// ----- month: a grid of days with dots, tap a day to open it -----

function renderMonthView() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const first = new Date(year, month, 1);
  const gridStart = startOfWeek(first);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const todayKey = toDateKey(new Date());

  const prefix = `${year}-${pad(month + 1)}`;
  const monthCount = lessons.filter(
    (lesson) => lesson.date.startsWith(prefix) && lesson.status !== "cancelled"
  ).length;
  calTitle.textContent = `${MONTHS[month]} ${year}`;
  calRange.textContent = monthCount ? pluralLessons(monthCount) : "Уроків немає";

  calElement.style.setProperty("--weeks", String(weeks));
  calElement.innerHTML = "";

  const head = el("div", "mgrid");
  DAY_NAMES.forEach((name) => head.append(el("div", "mhead", name)));
  calElement.append(head);

  const grid = el("div", "mgrid");
  for (let index = 0; index < weeks * 7; index++) {
    const day = addDays(gridStart, index);
    const key = toDateKey(day);
    let className = "mcell";
    if (day.getMonth() !== month) className += " out";
    if (key === todayKey) className += " today";

    const cell = el("button", className);
    cell.append(el("span", "mnum", String(day.getDate())));

    const dayLessons = lessons
      .filter((lesson) => lesson.date === key)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (dayLessons.length > 0) {
      const dots = el("div", "dots");
      dayLessons.slice(0, 6).forEach((lesson) => {
        dots.append(el("i", `dot ${lesson.targetType} ${lesson.status}`));
      });
      if (dayLessons.length > 6) dots.append(el("span", "more-dots", `+${dayLessons.length - 6}`));
      cell.append(dots);

      const chips = el("div", "mchips");
      dayLessons.slice(0, 3).forEach((lesson) => {
        chips.append(el(
          "span",
          `mchip ${lesson.targetType} ${lesson.status}`,
          `${lesson.startTime} ${lessonTitle(lesson)}`
        ));
      });
      if (dayLessons.length > 3) chips.append(el("span", "mchip-more", `ще ${dayLessons.length - 3}`));
      cell.append(chips);
    }

    cell.addEventListener("click", () => openDay(day, "month"));
    grid.append(cell);
  }
  calElement.append(grid);

  const legend = el("div", "mlegend");
  [
    ["student planned", "індивідуальні"],
    ["group planned", "групові"],
    ["student done", "проведені"],
    ["student cancelled", "скасовані"],
  ].forEach(([classes, label]) => {
    const item = el("span", "legend-item");
    item.append(el("i", `dot ${classes}`), document.createTextNode(label));
    legend.append(item);
  });
  calElement.append(legend);
}

// ----- week and day: the hour grid (one column for a day) -----

function renderTimeGrid() {
  const isDay = calView === "day";
  const days = isDay
    ? [calDate]
    : Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(calDate), index));
  const todayKey = toDateKey(new Date());
  const hoursCount = CAL_END_HOUR - CAL_START_HOUR;
  const columnsTemplate = `30px repeat(${days.length}, 1fr)`;

  if (isDay) {
    const weekday = (calDate.getDay() + 6) % 7;
    calTitle.textContent = `${DAY_FULL[weekday]}, ${calDate.getDate()} ${MONTHS_GEN[calDate.getMonth()]}`;
    const todays = lessons.filter(
      (lesson) => lesson.date === toDateKey(calDate) && lesson.status !== "cancelled"
    );
    const minutes = todays.reduce((sum, lesson) => sum + lesson.durationMin, 0);
    calRange.textContent = todays.length
      ? `${pluralLessons(todays.length)} · ${formatHours(minutes)}`
      : "Уроків немає";
  } else {
    const middle = days[3];
    calTitle.textContent = `${MONTHS[middle.getMonth()]} ${middle.getFullYear()}`;
    calRange.textContent =
      `${days[0].getDate()} ${MONTHS_SHORT[days[0].getMonth()]} – ` +
      `${days[6].getDate()} ${MONTHS_SHORT[days[6].getMonth()]}`;
  }

  calElement.innerHTML = "";

  // day names row
  const header = el("div", "cal-days");
  header.style.gridTemplateColumns = columnsTemplate;
  header.append(el("div"));
  days.forEach((day) => {
    const weekdayIndex = (day.getDay() + 6) % 7;
    const cell = el("div", isDay ? "" : "cal-day-head");
    const isToday = toDateKey(day) === todayKey;
    cell.append(
      el("div", "", DAY_NAMES[weekdayIndex]),
      el("div", isToday ? "cal-day-num today" : "cal-day-num", String(day.getDate()))
    );
    if (!isDay) cell.addEventListener("click", () => openDay(day, "week"));
    header.append(cell);
  });
  calElement.append(header);

  // grid body
  const body = el("div", "cal-body");
  body.style.height = `${hoursCount * HOUR_PX}px`;
  body.style.gridTemplateColumns = columnsTemplate;

  const times = el("div", "cal-times");
  for (let hour = 0; hour <= hoursCount; hour++) {
    const label = el("div", "cal-time", String(CAL_START_HOUR + hour));
    label.style.top = `${hour * HOUR_PX}px`;
    times.append(label);

    const line = el("div", "cal-line");
    line.style.top = `${hour * HOUR_PX}px`;
    body.append(line);
  }
  body.append(times);

  days.forEach((day) => {
    const dateKey = toDateKey(day);
    const column = el("div", dateKey === todayKey ? "cal-col today" : "cal-col");
    column.dataset.date = dateKey;

    column.addEventListener("click", (event) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (pickedLesson) {
        handlePlaceTap(column, event.clientY);
        return;
      }
      const y = event.clientY - column.getBoundingClientRect().top;
      const minutesFromStart = Math.floor((y / HOUR_PX) * 60 / SNAP_MIN) * SNAP_MIN;
      const latest = CAL_END_HOUR * 60 - SNAP_MIN;
      const startMinutes = Math.min(CAL_START_HOUR * 60 + minutesFromStart, latest);
      openLessonForm(null, { date: dateKey, startTime: minutesToTime(startMinutes) });
    });

    lessons
      .filter((lesson) => lesson.date === dateKey)
      .forEach((lesson) => {
        const block = el("button", `lesson ${lesson.targetType} ${lesson.status}`);
        const top = (timeToMinutes(lesson.startTime) - CAL_START_HOUR * 60) * HOUR_PX / 60;
        block.style.top = `${top}px`;
        block.style.height = `${lesson.durationMin * HOUR_PX / 60 - 2}px`;
        block.append(el("span", "", lessonTitle(lesson)));
        if (isDay || isDesktop()) {
          const endTime = minutesToTime(timeToMinutes(lesson.startTime) + lesson.durationMin);
          const money = lesson.status === "cancelled" ? "" : ` · ${formatMoney(lessonTotal(lesson))}`;
          block.append(el("span", "sub", `${lesson.startTime}–${endTime}${money}`));
        }
        if (pickedLesson && pickedLesson.id === lesson.id) block.classList.add("picked");
        if (lastPop && (lastPop.ids.includes(lesson.id) || lastPop.createdAts.includes(lesson.createdAt))) {
          block.classList.add("pop");
        }

        block.addEventListener("click", (event) => {
          event.stopPropagation();
          if (suppressClick) {
            suppressClick = false;
            return;
          }
          if (pickedLesson) {
            handlePlaceTap(column, event.clientY);
            return;
          }
          openLessonForm(lesson);
        });
        attachLessonGestures(block, lesson);
        column.append(block);
      });

    body.append(column);
  });

  calElement.append(body);
}

// ----- navigation -----

function shiftCalendar(direction) {
  if (calView === "month") {
    const target = new Date(calDate.getFullYear(), calDate.getMonth() + direction, 1);
    const today = startOfDay(new Date());
    const isThisMonth =
      target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth();
    calDate = isThisMonth ? today : target;
  } else if (calView === "week") {
    calDate = addDays(calDate, 7 * direction);
  } else {
    calDate = addDays(calDate, direction);
  }
  renderCalendar();
  playCalAnim(direction > 0 ? "next" : "prev");
}

function setCalView(view) {
  if (view === "week" && calView === "month") {
    const today = startOfDay(new Date());
    if (today.getFullYear() === calDate.getFullYear() && today.getMonth() === calDate.getMonth()) {
      calDate = today;
    }
  }
  calView = view;
  renderCalendar();
  playCalAnim("fade");
}

document.getElementById("cal-prev").addEventListener("click", () => shiftCalendar(-1));
document.getElementById("cal-next").addEventListener("click", () => shiftCalendar(1));
document.getElementById("cal-today").addEventListener("click", () => {
  calDate = startOfDay(new Date());
  renderCalendar();
  playCalAnim("fade");
});
calViewButtons.forEach((button) => {
  button.addEventListener("click", () => setCalView(button.dataset.view));
});
calBackButton.addEventListener("click", () => {
  calView = calBack;
  renderCalendar();
  playCalAnim("zoom-out");
});

// ---------- Move / copy lessons ----------

const placeBar = document.getElementById("place-bar");
const placeInfo = document.getElementById("place-info");
const placeModeButtons = document.querySelectorAll("#place-mode .seg");

let pickedLesson = null;   // the lesson chosen for moving or copying
let pickMode = "move";     // "move" or "copy"
let suppressClick = false; // ignore the click that follows a drag or long press
let longPressActive = false; // a lesson was just picked up by a long press: do not treat the release as a swipe

// any new touch / mouse press starts a fresh interaction
document.addEventListener("pointerdown", () => { suppressClick = false; longPressActive = false; }, true);

function updatePlaceBar() {
  placeBar.hidden = !pickedLesson;
  if (!pickedLesson) return;

  const weekday = DAY_NAMES[(parseDateKey(pickedLesson.date).getDay() + 6) % 7];
  placeInfo.textContent =
    `${lessonTitle(pickedLesson)} · ${weekday} ${formatShortDate(pickedLesson.date)} ${pickedLesson.startTime}\n` +
    `Тапни клітинку`;
  placeModeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === pickMode);
  });
}

function startPicking(lesson, block) {
  pickedLesson = lesson;
  pickMode = "move";
  document.querySelectorAll(".lesson.picked").forEach((node) => node.classList.remove("picked"));
  if (block) block.classList.add("picked");
  updatePlaceBar();
}

function stopPicking() {
  pickedLesson = null;
  updatePlaceBar();
  renderCalendar();
}

placeModeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    pickMode = button.dataset.mode;
    updatePlaceBar();
  });
});
document.getElementById("place-cancel").addEventListener("click", stopPicking);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && pickedLesson) stopPicking();
});

function minutesFromPointer(column, clientY, offsetPx, roundFn) {
  const y = clientY - column.getBoundingClientRect().top - offsetPx;
  const raw = (y / HOUR_PX) * 60;
  return CAL_START_HOUR * 60 + roundFn(raw / MOVE_SNAP_MIN) * MOVE_SNAP_MIN;
}

async function placeLesson(source, dateKey, startMinutes, copy) {
  const endMinutes = startMinutes + source.durationMin;
  if (startMinutes < CAL_START_HOUR * 60 || endMinutes > CAL_END_HOUR * 60) {
    showToast(`Урок має бути між ${CAL_START_HOUR}:00 і ${CAL_END_HOUR}:00.`);
    return false;
  }
  const startTime = minutesToTime(startMinutes);

  let lesson;
  if (copy) {
    // a copy is a standalone planned lesson (not part of the series)
    const { id, seriesId, repeatWeeks, ...template } = source;
    lesson = {
      ...template,
      date: dateKey,
      startTime,
      status: "planned",
      attendances: source.attendances.map((item) => ({ ...item, result: "attended" })),
      createdAt: Date.now(),
    };
  } else {
    if (source.date === dateKey && source.startTime === startTime) return true;
    lesson = { ...source, date: dateKey, startTime };
  }

  if (lesson.status !== "cancelled" && findOverlap(lesson)) {
    const ok = await askConfirm("Цей час перетинається з іншим уроком. Продовжити?", {
      title: "Перетин у розкладі",
      okText: "Продовжити",
    });
    if (!ok) return false;
  }

  const saved = await safeDbWrite(
    () => dbPut("lessons", lesson),
    "Не вдалося зберегти урок. Спробуй ще раз."
  );
  if (!saved) return false;
  setLastPop(copy
    ? { ids: [], createdAts: [lesson.createdAt] }
    : { ids: [source.id], createdAts: [] });
  await loadAll();
  return true;
}

async function handlePlaceTap(column, clientY) {
  const startMinutes = minutesFromPointer(column, clientY, 0, Math.floor);
  const copy = pickMode === "copy";
  const ok = await placeLesson(pickedLesson, column.dataset.date, startMinutes, copy);
  if (ok && !copy) stopPicking();
}

function columnAt(x, y) {
  const target = document.elementFromPoint(x, y);
  return target ? target.closest(".cal-col") : null;
}

function attachLessonGestures(block, lesson) {
  block.addEventListener("contextmenu", (event) => event.preventDefault());

  block.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;

    const isMouse = event.pointerType === "mouse";
    const startX = event.clientX;
    const startY = event.clientY;
    const grabOffsetY = event.clientY - block.getBoundingClientRect().top;
    let longPressed = false;
    let dragging = false;
    let ghost = null;

    const timer = setTimeout(() => {
      longPressed = true;
      longPressActive = true;
      startPicking(lesson, block);
    }, LONG_PRESS_MS);

    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", cleanup);
      if (ghost) ghost.remove();
      block.classList.remove("dragging");
      document.querySelectorAll(".cal-col.drop").forEach((col) => col.classList.remove("drop"));
    }

    function moveGhost(moveEvent) {
      ghost.style.left = `${moveEvent.clientX - block.offsetWidth / 2}px`;
      ghost.style.top = `${moveEvent.clientY - grabOffsetY}px`;
      ghost.classList.toggle("copy", moveEvent.ctrlKey || moveEvent.altKey || moveEvent.metaKey);
      document.querySelectorAll(".cal-col.drop").forEach((col) => col.classList.remove("drop"));
      const column = columnAt(moveEvent.clientX, moveEvent.clientY);
      if (column) column.classList.add("drop");
    }

    function onMove(moveEvent) {
      if (!dragging && !longPressed &&
          Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 8) {
        clearTimeout(timer);
        if (isMouse) {
          dragging = true;
          ghost = block.cloneNode(true);
          ghost.classList.add("ghost");
          ghost.style.width = `${block.offsetWidth}px`;
          ghost.style.height = `${block.offsetHeight}px`;
          document.body.append(ghost);
          block.classList.add("dragging");
        }
      }
      if (dragging) moveGhost(moveEvent);
    }

    function onUp(upEvent) {
      const wasDragging = dragging;
      const column = wasDragging ? columnAt(upEvent.clientX, upEvent.clientY) : null;
      const copy = upEvent.ctrlKey || upEvent.altKey || upEvent.metaKey;
      cleanup();

      if (wasDragging || longPressed) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 400);
      }
      if (column) {
        const startMinutes = minutesFromPointer(column, upEvent.clientY, grabOffsetY, Math.round);
        placeLesson(lesson, column.dataset.date, startMinutes, copy);
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", cleanup);
  });
}

// ---------- Lesson form ----------

const lessonDialog = document.getElementById("lesson-dialog");
const lessonForm = document.getElementById("lesson-form");
const lessonDialogTitle = document.getElementById("lesson-dialog-title");
const lessonDeleteButton = document.getElementById("lesson-delete-btn");
const lessonDeleteFutureButton = document.getElementById("lesson-delete-future-btn");
const lessonExtendButton = document.getElementById("lesson-extend-btn");
const repeatFields = document.getElementById("repeat-fields");
const repeatUntilField = document.getElementById("repeat-until-field");
const applyFutureField = document.getElementById("apply-future-field");
const attendanceSection = document.getElementById("attendance-section");
const attendanceList = document.getElementById("attendance-list");

const RESULT_OPTIONS = [
  ["attended", "Прийшов"],
  ["missed_paid", "Не попередив (платно)"],
  ["excused", "Попередив (0 ₴)"],
];

let editingLesson = null;

function newSeriesId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function fillTargetSelect(selectedValue) {
  const select = lessonForm.elements.lessonTarget;
  select.innerHTML = "";

  const studentsGroup = document.createElement("optgroup");
  studentsGroup.label = "Учні";
  students
    .filter((student) => !student.isArchived || `s:${student.id}` === selectedValue)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"))
    .forEach((student) => {
      const option = new Option(student.name, `s:${student.id}`);
      studentsGroup.append(option);
    });

  const groupsGroup = document.createElement("optgroup");
  groupsGroup.label = "Групи";
  groups
    .filter((group) => !group.isArchived || `g:${group.id}` === selectedValue)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"))
    .forEach((group) => {
      const option = new Option(group.name, `g:${group.id}`);
      groupsGroup.append(option);
    });

  if (studentsGroup.children.length) select.append(studentsGroup);
  if (groupsGroup.children.length) select.append(groupsGroup);

  if (selectedValue) select.value = selectedValue;
}

function fillDurationSelect(selectedMinutes) {
  const select = lessonForm.elements.lessonDuration;
  select.innerHTML = "";
  const options = DURATIONS.includes(selectedMinutes)
    ? DURATIONS
    : [...DURATIONS, selectedMinutes].sort((a, b) => a - b);
  options.forEach((minutes) => {
    select.append(new Option(durationLabel(minutes), String(minutes)));
  });
  select.value = String(selectedMinutes);
}

function priceForTarget(value) {
  const [type, idText] = value.split(":");
  const id = Number(idText);
  if (type === "s") {
    const student = studentsById.get(id);
    return student ? student.defaultPrice : 0;
  }
  const group = groupsById.get(id);
  return group ? group.price : 0;
}

function applyTargetPrice() {
  const fields = lessonForm.elements;
  if (!fields.lessonTarget.value) return;
  const price = priceForTarget(fields.lessonTarget.value);
  fields.lessonPrice.value = price || "";
}

lessonForm.elements.lessonTarget.addEventListener("change", () => {
  applyTargetPrice();
  renderAttendanceRows();
});

function openLessonForm(lesson = null, preset = {}) {
  const hasTargets = students.some((s) => !s.isArchived) || groups.some((g) => !g.isArchived);
  if (!lesson && !hasTargets) {
    showToast("Спочатку додай учня або групу на вкладці «Учні».");
    return;
  }

  editingLesson = lesson;
  const fields = lessonForm.elements;

  lessonDialogTitle.textContent = lesson ? "Редагувати урок" : "Новий урок";
  const targetValue = lesson
    ? `${lesson.targetType === "student" ? "s" : "g"}:${lesson.targetId}`
    : null;
  fillTargetSelect(targetValue);
  fillDurationSelect(lesson ? lesson.durationMin : 60);

  fields.lessonDate.value = lesson ? lesson.date : preset.date;
  fields.lessonStart.value = lesson ? lesson.startTime : preset.startTime;
  fields.lessonStatus.value = lesson ? lesson.status : "planned";

  if (lesson) {
    fields.lessonPrice.value = lesson.price || "";
  } else {
    applyTargetPrice();
  }

  renderAttendanceRows();
  updateAttendanceVisibility();

  fields.lessonRepeat.value = "none";
  fields.lessonUntil.value = "";
  fields.applyFuture.checked = false;
  repeatFields.hidden = Boolean(lesson);
  repeatUntilField.hidden = true;

  const inSeries = Boolean(lesson && lesson.seriesId);
  applyFutureField.hidden = !inSeries;
  lessonExtendButton.hidden = !inSeries;
  lessonDeleteFutureButton.hidden = !inSeries;
  lessonDeleteButton.hidden = !lesson;

  lessonDialog.showModal();
}

lessonForm.elements.lessonRepeat.addEventListener("change", () => {
  const fields = lessonForm.elements;
  const repeating = fields.lessonRepeat.value !== "none";
  repeatUntilField.hidden = !repeating;
  if (repeating && !fields.lessonUntil.value && fields.lessonDate.value) {
    fields.lessonUntil.value = toDateKey(addDays(parseDateKey(fields.lessonDate.value), 84));
  }
});

function findOverlap(candidate) {
  const start = timeToMinutes(candidate.startTime);
  const end = start + candidate.durationMin;
  return lessons.find((other) => {
    if (other.id === candidate.id) return false;
    if (other.status === "cancelled") return false;
    if (other.date !== candidate.date) return false;
    const otherStart = timeToMinutes(other.startTime);
    const otherEnd = otherStart + other.durationMin;
    return otherStart < end && start < otherEnd;
  });
}

function buildAttendances(targetType, targetId, price, oldAttendances = []) {
  const memberIds = targetType === "student"
    ? [targetId]
    : (groupsById.get(targetId) || { studentIds: [] }).studentIds;
  const oldByStudent = new Map(oldAttendances.map((a) => [a.studentId, a]));

  return memberIds.map((studentId) => {
    const old = oldByStudent.get(studentId);
    const custom = Boolean(old && old.customPrice);
    return {
      studentId,
      result: old ? old.result : "attended",
      price: custom ? old.price : price,
      customPrice: custom,
    };
  });
}

// ----- result per student (shown when status is "done") -----

function currentTarget() {
  const [prefix, idText] = lessonForm.elements.lessonTarget.value.split(":");
  return { type: prefix === "s" ? "student" : "group", id: Number(idText) };
}

function memberIdsForForm() {
  const target = currentTarget();
  const sameTarget = editingLesson &&
    editingLesson.targetType === target.type &&
    editingLesson.targetId === target.id &&
    editingLesson.attendances.length > 0;

  if (sameTarget) return editingLesson.attendances.map((a) => a.studentId);
  if (target.type === "student") return [target.id];
  return (groupsById.get(target.id) || { studentIds: [] }).studentIds;
}

function renderAttendanceRows() {
  const lessonPrice = Number(lessonForm.elements.lessonPrice.value) || 0;
  const oldByStudent = new Map(
    (editingLesson ? editingLesson.attendances : []).map((a) => [a.studentId, a])
  );

  attendanceList.innerHTML = "";

  memberIdsForForm().forEach((studentId) => {
    const old = oldByStudent.get(studentId);
    const student = studentsById.get(studentId);
    const custom = Boolean(old && old.customPrice);

    const row = el("div", "att-row");
    row.dataset.studentId = studentId;
    row.dataset.custom = custom ? "1" : "";

    const select = document.createElement("select");
    select.className = "att-result";
    RESULT_OPTIONS.forEach(([value, label]) => select.append(new Option(label, value)));
    select.value = old ? old.result : "attended";

    const priceInput = document.createElement("input");
    priceInput.type = "number";
    priceInput.className = "att-price";
    priceInput.min = "0";
    priceInput.step = "1";
    priceInput.inputMode = "numeric";
    priceInput.placeholder = "Ціна, ₴";
    priceInput.value = (custom ? old.price : lessonPrice) || "";
    priceInput.addEventListener("input", () => {
      const lessonNow = Number(lessonForm.elements.lessonPrice.value) || 0;
      row.dataset.custom = Number(priceInput.value) !== lessonNow ? "1" : "";
    });

    const controls = el("div", "att-controls");
    controls.append(select, priceInput);
    row.append(el("div", "att-name", student ? student.name : "—"), controls);
    attendanceList.append(row);
  });

  updateAttendanceTotal();
}

function readAttendanceRows() {
  return Array.from(attendanceList.querySelectorAll(".att-row")).map((row) => ({
    studentId: Number(row.dataset.studentId),
    result: row.querySelector(".att-result").value,
    price: Number(row.querySelector(".att-price").value) || 0,
    customPrice: row.dataset.custom === "1",
  }));
}

function updateAttendanceTotal() {
  const total = readAttendanceRows().reduce(
    (sum, item) => sum + (item.result === "excused" ? 0 : item.price), 0
  );
  document.getElementById("att-total").textContent = `Разом за урок: ${total} ₴`;
}

function updateAttendanceVisibility() {
  attendanceSection.hidden = lessonForm.elements.lessonStatus.value !== "done";
}

lessonForm.elements.lessonStatus.addEventListener("change", updateAttendanceVisibility);
attendanceList.addEventListener("input", updateAttendanceTotal);
attendanceList.addEventListener("change", updateAttendanceTotal);

lessonForm.elements.lessonPrice.addEventListener("input", () => {
  const price = Number(lessonForm.elements.lessonPrice.value) || 0;
  attendanceList.querySelectorAll(".att-row").forEach((row) => {
    if (row.dataset.custom !== "1") {
      row.querySelector(".att-price").value = price || "";
    }
  });
  updateAttendanceTotal();
});

lessonForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = lessonForm.elements;

  const [prefix, idText] = fields.lessonTarget.value.split(":");
  const targetType = prefix === "s" ? "student" : "group";
  const targetId = Number(idText);
  const durationMin = Number(fields.lessonDuration.value);
  const price = Number(fields.lessonPrice.value) || 0;
  const startTime = fields.lessonStart.value;
  const status = fields.lessonStatus.value;
  const date = fields.lessonDate.value;

  const startMinutes = timeToMinutes(startTime);
  if (startMinutes < CAL_START_HOUR * 60 || startMinutes + durationMin > CAL_END_HOUR * 60) {
    await askAlert(
      `Урок має бути між ${CAL_START_HOUR}:00 і ${CAL_END_HOUR}:00, інакше його не буде видно в календарі.`,
      "Перевір час уроку"
    );
    return;
  }

  const base = {
    targetType,
    targetId,
    date,
    startTime,
    durationMin,
    status,
    price,
    attendances: status === "done"
      ? readAttendanceRows()
      : buildAttendances(
          targetType, targetId, price, editingLesson ? editingLesson.attendances : []
        ),
  };

  const repeatWeeks =
    editingLesson || fields.lessonRepeat.value === "none" ? 0 : Number(fields.lessonRepeat.value);
  const toSave = [];

  if (repeatWeeks > 0) {
    // new recurring series: one real lesson per date
    const untilText = fields.lessonUntil.value;
    const first = parseDateKey(date);
    if (!untilText || parseDateKey(untilText) < first) {
      await askAlert("Вкажи дату «Повторювати до» не раніше дати уроку.", "Перевір дату");
      return;
    }
    const until = parseDateKey(untilText);
    const seriesId = newSeriesId();
    const baseTime = Date.now();

    for (let day = first; day <= until; day = addDays(day, repeatWeeks * 7)) {
      toSave.push({
        ...base,
        date: toDateKey(day),
        status: toSave.length === 0 ? status : "planned",
        seriesId,
        repeatWeeks,
        attendances: toSave.length === 0
          ? base.attendances.map((a) => ({ ...a }))
          : buildAttendances(targetType, targetId, price),
        createdAt: baseTime + toSave.length,
      });
    }
    if (toSave.length > 150) {
      await askAlert("Забагато уроків у серії (максимум 150). Вибери ближчу дату.", "Завелика серія");
      return;
    }
  } else {
    // a single lesson (new or edited)
    toSave.push({
      ...(editingLesson || {}),
      ...base,
      createdAt: editingLesson ? editingLesson.createdAt : Date.now(),
    });

    // optionally apply the change to all following lessons of the series
    if (editingLesson && editingLesson.seriesId && fields.applyFuture.checked) {
      const deltaDays = Math.round(
        (parseDateKey(date) - parseDateKey(editingLesson.date)) / 86400000
      );
      lessons
        .filter((other) =>
          other.seriesId === editingLesson.seriesId &&
          other.id !== editingLesson.id &&
          other.date > editingLesson.date &&
          other.status !== "done")
        .forEach((other) => {
          toSave.push({
            ...other,
            targetType,
            targetId,
            date: toDateKey(addDays(parseDateKey(other.date), deltaDays)),
            startTime,
            durationMin,
            price,
            attendances: buildAttendances(targetType, targetId, price, other.attendances),
          });
        });
    }
  }

  const conflicts = toSave.filter(
    (lesson) => lesson.status !== "cancelled" && findOverlap(lesson)
  ).length;
  if (conflicts > 0) {
    const text = conflicts === 1
      ? "Цей час перетинається з іншим уроком. Зберегти все одно?"
      : `${conflicts} уроків перетинаються з іншими. Зберегти все одно?`;
    const ok = await askConfirm(text, { title: "Перетин у розкладі", okText: "Зберегти" });
    if (!ok) return;
  }

  const saved = await safeDbWrite(
    () => dbPutMany("lessons", toSave),
    "Не вдалося зберегти уроки. Спробуй ще раз."
  );
  if (!saved) return;
  setLastPop({
    ids: toSave.filter((item) => item.id).map((item) => item.id),
    createdAts: toSave.filter((item) => !item.id).map((item) => item.createdAt),
  });
  lessonDialog.close();
  calDate = parseDateKey(date);
  await loadAll();
});

lessonDeleteButton.addEventListener("click", async () => {
  const ok = await askConfirm("Видалити цей урок?", {
    title: "Видалити урок",
    okText: "Видалити",
    danger: true,
  });
  if (!ok) return;
  const deleted = await safeDbWrite(
    () => dbDelete("lessons", editingLesson.id),
    "Не вдалося видалити урок. Спробуй ще раз."
  );
  if (!deleted) return;
  lessonDialog.close();
  await loadAll();
});

lessonDeleteFutureButton.addEventListener("click", async () => {
  if (!editingLesson || !editingLesson.seriesId) return;
  const following = lessons.filter((other) =>
    other.seriesId === editingLesson.seriesId && other.date >= editingLesson.date);
  const toDelete = following.filter((other) => other.status !== "done");
  const skippedDone = following.length - toDelete.length;

  if (toDelete.length === 0) {
    await askAlert("Немає майбутніх непроведених уроків для видалення.", "Видалення серії");
    return;
  }

  const prompt = skippedDone > 0
    ? `Видалити ${toDelete.length} уроків серії (проведені: ${skippedDone} залишаться)?`
    : `Видалити цей і всі наступні уроки серії (${toDelete.length})?`;
  const ok = await askConfirm(prompt, {
    title: "Видалити уроки серії",
    okText: "Видалити",
    danger: true,
  });
  if (!ok) return;

  const ids = toDelete.map((other) => other.id);
  const deleted = await safeDbWrite(
    () => dbDeleteMany("lessons", ids),
    "Не вдалося видалити уроки серії. Спробуй ще раз."
  );
  if (!deleted) return;
  lessonDialog.close();
  await loadAll();
});

lessonExtendButton.addEventListener("click", async () => {
  if (!editingLesson || !editingLesson.seriesId) return;
  const seriesLessons = lessons
    .filter((other) => other.seriesId === editingLesson.seriesId)
    .sort((a, b) => a.date.localeCompare(b.date));
  const last = seriesLessons[seriesLessons.length - 1];
  if (!last) return;

  const { id, ...template } = last;
  const stepDays = (last.repeatWeeks || 1) * 7;
  const lastDay = parseDateKey(last.date);
  const until = addDays(lastDay, 84);
  const baseTime = Date.now();

  const added = [];
  for (let day = addDays(lastDay, stepDays); day <= until; day = addDays(day, stepDays)) {
    added.push({
      ...template,
      date: toDateKey(day),
      status: "planned",
      attendances: last.attendances.map((a) => ({ ...a, result: "attended" })),
      createdAt: baseTime + added.length,
    });
  }
  if (added.length === 0) return;

  const conflicts = added.filter((lesson) => findOverlap(lesson)).length;
  if (conflicts > 0) {
    const text = conflicts === 1
      ? "1 новий урок перетинається з іншим. Додати все одно?"
      : `${conflicts} нових уроків перетинаються з іншими. Додати все одно?`;
    const ok = await askConfirm(text, { title: "Перетин у розкладі", okText: "Додати" });
    if (!ok) return;
  }

  const saved = await safeDbWrite(
    () => dbPutMany("lessons", added),
    "Не вдалося продовжити серію. Спробуй ще раз."
  );
  if (!saved) return;
  setLastPop({ ids: [], createdAts: added.map((item) => item.createdAt) });
  lessonDialog.close();
  await loadAll();
  showToast(`Додано уроків: ${added.length}`);
});

document.getElementById("lesson-cancel-btn").addEventListener("click", () => {
  lessonDialog.close();
});

// ---------- Finance ----------

const finMonthLabel = document.getElementById("fin-month");
const finContent = document.getElementById("fin-content");

let financeMonth = monthKeyOf(toDateKey(new Date()));
let financeFrom = { earned: 0, paid: 0, debt: 0 };

function monthKeyOf(dateKey) {
  return dateKey.slice(0, 7);
}

function addMonths(monthKey, count) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + count, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function monthTitle(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

function formatNumber(amount) {
  return Math.round(amount).toLocaleString("uk-UA");
}

function formatMoney(amount) {
  return `${formatNumber(amount)} ₴`;
}

function formatHours(minutes) {
  return `${String(Number((minutes / 60).toFixed(1))).replace(".", ",")} год`;
}

function formatShortDate(dateKey) {
  return `${dateKey.slice(8, 10)}.${dateKey.slice(5, 7)}`;
}

function lessonTotal(lesson) {
  return lesson.attendances.reduce(
    (sum, item) => sum + (item.result === "excused" ? 0 : item.price), 0
  );
}

function computeFinance(monthKey, scope) {
  const inScope = (key) => (scope === "month" ? key === monthKey : key <= monthKey);
  const perStudent = new Map();
  const getStudent = (id) => {
    if (!perStudent.has(id)) perStudent.set(id, { earned: 0, paid: 0 });
    return perStudent.get(id);
  };
  let earned = 0;
  let expected = 0;
  let paid = 0;

  lessons.forEach((lesson) => {
    if (lesson.status === "cancelled") return;
    const lessonMonth = monthKeyOf(lesson.date);
    lesson.attendances.forEach((item) => {
      const amount = item.result === "excused" ? 0 : item.price;
      if (lesson.status === "done" && inScope(lessonMonth)) {
        earned += amount;
        getStudent(item.studentId).earned += amount;
      }
      if (lesson.status === "planned" && lessonMonth === monthKey) {
        expected += amount;
      }
    });
  });

  payments.forEach((payment) => {
    if (inScope(payment.forMonth)) {
      paid += payment.amount;
      getStudent(payment.studentId).paid += payment.amount;
    }
  });

  let owed = 0;
  let over = 0;
  perStudent.forEach((value) => {
    const balance = value.earned - value.paid;
    if (balance > 0) owed += balance;
    else over -= balance;
  });
  // any debt is shown first; an overpayment only when nobody owes anything
  const debt = owed > 0 ? owed : -over;

  return { earned, expected, paid, debt, perStudent };
}

let showAllStudents = false;

function buildFinanceStudentRow(row) {
  const student = studentsById.get(row.studentId);
  const card = el("button", "student-card");
  const info = el("div", "info");
  info.append(
    el("div", "name", student ? student.name : "—"),
    el("div", "meta", `Зароблено ${formatNumber(row.earned)} · Оплачено ${formatMoney(row.paid)}`)
  );

  let rightClass = "fin-right ok";
  let rightText = "Сплачено ✓";
  if (row.debt > 0) {
    rightClass = "fin-right debt";
    rightText = `Борг ${formatMoney(row.debt)}`;
  } else if (row.debt < 0) {
    rightClass = "fin-right over";
    rightText = `Переплата ${formatMoney(-row.debt)}`;
  }

  card.append(
    el("div", "avatar", student ? student.name[0].toUpperCase() : "?"),
    info,
    el("div", rightClass, rightText)
  );
  card.addEventListener("click", () =>
    openPaymentForm(null, {
      studentId: row.studentId,
      amount: row.debt > 0 ? row.debt : "",
      month: financeMonth,
    })
  );
  return card;
}

function renderFinance() {
  finMonthLabel.textContent = monthTitle(financeMonth);
  finContent.innerHTML = "";

  const data = computeFinance(financeMonth, "month");

  // big number
  const hero = el("div", "fin-hero");
  const heroValue = el("div", "fin-value", formatMoney(data.earned));
  hero.append(el("div", "fin-label", "Зароблено за місяць"), heroValue);
  const prevEarned = computeFinance(addMonths(financeMonth, -1), "month").earned;
  if (prevEarned > 0) {
    const diff = Math.round(((data.earned - prevEarned) / prevEarned) * 100);
    hero.append(el(
      "div",
      diff >= 0 ? "fin-delta" : "fin-delta down",
      `${diff >= 0 ? "+" : ""}${diff}% до минулого місяця`
    ));
  }
  finContent.append(hero);

  // received and debt
  const grid = el("div", "fin-grid");
  const addCard = (label, value, extraClass = "") => {
    const card = el("div", "fin-card");
    const valueElement = el("div", `fin-value ${extraClass}`.trim(), value);
    card.append(el("div", "fin-label", label), valueElement);
    grid.append(card);
    return valueElement;
  };
  const paidValue = addCard("Отримано", formatMoney(data.paid));
  const debtValue = addCard(
    data.debt < 0 ? "Переплата" : "Борг",
    formatMoney(Math.abs(data.debt)),
    data.debt > 0 ? "debt" : ""
  );
  finContent.append(grid);

  countUp(heroValue, data.earned, formatMoney, financeFrom.earned);
  countUp(paidValue, data.paid, formatMoney, financeFrom.paid);
  countUp(debtValue, Math.abs(data.debt), formatMoney, financeFrom.debt);
  financeFrom = { earned: data.earned, paid: data.paid, debt: Math.abs(data.debt) };

  // who owes
  const allRows = Array.from(data.perStudent.entries())
    .map(([studentId, value]) => ({ studentId, ...value, debt: value.earned - value.paid }))
    .filter((row) => row.earned !== 0 || row.paid !== 0)
    .sort((a, b) => b.debt - a.debt);
  const debtors = allRows.filter((row) => row.debt > 0);
  const others = allRows.filter((row) => row.debt <= 0);
  const visibleRows = showAllStudents ? allRows : debtors;

  const studentsTitleRow = el("div", "fin-title-row");
  studentsTitleRow.append(el("h3", "fin-title", showAllStudents ? "По учнях" : "Хто винен"));
  finContent.append(studentsTitleRow);

  const studentsBox = el("div", "list");
  studentsBox.style.marginTop = "0";
  visibleRows.forEach((row) => studentsBox.append(buildFinanceStudentRow(row)));
  finContent.append(studentsBox);

  if (allRows.length === 0) {
    finContent.append(el("p", "empty", "Поки немає даних за цей місяць"));
  } else if (!showAllStudents) {
    if (debtors.length === 0) {
      finContent.append(el("div", "fin-ok", "Усі сплатили ✓"));
    } else if (others.length > 0) {
      finContent.append(el("div", "fin-ok", "Решта сплатили ✓"));
    }
  }
  if (others.length > 0) {
    const toggle = el("button", "link-btn", showAllStudents ? "Показати лише боржників" : "Показати всіх учнів");
    toggle.addEventListener("click", () => {
      showAllStudents = !showAllStudents;
      renderFinance();
    });
    finContent.append(toggle);
  }

  // payments of the month
  const titleRow = el("div", "fin-title-row");
  titleRow.append(el("h3", "fin-title", "Оплати за місяць"));
  const addButton = el("button", "small-btn pink", "+ Оплата");
  addButton.addEventListener("click", () => openPaymentForm(null, { month: financeMonth }));
  titleRow.append(addButton);
  finContent.append(titleRow);

  const monthPayments = payments
    .filter((payment) => payment.forMonth === financeMonth)
    .sort((a, b) => b.date.localeCompare(a.date));

  const paymentsBox = el("div", "list");
  paymentsBox.style.marginTop = "0";
  if (monthPayments.length === 0) {
    paymentsBox.append(el("p", "empty", "Оплат за цей місяць ще немає"));
  }
  monthPayments.forEach((payment) => {
    const student = studentsById.get(payment.studentId);
    const card = el("button", "student-card");
    const info = el("div", "info");
    const meta = [formatShortDate(payment.date), payment.note].filter(Boolean).join(" · ");
    info.append(el("div", "name", student ? student.name : "—"), el("div", "meta", meta));
    card.append(info, el("div", "fin-right ok", `+${formatMoney(payment.amount)}`));
    card.addEventListener("click", () => openPaymentForm(payment));
    paymentsBox.append(card);
  });
  finContent.append(paymentsBox);
}

document.getElementById("fin-prev").addEventListener("click", () => {
  financeMonth = addMonths(financeMonth, -1);
  renderFinance();
});

document.getElementById("fin-next").addEventListener("click", () => {
  financeMonth = addMonths(financeMonth, 1);
  renderFinance();
});

// ---------- Payment form ----------

const paymentDialog = document.getElementById("payment-dialog");
const paymentForm = document.getElementById("payment-form");
const paymentDialogTitle = document.getElementById("payment-dialog-title");
const paymentDeleteButton = document.getElementById("payment-delete-btn");

let editingPayment = null;

function openPaymentForm(payment = null, preset = {}) {
  if (students.length === 0) {
    showToast("Спочатку додай учня на вкладці «Учні».");
    return;
  }

  editingPayment = payment;
  const fields = paymentForm.elements;
  const selectedId = payment ? payment.studentId : preset.studentId;

  fields.payStudent.innerHTML = "";
  students
    .filter((student) => !student.isArchived || student.id === selectedId)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"))
    .forEach((student) => {
      fields.payStudent.append(new Option(student.name, String(student.id)));
    });
  if (selectedId) fields.payStudent.value = String(selectedId);

  paymentDialogTitle.textContent = payment ? "Редагувати оплату" : "Нова оплата";
  fields.payAmount.value = payment ? payment.amount : (preset.amount || "");
  fields.payDate.value = payment ? payment.date : toDateKey(new Date());
  fields.payMonth.value = payment
    ? payment.forMonth
    : (preset.month || monthKeyOf(toDateKey(new Date())));
  fields.payNote.value = payment ? payment.note : "";

  paymentDeleteButton.hidden = !payment;
  paymentDialog.showModal();
}

paymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = paymentForm.elements;

  const payment = {
    ...(editingPayment || {}),
    studentId: Number(fields.payStudent.value),
    amount: Number(fields.payAmount.value) || 0,
    date: fields.payDate.value,
    forMonth: fields.payMonth.value,
    note: fields.payNote.value.trim(),
    createdAt: editingPayment ? editingPayment.createdAt : Date.now(),
  };

  const saved = await safeDbWrite(
    () => dbPut("payments", payment),
    "Не вдалося зберегти оплату. Спробуй ще раз."
  );
  if (!saved) return;
  paymentDialog.close();
  financeMonth = payment.forMonth;
  await loadAll();
});

paymentDeleteButton.addEventListener("click", async () => {
  const ok = await askConfirm("Видалити цю оплату?", {
    title: "Видалити оплату",
    okText: "Видалити",
    danger: true,
  });
  if (!ok) return;
  const deleted = await safeDbWrite(
    () => dbDelete("payments", editingPayment.id),
    "Не вдалося видалити оплату. Спробуй ще раз."
  );
  if (!deleted) return;
  paymentDialog.close();
  await loadAll();
});

document.getElementById("payment-cancel-btn").addEventListener("click", () => {
  paymentDialog.close();
});

// ---------- Backup (export / import) ----------

const BACKUP_KEY = "kotyk-last-backup";
const STALE_DAYS = 7;
const backupStatus = document.getElementById("backup-status");
const dataSummary = document.getElementById("data-summary");
const importInput = document.getElementById("import-file");

function getLastBackup() {
  try {
    return localStorage.getItem(BACKUP_KEY);
  } catch {
    return null;
  }
}

function setLastBackup() {
  try {
    localStorage.setItem(BACKUP_KEY, new Date().toISOString());
  } catch {
    // storage unavailable: the reminder will simply stay on
  }
}

function formatFullDate(isoText) {
  const [year, month, day] = isoText.slice(0, 10).split("-");
  return `${day}.${month}.${year}`;
}

const BANNER_DISMISS_KEY = "kotyk-backup-banner-dismissed";
const backupBanner = document.getElementById("backup-banner");

function renderMore() {
  const hasData = students.length + groups.length + lessons.length + payments.length > 0;
  const last = getLastBackup();
  const ageDays = last ? (Date.now() - new Date(last).getTime()) / 86400000 : Infinity;
  const stale = ageDays > STALE_DAYS;

  if (!last) {
    backupStatus.textContent = "Копії ще не було";
  } else if (stale) {
    backupStatus.textContent = `Остання копія: ${formatFullDate(last)} (понад тиждень тому)`;
  } else {
    backupStatus.textContent = `Остання копія: ${formatFullDate(last)}`;
  }
  backupStatus.classList.toggle("warn", hasData && stale);
  moreButton.classList.toggle("alert", hasData && stale);
  const moreTabItem = document.querySelector('.tab[data-screen="more"]');
  if (moreTabItem) moreTabItem.classList.toggle("alert", hasData && stale);

  // Backup reminder banner: show while the backup is stale; closing it
  // snoozes the reminder for another STALE_DAYS.
  let dismissedAt = null;
  try {
    dismissedAt = localStorage.getItem(BANNER_DISMISS_KEY);
  } catch {
    // storage unavailable: the banner will simply stay on
  }
  const snoozedLong = !dismissedAt ||
    Date.now() - new Date(dismissedAt).getTime() > STALE_DAYS * 86400000;
  if (backupBanner) backupBanner.hidden = !(hasData && stale && snoozedLong);

  dataSummary.textContent =
    `У застосунку: учнів ${students.length} · груп ${groups.length} · ` +
    `уроків ${lessons.length} · оплат ${payments.length}`;
}

async function exportBackup() {
  const backup = await dbExportAll();
  const json = JSON.stringify(backup, null, 2);
  const fileName = `kotyk-lessons-backup-${toDateKey(new Date())}.json`;
  const file = new File([json], fileName, { type: "application/json" });
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;

  if (isTouchDevice && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Kotyk Lessons: резервна копія" });
      setLastBackup();
      renderMore();
      showToast("Копію збережено ✓");
      return;
    } catch (error) {
      if (error.name === "AbortError") return; // the user closed the share sheet
    }
  }

  // On desktop, prefer the native "Save as…" dialog so the user sees where the file goes
  if (window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: "JSON", accept: { "application/json": [".json"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      setLastBackup();
      renderMore();
      showToast("Копію збережено ✓");
      return;
    } catch (error) {
      if (error.name === "AbortError") return; // the user cancelled the dialog
      // otherwise fall through to the plain download below
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  setLastBackup();
  renderMore();
  showToast(`Копію збережено: ${fileName}`);
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isMonthKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value);
}

function isTimeKey(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function hasUniqueIds(items) {
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item !== "object" || !isFiniteNumber(item.id) || seen.has(item.id)) {
      return false;
    }
    seen.add(item.id);
  }
  return true;
}

function isValidBackupData(data) {
  if (!data || typeof data !== "object") return false;
  if (!ALL_STORES.every((name) => Array.isArray(data[name]) && hasUniqueIds(data[name]))) {
    return false;
  }

  const validResults = new Set(RESULT_OPTIONS.map(([value]) => value));
  const validStatuses = new Set(["planned", "done", "cancelled"]);

  const studentsOk = data.students.every((item) =>
    typeof item.name === "string" && item.name.trim().length > 0 &&
    (item.defaultPrice === undefined || (isFiniteNumber(item.defaultPrice) && item.defaultPrice >= 0)) &&
    (item.isArchived === undefined || typeof item.isArchived === "boolean")
  );
  if (!studentsOk) return false;

  const groupsOk = data.groups.every((item) =>
    typeof item.name === "string" && item.name.trim().length > 0 &&
    Array.isArray(item.studentIds) && item.studentIds.every(isFiniteNumber) &&
    (item.price === undefined || (isFiniteNumber(item.price) && item.price >= 0)) &&
    (item.isArchived === undefined || typeof item.isArchived === "boolean")
  );
  if (!groupsOk) return false;

  const lessonsOk = data.lessons.every((item) =>
    (item.targetType === "student" || item.targetType === "group") &&
    isFiniteNumber(item.targetId) &&
    isDateKey(item.date) &&
    isTimeKey(item.startTime) &&
    isFiniteNumber(item.durationMin) && item.durationMin > 0 &&
    validStatuses.has(item.status) &&
    (item.price === undefined || (isFiniteNumber(item.price) && item.price >= 0)) &&
    Array.isArray(item.attendances) &&
    item.attendances.every((a) =>
      a && typeof a === "object" &&
      isFiniteNumber(a.studentId) &&
      validResults.has(a.result) &&
      isFiniteNumber(a.price) && a.price >= 0
    )
  );
  if (!lessonsOk) return false;

  const paymentsOk = data.payments.every((item) =>
    isFiniteNumber(item.studentId) &&
    isFiniteNumber(item.amount) && item.amount >= 0 &&
    isDateKey(item.date) &&
    isMonthKey(item.forMonth)
  );
  return paymentsOk;
}

async function importBackup(file) {
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    await askAlert(
      "Не вдалося прочитати файл. Це точно резервна копія Kotyk Lessons?",
      "Помилка файлу"
    );
    return;
  }

  const valid = backup &&
    backup.app === "kotyk-lessons" &&
    isValidBackupData(backup.data);
  if (!valid) {
    await askAlert(
      "Файл пошкоджений або не схожий на резервну копію Kotyk Lessons. Дані не змінено.",
      "Невірна копія"
    );
    return;
  }

  const data = backup.data;
  const when = backup.exportedAt ? ` від ${formatFullDate(backup.exportedAt)}` : "";
  const ok = await askConfirm(
    `Відновити дані з копії${when}?\n\n` +
    `У файлі: учнів ${data.students.length}, груп ${data.groups.length}, ` +
    `уроків ${data.lessons.length}, оплат ${data.payments.length}.\n\n` +
    `Поточні дані в застосунку буде ЗАМІНЕНО.`,
    { title: "Відновлення з копії", okText: "Відновити", danger: true }
  );
  if (!ok) return;

  const restored = await safeDbWrite(
    () => dbReplaceAll(data),
    "Не вдалося відновити дані. Поточні дані не змінено."
  );
  if (!restored) return;
  await loadAll();
  showToast("Дані відновлено ✓");
}

document.getElementById("export-btn").addEventListener("click", exportBackup);
document.getElementById("backup-banner-save").addEventListener("click", exportBackup);
document.getElementById("backup-banner-close").addEventListener("click", () => {
  try {
    localStorage.setItem(BANNER_DISMISS_KEY, new Date().toISOString());
  } catch {
    // storage unavailable: hide for this session only
  }
  if (backupBanner) backupBanner.hidden = true;
});
document.getElementById("import-btn").addEventListener("click", () => importInput.click());
importInput.addEventListener("change", async () => {
  const file = importInput.files[0];
  if (file) await importBackup(file);
  importInput.value = "";
});

// ---------- Lessons list (statement) ----------

const listStudentSelect = document.getElementById("list-student");
const listScopeButtons = document.querySelectorAll("#list-scope .seg");
const listMonthNav = document.getElementById("list-month-nav");
const listMonthLabel = document.getElementById("list-month-label");
const listChips = document.querySelectorAll("#list-statuses .chip");
const listSortButton = document.getElementById("list-sort");
const statementBox = document.getElementById("statement");

let listStudent = "all";     // "all" or a student id (as text)
let listScope = "month";     // "month" or "all"
let listMonth = monthKeyOf(toDateKey(new Date()));
let listStatuses = new Set(["done"]);
let listDescending = false;
let shotMode = false;

function fillListStudentSelect() {
  listStudentSelect.innerHTML = "";
  listStudentSelect.append(new Option("Усі учні", "all"));
  [...students]
    .sort((a, b) =>
      Number(a.isArchived) - Number(b.isArchived) || a.name.localeCompare(b.name, "uk"))
    .forEach((student) => {
      const label = student.isArchived ? `${student.name} (архів)` : student.name;
      listStudentSelect.append(new Option(label, String(student.id)));
    });
  const exists = students.some((student) => String(student.id) === listStudent);
  listStudentSelect.value = exists ? listStudent : "all";
  listStudent = listStudentSelect.value;
}

function buildLessonRow(lesson, studentId) {
  const row = el("button", "lesson-row");
  const day = parseDateKey(lesson.date);
  const weekday = DAY_NAMES[(day.getDay() + 6) % 7];

  const dateChip = el("div", "date-chip");
  dateChip.append(
    el("div", "d", String(day.getDate())),
    el("div", "w", listScope === "all" ? `${weekday} ${MONTHS_SHORT[day.getMonth()]}` : weekday)
  );

  const isGroup = lesson.targetType === "group";
  const target = (isGroup ? groupsById : studentsById).get(lesson.targetId);
  const targetName = target ? target.name : "—";
  const title = studentId !== null
    ? (isGroup ? `Група: ${targetName}` : "Індивідуальний урок")
    : targetName;
  const endTime = minutesToTime(timeToMinutes(lesson.startTime) + lesson.durationMin);
  const meta = `${lesson.startTime}–${endTime}` +
    (studentId === null && isGroup ? ` · ${pluralStudents(lesson.attendances.length)}` : "");

  const info = el("div", "info");
  info.append(el("div", "name", title), el("div", "meta", meta));

  const attendance = studentId === null
    ? null
    : lesson.attendances.find((item) => item.studentId === studentId);
  let amountText = "—";
  let tagText = "";
  let tagClass = "tag-muted";

  if (lesson.status === "cancelled") {
    tagText = "Скасовано";
  } else {
    const amount = attendance
      ? (attendance.result === "excused" ? 0 : attendance.price)
      : lessonTotal(lesson);
    amountText = formatMoney(amount);
    if (lesson.status === "planned") {
      tagText = "Заплановано";
    } else if (attendance && attendance.result === "missed_paid") {
      tagText = "Не попередив";
      tagClass = "tag-warn";
    } else if (attendance && attendance.result === "excused") {
      tagText = "Попередив";
      tagClass = "tag-free";
    }
  }

  const right = el("div", "row-right");
  right.append(el("div", "", amountText));
  if (tagText) right.append(el("div", `row-tag ${tagClass}`, tagText));

  row.append(dateChip, info, right);

  const wrap = el("div", "swipe-wrap");
  const background = el("div", "swipe-bg");
  background.append(
    el("span", "sw-left", lesson.status === "done" ? "↩ Повернути" : "✓ Проведено"),
    el("span", "sw-right", lesson.status === "cancelled" ? "↩ Повернути" : "Скасувати")
  );
  wrap.append(background, row);

  row.addEventListener("click", () => {
    if (wrap.dataset.swiped) return;
    openLessonForm(lesson);
  });
  attachRowSwipe(wrap, row, lesson);
  return wrap;
}

function renderLessonsList() {
  fillListStudentSelect();
  listMonthNav.hidden = listScope !== "month";
  listMonthLabel.textContent = monthTitle(listMonth);
  listScopeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === listScope);
  });
  listChips.forEach((chip) => {
    chip.classList.toggle("active", listStatuses.has(chip.dataset.status));
  });
  listSortButton.textContent = listDescending ? "Спочатку нові" : "Спочатку старі";

  const studentId = listStudent === "all" ? null : Number(listStudent);
  const student = studentId === null ? null : studentsById.get(studentId);
  const inPeriod = (dateKey) => listScope === "all" || monthKeyOf(dateKey) === listMonth;
  const involves = (lesson) =>
    studentId === null || lesson.attendances.some((item) => item.studentId === studentId);

  // summary numbers (always based on conducted lessons and payments)
  const data = listScope === "month"
    ? computeFinance(listMonth, "month")
    : computeFinance("9999-12", "total");
  const totals = studentId === null
    ? { earned: data.earned, paid: data.paid }
    : (data.perStudent.get(studentId) || { earned: 0, paid: 0 });
  const debt = studentId === null ? data.debt : totals.earned - totals.paid;
  const paidLessons = lessons.filter((lesson) => {
    if (lesson.status !== "done" || !inPeriod(lesson.date) || !involves(lesson)) return false;
    if (studentId === null) return true;
    const item = lesson.attendances.find((entry) => entry.studentId === studentId);
    return item.result !== "excused";
  }).length;

  statementBox.innerHTML = "";

  const card = el("div", "st-card");
  card.append(
    el("div", "st-title", student ? student.name : "Усі учні"),
    el("div", "st-sub", listScope === "month" ? monthTitle(listMonth) : "За весь час")
  );
  const grid = el("div", "st-grid");
  const addCell = (label, value, extraClass = "") => {
    const cell = el("div");
    cell.append(el("div", "fin-label", label), el("div", `fin-value ${extraClass}`.trim(), value));
    grid.append(cell);
  };
  addCell("Уроків", String(paidLessons));
  addCell("Нараховано", formatMoney(totals.earned));
  addCell("Оплачено", formatMoney(totals.paid));
  addCell(debt < 0 ? "Переплата" : "Борг", formatMoney(Math.abs(debt)), debt > 0 ? "debt" : "");
  card.append(grid);
  statementBox.append(card);

  // lessons
  const shown = lessons
    .filter((lesson) => listStatuses.has(lesson.status) && inPeriod(lesson.date) && involves(lesson))
    .sort((a, b) => {
      const order = `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
      return listDescending ? -order : order;
    });

  statementBox.append(el("div", "st-section", "Уроки"));
  if (shown.length === 0) {
    statementBox.append(el("p", "empty", "Уроків за цими фільтрами немає"));
  }
  shown.forEach((lesson) => statementBox.append(buildLessonRow(lesson, studentId)));

  // payments of the selected student
  if (studentId !== null) {
    const studentPayments = payments
      .filter((payment) =>
        payment.studentId === studentId &&
        (listScope === "all" || payment.forMonth === listMonth))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (studentPayments.length > 0) {
      statementBox.append(el("div", "st-section", "Оплати"));
      studentPayments.forEach((payment) => {
        const row = el("div", "pay-row");
        const left = el("div");
        left.append(
          el("div", "", formatShortDate(payment.date)),
          el("div", "meta", payment.note || monthTitle(payment.forMonth))
        );
        row.append(left, el("div", "amount", `+${formatMoney(payment.amount)}`));
        statementBox.append(row);
      });
    }
  }
}

listStudentSelect.addEventListener("change", () => {
  listStudent = listStudentSelect.value;
  renderLessonsList();
});

listScopeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    listScope = button.dataset.mode;
    renderLessonsList();
  });
});

document.getElementById("list-prev").addEventListener("click", () => {
  listMonth = addMonths(listMonth, -1);
  renderLessonsList();
});

document.getElementById("list-next").addEventListener("click", () => {
  listMonth = addMonths(listMonth, 1);
  renderLessonsList();
});

listChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const status = chip.dataset.status;
    if (listStatuses.has(status)) {
      if (listStatuses.size > 1) listStatuses.delete(status);
    } else {
      listStatuses.add(status);
    }
    renderLessonsList();
  });
});

listSortButton.addEventListener("click", () => {
  listDescending = !listDescending;
  renderLessonsList();
});

// screenshot mode: hide menus and filters, tap anywhere to leave
function enterShotMode() {
  shotMode = true;
  document.body.classList.add("shot-mode");
  window.scrollTo(0, 0);
  updateCat();
}

function exitShotMode() {
  shotMode = false;
  document.body.classList.remove("shot-mode");
  updateCat();
}

document.getElementById("list-shot").addEventListener("click", enterShotMode);
document.addEventListener("click", (event) => {
  if (!shotMode) return;
  event.preventDefault();
  event.stopPropagation();
  exitShotMode();
}, true);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && shotMode) exitShotMode();
});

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

function applyTheme() {
  const mode = getThemeMode();
  const light = mode === "light" || (mode === "auto" && lightQuery.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  if (themeColorMeta) themeColorMeta.content = light ? "#c93573" : "#0f0f11";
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
  const active = catMode !== "off" && motionOn() && !document.hidden && !shotMode;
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

function showToast(text, onUndo) {
  const toast = document.getElementById("toast");
  const undo = document.getElementById("toast-undo");
  document.getElementById("toast-text").textContent = text;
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
  toastTimer = setTimeout(hideToast, 4500);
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
    navigator.serviceWorker.register("sw.js").catch(() => {
      // offline mode is optional: the app still works without it
    });
  });
}
