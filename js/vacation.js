// ---------- Vacation / holidays (bulk cancel or reschedule) ----------

const vacationOpenButton = document.getElementById("vacation-open-btn");
const vacationDialog = document.getElementById("vacation-dialog");
const vacationForm = document.getElementById("vacation-form");
const vacationModeButtons = document.querySelectorAll("#vacation-mode .seg");
const vacationShiftWrap = document.getElementById("vacation-shift-wrap");
const vacationShiftChips = document.querySelectorAll("#vacation-shift-chips .chip");
const vacationPreview = document.getElementById("vacation-preview");
const vacationApplyButton = document.getElementById("vacation-apply-btn");
const vacationCancelButton = document.getElementById("vacation-cancel-btn");

let vacationAction = "cancel"; // "cancel" or "move"

function getVacationSelection() {
  const from = vacationForm.elements.vacFrom.value;
  const to = vacationForm.elements.vacTo.value;
  const shiftDays = Math.max(1, Math.min(60, Number(vacationForm.elements.vacShift.value) || 7));

  if (!from || !to || to < from) {
    return { valid: false, planned: [], skippedDone: 0, conflicts: 0, shiftDays };
  }

  const inRange = lessons.filter((lesson) => lesson.date >= from && lesson.date <= to);
  const planned = inRange.filter((lesson) => lesson.status === "planned");
  const skippedDone = inRange.filter((lesson) => lesson.status === "done").length;

  let conflicts = 0;
  if (vacationAction === "move" && planned.length > 0) {
    const movingIds = new Set(planned.map((item) => item.id));
    const fixedActive = lessons.filter(
      (item) => item.status !== "cancelled" && !movingIds.has(item.id)
    );
    const moved = planned.map((item) => ({
      ...item,
      date: toDateKey(addDays(parseDateKey(item.date), shiftDays)),
    }));
    const overlaps = (a, b) => {
      if (a.date !== b.date) return false;
      const aStart = timeToMinutes(a.startTime);
      const aEnd = aStart + a.durationMin;
      const bStart = timeToMinutes(b.startTime);
      const bEnd = bStart + b.durationMin;
      return bStart < aEnd && aStart < bEnd;
    };
    conflicts = moved.filter((candidate, index) =>
      fixedActive.some((other) => overlaps(candidate, other)) ||
      moved.some((other, otherIndex) => otherIndex !== index && overlaps(candidate, other))
    ).length;
  }

  return { valid: true, from, to, planned, skippedDone, conflicts, shiftDays };
}

function updateVacationPreview() {
  if (!vacationForm || !vacationPreview || !vacationApplyButton) return;
  vacationShiftWrap.hidden = vacationAction !== "move";
  vacationModeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.vacMode === vacationAction);
  });

  const shiftVal = Number(vacationForm.elements.vacShift.value);
  vacationShiftChips.forEach((chip) => {
    chip.classList.toggle("active", Number(chip.dataset.days) === shiftVal);
  });

  const sel = getVacationSelection();
  if (!sel.valid) {
    vacationPreview.textContent = "Вибери коректний діапазон дат (кінець не раніше початку).";
    vacationPreview.classList.add("warn");
    vacationApplyButton.disabled = true;
    return;
  }

  if (sel.planned.length === 0) {
    const doneNote = sel.skippedDone > 0
      ? ` Проведених у цьому періоді: ${sel.skippedDone} (залишаться без змін).`
      : "";
    vacationPreview.textContent = `Запланованих уроків у цьому діапазоні немає.${doneNote}`;
    vacationPreview.classList.remove("warn");
    vacationApplyButton.disabled = true;
    return;
  }

  const lines = [`Знайдено запланованих уроків: ${sel.planned.length}.`];
  if (sel.skippedDone > 0) {
    lines.push(`Проведених: ${sel.skippedDone} (не зміняться).`);
  }
  if (vacationAction === "move") {
    lines.push(`Будуть перенесені на +${sel.shiftDays} дн.`);
    if (sel.conflicts > 0) {
      lines.push(`Увага: ${sel.conflicts} урок(ів) перетнуться з іншими.`);
    }
  }
  vacationPreview.textContent = lines.join(" ");
  vacationPreview.classList.toggle("warn", sel.conflicts > 0);
  vacationApplyButton.disabled = false;
  vacationApplyButton.textContent = vacationAction === "cancel"
    ? `Скасувати (${sel.planned.length})`
    : `Перенести (${sel.planned.length})`;
}

function openVacationDialog() {
  const today = startOfDay(new Date());
  vacationAction = "cancel";
  vacationForm.elements.vacFrom.value = toDateKey(today);
  vacationForm.elements.vacTo.value = toDateKey(addDays(today, 6));
  vacationForm.elements.vacShift.value = "7";
  vacationApplyButton.textContent = "Застосувати";
  updateVacationPreview();
  vacationDialog.showModal();
}

if (vacationOpenButton && vacationDialog && vacationForm) {
  vacationOpenButton.addEventListener("click", openVacationDialog);

  vacationModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      vacationAction = button.dataset.vacMode;
      updateVacationPreview();
    });
  });

  vacationShiftChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      vacationForm.elements.vacShift.value = chip.dataset.days;
      updateVacationPreview();
    });
  });

  vacationForm.elements.vacFrom.addEventListener("change", updateVacationPreview);
  vacationForm.elements.vacTo.addEventListener("change", updateVacationPreview);
  vacationForm.elements.vacShift.addEventListener("input", updateVacationPreview);

  vacationCancelButton.addEventListener("click", () => {
    vacationDialog.close();
  });

  vacationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const sel = getVacationSelection();
    if (!sel.valid || sel.planned.length === 0) return;

    const rangeLabel = `${formatShortDate(sel.from)} — ${formatShortDate(sel.to)}`;
    let confirmText;
    let okText;
    let danger = false;

    if (vacationAction === "cancel") {
      confirmText =
        `Скасувати ${sel.planned.length} запланованих уроків у період ${rangeLabel}?` +
        (sel.skippedDone > 0 ? `\n\nПроведені уроки (${sel.skippedDone}) залишаться без змін.` : "");
      okText = "Скасувати уроки";
      danger = true;
    } else {
      confirmText =
        `Перенести ${sel.planned.length} запланованих уроків (${rangeLabel}) на +${sel.shiftDays} дн.?` +
        (sel.conflicts > 0
          ? `\n\nУвага: ${sel.conflicts} урок(ів) після перенесення перетнуться з іншими.`
          : "");
      okText = "Перенести";
    }

    const ok = await askConfirm(confirmText, {
      title: vacationAction === "cancel" ? "Масове скасування" : "Масове перенесення",
      okText,
      danger,
    });
    if (!ok) return;

    const previous = sel.planned.map((lesson) => ({ ...lesson }));
    const updated = vacationAction === "cancel"
      ? sel.planned.map((lesson) => ({ ...lesson, status: "cancelled" }))
      : sel.planned.map((lesson) => ({
          ...lesson,
          date: toDateKey(addDays(parseDateKey(lesson.date), sel.shiftDays)),
        }));

    const saved = await safeDbWrite(
      () => dbPutMany("lessons", updated),
      "Не вдалося оновити уроки. Спробуй ще раз."
    );
    if (!saved) return;

    vacationDialog.close();
    await loadAll();

    const toastText = vacationAction === "cancel"
      ? `Скасовано уроків: ${updated.length}`
      : `Перенесено уроків: ${updated.length}`;
    showToast(toastText, async () => {
      const reverted = await safeDbWrite(
        () => dbPutMany("lessons", previous),
        "Не вдалося повернути уроки. Спробуй ще раз."
      );
      if (!reverted) return;
      await loadAll();
    }, "Повернути", 7000);
  });
}
