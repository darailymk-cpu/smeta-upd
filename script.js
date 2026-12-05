const details = document.querySelector('#details');
const items = document.querySelector('#items');
const template = document.querySelector('#item-template');
const addButton = document.querySelector('#add-item');
const total = document.querySelector('#total');
const storageKey = 'smeta.estimate';
const amountFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function readEstimate() {
  try {
    return JSON.parse(localStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

function saveEstimate() {
  const readFields = (container) => Object.fromEntries(
    Array.from(container.querySelectorAll('[name]'), (field) => [field.name, field.value])
  );

  try {
    localStorage.setItem(storageKey, JSON.stringify({
      details: readFields(details),
      items: Array.from(items.rows, readFields),
    }));
  } catch {
    // The estimate stays editable when browser storage is unavailable.
  }
}

function readNumber(value) {
  const trimmed = value.trim();
  const validNumber = /^[+-]?(?:(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d*)?|[.,]\d+)$/;
  if (!validNumber.test(trimmed)) return 0;

  const number = Number(trimmed.replace(/[ \u00a0\u202f]/g, '').replace(',', '.'));
  return Number.isFinite(number) ? number : 0;
}

function formatMoney(value) {
  const amount = Number.isFinite(value) && value !== 0 ? value : 0;
  return `${amountFormat.format(amount)} ₸`;
}

function recalculate() {
  let sum = 0;

  for (const row of items.rows) {
    const quantity = readNumber(row.querySelector('[name="quantity"]').value);
    const price = readNumber(row.querySelector('[name="price"]').value);
    const product = quantity * price;
    const amount = Number.isFinite(product) ? Number(product.toFixed(2)) : 0;
    row.querySelector('.line-total').textContent = formatMoney(amount);
    sum += amount;
  }

  const formattedTotal = formatMoney(sum);
  if (total.value !== formattedTotal) total.value = formattedTotal;
}

function addItem(values = {}) {
  const row = template.content.firstElementChild.cloneNode(true);

  for (const field of row.querySelectorAll('[name]')) {
    if (typeof values?.[field.name] === 'string') field.value = values[field.name];
  }

  items.append(row);
  return row;
}

function addAndFocus() {
  const row = addItem();
  saveEstimate();
  row.querySelector('[name="name"]').focus();
}

addButton.addEventListener('click', addAndFocus);

items.addEventListener('keydown', (event) => {
  if (
    event.key === 'Enter' && !event.isComposing && event.target.matches('input')
    && event.target.closest('tr') === items.lastElementChild
  ) {
    event.preventDefault();
    if (!event.repeat) addAndFocus();
  }
});

items.addEventListener('click', (event) => {
  const button = event.target.closest('.remove-button');
  if (!button) return;

  const row = button.closest('tr');
  const nextRow = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  recalculate();
  saveEstimate();
  (nextRow?.querySelector('[name="name"]') || addButton).focus();
});

items.addEventListener('input', (event) => {
  if (event.target.matches('[inputmode="decimal"]')) recalculate();
  saveEstimate();
});

details.addEventListener('input', saveEstimate);

const saved = readEstimate();
details.querySelector('[name="date"]').value = today();

for (const field of details.querySelectorAll('[name]')) {
  const value = saved?.details?.[field.name];
  if (typeof value === 'string') field.value = value;
}

const savedItems = Array.isArray(saved?.items) ? saved.items : [{}];
savedItems.forEach(addItem);
recalculate();
