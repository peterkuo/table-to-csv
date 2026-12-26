'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'table-to-csv.language';
const PREFS_KEY = 'table-to-csv.prefs';
const PREFS_SCHEMA = 1;
const PREVIEW_CAP = 200;
const CANONICAL_URL = 'https://peterkuo.github.io/table-to-csv/';

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastMsg = el('toastMsg');
const toastUndo = el('toastUndo');

const inputText = el('inputText');
const formatSelect = el('formatSelect');
const detectedBadge = el('detectedBadge');
const statsText = el('statsText');
const previewScroll = el('previewScroll');
const previewTable = el('previewTable');
const emptyState = el('emptyState');
const previewFooter = el('previewFooter');
const truncatedNote = el('truncatedNote');
const showAllRowsBtn = el('showAllRowsBtn');
const restoreColsBtn = el('restoreColsBtn');

const optHeader = el('optHeader');
const optTrim = el('optTrim');
const optStripThousands = el('optStripThousands');
const optSkipEmpty = el('optSkipEmpty');
const optTranspose = el('optTranspose');

const exportCsvBtn = el('exportCsvBtn');
const copyTsvBtn = el('copyTsvBtn');
const exportTsvBtn = el('exportTsvBtn');
const exportMdBtn = el('exportMdBtn');
const exportJsonBtn = el('exportJsonBtn');

let toastTimer = 0;
let undoHandler = null;
let showAllRows = false;
let lastClearedSnapshot = null;

// Core table state (memory only — never persisted or uploaded).
const state = {
  rawHtml: '',
  detectedFormat: 'tsv',
  parsedRows: [],
  transformedRows: [],
  emptyRemoved: 0,
  excludedCols: new Set(),
  hasHeader: true,
  transpose: false,
  userTouchedHeader: false
};

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function tr(key, vars) {
  const dict = messages[currentLang()] || messages.en;
  let text = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll('{' + k + '}', String(v));
    }
  }
  return text;
}

function showToast(message, options = {}) {
  if (!toast || !toastMsg) return;
  clearTimeout(toastTimer);
  const durationMs = options.durationMs ?? (options.onUndo ? 4500 : 1800);
  undoHandler = typeof options.onUndo === 'function' ? options.onUndo : null;
  toastMsg.textContent = String(message ?? '');
  if (toastUndo) toastUndo.hidden = !undoHandler;
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  undoHandler = null;
  if (!toast) return;
  toast.classList.remove('show');
  if (toastUndo) toastUndo.hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

if (toastUndo) {
  toastUndo.onclick = () => {
    const fn = undoHandler;
    hideToast();
    if (fn) fn();
  };
}

// Defensive global error escape hatch.
window.addEventListener('error', () => {
  showToast(tr('errorGeneric'), { durationMs: 4000 });
});
window.addEventListener('unhandledrejection', () => {
  showToast(tr('errorGeneric'), { durationMs: 4000 });
});

function loadPrefs() {
  const defaults = { schemaVersion: PREFS_SCHEMA, trim: true, stripThousands: true, skipEmpty: true };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== PREFS_SCHEMA) return defaults;
    return {
      schemaVersion: PREFS_SCHEMA,
      trim: typeof parsed.trim === 'boolean' ? parsed.trim : true,
      stripThousands: typeof parsed.stripThousands === 'boolean' ? parsed.stripThousands : true,
      skipEmpty: typeof parsed.skipEmpty === 'boolean' ? parsed.skipEmpty : true
    };
  } catch {
    return defaults;
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      schemaVersion: PREFS_SCHEMA,
      trim: Boolean(optTrim.checked),
      stripThousands: Boolean(optStripThousands.checked),
      skipEmpty: Boolean(optSkipEmpty.checked)
    }));
  } catch {}
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
const savedPrefs = loadPrefs();
optTrim.checked = savedPrefs.trim;
optStripThousands.checked = savedPrefs.stripThousands;
optSkipEmpty.checked = savedPrefs.skipEmpty;

el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function formatLabel(fmt) {
  const map = {
    html: 'fmtHtml',
    tsv: 'fmtTsv',
    csv: 'fmtCsv',
    semicolon: 'fmtSemi',
    markdown: 'fmtMd',
    spaces: 'fmtSpaces'
  };
  return tr(map[fmt] || 'fmtAuto');
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle || messages.en.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';

  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  formatSelect.setAttribute('aria-label', tr('formatLabel'));
  el('cleanOptionsGroup').setAttribute('aria-label', tr('cleanOptionsLabel'));
  el('exportBar').setAttribute('aria-label', tr('exportBarLabel'));
  inputText.setAttribute('placeholder', tr('inputPlaceholder'));

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    node.textContent = t[key] ?? messages.en[key] ?? node.textContent;
  }

  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'table-to-csv', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }

  renderStatusAndTable();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

el('help').onclick = () => dialog.showModal();
el('close').onclick = () => dialog.close();
document.addEventListener('keydown', e => {
  if (e.key === '?' && !dialog.open) {
    const tag = document.activeElement?.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
    e.preventDefault();
    dialog.showModal();
  }
});

function hasWorkInProgress() {
  return state.parsedRows.length > 0 || inputText.value.trim().length > 0;
}
window.hasWorkInProgress = hasWorkInProgress;

function reparse(resetExclusions = false) {
  const parsed = TableParser.parseTable(inputText.value, {
    format: formatSelect.value,
    html: state.rawHtml
  });
  state.detectedFormat = parsed.format;
  state.parsedRows = parsed.rows;
  if (resetExclusions) {
    state.excludedCols.clear();
    showAllRows = false;
  }
  if (!state.userTouchedHeader) {
    state.hasHeader = parsed.suggestedHeader;
    optHeader.checked = state.hasHeader;
  }
  recompute(false);
}

function recompute(clearExclusions = false) {
  const transformed = TableParser.transformTable(state.parsedRows, {
    trim: optTrim.checked,
    stripThousands: optStripThousands.checked,
    skipEmpty: optSkipEmpty.checked,
    transpose: state.transpose
  });
  state.transformedRows = transformed.rows;
  state.emptyRemoved = transformed.emptyRemoved;

  if (clearExclusions) {
    state.excludedCols.clear();
  } else {
    for (const colIdx of [...state.excludedCols]) {
      if (colIdx >= transformed.colCount) state.excludedCols.delete(colIdx);
    }
  }
  renderStatusAndTable();
}

function getExportMatrix() {
  return TableParser.filterColumns(state.transformedRows, state.excludedCols);
}

function renderStatusAndTable() {
  const rows = state.transformedRows;
  const totalRows = rows.length;
  const totalCols = totalRows ? rows[0].length : 0;
  const keptCols = Math.max(0, totalCols - state.excludedCols.size);
  const hasInput = state.parsedRows.length > 0;

  if (hasInput) {
    detectedBadge.textContent = formatLabel(state.detectedFormat);
    statsText.textContent = tr('statsSummary', { rows: totalRows, kept: keptCols, total: totalCols });
  } else {
    detectedBadge.textContent = '';
    statsText.textContent = '';
  }

  optTranspose.setAttribute('aria-pressed', state.transpose ? 'true' : 'false');
  restoreColsBtn.hidden = !(hasInput && state.excludedCols.size > 0);

  const canExport = hasInput && totalRows > 0 && keptCols > 0;
  exportCsvBtn.disabled = !canExport;
  copyTsvBtn.disabled = !canExport;
  exportTsvBtn.disabled = !canExport;
  exportMdBtn.disabled = !canExport;
  exportJsonBtn.disabled = !canExport;

  if (!hasInput || totalRows === 0) {
    emptyState.hidden = false;
    previewTable.hidden = true;
    previewTable.textContent = '';
    previewFooter.hidden = true;
    showAllRowsBtn.hidden = true;
    return;
  }

  emptyState.hidden = true;
  previewTable.hidden = false;

  const hasHeader = optHeader.checked && totalRows >= 1;
  const dataStart = hasHeader ? 1 : 0;
  const totalDataRows = Math.max(0, totalRows - dataStart);
  const limit = showAllRows ? totalDataRows : Math.min(PREVIEW_CAP, totalDataRows);
  const isTruncated = totalDataRows > limit;

  const frag = document.createDocumentFragment();
  const thead = document.createElement('thead');
  const headTr = document.createElement('tr');
  const cornerTh = document.createElement('th');
  cornerTh.className = 'row-num';
  cornerTh.scope = 'col';
  cornerTh.textContent = '#';
  headTr.appendChild(cornerTh);

  for (let c = 0; c < totalCols; c++) {
    const th = document.createElement('th');
    th.scope = 'col';
    const excluded = state.excludedCols.has(c);
    if (excluded) th.classList.add('col-excluded');

    const label = document.createElement('label');
    label.className = 'col-toggle';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !excluded;
    const rawHeader = hasHeader ? rows[0][c] : tr('colFallback', { n: c + 1 });
    const displayHeader = rawHeader || tr('colFallback', { n: c + 1 });
    cb.setAttribute('aria-label', tr('toggleColAria', { name: displayHeader }));
    cb.dataset.colIndex = String(c);
    cb.onchange = () => {
      if (cb.checked) state.excludedCols.delete(c);
      else state.excludedCols.add(c);
      renderStatusAndTable();
    };

    const span = document.createElement('span');
    span.className = 'col-title';
    span.textContent = displayHeader;
    span.title = displayHeader;

    label.append(cb, span);
    th.appendChild(label);
    headTr.appendChild(th);
  }
  thead.appendChild(headTr);
  frag.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (let i = 0; i < limit; i++) {
    const r = dataStart + i;
    const trEl = document.createElement('tr');
    const numTd = document.createElement('td');
    numTd.className = 'row-num';
    numTd.textContent = String(i + 1);
    trEl.appendChild(numTd);

    const row = rows[r];
    for (let c = 0; c < totalCols; c++) {
      const td = document.createElement('td');
      if (state.excludedCols.has(c)) td.classList.add('col-excluded');
      td.textContent = row[c] ?? '';
      trEl.appendChild(td);
    }
    tbody.appendChild(trEl);
  }
  frag.appendChild(tbody);

  previewTable.textContent = '';
  previewTable.appendChild(frag);

  const showFooter = isTruncated || (hasInput && keptCols === 0);
  previewFooter.hidden = !showFooter;
  if (keptCols === 0) {
    truncatedNote.textContent = tr('noColsSelected');
    showAllRowsBtn.hidden = true;
  } else if (isTruncated) {
    truncatedNote.textContent = tr('previewTruncated', { shown: limit, total: totalDataRows });
    showAllRowsBtn.hidden = false;
  } else {
    truncatedNote.textContent = '';
    showAllRowsBtn.hidden = true;
  }
}

function applyPastedPayload(plain, html) {
  const hasHtmlTable = Boolean(html && TableParser.parseHtmlTable(html));
  state.rawHtml = hasHtmlTable ? html : '';
  state.userTouchedHeader = false;
  if (hasHtmlTable) {
    const parsedHtml = TableParser.parseHtmlTable(html);
    inputText.value = TableParser.toTSV(parsedHtml.rows);
    formatSelect.value = 'auto';
  } else {
    inputText.value = plain;
  }
  reparse(true);
  if (state.parsedRows.length > 0) {
    showToast(tr('parsedToast', { fmt: formatLabel(state.detectedFormat), rows: state.transformedRows.length }));
  }
}

// Intercept paste directly in textarea to preserve rich text/html tables automatically.
inputText.addEventListener('paste', e => {
  const cd = e.clipboardData;
  if (!cd) return;
  const html = cd.getData('text/html') || '';
  const plain = cd.getData('text/plain') || '';
  if (html && /<(?:table|tr|td|th)\b/i.test(html)) {
    const parsed = TableParser.parseHtmlTable(html);
    if (parsed && parsed.rows.length > 0) {
      e.preventDefault();
      applyPastedPayload(plain, html);
      return;
    }
  }
  // Plain paste: let textarea update naturally or parse immediately via microtask.
  state.rawHtml = '';
  state.userTouchedHeader = false;
  setTimeout(() => reparse(true), 0);
});

inputText.addEventListener('input', () => {
  state.rawHtml = '';
  if (!inputText.value.trim()) state.userTouchedHeader = false;
  reparse(false);
});

formatSelect.onchange = () => {
  reparse(false);
};

optHeader.onchange = () => {
  state.userTouchedHeader = true;
  state.hasHeader = optHeader.checked;
  renderStatusAndTable();
};

optTrim.onchange = () => { savePrefs(); recompute(false); };
optStripThousands.onchange = () => { savePrefs(); recompute(false); };
optSkipEmpty.onchange = () => { savePrefs(); recompute(false); };

optTranspose.onclick = () => {
  state.transpose = !state.transpose;
  recompute(true);
};

restoreColsBtn.onclick = () => {
  state.excludedCols.clear();
  renderStatusAndTable();
};

showAllRowsBtn.onclick = () => {
  showAllRows = true;
  renderStatusAndTable();
};

el('pasteBtn').onclick = async () => {
  if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
    try {
      const items = await navigator.clipboard.read();
      let html = '';
      let plain = '';
      for (const item of items) {
        if (!html && item.types.includes('text/html')) {
          html = await (await item.getType('text/html')).text();
        }
        if (!plain && item.types.includes('text/plain')) {
          plain = await (await item.getType('text/plain')).text();
        }
      }
      if (html || plain) {
        applyPastedPayload(plain, html);
        return;
      }
    } catch {}
  }
  if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    try {
      const plain = await navigator.clipboard.readText();
      if (plain) {
        applyPastedPayload(plain, '');
        return;
      }
    } catch {}
  }
  inputText.focus();
  showToast(tr('pasteManualHint'), { durationMs: 2800 });
};

const SAMPLE_HTML =
  '<table><thead><tr><th>  Item  </th><th>Region</th><th>Revenue (TWD)</th><th>YoY</th><th>Internal Note</th></tr></thead>' +
  '<tbody>' +
  '<tr><td>  Taiwan Oolong  </td><td>Taipei, Taiwan</td><td>NT$12,450</td><td>+18.5%</td><td>keep-check</td></tr>' +
  '<tr><td></td><td></td><td></td><td></td><td></td></tr>' +
  '<tr><td>Sun Cake Box</td><td>Taichung, Taiwan</td><td>NT$8,900</td><td>+9.2%</td><td>ok</td></tr>' +
  '<tr><td>Pineapple Pastry</td><td>Tainan, Taiwan</td><td>(1,250)</td><td>-2.4%</td><td>refund</td></tr>' +
  '<tr><td>Drip Coffee Bag</td><td>Kaohsiung, Taiwan</td><td>NT$1,054,320</td><td>+31.0%</td><td>wholesale</td></tr>' +
  '</tbody></table>';

el('sampleBtn').onclick = () => {
  formatSelect.value = 'auto';
  state.transpose = false;
  state.userTouchedHeader = false;
  applyPastedPayload('', SAMPLE_HTML);
  previewScroll.scrollTop = 0;
};

el('clearBtn').onclick = () => {
  if (!inputText.value && !state.rawHtml && !state.parsedRows.length) return;
  lastClearedSnapshot = {
    text: inputText.value,
    rawHtml: state.rawHtml,
    format: formatSelect.value,
    hasHeader: optHeader.checked,
    userTouchedHeader: state.userTouchedHeader,
    transpose: state.transpose,
    excludedCols: new Set(state.excludedCols)
  };
  inputText.value = '';
  state.rawHtml = '';
  state.parsedRows = [];
  state.transformedRows = [];
  state.excludedCols.clear();
  state.transpose = false;
  state.userTouchedHeader = false;
  formatSelect.value = 'auto';
  showAllRows = false;
  renderStatusAndTable();
  showToast(tr('clearedToast'), {
    durationMs: 4500,
    onUndo: () => {
      if (!lastClearedSnapshot) return;
      const snap = lastClearedSnapshot;
      lastClearedSnapshot = null;
      inputText.value = snap.text;
      state.rawHtml = snap.rawHtml;
      formatSelect.value = snap.format;
      state.transpose = snap.transpose;
      state.userTouchedHeader = snap.userTouchedHeader;
      optHeader.checked = snap.hasHeader;
      reparse(false);
      state.excludedCols = new Set(snap.excludedCols);
      renderStatusAndTable();
    }
  });
};

function timestampTag() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

function downloadFile(content, ext, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', 'table-to-csv-' + timestampTag() + '.' + ext);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text, okMsg) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
      return true;
    }
  } catch {}
  try {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.setAttribute('readonly', '');
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    const ok = document.execCommand('copy');
    tmp.remove();
    if (ok) {
      showToast(okMsg);
      return true;
    }
  } catch {}
  showToast(tr('copyFailed'));
  return false;
}

exportCsvBtn.onclick = () => {
  const matrix = getExportMatrix();
  if (!matrix.length) return;
  downloadFile(TableParser.toCSV(matrix, true), 'csv', 'text/csv;charset=utf-8');
  showToast(tr('exportedToast', { fmt: 'CSV (UTF-8 BOM)' }));
};

copyTsvBtn.onclick = () => {
  const matrix = getExportMatrix();
  if (!matrix.length) return;
  copyText(TableParser.toTSV(matrix), tr('copiedTsvToast'));
};

exportTsvBtn.onclick = () => {
  const matrix = getExportMatrix();
  if (!matrix.length) return;
  downloadFile(TableParser.toTSV(matrix), 'tsv', 'text/tab-separated-values;charset=utf-8');
  showToast(tr('exportedToast', { fmt: 'TSV' }));
};

exportMdBtn.onclick = () => {
  const matrix = getExportMatrix();
  if (!matrix.length) return;
  downloadFile(TableParser.toMarkdown(matrix, optHeader.checked), 'md', 'text/markdown;charset=utf-8');
  showToast(tr('exportedToast', { fmt: 'Markdown' }));
};

exportJsonBtn.onclick = () => {
  const matrix = getExportMatrix();
  if (!matrix.length) return;
  downloadFile(TableParser.toJSON(matrix, optHeader.checked), 'json', 'application/json;charset=utf-8');
  showToast(tr('exportedToast', { fmt: 'JSON' }));
};

el('shareAppBtn').onclick = () => {
  copyText(CANONICAL_URL, tr('linkCopiedToast'));
};

translate();
