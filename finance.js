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

  if (row.debt > 0) {
    const wrap = el("div", "fin-row-wrap");
    const copyBtn = createCopyButton(
      "Нагадати",
      () =>
        `Привіт! За ${monthTitle(financeMonth).toLowerCase()} залишок до оплати за уроки англійської: ${formatMoney(row.debt)}. Дякую!`,
      "Нагадування скопійовано ✓"
    );
    wrap.append(card, copyBtn);
    return wrap;
  }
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

// ---------- Lessons list (statement) ----------

const listStudentSelect = document.getElementById("list-student");
const listScopeButtons = document.querySelectorAll("#list-scope .seg");
const listMonthNav = document.getElementById("list-month-nav");
const listMonthLabel = document.getElementById("list-month-label");
const listChips = document.querySelectorAll("#list-statuses .chip");
const listSortButton = document.getElementById("list-sort");
const statementBox = document.getElementById("statement");
const lessonsSearchInput = document.getElementById("lessons-search");
const lessonsSearchClear = document.getElementById("lessons-search-clear");

let listStudent = "all";     // "all" or a student id (as text)
let listScope = "month";     // "month" or "all"
let listMonth = monthKeyOf(toDateKey(new Date()));
let listStatuses = new Set(["done"]);
let listDescending = false;
let listQuery = "";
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
  const headRow = el("div", "st-head-row");
  const titleWrap = el("div");
  const periodLabel = listScope === "month" ? monthTitle(listMonth) : "За весь час";
  titleWrap.append(
    el("div", "st-title", student ? student.name : "Усі учні"),
    el("div", "st-sub", periodLabel)
  );
  headRow.append(titleWrap);
  if (student) {
    const balanceLabel = debt < 0 ? "переплата" : "борг";
    headRow.append(createCopyButton(
      "Скопіювати",
      () =>
        `${student.name} — ${periodLabel}: проведено уроків ${paidLessons}, ` +
        `нараховано ${formatMoney(totals.earned)}, оплачено ${formatMoney(totals.paid)}, ` +
        `${balanceLabel} ${formatMoney(Math.abs(debt))}.`,
      "Підсумок скопійовано ✓"
    ));
  }
  card.append(headRow);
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
    .filter((lesson) => {
      if (!listStatuses.has(lesson.status) || !inPeriod(lesson.date) || !involves(lesson)) {
        return false;
      }
      if (!listQuery) return true;
      const haystack = [
        lessonTitle(lesson),
        lesson.date,
        formatShortDate(lesson.date),
        lesson.startTime,
        ...lesson.attendances.map((a) => (studentsById.get(a.studentId) || {}).name || ""),
      ].join(" ").toLowerCase();
      return haystack.includes(listQuery);
    })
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

lessonsSearchInput.addEventListener("input", () => {
  listQuery = lessonsSearchInput.value.trim().toLowerCase();
  lessonsSearchClear.hidden = !lessonsSearchInput.value;
  renderLessonsList();
});

lessonsSearchClear.addEventListener("click", () => {
  lessonsSearchInput.value = "";
  listQuery = "";
  lessonsSearchClear.hidden = true;
  lessonsSearchInput.focus();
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
