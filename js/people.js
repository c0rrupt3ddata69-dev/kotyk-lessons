// ---------- Students ----------

const studentDialog = document.getElementById("student-dialog");
const studentForm = document.getElementById("student-form");
const dialogTitle = document.getElementById("dialog-title");
const archiveButton = document.getElementById("archive-btn");

let editingStudent = null;
const clearArchiveButton = document.getElementById("clear-archive-btn");

function renderStudents() {
  const byArchive = students
    .filter((student) => student.isArchived === showArchived)
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "uk"));

  const visible = byArchive.filter((student) => {
    if (!studentQuery) return true;
    const haystack = [
      student.name,
      student.phone,
      student.parentContact,
      student.englishLevel,
      student.note,
    ].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(studentQuery);
  });

  studentsList.innerHTML = "";
  clearArchiveButton.hidden = !(showArchived && byArchive.length > 0);

  if (visible.length === 0) {
    const filtered = Boolean(studentQuery) && byArchive.length > 0;
    const text = filtered
      ? "Нікого не знайдено за цими фільтрами"
      : showArchived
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

    info.append(el("div", "name", student.name || "Без імені"));
    if (meta) info.append(el("div", "meta", meta));

    card.append(el("div", "avatar", (String(student.name || "")[0] || "?").toUpperCase()), info);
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

  if (!fields.fullName.value.trim()) {
    await askAlert("Вкажи ім'я учня.", "Перевір дані");
    return;
  }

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
  const byArchive = groups
    .filter((group) => group.isArchived === showArchived)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  const visible = byArchive.filter((group) => {
    if (!studentQuery) return true;
    return group.name.toLowerCase().includes(studentQuery);
  });

  studentsList.innerHTML = "";
  clearArchiveButton.hidden = !(showArchived && byArchive.length > 0);

  if (visible.length === 0) {
    const filtered = Boolean(studentQuery) && byArchive.length > 0;
    const text = filtered
      ? "Груп не знайдено"
      : showArchived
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

    info.append(el("div", "name", group.name || "Без назви"));
    info.append(el("div", "meta", meta));

    card.append(el("div", "avatar group", (group.name[0] || "?").toUpperCase()), info);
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

  if (!fields.groupName.value.trim()) {
    await askAlert("Вкажи назву групи.", "Перевір дані");
    return;
  }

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

// ---------- Clear archive ----------

// Records with money history (payments, conducted lessons) are kept,
// otherwise finance totals would change and backups would fail validation.
function planArchiveCleanup(kind) {
  const done = lessons.filter((lesson) => lesson.status === "done");

  if (kind === "groups") {
    const archived = groups.filter((group) => group.isArchived);
    const removable = archived.filter((group) =>
      !done.some((lesson) => lesson.targetType === "group" && lesson.targetId === group.id));
    const ids = new Set(removable.map((group) => group.id));
    return {
      total: archived.length,
      ids,
      lessonIds: lessons
        .filter((lesson) => lesson.targetType === "group" && ids.has(lesson.targetId))
        .map((lesson) => lesson.id),
      changedLessons: [],
      changedGroups: [],
    };
  }

  const archived = students.filter((student) => student.isArchived);
  const removable = archived.filter((student) =>
    !payments.some((payment) => payment.studentId === student.id) &&
    !done.some((lesson) =>
      (lesson.targetType === "student" && lesson.targetId === student.id) ||
      lesson.attendances.some((item) => item.studentId === student.id)));
  const ids = new Set(removable.map((student) => student.id));
  const isOwn = (lesson) => lesson.targetType === "student" && ids.has(lesson.targetId);

  return {
    total: archived.length,
    ids,
    lessonIds: lessons.filter(isOwn).map((lesson) => lesson.id),
    changedLessons: lessons
      .filter((lesson) => !isOwn(lesson) && lesson.attendances.some((item) => ids.has(item.studentId)))
      .map((lesson) => ({
        ...lesson,
        attendances: lesson.attendances.filter((item) => !ids.has(item.studentId)),
      })),
    changedGroups: groups
      .filter((group) => group.studentIds.some((id) => ids.has(id)))
      .map((group) => ({ ...group, studentIds: group.studentIds.filter((id) => !ids.has(id)) })),
  };
}

// one transaction: either everything is removed or nothing
async function applyArchiveCleanup(kind, plan) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["students", "groups", "lessons"], "readwrite");
    plan.ids.forEach((id) => tx.objectStore(kind).delete(id));
    plan.lessonIds.forEach((id) => tx.objectStore("lessons").delete(id));
    plan.changedLessons.forEach((lesson) => tx.objectStore("lessons").put(lesson));
    plan.changedGroups.forEach((group) => tx.objectStore("groups").put(group));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, "Failed to clear archive"));
    tx.onabort = () => reject(txFailure(tx, "Transaction aborted while clearing archive"));
  });
}

clearArchiveButton.addEventListener("click", async () => {
  const kind = mode; // "students" or "groups"
  const plan = planArchiveCleanup(kind);
  const kept = plan.total - plan.ids.size;

  if (plan.ids.size === 0) {
    await askAlert(
      "Усі записи в архіві мають проведені уроки або оплати, тому залишаються для фінансів.",
      "Нічого видаляти"
    );
    return;
  }

  const ok = await askConfirm(
    `Назавжди видалити з архіву: ${plan.ids.size}?` +
      (plan.lessonIds.length ? `\nРазом з ними уроків (не проведених): ${plan.lessonIds.length}.` : "") +
      (kept ? `\nЗалишаться, бо мають історію: ${kept}.` : "") +
      "\nСкасувати цю дію неможливо.",
    { title: "Очистити архів", okText: "Видалити", danger: true }
  );
  if (!ok) return;

  const saved = await safeDbWrite(
    () => applyArchiveCleanup(kind, plan),
    "Не вдалося очистити архів. Спробуй ще раз."
  );
  if (!saved) return;
  await loadAll();
  showToast(`Видалено з архіву: ${plan.ids.size}`);
});
