const details = document.querySelector('#details');
const items = document.querySelector('#items');
const template = document.querySelector('#item-template');
const addButton = document.querySelector('#add-item');
const settings = document.querySelector('#estimate-settings');
const discount = settings.querySelector('[name="discount"]');
const vat = settings.querySelector('[name="vat"]');
const currency = settings.querySelector('[name="currency"]');
const priceCurrency = document.querySelector('#price-currency');
const subtotal = document.querySelector('#subtotal');
const discountAmount = document.querySelector('#discount-amount');
const discountedSubtotal = document.querySelector('#discounted-subtotal');
const vatAmount = document.querySelector('#vat-amount');
const total = document.querySelector('#total');
const storageKey = 'smeta.estimate';
const amountFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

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
      settings: readFields(settings),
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
  const amount = Number.isFinite(value) && Math.abs(value) >= 0.5 ? value : 0;
  return `${amountFormat.format(amount)} ${currency.value}`;
}

function updateSummaryRow(element, value) {
  element.textContent = formatMoney(value);
  element.parentElement.hidden = !Number.isFinite(value) || Math.abs(value) < 0.5;
}

function recalculate() {
  let sum = 0;
  priceCurrency.textContent = currency.value;

  for (const row of items.rows) {
    const quantity = readNumber(row.querySelector('[name="quantity"]').value);
    const price = readNumber(row.querySelector('[name="price"]').value);
    const product = quantity * price;
    const amount = Number.isFinite(product) ? Number(product.toFixed(2)) : 0;
    row.querySelector('.price-currency').textContent = currency.value;
    row.querySelector('.line-total').textContent = formatMoney(amount);
    sum += amount;
  }

  const discountValue = sum * (readNumber(discount.value) / 100);
  const discountedSum = sum - discountValue;
  const vatValue = discountedSum * (readNumber(vat.value) / 100);
  subtotal.textContent = formatMoney(sum);
  updateSummaryRow(discountAmount, -discountValue);
  updateSummaryRow(discountedSubtotal, discountedSum);
  updateSummaryRow(vatAmount, vatValue);

  const formattedTotal = formatMoney(discountedSum + vatValue);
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
  recalculate();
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

settings.addEventListener('input', () => {
  recalculate();
  saveEstimate();
});

const saved = readEstimate();
details.querySelector('[name="date"]').value = today();

for (const field of details.querySelectorAll('[name]')) {
  const value = saved?.details?.[field.name];
  if (typeof value === 'string') field.value = value;
}

for (const field of [discount, vat]) {
  const value = saved?.settings?.[field.name];
  if (typeof value === 'string') field.value = value;
}

if (Array.from(currency.options).some((option) => option.value === saved?.settings?.currency)) {
  currency.value = saved.settings.currency;
}

const savedItems = Array.isArray(saved?.items) ? saved.items : [{}];
savedItems.forEach(addItem);
recalculate();
