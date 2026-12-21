// ---------- Backup (export / import) ----------

const BACKUP_KEY = "kotyk-last-backup";
const PRE_IMPORT_KEY = "kotyk-pre-import-backup";
const STALE_DAYS = 7;
const backupStatus = document.getElementById("backup-status");
const rollbackImportButton = document.getElementById("rollback-import-btn");
const rollbackStatus = document.getElementById("rollback-status");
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

  const snapshot = getPreImportSnapshot();
  if (rollbackImportButton) rollbackImportButton.hidden = !snapshot;
  if (rollbackStatus) {
    if (snapshot) {
      const sData = snapshot.data;
      const when = snapshot.savedAt ? ` від ${formatFullDate(snapshot.savedAt)}` : "";
      rollbackStatus.textContent =
        `Автокопія перед відновленням${when}: учнів ${sData.students.length}, ` +
        `груп ${sData.groups.length}, уроків ${sData.lessons.length}, оплат ${sData.payments.length}.`;
      rollbackStatus.hidden = false;
    } else {
      rollbackStatus.textContent = "";
      rollbackStatus.hidden = true;
    }
  }

  if (typeof updateCalHoursHint === "function") updateCalHoursHint();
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

function validateBackupData(data) {
  if (!data || typeof data !== "object") {
    return { ok: false, reason: "Файл не містить коректних даних резервної копії." };
  }
  if (!ALL_STORES.every((name) => Array.isArray(data[name]) && hasUniqueIds(data[name]))) {
    return { ok: false, reason: "Невірна структура розділів або повторюються ID записів." };
  }

  const validResults = new Set(RESULT_OPTIONS.map(([value]) => value));
  const validStatuses = new Set(["planned", "done", "cancelled"]);

  const studentsOk = data.students.every((item) =>
    typeof item.name === "string" && item.name.trim().length > 0 &&
    (item.defaultPrice === undefined || (isFiniteNumber(item.defaultPrice) && item.defaultPrice >= 0)) &&
    (item.isArchived === undefined || typeof item.isArchived === "boolean")
  );
  if (!studentsOk) {
    return { ok: false, reason: "Знайдено пошкоджений запис у списку учнів." };
  }

  const groupsOk = data.groups.every((item) =>
    typeof item.name === "string" && item.name.trim().length > 0 &&
    Array.isArray(item.studentIds) && item.studentIds.every(isFiniteNumber) &&
    (item.price === undefined || (isFiniteNumber(item.price) && item.price >= 0)) &&
    (item.isArchived === undefined || typeof item.isArchived === "boolean")
  );
  if (!groupsOk) {
    return { ok: false, reason: "Знайдено пошкоджений запис у списку груп." };
  }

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
  if (!lessonsOk) {
    return { ok: false, reason: "Знайдено пошкоджений запис у списку уроків." };
  }

  const paymentsOk = data.payments.every((item) =>
    isFiniteNumber(item.studentId) &&
    isFiniteNumber(item.amount) && item.amount >= 0 &&
    isDateKey(item.date) &&
    isMonthKey(item.forMonth)
  );
  if (!paymentsOk) {
    return { ok: false, reason: "Знайдено пошкоджений запис у списку оплат." };
  }

  // Cross-store referential integrity checks
  const studentIds = new Set(data.students.map((item) => item.id));
  const groupIds = new Set(data.groups.map((item) => item.id));

  for (const group of data.groups) {
    if (!group.studentIds.every((id) => studentIds.has(id))) {
      return { ok: false, reason: `Група «${group.name}» посилається на неіснуючого учня.` };
    }
  }

  for (const lesson of data.lessons) {
    if (lesson.targetType === "student" && !studentIds.has(lesson.targetId)) {
      return { ok: false, reason: `Урок за ${lesson.date} посилається на неіснуючого учня.` };
    }
    if (lesson.targetType === "group" && !groupIds.has(lesson.targetId)) {
      return { ok: false, reason: `Урок за ${lesson.date} посилається на неіснуючу групу.` };
    }
    if (!lesson.attendances.every((a) => studentIds.has(a.studentId))) {
      return { ok: false, reason: `Відвідуваність уроку за ${lesson.date} містить неіснуючого учня.` };
    }
  }

  for (const payment of data.payments) {
    if (!studentIds.has(payment.studentId)) {
      return { ok: false, reason: `Оплата за ${payment.date} посилається на неіснуючого учня.` };
    }
  }

  return { ok: true };
}

function getPreImportSnapshot() {
  try {
    const raw = localStorage.getItem(PRE_IMPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.data || !validateBackupData(parsed.data).ok) return null;
    return parsed;
  } catch {
    return null;
  }
}

function savePreImportSnapshot(data) {
  try {
    const payload = JSON.stringify({
      savedAt: new Date().toISOString(),
      data,
    });
    localStorage.setItem(PRE_IMPORT_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

function clearPreImportSnapshot() {
  try {
    localStorage.removeItem(PRE_IMPORT_KEY);
  } catch {
    // ignore storage errors
  }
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

  if (!backup || backup.app !== "kotyk-lessons") {
    await askAlert(
      "Файл не схожий на резервну копію Kotyk Lessons. Дані не змінено.",
      "Невірна копія"
    );
    return;
  }

  const check = validateBackupData(backup.data);
  if (!check.ok) {
    await askAlert(
      `${check.reason}\n\nПоточні дані не змінено.`,
      "Перевірка копії"
    );
    return;
  }

  const data = backup.data;
  const when = backup.exportedAt ? ` від ${formatFullDate(backup.exportedAt)}` : "";
  const existingCount = students.length + groups.length + lessons.length + payments.length;
  const snapshotNote = existingCount > 0
    ? "\n\nПеред заміною спробуємо зберегти автокопію поточних даних для відкату."
    : "";

  const ok = await askConfirm(
    `Відновити дані з копії${when}?\n\n` +
    `У файлі: учнів ${data.students.length}, груп ${data.groups.length}, ` +
    `уроків ${data.lessons.length}, оплат ${data.payments.length}.\n\n` +
    `Поточні дані в застосунку буде ЗАМІНЕНО.${snapshotNote}`,
    { title: "Відновлення з копії", okText: "Відновити", danger: true }
  );
  if (!ok) return;

  let snapshotSaved = false;
  if (existingCount > 0) {
    try {
      const current = await dbExportAll();
      snapshotSaved = savePreImportSnapshot(current.data);
    } catch {
      snapshotSaved = false;
    }
    if (!snapshotSaved) {
      const continueWithoutSnapshot = await askConfirm(
        "Не вдалося створити автокопію для відкату (можливо, замало місця у браузері).\n\n" +
        "Продовжити відновлення без можливості швидкого відкату?",
        { title: "Немає автокопії", okText: "Продовжити", cancelText: "Скасувати", danger: true }
      );
      if (!continueWithoutSnapshot) return;
    }
  }

  const restored = await safeDbWrite(
    () => dbReplaceAll(data),
    "Не вдалося відновити дані. Поточні дані не змінено."
  );
  if (!restored) return;
  await loadAll();
  showToast(
    snapshotSaved
      ? "Дані відновлено ✓ Автокопія для відкату готова."
      : "Дані відновлено ✓"
  );
}

async function rollbackLastImport() {
  const snapshot = getPreImportSnapshot();
  if (!snapshot) {
    showToast("Автокопію для відкату не знайдено.");
    renderMore();
    return;
  }
  const sData = snapshot.data;
  const when = snapshot.savedAt ? ` від ${formatFullDate(snapshot.savedAt)}` : "";
  const ok = await askConfirm(
    `Повернути дані, збережені перед відновленням${when}?\n\n` +
    `Буде відновлено: учнів ${sData.students.length}, груп ${sData.groups.length}, ` +
    `уроків ${sData.lessons.length}, оплат ${sData.payments.length}.`,
    { title: "Відкат відновлення", okText: "Відкотити", danger: true }
  );
  if (!ok) return;

  const restored = await safeDbWrite(
    () => dbReplaceAll(sData),
    "Не вдалося виконати відкат. Поточні дані не змінено."
  );
  if (!restored) return;
  clearPreImportSnapshot();
  await loadAll();
  showToast("Попередні дані повернуто ✓");
}

document.getElementById("export-btn").addEventListener("click", exportBackup);
if (rollbackImportButton) {
  rollbackImportButton.addEventListener("click", rollbackLastImport);
}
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
