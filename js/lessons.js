// ---------- Lesson form ----------

const lessonDialog = document.getElementById("lesson-dialog");
const lessonForm = document.getElementById("lesson-form");
const lessonDialogTitle = document.getElementById("lesson-dialog-title");
const lessonDeleteButton = document.getElementById("lesson-delete-btn");
const lessonDeleteFutureButton = document.getElementById("lesson-delete-future-btn");
const lessonExtendButton = document.getElementById("lesson-extend-btn");
const lessonCopyButton = document.getElementById("lesson-copy-btn");
let lessonCopyTimer = null;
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
  lessonCopyButton.hidden = !lesson;
  clearTimeout(lessonCopyTimer);
  lessonCopyButton.textContent = "Скопіювати нагадування";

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

async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy textarea copy
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

function makeCopyIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "ico");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const rect = document.createElementNS(ns, "rect");
  rect.setAttribute("x", "9");
  rect.setAttribute("y", "9");
  rect.setAttribute("width", "11");
  rect.setAttribute("height", "11");
  rect.setAttribute("rx", "2");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M5 15V6a2 2 0 0 1 2-2h9");
  svg.append(rect, path);
  return svg;
}

function createCopyButton(label, getText, toastMessage) {
  const button = el("button", "copy-msg-btn");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.append(makeCopyIcon(), document.createTextNode(label));
  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    const ok = await copyToClipboard(getText());
    showToast(ok ? toastMessage : "Не вдалося скопіювати текст.");
  });
  return button;
}

lessonCopyButton.addEventListener("click", async () => {
  const fields = lessonForm.elements;
  const dateText = fields.lessonDate.value ? formatShortDate(fields.lessonDate.value) : "";
  const timeText = fields.lessonStart.value || "";
  const durationMin = Number(fields.lessonDuration.value) || 60;
  const status = fields.lessonStatus.value;
  const price = Number(fields.lessonPrice.value) || 0;

  let message;
  if (status === "cancelled") {
    message = `Привіт! Урок англійської ${dateText} о ${timeText} скасовано. Напиши, будь ласка, коли зручно перенести.`;
  } else if (status === "done") {
    const pricePart = price > 0 ? ` Вартість: ${formatMoney(price)}.` : "";
    message = `Дякую за урок англійської ${dateText} о ${timeText}!${pricePart}`;
  } else {
    message = `Привіт! Нагадую про урок англійської: ${dateText} о ${timeText} (${durationMin} хв). До зустрічі!`;
  }

  const ok = await copyToClipboard(message);
  clearTimeout(lessonCopyTimer);
  lessonCopyButton.textContent = ok ? "Скопійовано ✓" : "Не вдалося скопіювати";
  lessonCopyTimer = setTimeout(() => {
    lessonCopyButton.textContent = "Скопіювати нагадування";
  }, 1800);
});

document.getElementById("lesson-cancel-btn").addEventListener("click", () => {
  lessonDialog.close();
});
