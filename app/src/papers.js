// PAPERS — what people make: notes, documents, spreadsheets, presentations,
// pictures, drawings and dashboards.
//
// One store for all of them, because to the person they are all "my files":
// the same sharing, the same history, the same bin. What is inside a paper is
// the business of the program that opens it (public/os/), and is sealed
// here without being read. The Documents department (doc_*) is something else:
// the company's records, with approval and retention. A paper is a desk drawer.
import { q, one, exec, atomically } from './db.js';
import { audit } from './audit.js';
import { hasPerm } from './auth.js';
import { seal, open } from './vault.js';
import { sendTo } from './live.js';
import { tell } from './notices.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
export const KINDS = ['doc', 'sheet', 'deck', 'image', 'vector', 'dash'];
const MAX = 40e6; const KEEP = 30;
const PLACE = { doc: 'writer', sheet: 'sheets', deck: 'slides', image: 'photo', vector: 'draw', dash: 'bi' };

/** What this person may do with a paper: 'own', 'edit', 'read' or nothing. */
function right(p, username) {
  if (p.owner === username) return 'own';
  if (p.trashed) return null;
  const s = q('SELECT can_edit FROM paper_shares WHERE paper_id = ? AND username IN (?, ?)', p.id, username, '*');
  return s.length ? (s.some((x) => x.can_edit) ? 'edit' : 'read') : null;
}
function get(user, id, need = 'read') {
  const p = one('SELECT * FROM papers WHERE id = ?', Number(id));
  const r = p && right(p, user.username);
  // Not yours and not there look the same from outside.
  if (!r) refuse('no such file', 404);
  if (need === 'own' && r !== 'own') refuse('only whoever made it can do that', 403);
  if (need === 'edit' && r === 'read') refuse('this was shared with you to read, not to change', 403);
  return { p, r };
}
const card = (p, user) => ({ id: p.id, kind: p.kind, title: p.title, owner: p.owner, mine: p.owner === user.username, right: right(p, user.username), version: p.version, editedBy: p.edited_by, at: p.updated_at, trashed: Boolean(p.trashed), shares: p.owner === user.username ? q('SELECT username, can_edit AS canEdit FROM paper_shares WHERE paper_id = ?', p.id).map((s) => ({ ...s, canEdit: Boolean(s.canEdit) })) : [] });
const COLS = 'id, owner, kind, title, version, edited_by, trashed, updated_at';

export function list({ user, kind = null, term = '', trashed = false }) {
  const t = `%${String(term || '').slice(0, 80)}%`;
  const rows = q(`SELECT ${COLS} FROM papers p WHERE title LIKE ?1 AND (?2 IS NULL OR kind = ?2) AND trashed = ?3
    AND (owner = ?4 OR (?3 = 0 AND EXISTS (SELECT 1 FROM paper_shares s WHERE s.paper_id = p.id AND s.username IN (?4, '*')))) ORDER BY updated_at DESC LIMIT 300`, t, kind, trashed ? 1 : 0, user.username);
  return { papers: rows.map((p) => card(p, user)), kinds: KINDS, people: q("SELECT username, display_name AS name FROM users WHERE status = 'active' AND username != ? ORDER BY display_name", user.username) };
}
const fit = (body) => { const s = typeof body === 'string' ? body : JSON.stringify(body ?? null); if (s.length > MAX) refuse('that file is larger than 40 MB'); return s; };
const titleOf = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160);

export function create({ user, kind, title, body = null }) {
  if (!KINDS.includes(kind)) refuse(`a paper is one of: ${KINDS.join(', ')}`);
  const id = Number(exec('INSERT INTO papers (owner, kind, title, body, edited_by) VALUES (?,?,?,?,?)', user.username, kind, titleOf(title) || 'Untitled', seal(fit(body)), user.username).lastInsertRowid);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'papers.made', subjectType: 'paper', subjectId: id, payload: { kind } });
  return read({ user, id });
}
export function read({ user, id }) {
  const { p } = get(user, id);
  return { ...card(p, user), body: JSON.parse(open(p.body)) };
}
/**
 * Saved against the version it was opened from. Two people in one document
 * cannot quietly undo each other: the second to save is told, and chooses.
 */
export function save({ user, id, body, title, version, keep = false }) {
  const { p } = get(user, id, 'edit');
  if (p.trashed) refuse('take it out of the bin first');
  if (Number(version) !== p.version) refuse(`${p.edited_by} changed this while you had it open`, 409);
  // One version per person per ten minutes: an autosave every few seconds is not history.
  const last = one('SELECT edited_by, created_at FROM paper_versions WHERE paper_id = ? ORDER BY id DESC LIMIT 1', p.id);
  // Unless it is asked for: what the deputy changes, and what is put back, must each be possible to undo.
  let was = null;
  if (keep || !last || last.edited_by !== p.edited_by || one("SELECT ? < datetime('now','-10 minutes') AS old", last.created_at).old) {
    was = Number(exec('INSERT INTO paper_versions (paper_id, version, title, body, edited_by) VALUES (?,?,?,?,?)', p.id, p.version, p.title, p.body, p.edited_by).lastInsertRowid);
    exec('DELETE FROM paper_versions WHERE paper_id = ?1 AND id NOT IN (SELECT id FROM paper_versions WHERE paper_id = ?1 ORDER BY id DESC LIMIT ?2)', p.id, KEEP);
  }
  exec("UPDATE papers SET body = ?, title = ?, version = version + 1, edited_by = ?, updated_at = datetime('now') WHERE id = ?", body === undefined ? p.body : seal(fit(body)), titleOf(title) || p.title, user.username, p.id);
  for (const u of new Set([p.owner, ...q('SELECT username FROM paper_shares WHERE paper_id = ?', p.id).map((s) => s.username)])) if (u !== user.username && u !== '*') sendTo(u, { type: 'paper', id: p.id, version: p.version + 1, by: user.username });
  return { id: p.id, version: p.version + 1, title: titleOf(title) || p.title, was };
}
export const versions = ({ user, id }) => ({ versions: q('SELECT id, version, title, edited_by AS by, created_at AS at FROM paper_versions WHERE paper_id = ? ORDER BY id DESC', get(user, id).p.id) });
export function restore({ user, id, versionId, onlyIf = null }) {
  const { p } = get(user, id, 'edit');
  if (onlyIf != null && onlyIf !== 'any' && Number(onlyIf) !== p.version) refuse('the file was changed again since; its earlier versions are under History');
  const v = one('SELECT * FROM paper_versions WHERE id = ? AND paper_id = ?', Number(versionId), p.id) || refuse('no such version', 404);
  save({ user, id, body: JSON.parse(open(v.body)), title: v.title, version: p.version, keep: true });
  if (onlyIf != null) sendTo(user.username, { type: 'paper', id: p.id, version: p.version + 1, by: user.username, deputy: true });
  return read({ user, id });
}
export function share({ user, id, username, access }) {
  const { p } = get(user, id, 'own');
  if (!['read', 'edit', 'none'].includes(access)) refuse('share to read, to edit, or not at all');
  if (username !== '*' && !one("SELECT id FROM users WHERE username = ? AND status = 'active'", username)) refuse('no such colleague');
  if (username === user.username) refuse('it is already yours');
  const had = one('SELECT 1 AS x FROM paper_shares WHERE paper_id = ? AND username = ?', p.id, username);
  if (access === 'none') exec('DELETE FROM paper_shares WHERE paper_id = ? AND username = ?', p.id, username);
  else exec('INSERT INTO paper_shares (paper_id, username, can_edit) VALUES (?,?,?) ON CONFLICT(paper_id, username) DO UPDATE SET can_edit = excluded.can_edit', p.id, username, access === 'edit' ? 1 : 0);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'papers.shared', subjectType: 'paper', subjectId: p.id, payload: { with: username, access } });
  if (!had && access !== 'none' && username !== '*') tell(username, { source: 'papers', title: `${user.displayName || user.username} shared a file with you`, body: p.title, href: `#/${PLACE[p.kind]}?id=${p.id}` });
  return card(p, user);
}
export function trash({ user, id, back = false }) { const { p } = get(user, id, 'own'); exec('UPDATE papers SET trashed = ? WHERE id = ?', back ? 0 : 1, p.id); return { ok: true }; }
export function destroy({ user, id }) {
  const { p } = get(user, id, 'own');
  if (!p.trashed) refuse('it goes to the bin first');
  atomically(() => { exec('DELETE FROM paper_versions WHERE paper_id = ?', p.id); exec('DELETE FROM paper_shares WHERE paper_id = ?', p.id); exec('DELETE FROM papers WHERE id = ?', p.id); });
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'papers.destroyed', subjectType: 'paper', subjectId: p.id });
  return { ok: true };
}

// ------------------------------------------- the company's own figures, for charts --

/**
 * Tables a dashboard may be drawn from. Each names the permission its own
 * department asks for: a chart is not a way round a door.
 */
const month = (col) => `strftime('%Y-%m', ${col})`;
export const SOURCES = [
  { id: 'tasks', label: 'Tasks', perm: 'tasks.view', sql: `SELECT ${month('created_at')} AS month, state, priority, assignee_type AS assignee, COUNT(*) AS tasks FROM tasks GROUP BY 1,2,3,4 ORDER BY 1` },
  { id: 'sales', label: 'Sales', perm: 'sales.view', sql: `SELECT ${month('created_at')} AS month, stage, COUNT(*) AS deals, ROUND(SUM(value_usd),2) AS value FROM deals GROUP BY 1,2 ORDER BY 1` },
  { id: 'customers', label: 'Customers', perm: 'customers.view', sql: `SELECT ${month('created_at')} AS month, COUNT(*) AS customers FROM customers GROUP BY 1 ORDER BY 1` },
  { id: 'support', label: 'Support', perm: 'support.view', sql: `SELECT ${month('created_at')} AS month, state, COUNT(*) AS tickets FROM tickets GROUP BY 1,2 ORDER BY 1` },
  { id: 'models', label: 'AI spending', perm: 'finops.view', sql: "SELECT date(created_at) AS day, provider, model, COUNT(*) AS calls, ROUND(SUM(cost_usd),4) AS cost FROM model_calls WHERE created_at > datetime('now','-120 days') GROUP BY 1,2,3 ORDER BY 1" },
  { id: 'runs', label: 'AI work', perm: 'runs.view', sql: "SELECT date(created_at) AS day, agent_id AS employee, state, COUNT(*) AS runs FROM runs WHERE created_at > datetime('now','-120 days') GROUP BY 1,2,3 ORDER BY 1" },
  { id: 'staff', label: 'Employees by unit', perm: 'people.view', sql: "SELECT COALESCE(u.name,'—') AS unit, e.state, COUNT(*) AS employees FROM hr_employee e LEFT JOIN hr_org_unit u ON u.id = e.org_unit_id GROUP BY 1,2 ORDER BY 3 DESC" },
  { id: 'invoices', label: 'Receivables', perm: 'finance.view', sql: `SELECT ${month('created_at')} AS month, state, currency, COUNT(*) AS invoices, ROUND(SUM(amount),2) AS amount FROM fin_ar_invoice GROUP BY 1,2,3 ORDER BY 1` },
];
export const sources = ({ user }) => ({ sources: SOURCES.filter((s) => hasPerm(user, s.perm)).map(({ id, label }) => ({ id, label })) });
export function source({ user, id }) {
  const s = SOURCES.find((x) => x.id === id) || refuse('no such table', 404);
  if (!hasPerm(user, s.perm)) refuse(`permission required: ${s.perm}`, 403);
  const rows = q(s.sql);
  return { id: s.id, label: s.label, columns: rows.length ? Object.keys(rows[0]) : [], rows: rows.map((r) => Object.values(r)) };
}
