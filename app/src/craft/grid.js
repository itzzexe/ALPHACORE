// Spreadsheets, said in words: "a column Total = [Qty] * [Price]", "sort by
// Salary", "add these rows". The workbook is the one the Sheets program keeps
// (public/os/sheets.js); formulas are written into it, not their answers, so
// what the deputy filled in goes on working when the person changes a figure.
import { Calc, Err, colName, colNum, formatOf, key, parseInput, reflow, shift, show, unkey } from '../../public/lib/formula.js';
import { MAIN, RATE } from '../../public/lib/insight.js';
import { isTotal } from '../../public/lib/pivot.js';
import { between, colour, isRtl, line, list, refuse } from './kit.js';

const HEAD = { b: true, bg: '#dbe7f6', c: '#0a1324' };
const MOST_ROWS = 20_000; const MOST_COLS = 200; const MOST_CELLS = 200_000;
const CHARTS = ['bar', 'hbar', 'stack', 'line', 'area', 'donut', 'scatter', 'kpi'];
const has = (v) => v != null && v !== '';

/** What was given for a cell, as the cell keeps it. */
function cellOf(x, style = null) {
  if (x && typeof x === 'object' && !Array.isArray(x)) { const c = cellOf(x.f ?? x.v ?? ''); const s = styleOf(x.s || x); return c && s ? { ...c, s: { ...c.s, ...s } } : c; }
  if (!has(x)) return null;
  if (typeof x === 'string' && /^=./.test(x.trim())) return { f: x.trim(), ...(style ? { s: style } : {}) };
  const v = typeof x === 'string' ? parseInput(x) : typeof x === 'number' && !Number.isFinite(x) ? null : x; if (v === null) return null;
  const nf = typeof x === 'string' ? formatOf(x) : null; const s = { ...(style || {}), ...(nf ? { nf } : {}) };
  return { v: typeof v === 'string' ? v.slice(0, 4000) : v, ...(Object.keys(s).length ? { s } : {}) };
}
function styleOf(o) {
  const s = {}; for (const k of ['b', 'i', 'u']) if (o[k] != null) s[k] = Boolean(o[k]); if (o.bold != null) s.b = Boolean(o.bold); if (o.italic != null) s.i = Boolean(o.italic);
  const c = colour(o.c ?? o.color ?? o.colour); const bg = colour(o.bg ?? o.fill); if (c) s.c = c; if (bg) s.bg = bg;
  if (o.al ?? o.align) s.al = ['left', 'center', 'right'].includes(o.al ?? o.align) ? (o.al ?? o.align) : undefined;
  const nf = o.nf ?? o.format; if (nf != null) s.nf = { money: '#,##0.00', number: '#,##0', percent: '0.##%', date: 'yyyy-mm-dd', text: '@', none: '' }[nf] ?? String(nf).slice(0, 40);
  return Object.values(s).some((v) => v !== undefined) ? s : null;
}
const same = (a, b) => line(a).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال/, '') === line(b).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال/, '');

/** Where the table on a sheet begins and ends, what its columns are called, and whether a line of totals stands under it. */
export function frame(book, si = 0) {
  const cells = book.sheets[si].cells; const rows = new Map(); let right = -1; const calc = new Calc(book);
  for (const k in cells) { const p = unkey(k); if (!p || (!has(cells[k].v) && !cells[k].f)) continue; if (!rows.has(p.r)) rows.set(p.r, []); rows.get(p.r)[p.c] = calc.value(si, k); right = Math.max(right, p.c); }
  const order = [...rows.keys()].sort((a, b) => a - b); if (!order.length) return { empty: true, head: 0, last: -1, total: null, left: 0, right: -1, columns: [], calc };
  // A title above a table is not its header.
  let i = 0; while (order.length - i > 2 && rows.get(order[i]).filter(has).length === 1 && rows.get(order[i + 1]).filter(has).length > 1) i++;
  const head = order[i]; const end = order.at(-1); const total = order.length - i > 2 && isTotal(Array.from(rows.get(end), (v) => (v instanceof Err ? 0 : v ?? null))) ? end : null;
  const names = rows.get(head); const left = Math.max(0, names.findIndex(has)); let c1 = left; while (c1 < right && order.slice(i).some((r) => has(rows.get(r)[c1 + 1]))) c1++; right = c1; const columns = []; for (let c = left; c <= right; c++) columns.push({ c, name: line(show(names[c] ?? '')) || colName(c) });
  return { empty: false, head, last: total === null ? end : order.at(-2), total, left, right, columns, calc };
}
const column = (f, want) => {
  const s = line(want); const hit = f.columns.find((x) => same(x.name, s)) || (/^[A-Z]{1,2}$/.test(s) ? f.columns.find((x) => x.c === colNum(s)) : null) || f.columns.find((x) => s.length > 2 && (same(x.name, s) || x.name.toLowerCase().includes(s.toLowerCase())));
  return hit || refuse(`there is no column called "${s}"; the columns are: ${f.columns.map((x) => x.name).join(', ') || 'none'}`);
};
/** "[Qty] * [Price]" or "=B{row}*C{row}" as the formula of one row. */
function formulaAt(src, f, r) {
  const s = `=${String(src).trim().replace(/^=/, '')}`.slice(0, 2000);
  return s.replace(/\[([^\]]+)\]/g, (_m, n) => key(r, column(f, n).c)).replace(/\{row\}/gi, r + 1);
}
const boxOf = (ref) => { const [a, b] = String(ref || '').toUpperCase().split(':').map((x) => unkey(x.trim())); if (!a) refuse(`"${ref}" is not a place on a sheet; write A1 or A1:C5`); const z = b || a; return { r1: Math.min(a.r, z.r), r2: Math.max(a.r, z.r), c1: Math.min(a.c, z.c), c2: Math.max(a.c, z.c) }; };
const guard = (r, c) => { if (r >= MOST_ROWS || c >= MOST_COLS) refuse(`that is past what I fill in: ${MOST_ROWS} rows by ${MOST_COLS} columns`); };
const put = (sh, r, c, cell) => { guard(r, c); const k = key(r, c); if (cell) sh.cells[k] = cell; else delete sh.cells[k]; };
const wide = (sh, c, text) => { const w = Math.min(320, Math.max(96, String(text ?? '').length * 9 + 24)); if (w > (Number(sh.cols[c]) || 96)) sh.cols[c] = w; };

/** Rows (or columns) come or go, and every formula in the book that looks there follows. */
function moveLines(book, si, axis, at, n) {
  const sh = book.sheets[si]; const next = {};
  for (const k in sh.cells) { const p = unkey(k); const i = axis === 'row' ? p.r : p.c; if (n < 0 && i >= at && i < at - n) continue; if (i >= at) { if (axis === 'row') p.r += n; else p.c += n; } next[key(p.r, p.c)] = sh.cells[k]; }
  sh.cells = next;
  if (axis === 'col') { const cols = {}; for (const k in sh.cols) { const c = Number(k); if (n < 0 && c >= at && c < at - n) continue; cols[c >= at ? c + n : c] = sh.cols[k]; } sh.cols = cols; }
  book.sheets.forEach((s, i) => { for (const k in s.cells) if (s.cells[k].f) s.cells[k] = { ...s.cells[k], f: reflow(s.cells[k].f, axis, at, n, { own: i === si, name: sh.name }) }; });
  for (const c of sh.charts || []) { c.ref = reflow(c.ref, axis, at, n); if (c.lab) c.lab = reflow(c.lab, axis, at, n); }
}
function sheetName(book, want) {
  const clean = line(want, 31).replace(/[\\/?*[\]:'!]/g, ' ').trim() || 'Sheet'; let out = clean; for (let i = 2; book.sheets.some((s) => s.name.toLowerCase() === out.toLowerCase()); i++) out = `${clean.slice(0, 27)} ${i}`;
  return out;
}
const pickSheet = (book, name) => { if (name == null || name === '') return 0; const i = Number.isInteger(name) ? name - 1 : book.sheets.findIndex((s) => same(s.name, name)); return book.sheets[i] ? i : refuse(`there is no sheet called "${name}"; there are: ${book.sheets.map((s) => s.name).join(', ')}`); };

/** One page from columns and rows. `formulas` fills a column by a rule; `totals` adds the line underneath. */
function fillPage(book, si, spec) {
  const sh = book.sheets[si]; const columns = list(spec.columns).slice(0, MOST_COLS).map((c) => (typeof c === 'object' && c ? c : { name: c })); const objects = list(spec.rows).filter((r) => r && typeof r === 'object' && !Array.isArray(r));
  if (!columns.length && objects.length) for (const k of new Set(objects.flatMap((o) => Object.keys(o)))) columns.push({ name: k });
  if (columns.length) { columns.forEach((c, i) => { put(sh, 0, i, { v: line(c.name, 200), s: { ...HEAD } }); wide(sh, i, c.name); }); }
  if (list(spec.rows).length) addRows(book, si, spec.rows, { bare: !columns.length });
  const f = frame(book, si); const formulas = spec.formulas && typeof spec.formulas === 'object' ? { ...spec.formulas } : {}; for (const c of columns) if (c.formula) formulas[c.name] = c.formula;
  for (const [name, rule] of Object.entries(formulas)) setColumn(book, si, { name, formula: rule, empty: Number(spec.blankRows) || 0 });
  for (const c of columns) { const s = styleOf(c.format ? { format: c.format } : {}); if (s) for (let r = 1; r <= Math.max(frame(book, si).last, Number(spec.blankRows) || 0); r++) { const k = key(r, columns.indexOf(c)); if (sh.cells[k]) sh.cells[k] = { ...sh.cells[k], s: { ...sh.cells[k].s, ...s } }; } }
  if (spec.totals && !f.empty) addTotals(book, si, typeof spec.totals === 'object' ? spec.totals : {});
}

function addRows(book, si, rows, { bare = false } = {}) {
  const sh = book.sheets[si]; const given = list(rows).slice(0, MOST_ROWS); if (!given.length) refuse('there are no rows to add'); const f = frame(book, si); let at = f.empty ? 0 : f.last + 1; const n = given.length;
  if (f.total !== null) { const was = f.last; moveLines(book, si, 'row', f.total, n); const low = f.total + n; for (let c = f.left; c <= f.right; c++) { const k = key(low, c); if (sh.cells[k]?.f) sh.cells[k] = { ...sh.cells[k], f: sh.cells[k].f.replace(new RegExp(`(\\$?[A-Z]{1,2}\\$?\\d+:\\$?[A-Z]{1,2}\\$?)${was + 1}(?!\\d)`, 'gi'), `$1${was + n + 1}`) }; } }
  // A chart that ended at the last row ends at the new last row.
  if (!f.empty) for (const c of sh.charts || []) for (const k of ['ref', 'lab']) if (c[k]) c[k] = c[k].replace(new RegExp(`${f.last + 1}$`), f.last + n + 1);
  guard(at + n, 0); const above = f.empty || bare || f.last === f.head ? null : f.last;
  for (const r of given) {
    const got = new Set();
    if (Array.isArray(r)) r.slice(0, MOST_COLS).forEach((x, i) => { const c = cellOf(x); if (c) { put(sh, at, f.left + i, c); got.add(f.left + i); wide(sh, f.left + i, typeof x === 'object' ? '' : x); } });
    else if (r && typeof r === 'object') for (const [name, x] of Object.entries(r)) { const c = f.empty ? refuse('there are no columns yet') : column(f, name).c; const v = cellOf(x); if (v) { put(sh, at, c, v); got.add(c); wide(sh, c, x); } }
    else refuse('a row is a list of values, or values by column name');
    // A column that is worked out in the row above is worked out here too, and a column of money stays one.
    if (above !== null) for (const { c } of f.columns) { const up = sh.cells[key(above, c)]; if (!up) continue; if (up.f && !got.has(c)) put(sh, at, c, { ...up, f: shift(up.f, at - above, 0) }); else if (got.has(c) && up.s) { const k = key(at, c); sh.cells[k] = { ...sh.cells[k], s: { ...up.s, ...sh.cells[k].s } }; } }
    at++;
  }
  return n;
}
function setColumn(book, si, { name, formula, value, values, format, empty = 0 }) {
  const sh = book.sheets[si]; const f = frame(book, si); if (f.empty) refuse('there is no table to add a column to'); const want = line(name, 200) || refuse('what is the column called?'); const old = f.columns.find((x) => same(x.name, want));
  const c = old ? old.c : f.right + 1; if (!old) { put(sh, f.head, c, { v: want, s: { ...(sh.cells[key(f.head, f.left)]?.s || HEAD) } }); wide(sh, c, want); } const s = styleOf(format ? { format } : {});
  const last = Math.max(f.last, f.head + empty); const now = { ...f, columns: old ? f.columns : [...f.columns, { c, name: want }] }; let n = 0;
  for (let r = f.head + 1; r <= last; r++) { const x = formula != null && formula !== '' ? { f: formulaAt(formula, now, r) } : cellOf(Array.isArray(values) ? values[r - f.head - 1] : value); if (!x && values === undefined && value === undefined) continue; const was = sh.cells[key(r, c)]?.s; put(sh, r, c, x ? { ...x, ...(was || s || x.s ? { s: { ...was, ...x.s, ...s } } : {}) } : null); n++; }
  if (f.total !== null && !old && (formula || values)) addTotals(book, si, {});
  return { n, name: want, added: !old };
}
const FNS = { sum: 'SUM', avg: 'AVERAGE', average: 'AVERAGE', min: 'MIN', max: 'MAX', count: 'COUNT' };
/** Which numbers a chart is about: the totals if there are any, a price only when nothing else is there. */
const likely = (cols) => cols.find((x) => MAIN.test(x.name) && !RATE.test(x.name)) || cols.find((x) => !RATE.test(x.name) && !LABEL.test(x.name)) || cols[0];
const LABEL = /رقم|هاتف|phone|\bid\b|\bno\b/i;
function addTotals(book, si, { how = 'sum', columns = null, label = null }) {
  const fn = FNS[String(how).toLowerCase()] || refuse('add up by: sum, avg, min, max or count'); const sh = book.sheets[si]; const f = frame(book, si); if (f.empty || f.last <= f.head) refuse('there are no rows to add up'); const at = f.total ?? f.last + 1;
  const only = columns ? new Set(list(columns).map((x) => column(f, x).c)) : null; let n = 0;
  // Unit prices added together are a number nobody can use — unless prices are all there is, and then it was asked for.
  const rates = !only && fn === 'SUM' && f.columns.some(({ c, name }) => c !== f.left && !RATE.test(name) && !LABEL.test(name) && typeof f.calc.value(si, key(f.head + 1, c)) === 'number');
  for (const { c, name } of f.columns) {
    if (c === f.left && !only?.has(c)) continue;
    let nums = 0; let words = 0; for (let r = f.head + 1; r <= f.last; r++) { const v = f.calc.value(si, key(r, c)); if (typeof v === 'number') nums++; else if (has(v) && !(v instanceof Err)) words++; }
    const first = sh.cells[key(f.head + 1, c)]; const isDay = /y/i.test(first?.s?.nf || ''); if (only ? !only.has(c) : !nums || words > nums || isDay || (rates && RATE.test(name)) || LABEL.test(name)) continue;
    put(sh, at, c, { f: `=${fn}(${key(f.head + 1, c)}:${key(f.last, c)})`, s: { b: true, ...(first?.s?.nf ? { nf: first.s.nf } : {}) } }); n++;
  }
  if (!n) refuse('no column here holds numbers to add up');
  if (!only?.has(f.left)) put(sh, at, f.left, { v: label || (isRtl(f.columns.map((x) => x.name).join('')) ? 'المجموع' : 'Total'), s: { b: true } });
  return n;
}
function sortRows(book, si, { by, down = false }) {
  const sh = book.sheets[si]; const f = frame(book, si); if (f.empty) refuse('there is nothing to sort'); const { c } = column(f, by); const rows = [];
  for (let r = f.head + 1; r <= f.last; r++) { const v = f.calc.value(si, key(r, c)); const cells = []; for (const x of f.columns) cells.push(sh.cells[key(r, x.c)]); rows.push({ r, v: v instanceof Err ? null : v, cells }); }
  const none = (v) => !has(v); rows.sort((a, b) => { if (none(a.v) || none(b.v)) return none(a.v) - none(b.v); const d = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : typeof a.v === typeof b.v ? String(a.v).localeCompare(String(b.v), 'ar') : typeof a.v === 'number' ? -1 : 1; return (down ? -d : d) || a.r - b.r; });
  rows.forEach((row, i) => { const r = f.head + 1 + i; f.columns.forEach((x, j) => { const o = row.cells[j]; put(sh, r, x.c, o ? (o.f ? { ...o, f: shift(o.f, r - row.r, 0) } : o) : null); }); });
  return rows.length;
}
function whichRows(book, si, o) {
  const f = frame(book, si); if (o.where && typeof o.where === 'object') { const tests = Object.entries(o.where).map(([k, v]) => [column(f, k).c, v]); const out = []; for (let r = f.head + 1; r <= f.last; r++) if (tests.every(([c, v]) => { const x = f.calc.value(si, key(r, c)); return typeof x === 'number' ? x === Number(v) : same(show(x), v); })) out.push(r); return out; }
  return [...new Set(list(o.rows ?? o.row).map((x) => Number(x) - 1).filter((r) => Number.isInteger(r) && r >= 0))];
}

/** What can be done to a workbook. Each answers with what it did, in a few words for the record and the reply. */
const OPS = {
  set(book, si, o) { const given = o.cells && typeof o.cells === 'object' ? o.cells : { [o.cell || refuse('which cell?')]: o.value }; const at = Object.entries(given).slice(0, 5000); for (const [ref, x] of at) { const b = boxOf(ref); const sh = book.sheets[si]; for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { const now = cellOf(x); const was = sh.cells[key(r, c)]?.s; if (now?.f && (r !== b.r1 || c !== b.c1)) now.f = shift(now.f, r - b.r1, c - b.c1); put(sh, r, c, now ? { ...now, ...(was || now.s ? { s: { ...was, ...now.s } } : {}) } : null); } } return { n: at.length }; },
  rows: (book, si, o) => ({ n: addRows(book, si, o.rows ?? (o.row ? [o.row] : [])) }),
  update(book, si, o) { const at = whichRows(book, si, o); if (!at.length) refuse('no row matches that'); const f = frame(book, si); for (const [name, x] of Object.entries(o.values || refuse('what should change?'))) { const { c } = column(f, name); for (const r of at) { const now = x && typeof x === 'string' && x.startsWith('=') ? { f: formulaAt(x, f, r) } : cellOf(x); const was = book.sheets[si].cells[key(r, c)]?.s; put(book.sheets[si], r, c, now ? { ...now, ...(was || now.s ? { s: { ...was, ...now.s } } : {}) } : null); } } return { n: at.length }; },
  column: (book, si, o) => setColumn(book, si, o),
  totals: (book, si, o) => ({ n: addTotals(book, si, o) }),
  sort: (book, si, o) => ({ n: sortRows(book, si, o) }),
  style(book, si, o) {
    const s = styleOf(o.style || o) || refuse('how should it look? b, i, u, color, fill, align, format'); const sh = book.sheets[si]; let b; if (o.column) { const f = frame(book, si); const { c } = column(f, o.column); b = { r1: f.head + 1, r2: f.total ?? f.last, c1: c, c2: c }; } else if (o.range) b = boxOf(o.range); else { const f = frame(book, si); b = { r1: f.head, r2: f.head, c1: f.left, c2: f.right }; }
    if ((b.r2 - b.r1 + 1) * (b.c2 - b.c1 + 1) > 50_000) refuse('that is too much to colour at once'); for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { guard(r, c); const k = key(r, c); const was = sh.cells[k] || { v: '' }; sh.cells[k] = { ...was, s: { ...was.s, ...s } }; } return {};
  },
  drop(book, si, o) {
    if (o.column) { const { c } = column(frame(book, si), o.column); moveLines(book, si, 'col', c, -1); return { n: 1 }; } const at = whichRows(book, si, o).sort((a, b) => b - a); if (!at.length) refuse('no row matches that'); for (const r of at) moveLines(book, si, 'row', r, -1); return { n: at.length };
  },
  replace(book, si, o) { const find = String(o.find || '') || refuse('replace what?'); let n = 0; const sh = book.sheets[si]; for (const k in sh.cells) { const x = sh.cells[k]; if (typeof x.v === 'string' && x.v.includes(find)) { const v = x.v.split(find).join(String(o.with ?? '')); sh.cells[k] = { ...x, ...(v === '' ? { v } : { v: cellOf(v)?.v ?? v }) }; n++; } else if (typeof x.v === 'number' && String(x.v) === find) { sh.cells[k] = { ...x, v: cellOf(String(o.with ?? ''))?.v ?? '' }; n++; } } return n ? { n } : refuse(`"${find}" is not on this sheet`); },
  width(book, si, o) { const { c } = column(frame(book, si), o.column); book.sheets[si].cols[c] = Math.round(between(o.px, 30, 800, 160)); return {}; },
  sheet(book, _si, o) { if (book.sheets.length >= 40) refuse('forty pages is enough'); const name = sheetName(book, o.name); book.sheets.push({ name, cells: {}, cols: {}, rtl: o.rtl ?? book.sheets[0]?.rtl ?? false }); fillPage(book, book.sheets.length - 1, o); return { name }; },
  name(book, si, o) { const old = book.sheets[si].name; const name = sheetName(book, o.name || refuse('what should the page be called?')); book.sheets[si].name = name; const quoted = new RegExp(`(^|[^\\p{L}\\p{N}_'])('?)${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\2!`, 'giu'); for (const s of book.sheets) for (const k in s.cells) if (s.cells[k].f) s.cells[k] = { ...s.cells[k], f: s.cells[k].f.replace(quoted, (_m, pre) => `${pre}'${name}'!`) }; return { name }; },
  chart(book, si, o) {
    const sh = book.sheets[si]; const f = frame(book, si); const type = CHARTS.includes(o.type) ? o.type : 'bar'; let ref = o.ref || o.range; let lab = null;
    if (ref) { const b = boxOf(ref); ref = `${key(b.r1, b.c1)}:${key(b.r2, b.c2)}`; } else {
      if (f.empty || f.last <= f.head) refuse('there is nothing to draw yet'); const numeric = f.columns.filter((x) => typeof f.calc.value(si, key(f.head + 1, x.c)) === 'number'); const y = o.y ? column(f, o.y) : likely(numeric.filter((x) => x.c > f.left)) || numeric[0] || refuse('no column here holds numbers to draw'); const x = o.x ? column(f, o.x) : f.columns.find((q) => q.c < y.c && !numeric.includes(q)) || f.columns.find((q) => q.c < y.c) || y;
      if (y.c === x.c || y.c === x.c + 1) ref = `${key(f.head, x.c)}:${key(f.last, y.c)}`; else { lab = `${key(f.head, x.c)}:${key(f.last, x.c)}`; ref = `${key(f.head, y.c)}:${key(f.last, y.c)}`; }
    }
    const n = (sh.charts ||= []).length; const px = (c) => Number(sh.cols[c]) || 96; let left = 24; for (let c = 0; c <= frame(book, si).right; c++) left += px(c);
    sh.charts.push({ type, ref, ...(lab ? { lab } : {}), title: line(o.title, 120), x: Math.round(left), y: 24 + n * 324, w: 480, h: 300 }); return { type };
  },
  clear(book, si, o) { const b = boxOf(o.range); for (let r = b.r1; r <= Math.min(b.r2, MOST_ROWS); r++) for (let c = b.c1; c <= b.c2; c++) delete book.sheets[si].cells[key(r, c)]; return {}; },
};
export const SHEET_OPS = Object.keys(OPS);

export const TEMPLATES = {
  budget: (ar) => ({ title: ar ? 'ميزانية' : 'Budget', columns: ar ? ['البند', 'المخطط', 'المصروف', 'المتبقي'] : ['Item', 'Planned', 'Spent', 'Left'], rows: (ar ? ['الرواتب', 'الإيجار', 'المعدات', 'النقل', 'أخرى'] : ['Salaries', 'Rent', 'Equipment', 'Travel', 'Other']).map((n) => [n, 0, 0]), rule: ar ? ['المتبقي', '=[المخطط]-[المصروف]'] : ['Left', '=[Planned]-[Spent]'], totals: true }),
  expenses: (ar) => ({ title: ar ? 'مصاريف' : 'Expenses', columns: ar ? ['التاريخ', 'البيان', 'الفئة', 'المبلغ', 'الدافع'] : ['Date', 'What', 'Category', 'Amount', 'Paid by'] }),
  invoice: (ar) => ({ title: ar ? 'بنود فاتورة' : 'Invoice lines', columns: ar ? ['البند', 'الكمية', 'السعر', 'الإجمالي'] : ['Item', 'Quantity', 'Price', 'Total'], rule: ar ? ['الإجمالي', '=IF([الكمية]="","",[الكمية]*[السعر])'] : ['Total', '=IF([Quantity]="","",[Quantity]*[Price])'], blankRows: 10 }),
  attendance: (ar) => ({ title: ar ? 'حضور' : 'Attendance', columns: ar ? ['الاسم', 'التاريخ', 'الدخول', 'الخروج', 'ملاحظات'] : ['Name', 'Date', 'In', 'Out', 'Notes'] }),
  stock: (ar) => ({ title: ar ? 'جرد المخزن' : 'Stock list', columns: ar ? ['المادة', 'الكمية', 'سعر الوحدة', 'القيمة', 'الحد الأدنى'] : ['Item', 'Quantity', 'Unit price', 'Value', 'Reorder at'], rule: ar ? ['القيمة', '=IF([الكمية]="","",[الكمية]*[سعر الوحدة])'] : ['Value', '=IF([Quantity]="","",[Quantity]*[Unit price])'], blankRows: 12 }),
  salaries: (ar) => ({ title: ar ? 'كشف رواتب' : 'Salary sheet', columns: ar ? ['الاسم', 'الراتب', 'الإضافي', 'الاستقطاع', 'الصافي'] : ['Name', 'Salary', 'Extra', 'Deductions', 'Net'], rule: ar ? ['الصافي', '=IF([الراتب]="","",[الراتب]+[الإضافي]-[الاستقطاع])'] : ['Net', '=IF([Salary]="","",[Salary]+[Extra]-[Deductions])'], blankRows: 12 }),
  tasks: (ar) => ({ title: ar ? 'قائمة المهام' : 'Task list', columns: ar ? ['المهمة', 'المسؤول', 'الموعد', 'الحالة'] : ['Task', 'Who', 'By when', 'State'] }),
  customers: (ar) => ({ title: ar ? 'قائمة العملاء' : 'Customer list', columns: ar ? ['الاسم', 'الشركة', 'الهاتف', 'المدينة', 'ملاحظات'] : ['Name', 'Company', 'Phone', 'City', 'Notes'] }),
};

export function make(spec = {}, { ar = false } = {}) {
  let s = { ...spec }; let title = null;
  if (s.template) { const t = (TEMPLATES[s.template] || refuse(`a sheet starts from: ${Object.keys(TEMPLATES).join(', ')}`))(ar); title = t.title; s = { ...t, ...(t.rule ? { formulas: { [t.rule[0]]: t.rule[1] } } : {}), ...s }; }
  const pages = Array.isArray(s.sheets) && s.sheets.length ? s.sheets : [s]; const words = JSON.stringify(pages).slice(0, 4000); const rtl = s.rtl ?? (isRtl(words) || (ar && !/[a-z]{3}/i.test(words.replace(/"(\w+)":/g, ''))));
  const book = { sheets: [] };
  for (const p of pages.slice(0, 40)) { book.sheets.push({ name: sheetName(book, p.name || (rtl ? 'ورقة 1' : 'Sheet 1')), cells: {}, cols: {}, rtl }); fillPage(book, book.sheets.length - 1, p); for (const c of list(p.charts ?? p.chart)) OPS.chart(book, book.sheets.length - 1, c); }
  return { body: check(book), title };
}
const check = (book) => { if (book.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0) > MOST_CELLS) refuse('that is more cells than I fill in at once'); return book; };
export function change(body, op) { const book = body; for (const s of book.sheets) { s.cells ||= {}; s.cols ||= {}; } if (!Object.hasOwn(OPS, op.op)) refuse(`on a sheet I can: ${SHEET_OPS.join(', ')}, rename`); const si = ['sheet'].includes(op.op) ? 0 : pickSheet(book, op.sheet); const r = OPS[op.op](book, si, op); check(book); return r; }

/** The sheet as somebody would read it out: columns, rows with their numbers, and the formulas behind them. */
export function look(book, { sheet = null, rows: most = 40, from = 0 } = {}) {
  return { sheets: book.sheets.map((s, i) => {
    if (sheet != null && i !== pickSheet(book, sheet)) return { name: s.name }; const f = frame(book, i); if (f.empty) return { name: s.name, empty: true }; const start = f.head + 1 + from; const out = [];
    for (let r = start; r <= Math.min(f.last, start + most - 1); r++) out.push([r + 1, ...f.columns.map(({ c }) => { const v = f.calc.value(i, key(r, c)); return v == null ? '' : typeof v === 'number' && !/y|h/i.test(s.cells[key(r, c)]?.s?.nf || '') ? v : show(v, s.cells[key(r, c)]?.s?.nf); })]);
    const formulas = {}; for (const { c, name } of f.columns) { const x = s.cells[key(f.head + 1, c)]; if (x?.f) formulas[name] = x.f; }
    return { name: s.name, columns: f.columns.map(({ c, name }) => `${colName(c)}: ${name}`), rowCount: f.last - f.head, headerRow: f.head + 1, rows: out, ...(f.last - f.head > out.length ? { note: `rows ${start + 1}–${start + out.length} shown of ${f.last - f.head}; ask with ?from=${from + out.length}` } : {}), ...(Object.keys(formulas).length ? { formulas } : {}), ...(f.total !== null ? { totalsRow: f.total + 1 } : {}), ...(s.charts?.length ? { charts: s.charts.map((c) => `${c.type} ${c.ref}`) } : {}) };
  }) };
}
