
// SplitSmart - Main JavaScript

let members = [];
let expenses = [];


// ----------------------------------
// LOAD SAVED DATA
// ----------------------------------

try {
    members = JSON.parse(localStorage.getItem("ss_members")) || [];
    expenses = JSON.parse(localStorage.getItem("ss_expenses")) || [];

    if (!Array.isArray(members)) members = [];
    if (!Array.isArray(expenses)) expenses = [];

} catch (error) {
    members = [];
    expenses = [];
}


// ----------------------------------
// SAVE DATA
// ----------------------------------

function saveData() {
    localStorage.setItem("ss_members", JSON.stringify(members));
    localStorage.setItem("ss_expenses", JSON.stringify(expenses));
}


// ----------------------------------
// HELPER FUNCTIONS
// ----------------------------------

function formatMoney(amount) {
    return "₹" + (amount / 100).toFixed(2);
}

function createElement(tag, className, text) {
    let element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


// ----------------------------------
// ADD MEMBER
// ----------------------------------

document.getElementById("add-member-form").addEventListener("submit", function(event) {

    event.preventDefault();

    let input = document.getElementById("member-name-input");
    let name = input.value.trim();

    if (name === "") {
        alert("Please enter a member name.");
        return;
    }

    let exists = members.some(member =>
        member.toLowerCase() === name.toLowerCase()
    );

    if (exists) {
        alert("This member already exists.");
        return;
    }

    members.push(name);

    input.value = "";

    saveData();
    displayApp();

});


// ----------------------------------
// REMOVE MEMBER
// ----------------------------------

function removeMember(name) {

    let hasExpenses = expenses.some(expense => expense.payer === name);

    if (hasExpenses) {
        alert("This member has paid expenses. Delete those expenses first.");
        return;
    }

    let confirmDelete = confirm("Remove " + name + " from the group?");

    if (!confirmDelete) return;

    members = members.filter(member => member !== name);

    saveData();
    displayApp();

}


// ----------------------------------
// ADD EXPENSE
// ----------------------------------

document.getElementById("expense-form").addEventListener("submit", function(event) {

    event.preventDefault();

    let description = document.getElementById("expense-desc").value.trim();

    let amount = Number(document.getElementById("expense-amount").value);

    let payer = document.getElementById("expense-paid-by").value;

    if (members.length === 0) {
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

    if (!members.includes(payer)) {
        alert("Please select who paid.");
        return;
    }

    let amountInPaise = Math.round(amount * 100);

    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
        alert("Please enter a valid amount.");
        return;
    }

    expenses.push({
        id: Date.now() + "-" + Math.random(),
        description: description,
        amount: amountInPaise,
        payer: payer
    });

    document.getElementById("expense-form").reset();

    saveData();
    displayApp();

});


// ----------------------------------
// DELETE EXPENSE
// ----------------------------------

function deleteExpense(id) {

    if (!confirm("Delete this expense?")) return;

    expenses = expenses.filter(expense => expense.id !== id);

    saveData();
    displayApp();

}


// ----------------------------------
// QUICK CATEGORY BUTTONS
// ----------------------------------

document.querySelectorAll(".category-btn").forEach(button => {

    button.addEventListener("click", function() {

        document.getElementById("expense-desc").value =
            this.dataset.category;

        document.querySelectorAll(".category-btn").forEach(btn => {
            btn.classList.remove("bg-brand-50", "text-brand-800", "border-brand-200");
            btn.classList.add("bg-slate-50", "text-slate-700", "border-slate-200");
        });

        this.classList.remove("bg-slate-50", "text-slate-700", "border-slate-200");
        this.classList.add("bg-brand-50", "text-brand-800", "border-brand-200");

    });

});


// ----------------------------------
// CALCULATE BALANCES
// ----------------------------------

function calculateBalances() {

    let total = expenses.reduce((sum, expense) => {
        return sum + expense.amount;
    }, 0);

    let balances = {};

    members.forEach(name => {
        balances[name] = 0;
    });

    if (members.length === 0) {
        return { total, balances, transfers: [] };
    }

    // Split total into whole paise.
    // Any extra paise is assigned one by one.
    let baseShare = Math.floor(total / members.length);
    let remainder = total % members.length;

    members.forEach((name, index) => {

        let share = baseShare + (index < remainder ? 1 : 0);

        balances[name] -= share;

    });

    // Add the amount paid by each member.
    expenses.forEach(expense => {

        if (members.includes(expense.payer)) {
            balances[expense.payer] += expense.amount;
        }

    });


    // Separate debtors and creditors.
    let debtors = [];
    let creditors = [];

    members.forEach(name => {

        if (balances[name] < 0) {

            debtors.push({
                name: name,
                amount: -balances[name]
            });

        } else if (balances[name] > 0) {

            creditors.push({
                name: name,
                amount: balances[name]
            });

        }

    });


    // Find the minimum number of suggested transfers
    let transfers = [];

    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {

        let amount = Math.min(
            debtors[i].amount,
            creditors[j].amount
        );

        if (amount > 0) {

            transfers.push({
                from: debtors[i].name,
                to: creditors[j].name,
                amount: amount
            });

        }

        debtors[i].amount -= amount;
        creditors[j].amount -= amount;

        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;

    }

    return {
        total,
        balances,
        transfers
    };

}


// ----------------------------------
// DISPLAY MEMBERS
// ----------------------------------

function displayMembers() {

    let list = document.getElementById("members-list");
    let select = document.getElementById("expense-paid-by");

    list.replaceChildren();

    select.replaceChildren();

    let defaultOption = createElement("option", "", "Select member");
    defaultOption.value = "";
    defaultOption.disabled = true;
    defaultOption.selected = true;

    select.appendChild(defaultOption);


    if (members.length === 0) {

        list.appendChild(
            createElement("p", "text-sm text-slate-400 text-center py-5",
                "No members yet. Add your first friend!")
        );

    }


    members.forEach(name => {

        let item = createElement(
            "div",
            "flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
        );

        let left = createElement("div", "flex items-center gap-3");

        let initials = createElement(
            "div",
            "w-10 h-10 rounded-full bg-emerald-100 text-brand-800 font-bold text-sm flex items-center justify-center",
            name.slice(0, 2).toUpperCase()
        );

        let details = createElement("div");

        details.appendChild(
            createElement("p", "text-sm font-semibold text-slate-900", name)
        );

        details.appendChild(
            createElement("p", "text-xs text-slate-400", "Group member")
        );

        left.append(initials, details);

        let removeButton = createElement(
            "button",
            "text-xs text-rose-500 hover:text-rose-700 font-semibold px-2 py-1",
            "Remove"
        );

        removeButton.type = "button";

        removeButton.addEventListener("click", () => removeMember(name));

        item.append(left, removeButton);

        list.appendChild(item);


        let option = createElement("option", "", name);
        option.value = name;

        select.appendChild(option);

    });


    document.getElementById("badge-count").textContent =
        members.length + (members.length === 1 ? " member" : " members");

    document.getElementById("stat-member-count").textContent =
        members.length;

}


// ----------------------------------
// DISPLAY EXPENSES
// ----------------------------------

function displayExpenses() {

    let list = document.getElementById("expenses-list");

    list.replaceChildren();

    document.getElementById("expense-count").textContent =
        expenses.length + (expenses.length === 1 ? " entry" : " entries");


    if (expenses.length === 0) {

        list.appendChild(
            createElement("p", "text-sm text-slate-400 text-center py-6",
                "No expenses yet. Add your first one!")
        );

        return;
    }


    // Latest expense first
    [...expenses].reverse().forEach(expense => {

        let item = createElement(
            "div",
            "flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100"
        );

        let details = createElement("div", "min-w-0");

        details.appendChild(
            createElement("p", "font-semibold text-sm text-slate-900 break-words",
                expense.description)
        );

        details.appendChild(
            createElement("p", "text-xs text-slate-500 mt-1",
                "Paid by " + expense.payer)
        );

        let right = createElement("div", "text-right shrink-0");

        right.appendChild(
            createElement("p", "font-bold text-brand-700",
                formatMoney(expense.amount))
        );

        let deleteButton = createElement(
            "button",
            "text-xs text-rose-500 hover:text-rose-700 mt-1",
            "Delete"
        );

        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
            deleteExpense(expense.id);
        });

        right.appendChild(deleteButton);

        item.append(details, right);

        list.appendChild(item);

    });

}


// ----------------------------------
// DISPLAY SETTLEMENTS
// ----------------------------------

function displaySettlements(result) {

    let container = document.getElementById("settlement-container");

    let status = document.getElementById("settlement-status");

    container.replaceChildren();

    let transfers = result.transfers;


    if (members.length === 0 || expenses.length === 0) {

        container.appendChild(
            createElement("p", "text-sm text-slate-400 text-center py-6",
                "Add members and expenses to see suggested settlements.")
        );

        status.textContent = "Waiting for expenses";

        return;
    }


    if (transfers.length === 0) {

        container.appendChild(
            createElement("div",
                "p-6 rounded-xl bg-brand-50 text-center border border-brand-100")
        );

        container.lastChild.appendChild(
            createElement("p", "text-2xl mb-2", "🎉")
        );

        container.lastChild.appendChild(
            createElement("p", "font-bold text-brand-800",
                "Everyone is settled up!")
        );

        container.lastChild.appendChild(
            createElement("p", "text-sm text-brand-700 mt-1",
                "No payments are needed right now.")
        );

        status.textContent = "All settled";

        return;
    }


    status.textContent = transfers.length + " transfer(s) needed";


    transfers.forEach(transfer => {

        let card = createElement(
            "div",
            "flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50/60 border border-emerald-100"
        );

        let details = createElement("div");

        details.appendChild(
            createElement("p", "text-sm text-slate-800",
                transfer.from + " pays " + transfer.to)
        );

        details.appendChild(
            createElement("p", "text-xs text-slate-500 mt-1",
                "Suggested payment")
        );

        let amount = createElement(
            "p",
            "text-xl font-extrabold text-brand-700",
            formatMoney(transfer.amount)
        );

        card.append(details, amount);

        container.appendChild(card);

    });

}


// ----------------------------------
// UPDATE SUMMARY CARDS
// ----------------------------------

function displayStats(result) {

    document.getElementById("stat-total-spend").textContent =
        formatMoney(result.total);

    document.getElementById("stat-expense-count").textContent =
        expenses.length + (expenses.length === 1
            ? " expense recorded"
            : " expenses recorded");


    let unsettled = result.transfers.reduce((sum, transfer) => {
        return sum + transfer.amount;
    }, 0);

    document.getElementById("stat-unsettled").textContent =
        formatMoney(unsettled);

    document.getElementById("stat-transfer-count").textContent =
        result.transfers.length +
        (result.transfers.length === 1
            ? " transfer needed"
            : " transfers needed");

}


// ----------------------------------
// MAIN DISPLAY FUNCTION
// ----------------------------------

function displayApp() {

    let result = calculateBalances();

    displayMembers();
    displayExpenses();
    displaySettlements(result);
    displayStats(result);

}


// ----------------------------------
// START APPLICATION
// ----------------------------------

displayApp();
