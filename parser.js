'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TableParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_COLSPAN = 200;
  const MAX_ROWSPAN = 1000;
  const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;
  const CURRENCY_PREFIX = '(?:NT\\$|US\\$|HK\\$|TW\\$|CA\\$|A\\$|S\\$|[$€£¥￥₩₹])';
  const CURRENCY_SUFFIX = '(?:USD|TWD|NTD|EUR|GBP|JPY|CNY|RMB|HKD|KRW|SGD|AUD|CAD|元|%)';
  const GROUPED_NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?';
  const NUM_WITH_COMMAS_RE = new RegExp(
    '^([+\\-−]?\\s*' + CURRENCY_PREFIX + '?\\s*[+\\-−]?)(' + GROUPED_NUM + ')(\\s*' + CURRENCY_SUFFIX + '?)?$',
    'i'
  );
  const ACCT_PAREN_RE = new RegExp(
    '^\\(\\s*(' + CURRENCY_PREFIX + '?\\s*)(' + GROUPED_NUM + ')(\\s*' + CURRENCY_SUFFIX + '?)?\\s*\\)$',
    'i'
  );
  const PLAIN_NUMBER_RE = /^[+\-−]?\s*(?:NT\$|US\$|HK\$|TW\$|CA\$|A\$|S\$|[$€£¥￥₩₹])?\s*[+\-−]?\d[\d,]*(?:\.\d+)?\s*%?$/i;
  const MD_SEP_CELL_RE = /^:?-{2,}:?$/;
  const ASCII_RULE_RE = /^\s*[+┌┬┐├┼┤└┴┘═─\-=+|│║\s]+\s*$/;
  const HAS_RULE_CHARS_RE = /[+┌┬┐├┼┤└┴┘─═\-=]{3,}/;

  function normalizeLineEndings(text) {
    return String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  }

  function rectangularize(rows) {
    let maxCols = 0;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].length > maxCols) maxCols = rows[i].length;
    }
    return rows.map(r => {
      if (r.length === maxCols) return r.slice();
      const copy = r.slice();
      while (copy.length < maxCols) copy.push('');
      return copy;
    });
  }

  function extractCellText(cell) {
    const clone = cell.cloneNode(true);
    const junk = clone.querySelectorAll('script, style, noscript');
    for (const node of junk) node.remove();
    const breaks = clone.querySelectorAll('br');
    for (const br of breaks) br.replaceWith('\n');
    const blocks = clone.querySelectorAll('p, div, li');
    for (let i = 0; i < blocks.length; i++) {
      if (i > 0 && blocks[i].parentNode) {
        blocks[i].parentNode.insertBefore(clone.ownerDocument.createTextNode('\n'), blocks[i]);
      }
    }
    return String(clone.textContent ?? '').replace(/\u00A0/g, ' ').replace(ZERO_WIDTH_RE, '');
  }

  function tableElementToRows(table) {
    const sections = [];
    const thead = table.querySelectorAll(':scope > thead > tr');
    const tbodies = table.querySelectorAll(':scope > tbody > tr');
    const direct = table.querySelectorAll(':scope > tr');
    const tfoot = table.querySelectorAll(':scope > tfoot > tr');
    for (const tr of thead) sections.push({ tr, inHead: true });
    for (const tr of tbodies) sections.push({ tr, inHead: false });
    for (const tr of direct) sections.push({ tr, inHead: false });
    for (const tr of tfoot) sections.push({ tr, inHead: false });
    const rowsData = sections.length ? sections : [...table.querySelectorAll('tr')].map(tr => ({ tr, inHead: false }));

    const grid = [];
    let firstRowHasHeaderTag = false;
    for (let r = 0; r < rowsData.length; r++) {
      const { tr, inHead } = rowsData[r];
      if (!grid[r]) grid[r] = [];
      let c = 0;
      const cells = [...tr.children].filter(el => el.tagName === 'TD' || el.tagName === 'TH');
      if (r === 0 && (inHead || (cells.length > 0 && cells.every(el => el.tagName === 'TH')))) {
        firstRowHasHeaderTag = true;
      }
      for (const cell of cells) {
        while (grid[r][c] !== undefined) c++;
        const rawText = extractCellText(cell);
        const colSpan = Math.min(MAX_COLSPAN, Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1));
        const rowSpan = Math.min(MAX_ROWSPAN, Math.max(1, parseInt(cell.getAttribute('rowspan') || '1', 10) || 1));
        for (let dr = 0; dr < rowSpan; dr++) {
          const rr = r + dr;
          if (!grid[rr]) grid[rr] = [];
          for (let dc = 0; dc < colSpan; dc++) {
            const cc = c + dc;
            grid[rr][cc] = rawText;
          }
        }
        c += colSpan;
      }
    }
    const cleanRows = grid.map(row => row.map(v => (v === undefined ? '' : v)));
    return { rows: rectangularize(cleanRows), firstRowHasHeaderTag };
  }

  function parseHtmlTable(html) {
    if (!html || !/<(?:table|tr|td|th)\b/i.test(html)) return null;
    if (typeof DOMParser === 'undefined') return null;
    let source = String(html);
    if (!/<table\b/i.test(source)) {
      source = '<table><tbody>' + (/<tr\b/i.test(source) ? source : '<tr>' + source + '</tr>') + '</tbody></table>';
    }
    const doc = new DOMParser().parseFromString(source, 'text/html');
    const tables = [...doc.querySelectorAll('table')];
    if (!tables.length) return null;
    let best = null;
    let bestScore = 0;
    for (const table of tables) {
      const parsed = tableElementToRows(table);
      const rCount = parsed.rows.length;
      const cCount = rCount ? parsed.rows[0].length : 0;
      const nonEmpty = parsed.rows.reduce((sum, row) => sum + row.filter(v => v.trim() !== '').length, 0);
      const hasNested = table.querySelector('table') !== null;
      const score = nonEmpty * 10 + (rCount * cCount) - (hasNested ? 100000 : 0);
      if (nonEmpty > 0 && (best === null || score > bestScore)) {
        best = parsed;
        bestScore = score;
      }
    }
    if (!best || !best.rows.length) return null;
    return { format: 'html', rows: best.rows, headerHint: best.firstRowHasHeaderTag };
  }

  function parseDelimited(text, delimiter) {
    const input = normalizeLineEndings(text);
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (inQuotes) {
        if (ch === '"') {
          if (input[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"' && field.length === 0) {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    // Remove single trailing completely-empty line artifact from final newline.
    while (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') {
      rows.pop();
    }
    return rectangularize(rows);
  }

  function splitMarkdownRow(line, sepChar) {
    const trimmed = line.trim();
    const cells = [];
    let cur = '';
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '\\' && trimmed[i + 1] === sepChar) {
        cur += sepChar;
        i++;
      } else if (ch === sepChar) {
        cells.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur);
    if (trimmed.startsWith(sepChar) && cells.length > 1) cells.shift();
    if (trimmed.endsWith(sepChar) && !trimmed.endsWith('\\' + sepChar) && cells.length > 1) cells.pop();
    return cells.map(c => c.trim());
  }

  function isMarkdownSeparatorLine(line, sepChar) {
    if (!line.includes('-') || !line.includes(sepChar)) {
      return /^:?-{2,}:?$/.test(line.trim());
    }
    const parts = splitMarkdownRow(line, sepChar);
    return parts.length >= 1 && parts.every(p => MD_SEP_CELL_RE.test(p.replace(/\s+/g, '')));
  }

  function parseMarkdownTable(text) {
    const lines = normalizeLineEndings(text).split('\n').filter(l => l.trim() !== '');
    if (!lines.length) return [];
    const hasBoxBar = lines.some(l => l.includes('│') || l.includes('║'));
    const sepChar = hasBoxBar ? (lines.some(l => l.includes('│')) ? '│' : '║') : '|';
    const rows = [];
    for (const line of lines) {
      if (HAS_RULE_CHARS_RE.test(line) && ASCII_RULE_RE.test(line)) continue;
      if (isMarkdownSeparatorLine(line, sepChar)) continue;
      if (line.includes(sepChar)) {
        rows.push(splitMarkdownRow(line, sepChar));
      } else {
        rows.push([line.trim()]);
      }
    }
    return rectangularize(rows);
  }

  function parseSpaceAligned(text) {
    const lines = normalizeLineEndings(text).split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    const rows = lines.map(line => {
      if (line.trim() === '') return [''];
      return line.trim().split(/\s{2,}|\t+/);
    });
    return rectangularize(rows);
  }

  function countUnquoted(line, delim) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') i++;
        else inQuotes = !inQuotes;
      } else if (!inQuotes && ch === delim) {
        count++;
      }
    }
    return count;
  }

  function delimiterConsistencyScore(lines, delim) {
    const sample = lines.slice(0, 20);
    const counts = sample.map(l => countUnquoted(l, delim));
    const nonZero = counts.filter(c => c > 0);
    if (!nonZero.length) return 0;
    const avg = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
    const matchRatio = nonZero.length / sample.length;
    const variance = nonZero.reduce((s, c) => s + Math.abs(c - avg), 0) / nonZero.length;
    return matchRatio * (avg + 1) / (1 + variance);
  }

  function detectFormat(text, html) {
    if (html && /<(?:table|tr|td|th)\b/i.test(html)) return 'html';
    const norm = normalizeLineEndings(text).trim();
    if (!norm) return 'tsv';
    if (/<table\b/i.test(norm) && /<\/table>/i.test(norm)) return 'html';

    const lines = norm.split('\n').filter(l => l.trim() !== '').slice(0, 30);
    const pipeLines = lines.filter(l => l.includes('|') || l.includes('│') || l.includes('║'));
    const hasMdSep = lines.some(l => isMarkdownSeparatorLine(l, '|'));
    const hasAsciiBox = lines.some(l => HAS_RULE_CHARS_RE.test(l) && ASCII_RULE_RE.test(l));
    if (pipeLines.length >= Math.max(1, Math.floor(lines.length * 0.6)) && (hasMdSep || hasAsciiBox || pipeLines.length >= 2)) {
      return 'markdown';
    }

    const tabScore = delimiterConsistencyScore(lines, '\t');
    const commaScore = delimiterConsistencyScore(lines, ',');
    const semiScore = delimiterConsistencyScore(lines, ';');
    const tabCols = lines.filter(l => l.includes('\t')).length;
    if (tabCols >= Math.max(1, Math.ceil(lines.length * 0.5)) && tabScore >= commaScore * 0.85 && tabScore >= semiScore * 0.85) {
      return 'tsv';
    }
    if (semiScore > commaScore && semiScore >= 1.1) return 'semicolon';
    if (commaScore >= 1.1) return 'csv';

    const multiSpaceLines = lines.filter(l => /\S\s{2,}\S/.test(l)).length;
    if (multiSpaceLines >= Math.max(1, Math.ceil(lines.length * 0.5))) return 'spaces';
    if (commaScore > 0) return 'csv';
    if (tabScore > 0) return 'tsv';
    if (semiScore > 0) return 'semicolon';
    return 'tsv';
  }

  function guessHasHeader(rows, headerHint) {
    if (!rows.length) return false;
    if (rows.length === 1) return Boolean(headerHint);
    if (headerHint) return true;
    const head = rows[0];
    const body = rows.slice(1, Math.min(rows.length, 21));
    const headNonEmpty = head.filter(c => String(c).trim() !== '');
    if (!headNonEmpty.length) return false;
    const headNumeric = headNonEmpty.filter(c => PLAIN_NUMBER_RE.test(String(c).trim())).length;
    let bodyNumeric = 0;
    let bodyTotal = 0;
    for (const r of body) {
      for (const c of r) {
        const s = String(c).trim();
        if (!s) continue;
        bodyTotal++;
        if (PLAIN_NUMBER_RE.test(s)) bodyNumeric++;
      }
    }
    if (headNumeric === 0 && bodyNumeric > 0 && bodyTotal > 0) return true;
    const uniqueHead = new Set(headNonEmpty.map(s => String(s).trim().toLowerCase()));
    return headNumeric < headNonEmpty.length && uniqueHead.size === headNonEmpty.length;
  }

  function parseTable(text, options = {}) {
    const mode = options.format && options.format !== 'auto' ? options.format : null;
    const html = options.html || '';
    if (mode === 'html' || (!mode && html && /<(?:table|tr|td|th)\b/i.test(html))) {
      const fromHtml = parseHtmlTable(html || text);
      if (fromHtml) {
        return {
          format: 'html',
          rows: fromHtml.rows,
          suggestedHeader: guessHasHeader(fromHtml.rows, fromHtml.headerHint)
        };
      }
    }
    const raw = normalizeLineEndings(text);
    if (!raw.trim()) return { format: mode || 'tsv', rows: [], suggestedHeader: false };
    const fmt = mode === 'html' ? detectFormat(raw, '') : (mode || detectFormat(raw, ''));
    let rows = [];
    let headerHint = false;
    if (fmt === 'html') {
      const parsed = parseHtmlTable(raw);
      if (parsed) {
        rows = parsed.rows;
        headerHint = parsed.headerHint;
      } else {
        rows = parseDelimited(raw, '\t');
      }
    } else if (fmt === 'tsv') {
      rows = parseDelimited(raw, '\t');
    } else if (fmt === 'csv') {
      rows = parseDelimited(raw, ',');
    } else if (fmt === 'semicolon') {
      rows = parseDelimited(raw, ';');
    } else if (fmt === 'markdown') {
      const lines = raw.split('\n').filter(l => l.trim() !== '');
      headerHint = lines.some(l => isMarkdownSeparatorLine(l, '|'));
      rows = parseMarkdownTable(raw);
    } else if (fmt === 'spaces') {
      rows = parseSpaceAligned(raw);
    } else {
      rows = parseDelimited(raw, '\t');
    }
    return {
      format: fmt,
      rows: rectangularize(rows),
      suggestedHeader: guessHasHeader(rows, headerHint)
    };
  }

  function stripThousandsFromValue(value) {
    const raw = String(value ?? '');
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    const m = NUM_WITH_COMMAS_RE.exec(trimmed);
    if (m) {
      return (m[1] || '') + m[2].replaceAll(',', '') + (m[3] || '');
    }
    const p = ACCT_PAREN_RE.exec(trimmed);
    if (p) {
      return '(' + (p[1] || '') + p[2].replaceAll(',', '') + (p[3] || '') + ')';
    }
    return raw;
  }

  function cleanCell(value, options) {
    let out = String(value ?? '').replace(ZERO_WIDTH_RE, '');
    if (options.trim) {
      out = out.replace(/\u00A0/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
    }
    if (options.stripThousands) {
      out = stripThousandsFromValue(out);
    }
    return out;
  }

  function transposeMatrix(rows) {
    if (!rows.length) return [];
    const cols = rows[0].length;
    const out = [];
    for (let c = 0; c < cols; c++) {
      const newRow = [];
      for (let r = 0; r < rows.length; r++) newRow.push(rows[r][c] ?? '');
      out.push(newRow);
    }
    return out;
  }

  function transformTable(rawRows, options = {}) {
    if (!rawRows || !rawRows.length) return { rows: [], colCount: 0, rowCount: 0, emptyRemoved: 0 };
    const cleanOpts = {
      trim: options.trim !== false,
      stripThousands: Boolean(options.stripThousands)
    };
    const skipEmpty = options.skipEmpty !== false;
    let emptyRemoved = 0;
    let rows = [];
    for (let i = 0; i < rawRows.length; i++) {
      const cleaned = rawRows[i].map(cell => cleanCell(cell, cleanOpts));
      if (skipEmpty && cleaned.every(c => c.trim() === '')) {
        emptyRemoved++;
        continue;
      }
      rows.push(cleaned);
    }
    rows = rectangularize(rows);
    if (options.transpose) {
      rows = transposeMatrix(rows);
    }
    const colCount = rows.length ? rows[0].length : 0;
    return { rows, colCount, rowCount: rows.length, emptyRemoved };
  }

  function filterColumns(rows, excludedSet) {
    if (!rows.length) return [];
    const cols = rows[0].length;
    const keep = [];
    for (let c = 0; c < cols; c++) {
      if (!excludedSet || !excludedSet.has(c)) keep.push(c);
    }
    if (!keep.length) return [];
    return rows.map(row => keep.map(c => row[c] ?? ''));
  }

  function quoteCsvField(value) {
    const s = String(value ?? '');
    if (/[",\r\n]/.test(s) || /^\s|\s$/.test(s)) {
      return '"' + s.replaceAll('"', '""') + '"';
    }
    return s;
  }

  function toCSV(rows, includeBom = true) {
    const body = rows.map(r => r.map(quoteCsvField).join(',')).join('\r\n');
    return (includeBom ? '\uFEFF' : '') + body;
  }

  function toTSV(rows) {
    return rows
      .map(r => r.map(v => String(v ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t'))
      .join('\r\n');
  }

  function escapeMdCell(value) {
    return String(value ?? '').replace(/\|/g, '\\|').replace(/\r\n?|\n/g, '<br>');
  }

  function toMarkdown(rows, hasHeader = true) {
    if (!rows.length || !rows[0].length) return '';
    const colCount = rows[0].length;
    const header = hasHeader
      ? rows[0]
      : Array.from({ length: colCount }, (_, i) => 'Col ' + (i + 1));
    const body = hasHeader ? rows.slice(1) : rows;
    const aligns = Array.from({ length: colCount }, (_, c) => {
      const sample = body.map(r => String(r[c] ?? '').trim()).filter(Boolean);
      if (sample.length >= 1 && sample.every(v => PLAIN_NUMBER_RE.test(v))) return '---:';
      return '---';
    });
    const lines = [
      '| ' + header.map(escapeMdCell).join(' | ') + ' |',
      '| ' + aligns.join(' | ') + ' |',
      ...body.map(r => '| ' + r.map(escapeMdCell).join(' | ') + ' |')
    ];
    return lines.join('\n');
  }

  function uniqueKeys(headers) {
    const used = new Set();
    return headers.map((raw, i) => {
      const base = String(raw ?? '').trim() || ('column_' + (i + 1));
      let key = base;
      let n = 2;
      while (used.has(key)) {
        key = base + '_' + n;
        n++;
      }
      used.add(key);
      return key;
    });
  }

  function toJSON(rows, hasHeader = true) {
    if (!rows.length) return '[]';
    if (!hasHeader) return JSON.stringify(rows, null, 2);
    const keys = uniqueKeys(rows[0]);
    const list = rows.slice(1).map(row => {
      const obj = {};
      for (let c = 0; c < keys.length; c++) obj[keys[c]] = row[c] ?? '';
      return obj;
    });
    return JSON.stringify(list, null, 2);
  }

  return {
    parseHtmlTable,
    parseDelimited,
    parseMarkdownTable,
    parseSpaceAligned,
    detectFormat,
    guessHasHeader,
    parseTable,
    stripThousandsFromValue,
    cleanCell,
    transposeMatrix,
    transformTable,
    filterColumns,
    toCSV,
    toTSV,
    toMarkdown,
    toJSON
  };
});
