const STORAGE_KEY = "month-expenses-v1";
const BACKUP_FORMAT = "expense-tracker-backup";
const BACKUP_VERSION = 1;

const ACCOUNTS = { cash: "Cash", bank: "Bank account" };
const ENTRY_TYPES = {
  expense: { label: "Expense", effect: -1, accountLabel: "Paid from" },
  balance: { label: "Set balance", effect: 0, accountLabel: "Account", help: "Enter the actual balance you have on this date. Earlier transactions stay in your history and aren’t deducted again." },
  savings: { label: "Savings", effect: 1, accountLabel: "Add to", help: "Add new money to savings. To enter what you already have, use Set balance." },
  salary: { label: "Salary", effect: 1, accountLabel: "Received in" },
  received: { label: "Cash received", effect: 1, accountLabel: "Received in" },
  given: { label: "Cash given", effect: -1, accountLabel: "Paid from" },
  transfer: { label: "Transfer", effect: 0, accountLabel: "From" },
};

const BUILTINS = [
  { id: "food", label: "Food", color: "#E07A3D", builtin: true },
  { id: "groceries", label: "Groceries", color: "#5B7F45", builtin: true },
  { id: "transport", label: "Transport", color: "#3B7EA6", builtin: true },
  { id: "shopping", label: "Shopping", color: "#7A5EA7", builtin: true },
  { id: "bills", label: "Bills", color: "#C24D2C", builtin: true },
  { id: "health", label: "Health", color: "#2C8A68", builtin: true },
  { id: "fun", label: "Fun", color: "#C4922E", builtin: true },
  { id: "other", label: "Other", color: "#6E675E", builtin: true },
];

const GLYPHS = {
  food: ["M4 11h16", "M6 11c.4 4.2 2.6 6.5 6 6.5s5.6-2.3 6-6.5", "M12 17.5V20", "M9 20h6"],
  groceries: ["M4 10h16l-1.2 9H5.2L4 10z", "M8 10l1.5-4h5L16 10", "M9 14v3", "M12 14v3", "M15 14v3"],
  transport: ["M6 15l1.5-5h9L18 15", "M4 15h16", "M7 18.4a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8z", "M17 18.4a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8z"],
  shopping: ["M7 8h10l-.8 12H7.8L7 8z", "M9.5 8V7a2.5 2.5 0 0 1 5 0v1"],
  bills: ["M7 3.5h10v17H7z", "M10 8h4", "M10 12h4", "M10 16h2.5"],
  health: ["M12 19s-6.2-3.8-6.2-8A3.4 3.4 0 0 1 12 8.2 3.4 3.4 0 0 1 18.2 11c0 4.2-6.2 8-6.2 8z"],
  fun: ["M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V8z", "M12 8v10"],
  other: ["M5 5h5v5H5z", "M14 5h5v5h-5z", "M5 14h5v5H5z", "M14 14h5v5h-5z"],
};

const CATEGORY_COLORS = [
  { id: "rose", value: "#D4537E" },
  { id: "blue", value: "#3E6F8A" },
  { id: "plum", value: "#6B5B95" },
  { id: "amber", value: "#C47B2D" },
  { id: "green", value: "#2F7D6D" },
  { id: "clay", value: "#8A5A44" },
];

const now = new Date();
const state = {
  entries: [],
  budgets: {},
  categories: [],
  year: now.getFullYear(),
  month: now.getMonth(),
  filter: "all",
};

const draft = {
  mode: "add",
  id: null,
  category: "food",
  deleteArmed: false,
  newColor: CATEGORY_COLORS[0].value,
};

const app = document.getElementById("app");
const main = document.getElementById("main");
const topbar = document.querySelector(".topbar");
const fab = document.getElementById("add-btn");
const backdrop = document.getElementById("backdrop");
const expenseSheet = document.getElementById("expense-sheet");
const budgetSheet = document.getElementById("budget-sheet");
const backupSheet = document.getElementById("backup-sheet");
const sheets = [expenseSheet, budgetSheet, backupSheet];
const backupOpen = document.getElementById("backup-open");
const backupFile = document.getElementById("backup-file");
const backupPreview = document.getElementById("backup-preview");
const backupError = document.getElementById("backup-error");
const backupRestore = document.getElementById("backup-restore");
const monthLabel = document.getElementById("month-label");
const monthEyebrow = document.getElementById("month-eyebrow");
const sheetTitle = document.getElementById("sheet-title");
const typeInput = document.getElementById("entry-type");
const accountInput = document.getElementById("entry-account");
const accountLabel = document.getElementById("account-label");
const entryHelp = document.getElementById("entry-help");
const expenseFields = document.getElementById("expense-fields");
const amountLabel = document.getElementById("amount-label");
const amountInput = document.getElementById("amount");
const noteInput = document.getElementById("note");
const dateInput = document.getElementById("date");
const formError = document.getElementById("form-error");
const saveBtn = document.getElementById("save-btn");
const deleteBtn = document.getElementById("delete-btn");
const catPicker = document.getElementById("cat-picker");
const newCatToggle = document.getElementById("new-cat-toggle");
const newCatForm = document.getElementById("new-cat-form");
const newCatName = document.getElementById("new-cat-name");
const newCatSave = document.getElementById("new-cat-save");
const colorRow = document.getElementById("color-row");
const catError = document.getElementById("cat-error");
const removeCatBtn = document.getElementById("remove-cat");
const budgetCopy = document.getElementById("budget-copy");
const budgetInput = document.getElementById("budget-amount");
const budgetError = document.getElementById("budget-error");
const clearBudgetBtn = document.getElementById("clear-budget");
const toast = document.getElementById("toast");

let toastTimer = 0;
let ledgerDB;
let useLedgerDB = false;
let saving = false;
let pendingBackup = null;

function openLedgerDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(STORAGE_KEY, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("ledger");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function accessLedgerDB(data) {
  return new Promise((resolve, reject) => {
    const writing = data !== undefined;
    const transaction = ledgerDB.transaction("ledger", writing ? "readwrite" : "readonly");
    const store = transaction.objectStore("ledger");
    const request = writing ? store.put(data, STORAGE_KEY) : store.get(STORAGE_KEY);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

function isValidCustom(category) {
  if (!category || typeof category.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(category.id)) return false;
  if (typeof category.label !== "string") return false;
  const label = category.label.trim();
  if (!label || label.length > 24) return false;
  if (!CATEGORY_COLORS.some((color) => color.value === category.color)) return false;
  if (BUILTINS.some((builtin) => builtin.id === category.id || builtin.label.toLowerCase() === label.toLowerCase())) return false;
  return true;
}

function isValidEntry(entry, categories = state.categories) {
  return Boolean(
    entry &&
      typeof entry.id === "string" &&
      Number.isSafeInteger(entry.amount) &&
      (entry.type === "balance" ? entry.amount >= 0 : entry.amount > 0) &&
      Object.hasOwn(ENTRY_TYPES, entry.type) &&
      Object.hasOwn(ACCOUNTS, entry.account) &&
      (entry.type !== "expense" || categories.some((category) => category.id === entry.category)) &&
      /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
  );
}

async function load() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
  } catch {
    // The alternate store may still be available.
  }
  try {
    ledgerDB = await openLedgerDB();
    const alternate = await accessLedgerDB();
    if (alternate) {
      saved = alternate;
      useLedgerDB = true;
    }
  } catch {
    ledgerDB?.close();
    ledgerDB = undefined;
  }
  const custom = [];
  const seen = new Set();
  for (const category of Array.isArray(saved.categories) ? saved.categories : []) {
    if (!isValidCustom(category) || seen.has(category.id)) continue;
    seen.add(category.id);
    custom.push({
      id: category.id,
      label: category.label.trim().replace(/\s+/g, " "),
      color: category.color,
      builtin: false,
    });
  }
  state.categories = BUILTINS.concat(custom);
  const expenses = Array.isArray(saved.expenses)
    ? saved.expenses.filter(Boolean).map((entry) => ({ ...entry, account: entry.account ?? "bank", type: "expense" }))
    : [];
  const movements = Array.isArray(saved.movements) ? saved.movements : [];
  state.entries = expenses.concat(movements.filter((entry) => entry?.type !== "expense"))
    .filter((entry) => isValidEntry(entry));
  state.budgets = {};
  if (saved.budgets && typeof saved.budgets === "object") {
    for (const [key, value] of Object.entries(saved.budgets)) {
      if (/^\d{4}-\d{2}$/.test(key) && Number.isInteger(value) && value > 0) state.budgets[key] = value;
    }
  }
}

function ledgerData({ entries, budgets, categories }) {
  return {
    expenses: entries.filter((entry) => entry.type === "expense"),
    movements: entries.filter((entry) => entry.type !== "expense"),
    budgets,
    categories: categories.filter((category) => !category.builtin),
  };
}

async function persist(ledger) {
  const data = ledgerData(ledger);
  if (!useLedgerDB) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return;
    } catch (error) {
      if (!ledgerDB) throw error;
    }
  }
  await accessLedgerDB(data);
  useLedgerDB = true;
}

async function commitLedger(changes, errorField) {
  if (saving) return false;
  saving = true;
  try {
    await persist({ ...state, ...changes });
    Object.assign(state, changes);
    return true;
  } catch (error) {
    console.warn("Could not save expense tracker data:", error);
    errorField.textContent = error?.name === "QuotaExceededError"
      ? "Browser storage is full. Free up some space without clearing this tracker’s data, then retry."
      : location.protocol === "file:"
        ? "This browser couldn’t save data for this local file. Try opening the tracker in your usual browser."
        : "Browser storage is unavailable. Check that site data is allowed, then retry.";
    return false;
  } finally {
    saving = false;
  }
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (value === true) node.setAttribute(key, "");
    else if (value !== false && value != null) node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function glyph(paths) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.7");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
  }
  return svg;
}

function categoryById(id) {
  return state.categories.find((category) => category.id === id) || {
    id: "other",
    label: "Other",
    color: "#6E675E",
    builtin: true,
  };
}

function categoryMark(category) {
  const paths = GLYPHS[category.id];
  if (paths) return glyph(paths);
  const letter = (category.label || "?").trim().slice(0, 1).toUpperCase() || "?";
  return el("span", { class: "cat-letter" }, [letter]);
}

function hexToRgba(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function formatISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentMonthKey() {
  return `${state.year}-${String(state.month + 1).padStart(2, "0")}`;
}

function monthTitle() {
  return new Date(state.year, state.month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function monthName() {
  return new Date(state.year, state.month, 1).toLocaleDateString("en-US", { month: "long" });
}

function eyebrowForMonth() {
  const today = new Date();
  const diff = (state.year - today.getFullYear()) * 12 + (state.month - today.getMonth());
  if (diff === 0) return "This month";
  if (diff === -1) return "Last month";
  if (diff === 1) return "Next month";
  return "Cash flow";
}

function dayLabel(iso) {
  const today = formatISODate(new Date());
  if (iso === today) return "Today";
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (iso === formatISODate(yesterday)) return "Yesterday";
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function defaultDate() {
  const today = new Date();
  if (state.year === today.getFullYear() && state.month === today.getMonth()) return formatISODate(today);
  return formatISODate(new Date(state.year, state.month, 1));
}

function formatMoney(cents) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function formatInputAmount(cents) {
  const value = cents / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function countLabel(count) {
  return count === 1 ? "1 expense" : `${count} expenses`;
}

function parseAmount(raw, { allowZero = false } = {}) {
  const cleaned = String(raw).replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  if (!Number.isFinite(cents) || cents < (allowZero ? 0 : 1) || cents > 10000000000) return null;
  return cents;
}

function sanitizeMoneyInput(input) {
  let value = input.value.replace(/[^\d.]/g, "");
  const parts = value.split(".");
  if (parts.length > 2) value = `${parts[0]}.${parts.slice(1).join("")}`;
  const [whole, fraction] = value.split(".");
  input.value = fraction === undefined ? whole : `${whole}.${fraction.slice(0, 2)}`;
}

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

function otherAccount(account) {
  return account === "cash" ? "bank" : "cash";
}

function compareEntries(a, b) {
  return a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0);
}

function getCashFlow(entries, monthKey) {
  const balances = { cash: 0, bank: 0 };
  let opening = 0;
  let adjustment = null;
  let savings = 0;
  let income = 0;
  let outgoing = 0;
  const throughMonth = entries.filter((entry) => entry.date.slice(0, 7) <= monthKey).sort(compareEntries);
  for (const { type, date, account, amount } of throughMonth) {
    const inMonth = date.startsWith(monthKey);
    if (type === "balance") {
      if (inMonth) adjustment = (adjustment ?? 0) + amount - balances[account];
      balances[account] = amount;
    } else if (type === "transfer") {
      balances[account] -= amount;
      balances[otherAccount(account)] += amount;
    } else {
      const effect = ENTRY_TYPES[type].effect;
      balances[account] += effect * amount;
      if (inMonth) {
        if (type === "savings") savings += amount;
        else if (effect > 0) income += amount;
        else outgoing += amount;
      }
    }
    if (!inMonth) opening = balances.cash + balances.bank;
  }
  const { cash, bank } = balances;
  return { cash, bank, total: cash + bank, opening, adjustment, savings, income, outgoing };
}

function getMonthData() {
  const key = currentMonthKey();
  const monthEntries = state.entries
    .filter((entry) => entry.date.slice(0, 7) === key)
    .sort((a, b) => compareEntries(b, a));
  const monthExpenses = monthEntries.filter((entry) => entry.type === "expense");
  if (state.filter !== "all" && !monthExpenses.some((expense) => expense.category === state.filter)) {
    state.filter = "all";
  }
  const filtered = state.filter === "all"
    ? monthEntries
    : monthExpenses.filter((expense) => expense.category === state.filter);
  const total = monthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const totals = state.categories
    .map((category) => ({
      ...category,
      total: monthExpenses
        .filter((expense) => expense.category === category.id)
        .reduce((sum, expense) => sum + expense.amount, 0),
    }))
    .filter((category) => category.total > 0)
    .sort((a, b) => b.total - a.total);
  return {
    monthExpenses,
    monthEntries,
    cashFlow: getCashFlow(state.entries, key),
    filtered,
    total,
    budget: state.budgets[key] || 0,
    totals,
    groups: groupEntries(filtered),
    allGroups: groupEntries(monthExpenses),
  };
}

function groupEntries(entries) {
  const groups = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    const spent = entry.type === "expense" ? entry.amount : 0;
    if (!last || last.date !== entry.date) {
      groups.push({ date: entry.date, items: [entry], spent });
    } else {
      last.items.push(entry);
      last.spent += spent;
    }
  }
  return groups;
}

function render() {
  const data = getMonthData();
  monthLabel.textContent = monthTitle();
  monthEyebrow.textContent = eyebrowForMonth();
  const cashExpenseCount = data.monthExpenses.filter((entry) => entry.account === "cash").length;
  main.replaceChildren(...[cashFlowCard(data.cashFlow, cashExpenseCount), summaryCard(data), categoryStrip(data), listSection(data)].filter(Boolean));
}

function cashFlowCard(flow, cashExpenseCount) {
  const amounts = (rows) => rows.flatMap(([label, amount]) => [
    el("dt", {}, [label]),
    el("dd", {}, [formatMoney(amount)]),
  ]);
  return el("section", { class: "flow-card", "aria-labelledby": "cash-flow-title" }, [
    el("h2", { id: "cash-flow-title", class: "summary-kicker" }, ["Monthly closing balance"]),
    el("p", { class: "flow-total" }, [formatMoney(flow.total)]),
    el("dl", { class: "flow-accounts" }, amounts([
      [ACCOUNTS.cash, flow.cash],
      [ACCOUNTS.bank, flow.bank],
    ])),
    el("dl", { class: "flow-breakdown" }, amounts([
      ["Carried in", flow.opening],
      ["Savings added", flow.savings],
      ["Income received", flow.income],
      ["Money out", flow.outgoing],
      ...(flow.adjustment === null ? [] : [["Balance adjustments", flow.adjustment]]),
    ])),
    el("p", { class: "flow-note" }, ["Cash and bank balances carry into next month."]),
    cashExpenseCount ? el("details", { class: "account-correction" }, [
      el("summary", {}, ["Correct expense accounts"]),
      el("p", {}, [`This moves ${countLabel(cashExpenseCount)} marked Cash in ${monthName()} to Bank. It won’t change balance entries or other transactions.`]),
      el("button", { type: "button", class: "text-btn", "data-action": "move-cash-expenses" }, ["Move Cash expenses to Bank"]),
      el("p", { class: "error", role: "alert" }),
    ]) : null,
  ]);
}

async function moveCashExpensesToBank(button) {
  if (saving) return;
  const monthKey = currentMonthKey();
  let moved = 0;
  const entries = state.entries.map((entry) => {
    if (entry.type !== "expense" || entry.account !== "cash" || entry.date.slice(0, 7) !== monthKey) return entry;
    moved++;
    return { ...entry, account: "bank" };
  });
  if (!moved) return;
  const errorField = button.closest("details").querySelector(".error");
  errorField.textContent = "";
  button.disabled = true;
  if (await commitLedger({ entries }, errorField)) {
    render();
    showToast(`Moved ${countLabel(moved)} to Bank`);
  } else {
    button.disabled = false;
  }
}

function summaryCard(data) {
  const children = [
    el("p", { class: "summary-kicker" }, ["Spent"]),
    el("p", { class: "summary-amount" }, [formatMoney(data.total)]),
    el("p", { class: "summary-meta" }, [countLabel(data.monthExpenses.length)]),
  ];
  if (data.budget) {
    const left = data.budget - data.total;
    const ratio = Math.min(data.total / data.budget, 1);
    const fill = el("span", { class: "bar-fill" });
    fill.style.width = `${ratio * 100}%`;
    const bar = el("span", { class: left < 0 ? "bar over" : "bar" }, [fill]);
    children.push(el("button", {
      type: "button",
      class: "budget-btn",
      "data-action": "budget",
      "aria-label": "Edit monthly budget",
    }, [
      el("span", { class: "budget-row" }, [
        left >= 0 ? `${formatMoney(left)} left` : `${formatMoney(-left)} over`,
        el("span", { class: "edit" }, ["Edit"]),
      ]),
      bar,
    ]));
  } else {
    children.push(el("button", { type: "button", class: "ghost-btn", "data-action": "budget" }, ["Set a monthly budget"]));
  }
  return el("section", { class: "summary" }, children);
}

function categoryStrip(data) {
  if (!data.totals.length) return null;
  return el("div", { class: "cat-scroll" }, data.totals.map((category) => {
    const pressed = state.filter === category.id;
    const card = el("button", {
      type: "button",
      class: "mini",
      "data-filter": category.id,
      "aria-pressed": pressed ? "true" : "false",
      "aria-label": `Show ${category.label}`,
    }, [
      el("span", { class: "swatch" }),
      el("b", {}, [formatMoney(category.total)]),
      el("span", {}, [category.label]),
    ]);
    card.querySelector(".swatch").style.background = category.color;
    return card;
  }));
}

function listSection(data) {
  const heading = state.filter === "all" ? "Activity" : categoryById(state.filter).label;
  const section = el("section", {}, [
    el("div", { class: "section-head" }, [
      el("h2", {}, [heading]),
      el("div", { class: "section-actions" }, [
        state.filter !== "all" ? el("button", { type: "button", class: "text-btn", "data-filter": "all" }, ["Show all"]) : null,
        data.monthExpenses.length ? el("button", { type: "button", class: "text-btn", "data-action": "share" }, ["Share expenses"]) : null,
      ]),
    ]),
  ]);

  if (!data.monthEntries.length) {
    section.append(el("div", { class: "empty" }, [
      el("div", { class: "empty-mark" }, ["₹"]),
      el("h2", {}, ["Nothing here yet"]),
      el("p", {}, [`No transactions in ${monthName()}. Add savings, income, or an expense to get started.`]),
    ]));
    return section;
  }

  if (!data.filtered.length) {
    section.append(el("p", { class: "filter-empty" }, ["Nothing in this category."]));
    return section;
  }

  const days = el("div", { class: "days" });
  for (const group of data.groups) {
    days.append(el("div", { class: "day-head" }, [
      el("h3", {}, [dayLabel(group.date)]),
      group.spent ? el("span", {}, [`${formatMoney(group.spent)} spent`]) : null,
    ]));
    const stack = el("div", { class: "stack" });
    for (const entry of group.items) stack.append(entryRow(entry));
    days.append(stack);
  }
  section.append(days);
  return section;
}

function entryRow(entry) {
  const type = ENTRY_TYPES[entry.type];
  const category = entry.type === "expense" ? categoryById(entry.category) : null;
  const label = category?.label || (entry.type === "balance" ? "Balance set" : type.label);
  const sign = type.effect > 0 ? "+" : type.effect < 0 ? "−" : "";
  const color = category?.color || (type.effect > 0 ? "#0e6b52" : "#6e675e");
  const mark = entry.type === "balance" ? "=" : sign || "⇄";
  const dot = el("span", { class: "dot", "aria-hidden": "true" }, [category ? categoryMark(category) : mark]);
  dot.style.background = hexToRgba(color, 0.16);
  dot.style.color = color;
  const account = entry.type === "transfer"
    ? `${ACCOUNTS[entry.account]} → ${ACCOUNTS[otherAccount(entry.account)]}`
    : ACCOUNTS[entry.account];
  const title = entry.note || label;
  const amount = sign + formatMoney(entry.amount);
  return el("button", {
    type: "button",
    class: "expense",
    "data-entry-id": entry.id,
    "aria-label": `Edit ${title}, ${account}, ${amount}`,
  }, [
    dot,
    el("span", { class: "expense-copy" }, [
      el("p", { class: "expense-title" }, [title]),
      el("p", { class: "expense-meta" }, [entry.note ? `${label} · ${account}` : account]),
    ]),
    el("span", { class: type.effect > 0 ? "expense-amount incoming" : "expense-amount" }, [amount]),
  ]);
}

function renderCategoryPicker() {
  catPicker.replaceChildren();
  for (const category of state.categories) {
    const selected = category.id === draft.category;
    const button = el("button", {
      type: "button",
      class: "cat-btn",
      "aria-pressed": selected ? "true" : "false",
    }, [categoryMark(category), category.label]);
    button.style.color = category.color;
    if (selected) {
      button.style.borderColor = category.color;
      button.style.background = hexToRgba(category.color, 0.12);
    }
    button.addEventListener("click", () => {
      draft.category = category.id;
      renderCategoryPicker();
    });
    catPicker.append(button);
  }
  updateCategoryTools();
}

function renderColorPicker() {
  colorRow.replaceChildren();
  for (const color of CATEGORY_COLORS) {
    const button = el("button", {
      type: "button",
      class: "swatch-btn",
      "aria-label": `${color.id} color`,
      "aria-pressed": color.value === draft.newColor ? "true" : "false",
    });
    button.style.background = color.value;
    button.addEventListener("click", () => {
      draft.newColor = color.value;
      renderColorPicker();
    });
    colorRow.append(button);
  }
}

function updateCategoryTools() {
  const category = state.categories.find((item) => item.id === draft.category);
  const custom = Boolean(category && !category.builtin);
  removeCatBtn.hidden = !custom;
  removeCatBtn.textContent = custom ? `Remove ${category.label}` : "Remove category";
}

function resetNewCategory() {
  newCatForm.hidden = true;
  newCatName.value = "";
  catError.textContent = "";
  draft.newColor = CATEGORY_COLORS[0].value;
  renderColorPicker();
  updateCategoryTools();
}

function focusField(input, { select = false } = {}) {
  input.focus({ preventScroll: true });
  if (select) input.select();
  if (window.scrollY) window.scrollTo(0, 0);
  requestAnimationFrame(placeSheetAboveKeyboard);
}

function lockAppHeight() {
  if (app.dataset.locked === "true") return;
  app.dataset.locked = "true";
  app.style.height = `${Math.round(app.getBoundingClientRect().height)}px`;
}

function unlockAppHeight() {
  app.dataset.locked = "false";
  app.style.height = "";
}

function openSheet(sheet) {
  lockAppHeight();
  for (const item of sheets) {
    item.classList.remove("open");
    item.setAttribute("aria-hidden", "true");
    item.scrollTop = 0;
  }
  sheet.classList.add("open");
  sheet.setAttribute("aria-hidden", "false");
  backdrop.classList.add("open");
  fab.classList.add("hidden");
  app.classList.add("sheet-open");
  main.inert = true;
  topbar.inert = true;
  sheet.scrollTop = 0;
  placeSheetAboveKeyboard();
}

function closeSheets() {
  if (saving) return;
  const wasBackupOpen = backupSheet.classList.contains("open");
  backdrop.classList.remove("open");
  fab.classList.remove("hidden");
  app.classList.remove("sheet-open");
  main.inert = false;
  topbar.inert = false;
  for (const sheet of sheets) {
    sheet.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    sheet.style.bottom = "";
    sheet.style.maxHeight = "";
    sheet.scrollTop = 0;
  }
  unlockAppHeight();
  if (window.scrollY) window.scrollTo(0, 0);
  draft.deleteArmed = false;
  deleteBtn.textContent = "Delete transaction";
  formError.textContent = "";
  budgetError.textContent = "";
  resetNewCategory();
  if (wasBackupOpen) {
    backupFile.value = "";
    resetRestorePreview();
    backupOpen.focus({ preventScroll: true });
  }
}

function updateEntryFields() {
  const type = typeInput.value;
  const isExpense = type === "expense";
  const { label, accountLabel: accountCaption, help } = ENTRY_TYPES[type];
  accountLabel.textContent = accountCaption;
  amountLabel.textContent = type === "balance" ? "Actual balance" : "Amount";
  expenseFields.hidden = !isExpense;
  entryHelp.textContent = type === "transfer"
    ? `To ${ACCOUNTS[otherAccount(accountInput.value)]}. Your total balance stays the same.`
    : help || "";
  entryHelp.hidden = !entryHelp.textContent;
  saveBtn.textContent = draft.mode === "edit" ? "Save changes" : type === "balance" ? label : `Save ${label.toLowerCase()}`;
  noteInput.placeholder = isExpense ? "Lunch, rent, cab" : "Optional details";
  placeSheetAboveKeyboard();
}

function openAdd() {
  openEntry();
}

function openEntry(entry) {
  draft.mode = entry ? "edit" : "add";
  draft.id = entry?.id ?? null;
  draft.category = entry?.category || "food";
  draft.deleteArmed = false;
  sheetTitle.textContent = entry ? "Edit transaction" : "Add transaction";
  deleteBtn.hidden = !entry;
  deleteBtn.textContent = "Delete transaction";
  typeInput.value = entry?.type || "expense";
  accountInput.value = entry?.account || "bank";
  amountInput.value = entry ? formatInputAmount(entry.amount) : "";
  noteInput.value = entry?.note || "";
  dateInput.value = entry?.date || defaultDate();
  formError.textContent = "";
  resetNewCategory();
  renderCategoryPicker();
  updateEntryFields();
  openSheet(expenseSheet);
  if (entry) focusField(amountInput, { select: true });
  else focusField(typeInput);
}

function openBudget() {
  const existing = state.budgets[currentMonthKey()] || 0;
  budgetCopy.textContent = `How much do you want to spend in ${monthName()}?`;
  budgetInput.value = existing ? formatInputAmount(existing) : "";
  budgetError.textContent = "";
  clearBudgetBtn.hidden = !existing;
  openSheet(budgetSheet);
  focusField(budgetInput, { select: Boolean(existing) });
}

function resetRestorePreview() {
  pendingBackup = null;
  backupPreview.textContent = "";
  backupError.textContent = "";
  backupRestore.hidden = true;
}

function openBackup() {
  if (saving) return;
  resetRestorePreview();
  openSheet(backupSheet);
  document.getElementById("backup-download").focus({ preventScroll: true });
}

function downloadBackup() {
  const date = new Date();
  const backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: date.toISOString(), data: ledgerData(state) };
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = el("a", { href: url, download: `expense-tracker-backup-${formatISODate(date)}.json` });
  backupSheet.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function readBackup(backup) {
  if (backup?.format !== BACKUP_FORMAT) throw new Error("Choose an Expense Tracker backup file.");
  if (backup.version !== BACKUP_VERSION) throw new Error("This backup version isn’t supported by this app.");
  const { data } = backup;
  const invalid = () => { throw new Error("This backup contains invalid or incomplete data. Nothing was restored."); };
  if (!data || !Array.isArray(data.expenses) || !Array.isArray(data.movements) || !Array.isArray(data.categories) ||
      !data.budgets || typeof data.budgets !== "object" || Array.isArray(data.budgets)) invalid();

  const ids = new Set();
  const categories = [...BUILTINS];
  for (const category of data.categories) {
    if (!isValidCustom(category) || ids.has(category.id)) invalid();
    ids.add(category.id);
    categories.push({ id: category.id, label: category.label, color: category.color, builtin: false });
  }

  const entries = [];
  ids.clear();
  for (const [items, expenses] of [[data.expenses, true], [data.movements, false]]) {
    for (const entry of items) {
      if (!isValidEntry(entry, categories) || (entry.type === "expense") !== expenses || ids.has(entry.id) ||
          typeof entry.date !== "string" || (entry.note != null && typeof entry.note !== "string") ||
          (entry.createdAt != null && (!Number.isSafeInteger(entry.createdAt) || entry.createdAt < 0))) invalid();
      const { id, type, account, amount, date, category, note, createdAt } = entry;
      ids.add(id);
      entries.push({ id, type, account, amount, date, note: note ?? "", createdAt: createdAt ?? 0,
        ...(expenses ? { category } : {}) });
    }
  }

  const budgets = {};
  for (const [month, amount] of Object.entries(data.budgets)) {
    if (!/^\d{4}-\d{2}$/.test(month) || !Number.isInteger(amount) || amount <= 0) invalid();
    budgets[month] = amount;
  }
  return { entries, budgets, categories };
}

async function previewBackup() {
  resetRestorePreview();
  const file = backupFile.files[0];
  if (!file) return;
  const stillSelected = () => backupSheet.classList.contains("open") && backupFile.files[0] === file;
  let contents;
  try {
    contents = JSON.parse(await file.text());
  } catch {
    if (stillSelected()) backupError.textContent = "Couldn’t read this file. Choose a valid JSON backup.";
    return;
  }
  if (!stillSelected()) return;
  try {
    pendingBackup = readBackup(contents);
    const transactions = pendingBackup.entries.length;
    const budgets = Object.keys(pendingBackup.budgets).length;
    const categories = pendingBackup.categories.length - BUILTINS.length;
    backupPreview.textContent = `Ready to restore: ${transactions} transactions, ${budgets} monthly budgets, ${categories} custom categories.`;
    backupRestore.hidden = false;
  } catch (error) {
    backupError.textContent = error.message;
  }
}

async function restoreBackup() {
  if (!pendingBackup || saving) return;
  backupError.textContent = "";
  backupFile.disabled = true;
  backupRestore.disabled = true;
  const restored = await commitLedger(pendingBackup, backupError);
  backupFile.disabled = false;
  backupRestore.disabled = false;
  if (!restored) return;
  state.filter = "all";
  closeSheets();
  render();
  main.scrollTop = 0;
  showToast("Backup restored");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function buildSummary(data) {
  const lines = [`${monthTitle()} expenses`, `Total: ${formatMoney(data.total)}`];
  if (data.budget) lines.push(`Budget: ${formatMoney(data.budget)}`);
  lines.push("");
  for (const category of data.totals) lines.push(`${category.label}: ${formatMoney(category.total)}`);
  lines.push("");
  for (const group of data.allGroups) {
    lines.push(dayLabel(group.date));
    for (const expense of group.items) {
      const category = categoryById(expense.category);
      const label = expense.note ? `${expense.note} (${category.label})` : category.label;
      lines.push(`- ${label}: ${formatMoney(expense.amount)}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

async function shareMonth() {
  const data = getMonthData();
  const text = buildSummary(data);
  if (navigator.share) {
    try {
      await navigator.share({ title: `${monthTitle()} expenses`, text });
      return;
    } catch (error) {
      if (error && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("Summary copied");
  } catch {
    showToast("Couldn't share the summary");
  }
}

async function saveEntry(event) {
  event.preventDefault();
  const type = typeInput.value;
  const isBalance = type === "balance";
  const cents = parseAmount(amountInput.value, { allowZero: isBalance });
  if (cents == null) {
    formError.textContent = isBalance ? "Enter the actual balance, or 0 if the account is empty." : "Enter an amount greater than zero.";
    amountInput.focus();
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)) {
    formError.textContent = "Choose a date.";
    dateInput.focus();
    return;
  }
  const previous = state.entries.find((entry) => entry.id === draft.id);
  const entry = {
    id: previous?.id ?? uid(),
    type,
    account: accountInput.value,
    amount: cents,
    note: noteInput.value.trim().slice(0, 80),
    date: dateInput.value,
    // Keep entries made on the same day in ledger order, even after reloading.
    createdAt: previous ? previous.createdAt ?? 0 : state.entries.reduce(
      (timestamp, item) => Math.max(timestamp, (item.createdAt || 0) + 1), Date.now()
    ),
  };
  if (entry.type === "expense") entry.category = draft.category;
  const entries = previous
    ? state.entries.map((item) => item === previous ? entry : item)
    : [...state.entries, entry];
  if (!await commitLedger({ entries }, formError)) return;
  const [year, month] = entry.date.split("-").map(Number);
  state.year = year;
  state.month = month - 1;
  state.filter = "all";
  closeSheets();
  render();
  main.scrollTop = 0;
}

async function saveBudget(event) {
  event.preventDefault();
  const cents = parseAmount(budgetInput.value);
  if (cents == null) {
    budgetError.textContent = "Enter a budget greater than zero.";
    budgetInput.focus();
    return;
  }
  const budgets = { ...state.budgets, [currentMonthKey()]: cents };
  if (!await commitLedger({ budgets }, budgetError)) return;
  closeSheets();
  render();
}

async function addCategory() {
  const label = newCatName.value.trim().replace(/\s+/g, " ");
  if (!label || label.length > 24) {
    catError.textContent = "Enter a category name up to 24 characters.";
    newCatName.focus();
    return;
  }
  if (state.categories.some((category) => category.label.toLowerCase() === label.toLowerCase())) {
    catError.textContent = "That category already exists.";
    newCatName.focus();
    return;
  }
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "category";
  const category = {
    id: `${slug}-${Math.random().toString(16).slice(2, 6)}`,
    label,
    color: draft.newColor,
    builtin: false,
  };
  if (!await commitLedger({ categories: [...state.categories, category] }, catError)) return;
  draft.category = category.id;
  resetNewCategory();
  renderCategoryPicker();
}

async function removeCategory() {
  const category = state.categories.find((item) => item.id === draft.category);
  if (!category || category.builtin) return;
  if (state.entries.some((entry) => entry.type === "expense" && entry.category === category.id)) {
    catError.textContent = "This category still has expenses.";
    newCatForm.hidden = false;
    return;
  }
  const categories = state.categories.filter((item) => item.id !== category.id);
  newCatForm.hidden = false;
  if (!await commitLedger({ categories }, catError)) return;
  if (state.filter === category.id) state.filter = "all";
  draft.category = "food";
  resetNewCategory();
  renderCategoryPicker();
  render();
}

function shiftMonth(delta) {
  const next = new Date(state.year, state.month + delta, 1);
  state.year = next.getFullYear();
  state.month = next.getMonth();
  state.filter = "all";
  render();
  main.scrollTop = 0;
}

function placeSheetAboveKeyboard() {
  const open = sheets.find((sheet) => sheet.classList.contains("open"));
  for (const sheet of sheets) {
    if (sheet !== open) {
      sheet.style.bottom = "";
      sheet.style.maxHeight = "";
    }
  }
  if (!open) return;
  if (window.scrollY) window.scrollTo(0, 0);
  const viewport = window.visualViewport;
  if (!viewport) return;
  const appRect = app.getBoundingClientRect();
  const visibleBottom = viewport.offsetTop + viewport.height;
  const lift = Math.max(0, Math.round(appRect.bottom - visibleBottom));
  if (lift < 40) {
    open.style.bottom = "";
    open.style.maxHeight = "";
    return;
  }
  const available = Math.min(appRect.height - lift, viewport.height) - 16;
  open.style.bottom = `${lift}px`;
  open.style.maxHeight = `${Math.max(280, available)}px`;
}

document.getElementById("prev-month").addEventListener("click", () => shiftMonth(-1));
document.getElementById("next-month").addEventListener("click", () => shiftMonth(1));
fab.addEventListener("click", openAdd);
document.getElementById("sheet-close").addEventListener("click", closeSheets);
document.getElementById("budget-close").addEventListener("click", closeSheets);
backupOpen.addEventListener("click", openBackup);
document.getElementById("backup-close").addEventListener("click", closeSheets);
document.getElementById("backup-download").addEventListener("click", downloadBackup);
backupFile.addEventListener("change", previewBackup);
backupRestore.addEventListener("click", restoreBackup);
backdrop.addEventListener("click", closeSheets);
expenseSheet.addEventListener("submit", saveEntry);
budgetSheet.addEventListener("submit", saveBudget);
typeInput.addEventListener("change", updateEntryFields);
accountInput.addEventListener("change", updateEntryFields);
amountInput.addEventListener("input", () => {
  sanitizeMoneyInput(amountInput);
  formError.textContent = "";
});
budgetInput.addEventListener("input", () => {
  sanitizeMoneyInput(budgetInput);
  budgetError.textContent = "";
});

deleteBtn.addEventListener("click", async () => {
  if (saving) return;
  if (!draft.deleteArmed) {
    draft.deleteArmed = true;
    deleteBtn.textContent = "Tap again to delete";
    return;
  }
  const entries = state.entries.filter((entry) => entry.id !== draft.id);
  if (!await commitLedger({ entries }, formError)) return;
  closeSheets();
  render();
});

clearBudgetBtn.addEventListener("click", async () => {
  const budgets = { ...state.budgets };
  delete budgets[currentMonthKey()];
  if (!await commitLedger({ budgets }, budgetError)) return;
  closeSheets();
  render();
});

newCatToggle.addEventListener("click", () => {
  newCatForm.hidden = !newCatForm.hidden;
  catError.textContent = "";
  if (!newCatForm.hidden) focusField(newCatName);
});
newCatSave.addEventListener("click", addCategory);
removeCatBtn.addEventListener("click", removeCategory);
newCatName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addCategory();
  }
});
newCatName.addEventListener("input", () => {
  catError.textContent = "";
});

main.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]");
  if (action) {
    if (action.dataset.action === "budget") openBudget();
    if (action.dataset.action === "share") shareMonth();
    if (action.dataset.action === "move-cash-expenses") moveCashExpensesToBank(action);
    return;
  }
  const filter = event.target.closest("[data-filter]");
  if (filter) {
    state.filter = filter.dataset.filter === state.filter ? "all" : filter.dataset.filter;
    render();
    return;
  }
  const row = event.target.closest("[data-entry-id]");
  if (!row) return;
  const entry = state.entries.find((item) => item.id === row.dataset.entryId);
  if (entry) openEntry(entry);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeSheets();
});

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", placeSheetAboveKeyboard);
  window.visualViewport.addEventListener("scroll", placeSheetAboveKeyboard);
}

app.inert = true;
load().then(() => {
  render();
  app.inert = false;
});
