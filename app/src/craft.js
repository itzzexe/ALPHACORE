// CRAFT — the deputy's hands on the desk's programs.
//
// The programs keep whole documents: a workbook with every cell, a drawing as
// markup, a slide as boxes with corners. Asking a model to write those would
// be slow, dear and wrong in the third decimal. So a paper is made and changed
// here by short orders — "add these rows", "sort by Salary", "a card for this
// person" — which are checked, carried out by arithmetic, and refused with a
// sentence that says what would have worked.
//
// It opens nothing the person could not open: every paper is read and written
// through papers.js as them. Every change keeps the version before it, so
// taking one back is always possible; and the chain records which orders were
// carried out on which file, never what was in it.
import { audit } from './audit.js';
import { companyName } from './settings.js';
import * as Papers from './papers.js';
import { sendTo } from './live.js';
import { fromRows, rowsOf } from '../public/lib/pivot.js';
import { study, words } from '../public/lib/insight.js';
import { line, list, refuse } from './craft/kit.js';
import * as Grid from './craft/grid.js';
import * as Pages from './craft/pages.js';
import * as Drawing from './craft/drawing.js';
import * as Figures from './craft/figures.js';
import * as Pictures from './craft/pictures.js';

const NAMES = { doc: ['مستند جديد', 'New document'], sheet: ['جدول جديد', 'New sheet'], deck: ['عرض جديد', 'New presentation'], vector: ['تصميم جديد', 'New design'], image: ['صورة جديدة', 'New picture'], dash: ['لوحة بيانات', 'Dashboard'] };
const MOST_OPS = 60;

/** A table by what the person calls it: a company source, or one of their own sheets. */
function tableOf(user) {
  return (want) => {
    const w = typeof want === 'object' && want ? want : /^\d+$/.test(String(want)) ? { sheet: want } : { company: want };
    if (w.sheet ?? w.paper) { const p = Papers.read({ user, id: w.sheet ?? w.paper }); if (p.kind !== 'sheet') refuse(`"${p.title}" is not a sheet`); return { ...fromRows(rowsOf(p.body)), name: p.title, from: 'sheet', ref: String(p.id) }; }
    const id = String(w.company ?? w.from ?? '').toLowerCase(); const s = Papers.source({ user, id }); return { columns: s.columns, rows: s.rows, name: s.label, from: 'company', ref: s.id };
  };
}
const pictureOf = (user) => (id) => { const p = Papers.read({ user, id }); if (p.kind !== 'image') refuse(`"${p.title}" is not a picture`); return Pictures.showing(p); };
const mineOf = (user) => (id) => { const p = Papers.read({ user, id }); if (p.kind !== 'image') refuse(`"${p.title}" is not a picture`); return p; };
const brief = (p) => ({ id: p.id, kind: p.kind, title: p.title, version: p.version });

export function make({ user, kind, title = '', spec = {}, lang = '' }) {
  if (!Papers.KINDS.includes(kind)) refuse(`a paper is one of: ${Papers.KINDS.join(', ')}`);
  if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) refuse('spec says what goes in it');
  const ar = lang ? lang === 'ar' : /[\u0600-\u06ff]/.test(`${title}${JSON.stringify(spec).slice(0, 3000)}`); const by = user.displayName || user.username; const name = line(title, 160); let r;
  if (kind === 'sheet') {
    let s = spec; if (s.source) { const t = tableOf(user)(s.source); s = { ...s, columns: t.columns, rows: t.rows, totals: s.totals ?? false, name: s.name || t.name }; }
    r = Grid.make(s, { ar });
  } else if (kind === 'doc') r = Pages.makeDoc(spec, { ar, by, title: name, on: new Date().toISOString().slice(0, 10) }); else if (kind === 'deck') r = Pages.makeDeck(spec, { ar, by, title: name, picture: pictureOf(user) }); else if (kind === 'vector') r = Drawing.make(spec, { company: companyName(), title: name, picture: pictureOf(user) }); else if (kind === 'dash') r = Figures.make(spec, { table: tableOf(user) }); else r = Pictures.make(spec, { mine: mineOf(user) });
  const p = Papers.create({ user, kind, title: name || r.title || NAMES[kind][ar ? 0 : 1], body: r.body });
  return { ...brief(p), ...(r.gaps ? { gaps: true } : {}), ...(r.empty ? { empty: true } : {}), ...(r.body.todo ? { todo: r.body.todo.length } : {}) };
}

export function change({ user, id, ops }) {
  const p = Papers.read({ user, id }); if (p.right === 'read') refuse('this was shared with you to read, not to change', 403);
  const orders = list(ops).filter((o) => o && typeof o === 'object'); if (!orders.length) refuse('ops says what to change'); if (orders.length > MOST_OPS) refuse(`at most ${MOST_OPS} changes at once`);
  // The whole list is carried out on a copy: if the third order is wrong, the first two did not happen either.
  let body = p.body ?? {}; let title = p.title; const did = [];
  for (const [i, o] of orders.entries()) {
    try {
      if (o.op === 'rename') { title = line(o.title ?? o.name, 160) || refuse('what should it be called?'); did.push({ op: 'rename' }); continue; }
      const r = p.kind === 'sheet' ? Grid.change(body, o) : p.kind === 'doc' ? Pages.changeDoc(body, o) : p.kind === 'deck' ? Pages.changeDeck(body, o, pictureOf(user)) : p.kind === 'vector' ? Drawing.change(body, o, pictureOf(user)) : p.kind === 'dash' ? Figures.change(body, o, { table: tableOf(user) }) : Pictures.change(body, o, { mine: mineOf(user) });
      did.push({ op: o.op, ...r });
    } catch (e) { if (orders.length > 1) e.message = `change ${i + 1} (${o.op}): ${e.message}`; throw e; }
  }
  const only = did.every((d) => d.op === 'rename'); const s = Papers.save({ user, id: p.id, body: only ? undefined : body, title, version: p.version, keep: true });
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'papers.changed', subjectType: 'paper', subjectId: p.id, payload: { kind: p.kind, ops: did.map((d) => d.op) } });
  // Their own open window too: whoever asked is looking at it.
  sendTo(user.username, { type: 'paper', id: p.id, version: s.version, by: user.username, deputy: true });
  return { id: p.id, kind: p.kind, title: s.title, version: s.version, was: s.was, did, ...(body.todo?.length ? { todo: body.todo.length } : {}) };
}

/** What is in a paper, short enough to be read by whoever is thinking about it. */
export function look({ user, id, sheet = null, from = 0 }) {
  const p = Papers.read({ user, id }); const b = p.body ?? {}; const inside = p.kind === 'sheet' ? Grid.look(b, { sheet: sheet && /^\d+$/.test(sheet) ? Number(sheet) : sheet, from: Math.max(0, Number(from) || 0) }) : p.kind === 'doc' ? Pages.lookDoc(b) : p.kind === 'deck' ? Pages.lookDeck(b) : p.kind === 'vector' ? Drawing.look(b) : p.kind === 'dash' ? Figures.look(b) : Pictures.look(b);
  return { ...brief(p), right: p.right, ...inside };
}

/** The figures behind a sheet, a dashboard or a company table, worked out rather than guessed at. */
export function analyse({ user, id = null, source = null, lang = '', sheet = null }) {
  let t; let start = 2;
  if (source) t = tableOf(user)({ company: source }); else {
    const p = Papers.read({ user, id });
    if (p.kind === 'dash') { const x = p.body.tables?.[0] || refuse('this dashboard has no table yet'); t = x.from === 'file' ? { columns: x.columns || [], rows: x.rows || [], name: x.name } : tableOf(user)(x.from === 'company' ? { company: x.ref } : { sheet: x.ref }); } else if (p.kind === 'sheet') {
      const pages = p.body.sheets; const si = sheet ? Math.max(0, pages.findIndex((s, i) => s.name === sheet || String(i + 1) === String(sheet))) : Math.max(0, pages.findIndex((_s, i) => !Grid.frame(p.body, i).empty)); start = Grid.frame(p.body, si).head + 2; t = { ...fromRows(rowsOf(p.body, si)), name: pages.length > 1 ? `${p.title} — ${pages[si].name}` : p.title };
    } else refuse('figures are read from a sheet, a dashboard or a company table');
  }
  if (!t.rows.length) refuse('there are no rows in it to work with'); const s = study(t); const ar = lang === 'ar';
  return { name: t.name, words: words(s, ar, { line: start }), study: s };
}
