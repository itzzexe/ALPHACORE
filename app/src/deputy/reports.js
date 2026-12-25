// Reports, written from the record and from nothing else.
//
// Every figure is read at the moment the report is asked for and carries the
// page it came from. No model writes any of it: a report is what somebody
// takes into a meeting, and a plausible number is worse there than a missing
// one. A section the reader has no right to is left out and said to be left
// out — a report must not become the way around a permission.
import { q, one, exec } from '../db.js';
import { audit } from '../audit.js';
import { hasPerm } from '../auth.js';
import { companyName } from '../settings.js';
import { inboxSummary } from '../inbox.js';
import * as Health from '../healthindex.js';
import * as Crew from '../crew.js';
import { attendanceToday } from '../core2/time.js';
import { cashPosition } from '../core2/bank.js';
import { apAging, arAging } from '../core2/finance.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
const n = (sql, ...p) => one(sql, ...p).n;
const fact = (label, value, tone = '') => ({ label, value, tone });
const bad = (v) => (v ? 'bad' : 'ok');

const SECTIONS = {
  health: { title: 'Company health', href: '#/healthindex', perm: 'healthindex.view', build: () => {
    const h = Health.compute();
    return { facts: [fact('Health index', h.score ?? '—', h.score == null ? '' : h.score >= 60 ? 'ok' : 'bad'), ...h.pillars.map((p) => fact(p.label, p.score ?? '—', p.score == null ? '' : p.score >= 60 ? 'ok' : 'bad'))] };
  } },
  decisions: { title: 'Waiting for a decision', href: '#/approvals', perm: 'dashboard.view', build: () => {
    const i = inboxSummary();
    return { facts: [fact('Waiting', i.total, i.total ? 'warn' : 'ok'), fact('Urgent', i.high, bad(i.high)), fact('Oldest, in days', Math.round(i.oldestHours / 24))], head: ['Item', 'Days waiting'], rows: i.items.slice(0, 12).map((x) => [x.title, Math.round(x.ageHours / 24)]) };
  } },
  control: { title: 'What the control room found', href: '#/control', perm: 'control.view', build: () => {
    const rows = q("SELECT level, what, check_id, first_seen FROM ctl_findings WHERE state = 'open' ORDER BY CASE level WHEN 'crit' THEN 0 WHEN 'warn' THEN 1 ELSE 2 END, first_seen LIMIT 20");
    const c = (l) => n("SELECT COUNT(*) AS n FROM ctl_findings WHERE state = 'open' AND level = ?", l);
    return { facts: [fact('Critical', c('crit'), bad(c('crit'))), fact('Need attention', c('warn'), c('warn') ? 'warn' : 'ok'), fact('Put right this week', n("SELECT COUNT(*) AS n FROM ctl_findings WHERE state = 'resolved' AND resolved_at > datetime('now','-7 days')"))], head: ['Finding', 'Since'], rows: rows.map((r) => [r.what, r.first_seen.slice(0, 10)]) };
  } },
  attendance: { title: 'Attendance today', href: '#/time', perm: 'people.view', build: () => {
    const a = attendanceToday();
    return { facts: [fact('Present', a.present, 'ok'), fact('Not checked in', a.absent, a.absent ? 'warn' : 'ok'), fact('On leave', a.onLeave)], head: ['Not checked in'], rows: a.people.filter((p) => !p.in && !p.onLeave).slice(0, 30).map((p) => [p.display_name]) };
  } },
  workload: { title: 'Who is carrying what', href: '#/crew', perm: 'crew.view', build: () => {
    const w = Crew.workload().sort((a, b) => b.overdue - a.overdue || b.loadH - a.loadH);
    return { facts: [fact('People', w.length), fact('With late work', w.filter((x) => x.overdue).length, bad(w.some((x) => x.overdue))), fact('Free', w.filter((x) => !x.open).length)], head: ['Name', 'Open', 'Late', 'Hours', 'On time, %'], rows: w.slice(0, 40).map((x) => [x.name, x.open, x.overdue, x.loadH, x.onTimeRate ?? '—']) };
  } },
  tasks: { title: 'Tasks', href: '#/tasks', perm: 'tasks.view', build: () => {
    const open = "state IN ('todo','doing','blocked')";
    const late = q(`SELECT title, due_date, assignee_id FROM tasks WHERE ${open} AND due_date < date('now') ORDER BY due_date LIMIT 20`);
    return { facts: [fact('Open', n(`SELECT COUNT(*) AS n FROM tasks WHERE ${open}`)), fact('Overdue', n(`SELECT COUNT(*) AS n FROM tasks WHERE ${open} AND due_date < date('now')`), bad(late.length)), fact('Finished in seven days', n("SELECT COUNT(*) AS n FROM tasks WHERE done_at > datetime('now','-7 days')"), 'ok')], head: ['Overdue task', 'Due', 'With'], rows: late.map((r) => [r.title, r.due_date, r.assignee_id || '—']) };
  } },
  projects: { title: 'Projects', href: '#/projects', perm: 'projects.view', build: () => {
    const rows = q(`SELECT p.name, p.state, (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.state != 'cancelled') AS total,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.state = 'done') AS done,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.state IN ('todo','doing','blocked') AND t.due_date < date('now')) AS late FROM projects p WHERE p.state IN ('active','paused') ORDER BY late DESC, p.created_at DESC LIMIT 40`);
    return { facts: [fact('Active', rows.filter((r) => r.state === 'active').length), fact('With late tasks', rows.filter((r) => r.late).length, bad(rows.some((r) => r.late)))], head: ['Project', 'Done', 'Late tasks'], rows: rows.map((r) => [r.name, r.total ? `${Math.round((r.done / r.total) * 100)}%` : '—', r.late]) };
  } },
  cash: { title: 'Cash', href: '#/bank', perm: 'bank.view', build: () => {
    const c = cashPosition();
    return { facts: [fact('Total in accounts', c.total, c.total < 0 ? 'bad' : ''), fact('Not matched to the ledger', c.accounts.reduce((a, x) => a + x.unmatched, 0))], head: ['Account', 'Currency', 'Balance'], rows: c.accounts.map((a) => [a.name, a.currency, a.ledger]) };
  } },
  owed: { title: 'Owed and owing', href: '#/receivables', perm: 'finance.view', build: () => {
    const ap = apAging(); const ar = arAging();
    const late = (x) => Math.round((x.d30 + x.d60 + x.d90) * 100) / 100;
    return { facts: [fact('Customers owe us', ar.total), fact('Of it, past due', late(ar), bad(late(ar))), fact('We owe suppliers', ap.total), fact('Of that, past due', late(ap), bad(late(ap)))] };
  } },
  risks: { title: 'Open risks', href: '#/risks', perm: 'risks.view', build: () => {
    const rows = q("SELECT title, likelihood * impact AS score, owner FROM risks WHERE state = 'open' ORDER BY score DESC LIMIT 20");
    return { facts: [fact('Open', rows.length), fact('Scored 15 or more', rows.filter((r) => r.score >= 15).length, bad(rows.some((r) => r.score >= 15)))], head: ['Risk', 'Score', 'Owner'], rows: rows.map((r) => [r.title, r.score, r.owner]) };
  } },
  incidents: { title: 'Incidents', href: '#/incidents', perm: 'incidents.view', build: () => {
    const rows = q("SELECT sev, title, state FROM incidents WHERE state IN ('open','mitigated') ORDER BY sev LIMIT 20");
    return { facts: [fact('Open', rows.length, bad(rows.length))], head: ['Severity', 'Incident', 'State'], rows: rows.map((r) => [r.sev, r.title, r.state]) };
  } },
  machines: { title: 'What the AI did', href: '#/runs', perm: 'runs.view', build: () => {
    const r = one("SELECT COALESCE(SUM(state = 'done'), 0) AS done, COALESCE(SUM(state = 'failed'), 0) AS failed, COALESCE(SUM(cost_usd), 0) AS cost FROM runs WHERE created_at > datetime('now','-7 days')");
    return { facts: [fact('Finished in seven days', r.done, 'ok'), fact('Failed', r.failed, bad(r.failed)), fact('Spent, USD', Math.round(r.cost * 100) / 100)] };
  } },
};

export const REPORTS = {
  company: { title: 'Company report', sections: ['health', 'decisions', 'control', 'attendance', 'workload', 'tasks', 'projects', 'cash', 'owed', 'risks', 'incidents', 'machines'] },
  people: { title: 'People report', sections: ['attendance', 'workload'] },
  work: { title: 'Work report', sections: ['workload', 'tasks', 'decisions', 'machines'] },
  projects: { title: 'Projects report', sections: ['projects', 'tasks'] },
  money: { title: 'Money report', sections: ['cash', 'owed'] },
  risks: { title: 'Risk report', sections: ['control', 'risks', 'incidents'] },
};

export function buildReport({ kind = 'company', user }) {
  const r = REPORTS[kind];
  if (!r) refuse(`a report is one of: ${Object.keys(REPORTS).join(', ')}`);
  const sections = []; const withheld = [];
  for (const id of r.sections) {
    const s = SECTIONS[id];
    if (!hasPerm(user, s.perm)) { withheld.push(s.title); continue; }
    try { sections.push({ id, title: s.title, href: s.href, ...s.build() }); }
    catch (e) { sections.push({ id, title: s.title, href: s.href, facts: [], error: String(e.message).slice(0, 160) }); }
  }
  if (!sections.length) refuse('nothing in this report is open to you', 403);
  const data = { title: r.title, company: companyName(), sections, withheld };
  const id = Number(exec('INSERT INTO dep_reports (kind, data, created_by) VALUES (?,?,?)', kind, JSON.stringify(data), user.username).lastInsertRowid);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'deputy.report', subjectType: 'report', subjectId: id, payload: { kind, sections: sections.length, withheld: withheld.length } });
  return getReport({ id, user });
}

/** A report shows what its author may see, so it is its author's. */
export function getReport({ id, user }) {
  const r = one('SELECT * FROM dep_reports WHERE id = ? AND created_by = ?', Number(id), user.username);
  if (!r) refuse('no such report', 404);
  return { ...r, data: JSON.parse(r.data) };
}
export const listReports = (user) => q('SELECT id, kind, created_at FROM dep_reports WHERE created_by = ? ORDER BY id DESC LIMIT 30', user.username).map((r) => ({ ...r, title: REPORTS[r.kind]?.title || r.kind }));

/** Which report a few words are asking for. */
export function reportKind(text) {
  const s = String(text || '');
  if (/موظف|حضور|كادر|فريق|دوام|people|staff|team|employee|attendance|hr/.test(s)) return 'people';
  if (/مشاريع|مشروع|project/.test(s)) return 'projects';
  if (/مال|نقد|فلوس|بنك|حساب|سيول|ديون|money|cash|financ|bank/.test(s)) return 'money';
  if (/خطر|مخاطر|خطا|اخطا|حوادث|رقاب|risk|incident|control|error/.test(s)) return 'risks';
  if (/عمل|شغل|مهام|انجاز|انتاج|work|task|progress/.test(s)) return 'work';
  return 'company';
}
