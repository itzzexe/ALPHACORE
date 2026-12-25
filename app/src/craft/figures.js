// Dashboards. Given a table and nothing else, the charts are chosen from what
// the table turned out to hold: a total, its course over time, its largest parts.
import { kindOf } from '../../public/lib/pivot.js';
import { study } from '../../public/lib/insight.js';
import { between, line, list, refuse } from './kit.js';

const TYPES = ['bar', 'hbar', 'stack', 'line', 'area', 'donut', 'scatter', 'kpi', 'table']; const HOWS = ['sum', 'avg', 'count', 'distinct', 'min', 'max']; const BYS = ['', 'day', 'month', 'quarter', 'year'];
const uid = (() => { let i = 0; return () => `t${Date.now().toString(36)}${(i++).toString(36)}`; })();
const find = (table, want, what) => { if (want == null || want === '') return ''; const s = line(want).toLowerCase(); return table.columns.find((c) => c.toLowerCase() === s) || table.columns.find((c) => c.toLowerCase().includes(s)) || refuse(`${what}: there is no column "${want}"; there are: ${table.columns.join(', ')}`); };
function tile(o, id, table) {
  const y = find(table, o.y ?? o.value, 'value'); const x = o.type === 'kpi' ? '' : find(table, o.x ?? o.by_column, 'names'); const type = TYPES.includes(o.type) ? o.type : x ? 'bar' : 'kpi'; const by = BYS.includes(o.by) ? o.by : x && kindOf(table, x) === 'date' ? 'month' : '';
  return { id: uid(), title: line(o.title, 80), type, table: id, x, y, split: find(table, o.split, 'split'), how: HOWS.includes(o.how) ? o.how : y ? 'sum' : 'count', by, sort: ['big', 'small'].includes(o.sort) ? o.sort : '', top: Math.round(between(o.top, 0, 100, 0)), w: Math.round(between(o.w, 3, 12, type === 'kpi' ? 3 : 6)), h: Math.round(between(o.h, 1, 4, 1)) };
}
export function chosen(table) {
  const s = study(table); const nums = s.columns.filter((c) => c.kind === 'number' && !c.names); const main = s.columns.find((c) => c.name === s.main)?.rate ? '' : s.main; const tiles = [];
  for (const c of [...nums].sort((a, b) => Number(a.rate) - Number(b.rate) || Number(b.name === main) - Number(a.name === main)).slice(0, 3)) tiles.push({ type: 'kpi', y: c.name, how: c.rate ? 'avg' : 'sum', ...(c.rate ? { title: /[\u0600-\u06ff]/.test(c.name) ? `معدل ${c.name}` : `Average ${c.name}` } : {}), w: 4 }); if (!nums.length) tiles.push({ type: 'kpi', how: 'count', w: 4 });
  const day = s.columns.find((c) => c.kind === 'date' && c.distinct > 1); if (day) tiles.push({ type: 'line', x: day.name, y: main || '', by: s.trend?.by || 'month', w: 8 });
  const words = s.columns.filter((c) => c.kind === 'text' && c.distinct > 1); const cats = [...words.filter((c) => c.distinct <= 30).sort((a, b) => a.distinct - b.distinct), ...words.filter((c) => c.distinct > 30)].slice(0, 3);
  cats.forEach((c, i) => tiles.push(c.distinct <= 6 && i === 0 ? { type: 'donut', x: c.name, y: main || '', w: 4 } : { type: 'hbar', x: c.name, y: main || '', sort: 'big', top: 10, w: 6 })); if (cats.length) tiles.push({ type: 'table', x: cats.at(-1).name, y: main || '', sort: 'big', w: 6 });
  return tiles;
}
/** `table(x)` reads { company } or { sheet } as the person asking, and answers { columns, rows, name, from, ref }. */
export function make(spec = {}, { table }) {
  const wants = list(spec.tables ?? spec.from ?? spec.source ?? (spec.sheet ? { sheet: spec.sheet } : null)).slice(0, 6); if (!wants.length) refuse('a dashboard is drawn from something: a company table, or a sheet'); const tables = []; const data = new Map();
  for (const w of wants) { const d = table(w); const id = `a${tables.length + 1}`; tables.push({ id, name: d.name, from: d.from, ref: d.ref }); data.set(id, d); }
  const given = list(spec.tiles); const tiles = given.length ? given.slice(0, 40).map((o) => { const id = tables[(Number(o.table) || 1) - 1]?.id || tables[0].id; return tile(o, id, data.get(id)); }) : tables.flatMap((t) => { const d = data.get(t.id); if (!d.rows.length) return []; return chosen(d).map((o) => tile(o, t.id, d)); });
  return { body: { tables, tiles, filters: [] }, title: tables[0].name, empty: tables.every((t) => !data.get(t.id).rows.length) };
}
const which = (d, o) => { const i = d.tiles.findIndex((x, k) => k + 1 === Number(o.tile) || (o.title && x.title.toLowerCase() === line(o.title).toLowerCase())); return i < 0 ? refuse(`which chart? by its number, 1 to ${d.tiles.length}`) : i; };
const readBack = (d, id, table) => { const t = d.tables.find((x) => x.id === id) || d.tables[0] || refuse('this dashboard has no table yet'); return [t.id, t.from === 'company' ? table(t.ref) : t.from === 'sheet' ? table({ sheet: t.ref }) : { columns: t.columns || [], rows: t.rows || [] }]; };
const OPS = {
  add(d, o, ctx) { const [id, t] = readBack(d, d.tables[(Number(o.table) || 1) - 1]?.id, ctx.table); const given = list(o.tiles ?? o); for (const x of given) d.tiles.push(tile(x, id, t)); return { n: given.length }; },
  tile(d, o, ctx) { const i = which(d, o); const now = d.tiles[i]; const [, t] = readBack(d, now.table, ctx.table); d.tiles[i] = { ...tile({ ...now, ...(o.set || {}) }, now.table, t), id: now.id }; return {}; },
  drop(d, o) { d.tiles.splice(which(d, o), 1); return { n: 1 }; },
  data(d, o, ctx) { const t = ctx.table(o.from ?? { sheet: o.sheet }); const id = uid(); d.tables.push({ id, name: t.name, from: t.from, ref: t.ref }); return { name: t.name }; },
  filter(d, o) { const values = list(o.values ?? o.value).map(String).slice(0, 200); const col = line(o.column) || refuse('filter by which column?'); d.filters = (d.filters || []).filter((f) => f.col !== col); if (values.length) d.filters.push({ col, values }); return {}; },
};
export const DASH_OPS = Object.keys(OPS);
export function change(body, op, ctx) { body.tables ||= []; body.tiles ||= []; if (!Object.hasOwn(OPS, op.op)) refuse(`on a dashboard I can: ${DASH_OPS.join(', ')}, rename`); return OPS[op.op](body, op, ctx); }
export const look = (d) => ({ tables: (d.tables || []).map((t) => `${t.name} (${t.from})`), tiles: (d.tiles || []).map((x, i) => `${i + 1}: ${x.type} ${x.how} ${x.y || 'rows'}${x.x ? ` by ${x.x}` : ''}${x.split ? ` split by ${x.split}` : ''}`), filters: d.filters || [] });
