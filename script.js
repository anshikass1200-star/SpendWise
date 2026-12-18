// SpendWise — all amounts are stored as numbers and displayed in Indian Rupees (INR).
const loggedInUser = JSON.parse(
    localStorage.getItem("loggedInUser")
);

if (!loggedInUser) {
    window.location.href = "login.html";
}
const STORAGE_KEY = "spendwise_expenses_v1";
const BUDGET_KEY = "spendwise_monthly_budget_v1";
const THEME_KEY = "spendwise_theme_v1";

const CATEGORIES = {
  Food: { icon: "🍽️", color: "#8c70df" },
  Transport: { icon: "🚌", color: "#e9a16f" },
  Shopping: { icon: "🛍️", color: "#5e9bd5" },
  Bills: { icon: "🧾", color: "#55b797" },
  Entertainment: { icon: "🎬", color: "#e17d9a" },
  Health: { icon: "💊", color: "#e2bd62" },
  Education: { icon: "📚", color: "#7d9bda" },
  Other: { icon: "✨", color: "#9c9aaa" }
};

const $ = (id) => document.getElementById(id);
const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2
}).format(Number(value) || 0);
const shortMoney = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0
}).format(Number(value) || 0);
const localISODate = (date = new Date()) => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
};
const monthKey = (dateString) => dateString.slice(0, 7);
const currentMonth = () => localISODate().slice(0, 7);
const safeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

function loadExpenses() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(data)) return [];
    return data.filter(item =>
      item && typeof item.description === "string" &&
      Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) && CATEGORIES[item.category]
    ).map(item => ({
      id: String(item.id || (Date.now() + Math.random())),
      description: item.description,
      amount: Number(item.amount),
      date: item.date,
      category: item.category
    }));
  } catch {
    return [];
  }
}

let expenses = loadExpenses();
let budget = Number(localStorage.getItem(BUDGET_KEY)) || 20000;
let toastTimer;
let chartYear = new Date().getFullYear();
let monthlyChartInstance = null;
let categoryChartInstance = null;

function saveExpenses() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}
function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric"
  });
}
function getMonthExpenses(month = currentMonth()) {
  return expenses.filter(expense => monthKey(expense.date) === month);
}
function sum(list) {
  return list.reduce((total, item) => total + item.amount, 0);
}
function initDateLabels() {
  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).toUpperCase();
  $("monthCaption").textContent = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }) + " spending";
  $("footerYear").textContent = new Date().getFullYear();
}
function renderSummary() {
  const thisMonth = getMonthExpenses();
  const spent = sum(thisMonth);
  const remaining = budget - spent;
  $("totalExpenses").textContent = money(sum(expenses));
  $("monthlyExpenses").textContent = money(spent);
  $("budgetValue").textContent = money(budget);
  $("remainingBudget").textContent = money(Math.max(0, remaining));
  $("remainingCaption").textContent = remaining < 0 ? `${money(Math.abs(remaining))} over budget` : "Available this month";
  const percent = budget > 0 ? (spent / budget) * 100 : 0;
  $("budgetPercent").textContent = `${Math.round(percent)}%`;
  $("budgetProgress").style.width = `${Math.min(percent, 100)}%`;
  $("budgetProgress").classList.toggle("over", percent > 100);
  $("budgetSpentLabel").textContent = `${money(spent)} spent`;
  $("budgetLimitLabel").textContent = `${money(budget)} budget`;
  $("budgetMessage").textContent = percent > 100
    ? "You've gone over your monthly budget. Review your spending."
    : percent >= 80 ? "You're getting close to your monthly spending limit."
    : "You're on track. Keep an eye on your monthly spending.";
}
function renderTransactions() {
  const search = $("searchInput").value.trim().toLowerCase();
  const category = $("categoryFilter").value;
  const dateRange = $("dateFilter").value;
  const today = new Date(`${localISODate()}T00:00:00`);
  const filtered = expenses.filter(expense => {
    const matchesSearch = expense.description.toLowerCase().includes(search);
    const matchesCategory = category === "all" || expense.category === category;
    const expenseDate = new Date(`${expense.date}T00:00:00`);
    let matchesDate = true;
    if (dateRange === "month") matchesDate = monthKey(expense.date) === currentMonth();
    if (dateRange === "week") {
      const daysAgo = (today - expenseDate) / 86400000;
      matchesDate = daysAgo >= 0 && daysAgo < 7;
    }
    return matchesSearch && matchesCategory && matchesDate;
  }).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const body = $("expenseTableBody");
  body.innerHTML = filtered.map(expense => {
    const meta = CATEGORIES[expense.category] || CATEGORIES.Other;
    return `<tr>
      <td><div class="transaction-name"><span class="transaction-icon">${meta.icon}</span><span><strong>${safeText(expense.description)}</strong><small>Personal expense</small></span></div></td>
      <td><span class="category-tag">${safeText(expense.category)}</span></td>
      <td class="date-cell">${formatDate(expense.date)}</td>
      <td class="amount-cell">${money(expense.amount)}</td>
      <td class="action-cell">
        <button class="row-action" type="button" data-action="edit" data-id="${safeText(expense.id)}" aria-label="Edit ${safeText(expense.description)}">Edit</button>
        <button class="row-action delete" type="button" data-action="delete" data-id="${safeText(expense.id)}" aria-label="Delete ${safeText(expense.description)}">Delete</button>
      </td>
    </tr>`;
  }).join("");

  $("emptyState").style.display = filtered.length ? "none" : "block";
  $("transactionCount").textContent = `${filtered.length} transaction${filtered.length === 1 ? "" : "s"}`;
  $("clearFilters").style.visibility = (search || category !== "all" || dateRange !== "all") ? "visible" : "hidden";
}
function renderMonthlyChart() {
  const months = Array.from({ length: 12 }, (_, index) => {
    const key = `${chartYear}-${String(index + 1).padStart(2, "0")}`;
    return sum(expenses.filter(expense => monthKey(expense.date) === key));
  });
  const max = Math.max(...months, 1);
  $("chartTotal").textContent = money(sum(months.map(value => ({ amount: value }))));
  $("monthlyChart").innerHTML = months.map((value, index) => {
    const height = value > 0 ? Math.max(4, (value / max) * 100) : 0;
    const label = new Date(chartYear, index, 1).toLocaleDateString("en-IN", { month: "short" });
    return `<div class="bar-column" title="${label}: ${money(value)}">
      <div class="bar-track"><div class="bar-fill" style="height:${height}%"></div></div>
      <span class="bar-label">${label}</span>
    </div>`;
  }).join("");
}
function renderCategoryChart() {
  const totals = Object.keys(CATEGORIES).map(category => ({
    category,
    amount: sum(getMonthExpenses().filter(expense => expense.category === category)),
    color: CATEGORIES[category].color
  })).filter(item => item.amount > 0);
  const total = sum(totals.map(item => ({ amount: item.amount })));
  $("donutTotal").textContent = shortMoney(total);
  if (!total) {
    $("categoryDonut").style.background = "conic-gradient(#eae6f5 0 100%)";
    $("categoryLegend").innerHTML = '<p class="empty-chart">Add expenses to see your categories.</p>';
    return;
  }
  let current = 0;
  const segments = totals.map(item => {
    const start = current;
    current += (item.amount / total) * 100;
    return `${item.color} ${start}% ${current}%`;
  });
  $("categoryDonut").style.background = `conic-gradient(${segments.join(",")})`;
  $("categoryLegend").innerHTML = totals.map(item => `
    <div class="legend-item"><span class="legend-dot" style="background:${item.color}"></span>
    <span class="legend-name">${item.category}</span><span class="legend-value">${Math.round(item.amount / total * 100)}%</span></div>
  `).join("");
}
function renderAll() {
  renderSummary();
  renderTransactions();
  renderMonthlyChart();
  renderCategoryChart();
}

function openExpenseModal(expense = null) {
  $("expenseForm").reset();
  $("expenseId").value = expense ? expense.id : "";
  $("modalTitle").textContent = expense ? "Edit transaction" : "Add transaction";
  $("saveExpenseButton").textContent = expense ? "Update transaction" : "Save transaction";
  $("description").value = expense ? expense.description : "";
  $("amount").value = expense ? expense.amount : "";
  $("expenseDate").value = expense ? expense.date : localISODate();
  $("category").value = expense ? expense.category : "Food";
  $("expenseModal").hidden = false;
  document.body.style.overflow = "hidden";
  $("description").focus();
}
function closeExpenseModal() {
  $("expenseModal").hidden = true;
  document.body.style.overflow = "";
}
function openBudgetModal() {
  $("budgetInput").value = budget;
  $("budgetModal").hidden = false;
  document.body.style.overflow = "hidden";
  $("budgetInput").focus();
}
function closeBudgetModal() {
  $("budgetModal").hidden = true;
  document.body.style.overflow = "";
}
function deleteExpense(id) {
  const expense = expenses.find(item => item.id === id);
  if (!expense) return;
  if (!window.confirm(`Delete "${expense.description}" (${money(expense.amount)})?`)) return;
  expenses = expenses.filter(item => item.id !== id);
  saveExpenses();
  renderAll();
  showToast("Transaction deleted.");
}
function setTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  localStorage.setItem(THEME_KEY, theme);
  $("themeIcon").textContent = theme === "dark" ? "☀" : "☾";
  $("themeText").textContent = theme === "dark" ? "Light mode" : "Dark mode";
  $("mobileThemeToggle").textContent = theme === "dark" ? "☀" : "☾";
}
function toggleTheme() {
  setTheme(document.body.classList.contains("dark") ? "light" : "dark");
}
function populateYearFilter() {
  const years = new Set([new Date().getFullYear(), ...expenses.map(expense => Number(expense.date.slice(0, 4)))]);
  $("chartYear").innerHTML = [...years].sort((a, b) => b - a).map(year =>
    `<option value="${year}">${year}</option>`).join("");
  $("chartYear").value = String(chartYear);
}
function logout() {
    localStorage.removeItem("loggedInUser");
    window.location.href = "login.html";
}

// Event listeners
["openAddModal", "openAddModal2", "emptyAddButton"].forEach(id =>
  $(id).addEventListener("click", () => openExpenseModal()));
$("closeModal").addEventListener("click", closeExpenseModal);
$("cancelModal").addEventListener("click", closeExpenseModal);
$("expenseModal").addEventListener("click", event => {
  if (event.target === $("expenseModal")) closeExpenseModal();
});
$("expenseForm").addEventListener("submit", event => {
  event.preventDefault();
  const description = $("description").value.trim();
  const amount = Number($("amount").value);
  const date = $("expenseDate").value;
  const category = $("category").value;
  if (!description || !Number.isFinite(amount) || amount <= 0 || !date || !CATEGORIES[category]) {
    showToast("Please enter valid transaction details.");
    return;
  }
  const id = $("expenseId").value;
  if (id) {
    const index = expenses.findIndex(item => item.id === id);
    if (index !== -1) expenses[index] = { id, description, amount, date, category };
    showToast("Transaction updated.");
  } else {
    expenses.push({ id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`), description, amount, date, category });
    showToast("Transaction added successfully.");
  }
  saveExpenses();
  populateYearFilter();
  renderAll();
  closeExpenseModal();
});
$("expenseTableBody").addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const expense = expenses.find(item => item.id === button.dataset.id);
  if (!expense) return;
  if (button.dataset.action === "edit") openExpenseModal(expense);
  if (button.dataset.action === "delete") deleteExpense(expense.id);
});
$("searchInput").addEventListener("input", renderTransactions);
$("categoryFilter").addEventListener("change", renderTransactions);
$("dateFilter").addEventListener("change", renderTransactions);
$("clearFilters").addEventListener("click", () => {
  $("searchInput").value = "";
  $("categoryFilter").value = "all";
  $("dateFilter").value = "all";
  renderTransactions();
});
$("chartYear").addEventListener("change", event => {
  chartYear = Number(event.target.value);
  renderMonthlyChart();
});
$("editBudgetButton").addEventListener("click", openBudgetModal);
$("closeBudgetModal").addEventListener("click", closeBudgetModal);
$("cancelBudget").addEventListener("click", closeBudgetModal);
$("budgetModal").addEventListener("click", event => {
  if (event.target === $("budgetModal")) closeBudgetModal();
});
$("budgetForm").addEventListener("submit", event => {
  event.preventDefault();
  const value = Number($("budgetInput").value);
  if (!Number.isFinite(value) || value <= 0) {
    showToast("Enter a valid budget greater than zero.");
    return;
  }
  budget = value;
  localStorage.setItem(BUDGET_KEY, String(budget));
  renderSummary();
  closeBudgetModal();
  showToast("Monthly budget updated.");
});
$("themeToggle").addEventListener("click", toggleTheme);
$("mobileThemeToggle").addEventListener("click", toggleTheme);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeExpenseModal();
    closeBudgetModal();
  }
});

// Initial setup
initDateLabels();
setTheme(localStorage.getItem(THEME_KEY) || "light");
populateYearFilter();
renderAll();
