// Rows in, a small table out: the arithmetic behind every tile on a dashboard.
import { Calc, Err, fromSerial, key, show, unkey } from './formula.js';

const n = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(/,/g, ''))) ? Number(v.replace(/,/g, '')) : null);
export const HOWS = [['sum', 'Total'], ['avg', 'Average'], ['count', 'How many'], ['distinct', 'How many different'], ['min', 'Smallest'], ['max', 'Largest']];
const isDate = (v) => /^\d{4}-\d{2}(-\d{2})?/.test(String(v ?? ''));
/** number, date or text — by what most of the first rows hold. */
export function kindOf(table, col) { const i = table.columns.indexOf(col); let a = 0; let d = 0; let all = 0; for (const r of table.rows.slice(0, 200)) { const v = r[i]; if (v == null || v === '') continue; all++; if (isDate(v)) d++; else if (n(v) !== null) a++; } return !all ? 'text' : d > all * 0.8 ? 'date' : a > all * 0.8 ? 'number' : 'text'; }
export function bucket(v, by) { if (v == null || v === '') return '—'; const s = String(v); if (!by || !isDate(s)) return s; if (by === 'year') return s.slice(0, 4); if (by === 'quarter') return `${s.slice(0, 4)} Q${Math.floor((Number(s.slice(5, 7)) - 1) / 3) + 1}`; return by === 'month' ? s.slice(0, 7) : s.slice(0, 10); }
export function reduce(values, how) {
  if (how === 'count') return values.length; if (how === 'distinct') return new Set(values.filter((v) => v != null && v !== '').map(String)).size;
  const l = values.map(n).filter((v) => v !== null); if (!l.length) return null; const s = l.reduce((a, b) => a + b, 0);
  return how === 'avg' ? s / l.length : how === 'min' ? l.reduce((a, b) => Math.min(a, b)) : how === 'max' ? l.reduce((a, b) => Math.max(a, b)) : Math.round(s * 1e6) / 1e6;
}
/** filters: [{ col, values: [] }] — a table without that column is not touched by it. `by` as on the tile that set it. */
export const sift = (table, filters = []) => { const f = filters.map((x) => ({ i: table.columns.indexOf(x.col), set: new Set(x.values.map(String)), by: x.by })).filter((x) => x.i >= 0 && x.set.size); return f.length ? table.rows.filter((r) => f.every((x) => x.set.has(bucket(r[x.i], x.by)))) : table.rows; };
/** → { labels, series } as the charts take it. */
export function pivot(table, { x = '', y = '', how = 'sum', split = '', by = '', sort = '', top = 0 }, filters = []) {
  const rows = sift(table, filters); const ix = table.columns.indexOf(x); const iy = table.columns.indexOf(y); const is = table.columns.indexOf(split); if (iy < 0) how = 'count'; const name = y && iy >= 0 ? y : '';
  if (ix < 0) return { labels: [name], series: [{ name, data: [reduce(rows.map((r) => (iy < 0 ? 1 : r[iy])), how)] }] };
  const groups = new Map(); const names = new Map(); for (const r of rows) { const l = bucket(r[ix], by); const s = is < 0 ? '' : bucket(r[is]); if (!names.has(s)) names.set(s, names.size); let g = groups.get(l); if (!g) groups.set(l, g = new Map()); if (!g.has(s)) g.set(s, []); g.get(s).push(iy < 0 ? 1 : r[iy]); }
  let labels = [...groups.keys()]; const total = new Map(labels.map((l) => [l, reduce([...groups.get(l).values()].flat(), how) ?? -Infinity]));
  if (sort === 'big') labels.sort((a, b) => total.get(b) - total.get(a)); else if (sort === 'small') labels.sort((a, b) => total.get(a) - total.get(b)); else labels.sort((a, b) => (n(a) !== null && n(b) !== null ? n(a) - n(b) : a < b ? -1 : a > b ? 1 : 0)); if (top > 0) labels = labels.slice(0, top);
  // A series keeps its place, and so its colour, whatever a filter hides.
  const order = is < 0 ? [''] : [...new Set(table.rows.map((r) => bucket(r[is])))].sort(); return { labels, series: order.map((s, slot) => ({ name: s || name, slot, data: labels.map((l) => (groups.get(l).has(s) ? reduce(groups.get(l).get(s), how) : null)) })).filter((s) => is < 0 || names.has(s.name)) };
}
/** A new column worked out row by row, in the spreadsheet's own language: [value] / [deals]. */
export function derive(table, name, formula) {
  const cells = {}; const calc = new Calc({ sheets: [{ name: 'row', cells }] }); let miss = null; const f = `=${formula.replace(/^=/, '').replace(/\[([^\]]+)\]/g, (_m, c) => { const i = table.columns.findIndex((k) => k.toLowerCase() === c.trim().toLowerCase()); if (i < 0) miss = c; return key(0, Math.max(0, i)); })}`; if (miss) throw new Error('One of the columns in that formula is not in this table'); const at = key(1, 0);
  const rows = table.rows.map((r) => { for (const k in cells) delete cells[k]; r.forEach((v, i) => { cells[key(0, i)] = { v: n(v) ?? v }; }); cells[at] = { f }; calc.reset(); const v = calc.value(0, at); return [...r, v instanceof Err ? null : v]; }); return { ...table, columns: [...table.columns, name], rows };
}
/** A page of a workbook as rows of values, with every formula worked out and dates as dates. */
export function rowsOf(book, i = 0) { const calc = new Calc(book); const out = []; for (const k in book.sheets[i]?.cells || {}) { const p = unkey(k); if (!p || p.r > 50_000 || p.c > 200) continue; const c = book.sheets[i].cells[k]; const v = calc.value(i, k); (out[p.r] ||= [])[p.c] = v instanceof Err ? null : typeof v === 'number' && /y/i.test(c.s?.nf || '') ? fromSerial(v).toISOString().slice(0, 10) : typeof v === 'boolean' ? show(v) : v; } return Array.from(out, (r) => Array.from(r || [], (v) => v ?? null)); }
const has = (v) => v != null && v !== '';
/** The line at the foot that adds up the others. Counted as data it would double every sum. */
export const isTotal = (row) => { const i = row.findIndex(has); return i >= 0 && /^(grand |sub)?totals?$|^sum$|^(ال)?(مجموع|[إا]جمالي)( (الكلي|العام|الكل))?$/i.test(String(row[i]).trim().replace(/[:：]$/, '')) && row.slice(i + 1).some((v) => typeof v === 'number'); };
/** The first row that holds more than a heading names the columns; an empty column is where the table ends and somebody's notes begin. */
export function fromRows(rows) {
  const all = rows.filter((r) => r.some(has)); while (all.length > 2 && all[0].filter(has).length === 1 && all[1].filter(has).length > 1) all.shift(); if (all.length > 2 && isTotal(all.at(-1))) all.pop();
  const wide = all.reduce((a, r) => Math.max(a, r.length), 0); const lone = (i) => !all.some((r) => has(r[i])); const from = Math.max(0, (all[0] || []).findIndex(has)); let w = from; while (w < wide && !lone(w)) w++; const at = Array.from({ length: Math.max(0, w - from) }, (_x, i) => from + i);
  const used = new Set(); const columns = at.map((q, i) => { let c = String(all[0][q] ?? '').trim() || `${i + 1}`; while (used.has(c)) c += ' ·'; used.add(c); return c; }); return { columns, rows: all.slice(1, 50_001).map((r) => at.map((i) => r[i] ?? null)) };
}
