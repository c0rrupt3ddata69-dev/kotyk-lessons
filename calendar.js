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
