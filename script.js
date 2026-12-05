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
const totalWords = document.querySelector('#total-words');
const comment = document.querySelector('#comment');
const printTitle = document.querySelector('#print-title');
const numberField = details.querySelector('[name="number"]');
const dateField = details.querySelector('[name="date"]');
const copyEstimateButton = document.querySelector('#copy-estimate');
const copyEstimateStatus = document.querySelector('#copy-estimate-status');
const copyStatus = document.querySelector('#copy-status');
const copyFallback = document.querySelector('#copy-fallback');
const copyText = document.querySelector('#copy-text');
const storageKey = 'smeta.estimate';
const amountFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const printNumberFormat = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 21 });
let copyAttempt = 0;
let copyStatusTimer;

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
      comment: comment.value,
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

function readDiscountRate() {
  return Math.min(100, Math.max(0, readNumber(discount.value)));
}

function normalizeDiscount() {
  const rate = readDiscountRate();
  if (rate === 0 || rate === 100) discount.value = String(rate);
}

function formatMoney(value) {
  const amount = Number.isFinite(value) && Math.abs(value) >= 0.5 ? value : 0;
  return `${amountFormat.format(amount)} ${currency.value}`;
}

function formatTotalWords(value) {
  const amount = Math.round(Math.abs(value));
  if (currency.value !== '₸' || !Number.isFinite(amount) || amount === 0 || amount > 999_999_999) return '';

  const units = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать',
    'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят',
    'восемьдесят', 'девяносто'];
  const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот',
    'восемьсот', 'девятьсот'];
  const thousandUnits = ['', 'одна', 'две', ...units.slice(3)];
  const groups = [
    { value: Math.floor(amount / 1_000_000), units, forms: ['миллион', 'миллиона', 'миллионов'] },
    { value: Math.floor(amount / 1_000) % 1_000, units: thousandUnits, forms: ['тысяча', 'тысячи', 'тысяч'] },
    { value: amount % 1_000, units },
  ];
  const words = value < 0 ? ['минус'] : [];

  for (const group of groups) {
    if (!group.value) continue;

    const lastTwo = group.value % 100;
    const lastDigit = lastTwo % 10;
    const isTeen = lastTwo >= 10 && lastTwo <= 19;
    words.push(hundreds[Math.floor(group.value / 100)]);
    if (isTeen) {
      words.push(teens[lastDigit]);
    } else {
      words.push(tens[Math.floor(lastTwo / 10)], group.units[lastDigit]);
    }

    if (group.forms) {
      const form = isTeen || lastDigit === 0 || lastDigit >= 5 ? 2 : lastDigit === 1 ? 0 : 1;
      words.push(group.forms[form]);
    }
  }

  words.push('тенге');
  const phrase = words.filter(Boolean).join(' ');
  return phrase[0].toUpperCase() + phrase.slice(1);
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

  const discountValue = sum * (readDiscountRate() / 100);
  const discountedSum = sum - discountValue;
  const vatValue = discountedSum * (readNumber(vat.value) / 100);
  subtotal.textContent = formatMoney(sum);
  updateSummaryRow(discountAmount, -discountValue);
  updateSummaryRow(discountedSubtotal, discountedSum);
  updateSummaryRow(vatAmount, vatValue);

  const totalValue = discountedSum + vatValue;
  const formattedTotal = formatMoney(totalValue);
  if (total.value !== formattedTotal) total.value = formattedTotal;

  totalWords.textContent = formatTotalWords(totalValue);
  totalWords.parentElement.hidden = !totalWords.textContent;
}

function addItem(values = {}) {
  const row = template.content.firstElementChild.cloneNode(true);

  for (const field of row.querySelectorAll('[name]')) {
    if (typeof values?.[field.name] === 'string') field.value = values[field.name];
  }

  items.append(row);
  return row;
}

function estimateTitle() {
  const date = dateField.value.split('-').reverse().join('.');
  return `Смета № ${numberField.value.trim() || '—'} от ${date || '—'}`;
}

function preparePrint() {
  recalculate();
  printTitle.textContent = estimateTitle();

  const fields = document.querySelectorAll(
    '#details label:not(.screen-only) input, #items input, #items select, #comment'
  );
  for (const field of fields) {
    let value = field.nextElementSibling;
    if (!value) {
      value = document.createElement('span');
      value.className = 'print-only print-value';
      field.after(value);
    }
    value.textContent = field.inputMode === 'decimal'
      ? printNumberFormat.format(readNumber(field.value) || 0)
      : field.value;
  }
}

function clearCopyFeedback() {
  clearTimeout(copyStatusTimer);
  copyEstimateStatus.textContent = '';
  copyStatus.textContent = '';
  copyFallback.hidden = true;
  copyText.value = '';
}

function newEstimate() {
  if (!window.confirm('Создать новую смету? Текущий черновик будет удалён.')) return;

  const currentNumber = numberField.value.trim();
  const digits = currentNumber.match(/\d+$/)?.[0];
  const nextNumber = digits
    ? currentNumber.slice(0, -digits.length) + String(BigInt(digits) + 1n).padStart(digits.length, '0')
    : '1';

  for (const field of details.querySelectorAll('input:not([name="sender"])')) {
    field.value = field.defaultValue;
  }
  numberField.value = nextNumber;
  dateField.value = today();
  discount.value = discount.defaultValue;
  vat.value = vat.defaultValue;
  currency.selectedIndex = 0;
  comment.value = comment.defaultValue;
  items.replaceChildren();
  addItem();
  copyAttempt += 1;
  clearCopyFeedback();
  recalculate();
  saveEstimate();
  details.querySelector('input').focus();
}

function estimateText(includeBreakdown) {
  recalculate();
  const lines = [estimateTitle()];

  for (const row of items.rows) {
    const name = row.querySelector('[name="name"]').value.trim();
    const quantity = row.querySelector('[name="quantity"]').value;
    const unit = row.querySelector('[name="unit"]').value;
    const price = row.querySelector('[name="price"]').value;
    if (!name && !quantity.trim() && !price.trim()) continue;

    const formattedQuantity = printNumberFormat.format(readNumber(quantity) || 0);
    const lineTotal = row.querySelector('.line-total').textContent;
    lines.push(`• ${name || 'Без названия'} — ${formattedQuantity} ${unit} × ${formatMoney(readNumber(price))} = ${lineTotal}`);
  }

  const discountRate = readDiscountRate();
  const vatRate = readNumber(vat.value);
  if (includeBreakdown) lines.push('', `Сумма без скидки: ${subtotal.textContent}`);
  if (includeBreakdown || discountRate) {
    lines.push(`Скидка (${printNumberFormat.format(discountRate)}%): ${discountAmount.textContent}`);
  }
  if (vatRate) lines.push(`НДС (${printNumberFormat.format(vatRate)}%): ${vatAmount.textContent}`);
  lines.push(`Итого к оплате: ${total.value}`);
  if (totalWords.textContent) lines.push(`Сумма прописью: ${totalWords.textContent}`);
  return lines.join('\n').replace(/[\u00a0\u202f]/g, ' ');
}

async function copyEstimate(includeBreakdown) {
  const attempt = ++copyAttempt;
  clearCopyFeedback();
  const message = estimateText(includeBreakdown);
  const status = includeBreakdown ? copyEstimateStatus : copyStatus;

  try {
    await navigator.clipboard.writeText(message);
  } catch {
    if (attempt !== copyAttempt) return;
    status.after(copyFallback);
    copyText.value = message;
    copyFallback.hidden = false;
    copyText.focus();
    copyText.select();

    if (!includeBreakdown) return;

    try {
      if (!document.execCommand('copy')) return;
    } catch {
      return;
    }

    clearCopyFeedback();
    copyEstimateButton.focus();
  }

  if (attempt !== copyAttempt) return;
  status.textContent = includeBreakdown ? 'Смета скопирована' : 'Скопировано ✓';
  copyStatusTimer = setTimeout(() => { status.textContent = ''; }, 2000);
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
comment.addEventListener('input', saveEstimate);
document.querySelector('#save-pdf').addEventListener('click', () => window.print());
document.querySelector('#new-estimate').addEventListener('click', newEstimate);
copyEstimateButton.addEventListener('click', () => copyEstimate(true));
document.querySelector('#copy-whatsapp').addEventListener('click', () => copyEstimate(false));
window.addEventListener('beforeprint', preparePrint);

settings.addEventListener('input', () => {
  recalculate();
  saveEstimate();
});

discount.addEventListener('change', () => {
  normalizeDiscount();
  saveEstimate();
});

const saved = readEstimate();
dateField.value = today();
if (typeof saved?.comment === 'string') comment.value = saved.comment;

for (const field of details.querySelectorAll('[name]')) {
  const value = saved?.details?.[field.name];
  if (typeof value === 'string') field.value = value;
}

for (const field of [discount, vat]) {
  const value = saved?.settings?.[field.name];
  if (typeof value === 'string') field.value = value;
}
normalizeDiscount();

if (Array.from(currency.options).some((option) => option.value === saved?.settings?.currency)) {
  currency.value = saved.settings.currency;
}

const savedItems = Array.isArray(saved?.items) ? saved.items : [{}];
savedItems.forEach(addItem);
recalculate();
