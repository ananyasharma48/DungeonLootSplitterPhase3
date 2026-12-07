const STORAGE_KEY = "lootSplitterState";

const loot = [];
let partySize = 1;

// The input can temporarily be blank. partySize holds the last valid number.
const partySizeInput = document.getElementById("partySize");
const partyMessage = document.getElementById("partyMessage");
const lootForm = document.getElementById("lootForm");
const lootName = document.getElementById("lootName");
const lootValue = document.getElementById("lootValue");
const quantityInput = document.getElementById("quantity");
const lootError = document.getElementById("lootError");

const noLootMessage = document.getElementById("noLootMessage");
const tableContainer = document.getElementById("tableContainer");
const lootRows = document.getElementById("lootRows");
const runningTotalRow = document.getElementById("runningTotalRow");
const runningTotal = document.getElementById("runningTotal");

const splitButton = document.getElementById("splitButton");
const splitResults = document.getElementById("splitResults");
const splitTotal = document.getElementById("splitTotal");
const memberShare = document.getElementById("memberShare");
const resetButton = document.getElementById("resetButton");

function isPositiveWholeNumber(value) {
  return Number.isSafeInteger(value) && value >= 1;
}

function saveState() {
  // One saved object keeps the inventory and party size together.
  const state = { loot, partySize };
  const savedText = JSON.stringify(state);
  localStorage.setItem(STORAGE_KEY, savedText);
}

function isValidLootItem(item) {
  return (
    item !== null &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    typeof item.name === "string" &&
    item.name.trim() !== "" &&
    Number.isFinite(item.value) &&
    item.value >= 0 &&
    isPositiveWholeNumber(item.quantity)
  );
}

function restoreState() {
  // Restoration starts from defaults, even when there is no usable save.
  loot.length = 0;
  partySize = 1;
  const savedText = localStorage.getItem(STORAGE_KEY);

  if (savedText !== null) {
    let parsed = null;

    try {
      parsed = JSON.parse(savedText);
    } catch {
      // Malformed JSON leaves parsed as null, so the defaults stay in place.
    }

    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Array.isArray(parsed.loot)
    ) {
      // Validate entries individually so one damaged item doesn't erase the rest.
      for (const item of parsed.loot) {
        if (isValidLootItem(item)) {
          loot.push({
            name: item.name.trim(),
            value: item.value,
            quantity: item.quantity
          });
        }
      }

      if (isPositiveWholeNumber(parsed.partySize)) {
        partySize = parsed.partySize;
      }
    }
  }

  // Set a breakpoint on this line to inspect restored state before rendering.
  partySizeInput.value = String(partySize);
}

function addLoot(event) {
  event.preventDefault();

  const name = lootName.value.trim();
  const value = lootValue.valueAsNumber;
  const quantity = quantityInput.valueAsNumber;

  // Validate the item before changing the array. Party size is independent.
  if (name === "") {
    lootError.textContent = "Enter a loot name.";
    lootName.focus();
    return;
  }

  // valueAsNumber gives NaN for a blank field and preserves a valid zero.
  if (!Number.isFinite(value) || value < 0 || !lootValue.validity.valid) {
    lootError.textContent = "Enter a value of zero or more in increments of 0.01.";
    lootValue.focus();
    return;
  }

  if (!isPositiveWholeNumber(quantity) || !quantityInput.validity.valid) {
    lootError.textContent = "Enter a whole-number quantity of at least 1.";
    quantityInput.focus();
    return;
  }

  loot.push({ name, value, quantity });
  saveState();
  updateUI();

  lootError.textContent = "";
  lootForm.reset();
  lootName.focus();
}

function removeLoot(index) {
  loot.splice(index, 1);
  saveState();
  updateUI();

  // The clicked button disappeared. Give keyboard users a place to continue.
  if (loot.length === 0) {
    lootName.focus();
  } else {
    const nextIndex = Math.min(index, loot.length - 1);
    const nextRow = lootRows.children[nextIndex];
    nextRow.lastElementChild.firstElementChild.focus();
  }
}

function changePartySize() {
  const enteredSize = partySizeInput.valueAsNumber;

  if (
    partySizeInput.validity.valid &&
    isPositiveWholeNumber(enteredSize) &&
    enteredSize !== partySize
  ) {
    partySize = enteredSize;
    saveState();
  }

  // Even a temporary blank must hide the split and disable the button.
  updateUI();
}

function resetAll() {
  loot.length = 0;
  partySize = 1;
  partySizeInput.value = String(partySize);

  lootForm.reset();
  lootError.textContent = "";

  // Saving an empty inventory here would immediately recreate the key.
  localStorage.removeItem(STORAGE_KEY);
  updateUI();
}

function updateUI() {
  // Sum in cents to avoid accumulating decimal rounding errors.
  let totalCents = 0;

  for (let i = 0; i < loot.length; i++) {
    const item = loot[i];
    const unitCents = Math.round(item.value * 100);
    totalCents += unitCents * item.quantity;
  }

  const total = totalCents / 100;

  // Rebuild from the array so each Remove button refers to its current row.
  lootRows.replaceChildren();

  for (let i = 0; i < loot.length; i++) {
    const item = loot[i];
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = item.name;

    const valueCell = document.createElement("td");
    valueCell.textContent = "$" + item.value.toFixed(2);

    const quantityCell = document.createElement("td");
    quantityCell.textContent = item.quantity;

    const actionCell = document.createElement("td");
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-button";
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${item.name}, row ${i + 1}`);

    removeButton.addEventListener("click", function () {
      removeLoot(i);
    });

    actionCell.appendChild(removeButton);
    row.appendChild(nameCell);
    row.appendChild(valueCell);
    row.appendChild(quantityCell);
    row.appendChild(actionCell);
    lootRows.appendChild(row);
  }

  // Inventory visibility depends on item count. A zero-value item still counts.
  if (loot.length === 0) {
    noLootMessage.classList.remove("hidden");
    tableContainer.classList.add("hidden");
    runningTotalRow.classList.add("hidden");
    runningTotal.textContent = "";
  } else {
    noLootMessage.classList.add("hidden");
    tableContainer.classList.remove("hidden");
    runningTotalRow.classList.remove("hidden");
    runningTotal.textContent = total.toFixed(2);
  }

  // Check the visible field because it can differ from the last saved size.
  const members = partySizeInput.valueAsNumber;
  const validParty =
    partySizeInput.validity.valid && isPositiveWholeNumber(members);

  if (
    !validParty &&
    (loot.length > 0 || partySizeInput.value !== "" || partySizeInput.validity.badInput)
  ) {
    partyMessage.textContent = "Enter a whole number of at least 1 to split the loot.";
  } else {
    partyMessage.textContent = "";
  }

  if (loot.length > 0 && validParty) {
    splitTotal.textContent = total.toFixed(2);
    memberShare.textContent = (total / members).toFixed(2);
    splitResults.classList.remove("hidden");
    splitButton.disabled = false;
  } else {
    splitResults.classList.add("hidden");
    splitTotal.textContent = "";
    memberShare.textContent = "";
    splitButton.disabled = true;
  }
}

// Form submission supports both the Add Loot button and the Enter key.
lootForm.addEventListener("submit", addLoot);
partySizeInput.addEventListener("input", changePartySize);
splitButton.addEventListener("click", updateUI);
resetButton.addEventListener("click", resetAll);

// The deferred script can access the inputs before the first render.
restoreState();
updateUI();