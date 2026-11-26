// SplitSmart - MySQL-connected JavaScript
// All browser-to-PHP communication happens here. PHP/MySQL logic stays in db.php.

const DB_URL = "db.php";
let members = [];
let expenses = [];
let backendMode = location.hostname.endsWith(".vercel.app") ? "browser" : null;

async function apiRequest(action, data = {}) {
    if (backendMode === "browser") {
        return browserStorageRequest(action, data);
    }

    const response = await fetch(DB_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...data })
    });

    const contentType = response.headers.get("content-type") || "";
    let result;
    try {
        result = await response.json();
    } catch (error) {
        if (backendMode === null && (!response.ok || !contentType.includes("application/json"))) {
            backendMode = "browser";
            return browserStorageRequest(action, data);
        }
        throw new Error("Invalid response from db.php. Check PHP errors.");
    }

    if (backendMode === null && (response.status === 404 || response.status === 405)) {
        backendMode = "browser";
        return browserStorageRequest(action, data);
    }

    if (!response.ok || result.success === false) {
        backendMode = "mysql";
        throw new Error(result.message || "Database request failed.");
    }
    backendMode = "mysql";
    return result;
}

function readBrowserStorage() {
    let storedMembers = [];
    let storedExpenses = [];
    try {
        storedMembers = JSON.parse(localStorage.getItem("ss_members")) || [];
        storedExpenses = JSON.parse(localStorage.getItem("ss_expenses")) || [];
    } catch (error) {
        console.warn("Could not read saved SplitSmart data.", error);
    }

    const normalizedMembers = Array.isArray(storedMembers)
        ? storedMembers.map((member, index) => typeof member === "string"
            ? { id: index + 1, name: member }
            : member)
        : [];
    const normalizedExpenses = Array.isArray(storedExpenses)
        ? storedExpenses.map(expense => {
            if (expense.amount_paise !== undefined) return expense;
            const payer = normalizedMembers.find(member => member.name === expense.payer);
            return {
                id: expense.id,
                description: expense.description,
                amount_paise: Number(expense.amount) || 0,
                paid_by: payer ? payer.id : 0
            };
        })
        : [];

    return { members: normalizedMembers, expenses: normalizedExpenses };
}

function writeBrowserStorage(state) {
    localStorage.setItem("ss_members", JSON.stringify(state.members));
    localStorage.setItem("ss_expenses", JSON.stringify(state.expenses));
}

function browserStorageRequest(action, data) {
    const state = readBrowserStorage();
    const nextId = rows => rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;

    switch (action) {
        case "get_data":
            return { success: true, ...state };
        case "add_member": {
            const name = String(data.name || "").trim();
            if (!name || name.length > 100) throw new Error("Enter a member name (maximum 100 characters).");
            if (state.members.some(member => member.name.toLowerCase() === name.toLowerCase())) {
                throw new Error("This member already exists.");
            }
            const member = { id: nextId(state.members), name };
            state.members.push(member);
            writeBrowserStorage(state);
            return { success: true, id: member.id };
        }
        case "delete_member": {
            const id = Number(data.member_id);
            if (state.expenses.some(expense => Number(expense.paid_by) === id)) {
                throw new Error("This member has paid expenses. Delete those expenses first.");
            }
            state.members = state.members.filter(member => Number(member.id) !== id);
            writeBrowserStorage(state);
            return { success: true };
        }
        case "add_expense": {
            const expense = {
                id: nextId(state.expenses),
                description: String(data.description || "").trim(),
                amount_paise: Number(data.amount_paise) || 0,
                paid_by: Number(data.paid_by) || 0
            };
            if (!expense.description || expense.amount_paise <= 0 ||
                !state.members.some(member => Number(member.id) === expense.paid_by)) {
                throw new Error("Enter valid expense details.");
            }
            state.expenses.push(expense);
            writeBrowserStorage(state);
            return { success: true, id: expense.id };
        }
        case "delete_expense":
            state.expenses = state.expenses.filter(expense => Number(expense.id) !== Number(data.expense_id));
            writeBrowserStorage(state);
            return { success: true };
        case "save_results":
            localStorage.setItem("ss_results", JSON.stringify(data.transfers || []));
            return { success: true };
        default:
            throw new Error("Unknown action.");
    }
}

function formatMoney(amount) {
    return "₹" + (Number(amount || 0) / 100).toFixed(2);
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function showError(error) {
    console.error(error);
    alert(error.message || "Something went wrong.");
}

async function loadData() {
    try {
        const data = await apiRequest("get_data");
        members = Array.isArray(data.members) ? data.members : [];
        expenses = Array.isArray(data.expenses) ? data.expenses : [];
        displayApp();
    } catch (error) {
        showError(error);
    }
}

async function saveResults(transfers) {
    await apiRequest("save_results", {
        transfers: transfers.map(t => ({
            from_member: t.fromId,
            to_member: t.toId,
            amount_paise: t.amount
        }))
    });
}

// ADD MEMBER
document.getElementById("add-member-form").addEventListener("submit", async function(event) {
    event.preventDefault();
    const input = document.getElementById("member-name-input");
    const name = input.value.trim();

    if (!name) {
        alert("Please enter a member name.");
        return;
    }

    try {
        await apiRequest("add_member", { name });
        input.value = "";
        await loadData();
    } catch (error) {
        showError(error);
    }
});

// REMOVE MEMBER
async function removeMember(id, name) {
    if (expenses.some(expense => Number(expense.paid_by) === Number(id))) {
        alert("This member has paid expenses. Delete those expenses first.");
        return;
    }
    if (!confirm("Remove " + name + " from the group?")) return;

    try {
        await apiRequest("delete_member", { member_id: id });
        await loadData();
    } catch (error) {
        showError(error);
    }
}

// ADD EXPENSE
document.getElementById("expense-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const description = document.getElementById("expense-desc").value.trim();
    const amount = Number(document.getElementById("expense-amount").value);
    const payerId = Number(document.getElementById("expense-paid-by").value);

    if (!members.length) {
        alert("Add members before adding expenses.");
        return;
    }
    if (!description) {
        alert("Enter an expense description.");
        return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid expense amount.");
        return;
    }
    if (!members.some(member => Number(member.id) === payerId)) {
        alert("Please select who paid.");
        return;
    }

    const amountInPaise = Math.round(amount * 100);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
        alert("Please enter a valid amount.");
        return;
    }

    try {
        await apiRequest("add_expense", {
            description,
            amount_paise: amountInPaise,
            paid_by: payerId
        });
        document.getElementById("expense-form").reset();
        await loadData();
    } catch (error) {
        showError(error);
    }
});

// DELETE EXPENSE
async function deleteExpense(id) {
    if (!confirm("Delete this expense?")) return;
    try {
        await apiRequest("delete_expense", { expense_id: id });
        await loadData();
    } catch (error) {
        showError(error);
    }
}

// QUICK CATEGORY BUTTONS
document.querySelectorAll(".category-btn").forEach(button => {
    button.addEventListener("click", function() {
        document.getElementById("expense-desc").value = this.dataset.category;
        document.querySelectorAll(".category-btn").forEach(btn => {
            btn.classList.remove("bg-brand-50", "text-brand-800", "border-brand-200");
            btn.classList.add("bg-slate-50", "text-slate-700", "border-slate-200");
        });
        this.classList.remove("bg-slate-50", "text-slate-700", "border-slate-200");
        this.classList.add("bg-brand-50", "text-brand-800", "border-brand-200");
    });
});

// CALCULATE BALANCES (amounts are stored as paise)
function calculateBalances() {
    const total = expenses.reduce((sum, expense) => sum + Number(expense.amount_paise), 0);
    const balances = {};
    members.forEach(member => { balances[member.id] = 0; });

    if (!members.length) return { total, balances, transfers: [] };

    const baseShare = Math.floor(total / members.length);
    const remainder = total % members.length;

    members.forEach((member, index) => {
        balances[member.id] -= baseShare + (index < remainder ? 1 : 0);
    });

    expenses.forEach(expense => {
        const payerId = Number(expense.paid_by);
        if (Object.prototype.hasOwnProperty.call(balances, payerId)) {
            balances[payerId] += Number(expense.amount_paise);
        }
    });

    const debtors = [];
    const creditors = [];
    members.forEach(member => {
        const value = balances[member.id];
        if (value < 0) debtors.push({ id: member.id, amount: -value });
        else if (value > 0) creditors.push({ id: member.id, amount: value });
    });

    const transfers = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
        const amount = Math.min(debtors[i].amount, creditors[j].amount);
        if (amount > 0) {
            const fromMember = members.find(m => Number(m.id) === Number(debtors[i].id));
            const toMember = members.find(m => Number(m.id) === Number(creditors[j].id));
            transfers.push({
                fromId: debtors[i].id,
                toId: creditors[j].id,
                from: fromMember ? fromMember.name : "Unknown",
                to: toMember ? toMember.name : "Unknown",
                amount
            });
        }
        debtors[i].amount -= amount;
        creditors[j].amount -= amount;
        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;
    }
    return { total, balances, transfers };
}

// DISPLAY MEMBERS
function displayMembers() {
    const list = document.getElementById("members-list");
    const select = document.getElementById("expense-paid-by");
    list.replaceChildren();
    select.replaceChildren();

    const defaultOption = createElement("option", "", "Select member");
    defaultOption.value = "";
    defaultOption.disabled = true;
    defaultOption.selected = true;
    select.appendChild(defaultOption);

    if (!members.length) {
        list.appendChild(createElement("p", "text-sm text-slate-400 text-center py-5",
            "No members yet. Add your first friend!"));
    }

    members.forEach(member => {
        const item = createElement("div",
            "flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100");
        const left = createElement("div", "flex items-center gap-3");
        const initials = createElement("div",
            "w-10 h-10 rounded-full bg-emerald-100 text-brand-800 font-bold text-sm flex items-center justify-center",
            member.name.slice(0, 2).toUpperCase());
        const details = createElement("div");
        details.appendChild(createElement("p", "text-sm font-semibold text-slate-900", member.name));
        details.appendChild(createElement("p", "text-xs text-slate-400", "Group member"));
        left.append(initials, details);

        const removeButton = createElement("button",
            "text-xs text-rose-500 hover:text-rose-700 font-semibold px-2 py-1", "Remove");
        removeButton.type = "button";
        removeButton.addEventListener("click", () => removeMember(member.id, member.name));
        item.append(left, removeButton);
        list.appendChild(item);

        const option = createElement("option", "", member.name);
        option.value = member.id;
        select.appendChild(option);
    });

    document.getElementById("badge-count").textContent =
        members.length + (members.length === 1 ? " member" : " members");
    document.getElementById("stat-member-count").textContent = members.length;
}

// DISPLAY EXPENSES
function displayExpenses() {
    const list = document.getElementById("expenses-list");
    list.replaceChildren();
    document.getElementById("expense-count").textContent =
        expenses.length + (expenses.length === 1 ? " entry" : " entries");

    if (!expenses.length) {
        list.appendChild(createElement("p", "text-sm text-slate-400 text-center py-6",
            "No expenses yet. Add your first one!"));
        return;
    }

    [...expenses].reverse().forEach(expense => {
        const payer = members.find(member => Number(member.id) === Number(expense.paid_by));
        const item = createElement("div",
            "flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100");
        const details = createElement("div", "min-w-0");
        details.appendChild(createElement("p", "font-semibold text-sm text-slate-900 break-words",
            expense.description));
        details.appendChild(createElement("p", "text-xs text-slate-500 mt-1",
            "Paid by " + (payer ? payer.name : "Unknown member")));

        const right = createElement("div", "text-right shrink-0");
        right.appendChild(createElement("p", "font-bold text-brand-700",
            formatMoney(expense.amount_paise)));

        const deleteButton = createElement("button",
            "text-xs text-rose-500 hover:text-rose-700 mt-1", "Delete");
        deleteButton.type = "button";
        deleteButton.addEventListener("click", () => deleteExpense(expense.id));
        right.appendChild(deleteButton);
        item.append(details, right);
        list.appendChild(item);
    });
}

// DISPLAY SETTLEMENTS
function displaySettlements(result) {
    const container = document.getElementById("settlement-container");
    const status = document.getElementById("settlement-status");
    container.replaceChildren();

    if (!members.length || !expenses.length) {
        container.appendChild(createElement("p", "text-sm text-slate-400 text-center py-6",
            "Add members and expenses to see suggested settlements."));
        status.textContent = "Waiting for expenses";
        return;
    }

    if (!result.transfers.length) {
        const card = createElement("div", "p-6 rounded-xl bg-brand-50 text-center border border-brand-100");
        card.appendChild(createElement("p", "text-2xl mb-2", "🎉"));
        card.appendChild(createElement("p", "font-bold text-brand-800", "Everyone is settled up!"));
        card.appendChild(createElement("p", "text-sm text-brand-700 mt-1",
            "No payments are needed right now."));
        container.appendChild(card);
        status.textContent = "All settled";
        return;
    }

    status.textContent = result.transfers.length + " transfer(s) needed";
    result.transfers.forEach(transfer => {
        const card = createElement("div",
            "flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50/60 border border-emerald-100");
        const details = createElement("div");
        details.appendChild(createElement("p", "text-sm text-slate-800",
            transfer.from + " pays " + transfer.to));
        details.appendChild(createElement("p", "text-xs text-slate-500 mt-1", "Suggested payment"));
        card.append(details, createElement("p", "text-xl font-extrabold text-brand-700",
            formatMoney(transfer.amount)));
        container.appendChild(card);
    });
}

// SUMMARY CARDS
function displayStats(result) {
    document.getElementById("stat-total-spend").textContent = formatMoney(result.total);
    document.getElementById("stat-expense-count").textContent =
        expenses.length + (expenses.length === 1 ? " expense recorded" : " expenses recorded");

    const unsettled = result.transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
    document.getElementById("stat-unsettled").textContent = formatMoney(unsettled);
    document.getElementById("stat-transfer-count").textContent =
        result.transfers.length + (result.transfers.length === 1
            ? " transfer needed" : " transfers needed");
}

function displayApp() {
    const result = calculateBalances();
    displayMembers();
    displayExpenses();
    displaySettlements(result);
    displayStats(result);

    // Keep the settlement table in MySQL in sync with the current calculations.
    saveResults(result.transfers).catch(showError);
}

// LOAD FROM MYSQL WHEN PAGE OPENS
document.addEventListener("DOMContentLoaded", loadData);
