// The control room — every rule the record must obey, checked on a clock.
//
// Software stops a wrong entry where it is typed; most of what goes wrong in
// an organisation is not a wrong entry. It is two right ones that contradict
// each other, or a right one nobody followed up: a room promised twice, work
// due from somebody who is on leave, the same bill entered on two days, a
// login still open for a person who left. No page shows those, because no one
// page holds both halves.
//
// So each is written down here as a check: a question with a yes-or-no answer,
// asked of the whole record every few minutes. What fails is a finding, open
// until the record no longer fails it — nobody ticks it off. It climbs by
// itself: shown, then told, then a task with somebody's name on it. A person
// may accept one, with a reason and an end date, because some exceptions are
// real; it comes back when the date passes.
//
// A check that could not be run is counted as unknown, never as passed.
//
// The dial is the other half: one setting for how much the company does
// without being asked, in place of five switches on five pages.
import { q, one, exec } from './db.js';
import { audit, verifyChainFast } from './audit.js';
import { notify } from './notify.js';
import { getSetting, setSetting } from './settings.js';
import { createTask, setTaskState } from './pm.js';
import { inboxSummary } from './inbox.js';
import * as Crew from './crew.js';
import * as Autonomy from './autonomy.js';
import * as Maestro from './maestro.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
const isHuman = (a) => String(a || '').startsWith('human:');
const ACTOR = 'system:control';
const OPEN_WORK = "('assigned','accepted','in_progress','blocked','returned')";
const money = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const row = (key, what, href = null, level = null) => ({ key: String(key), what: String(what).slice(0, 240), href, level });

export const AREAS = ['people', 'work', 'money', 'operations', 'governance', 'system'];

/** area, level, the page it lives on, and the question. `find` returns what fails it. */
export const CHECKS = [
  // ---- people
  { id: 'login-after-leaving', area: 'people', level: 'crit', href: '#/users', title: 'A login still works for somebody who has left',
    why: 'Access outlives employment unless somebody ends it. This is how former staff walk back in.',
    find: () => q(`SELECT u.id, u.username FROM users u WHERE u.status = 'active' AND u.person_id IS NOT NULL
                   AND EXISTS (SELECT 1 FROM hr_employee e WHERE e.person_id = u.person_id)
                   AND NOT EXISTS (SELECT 1 FROM hr_employee e WHERE e.person_id = u.person_id AND e.state = 'active')`).map((r) => row(r.id, r.username)) },
  { id: 'contract-ended', area: 'people', level: 'crit', href: '#/workforce2', title: 'Somebody is working past the end of their contract',
    why: 'Work without a contract is a dispute waiting for a date.',
    find: () => q(`SELECT e.id, p.display_name AS name, e.contract_ends FROM hr_employee e JOIN hr_person p ON p.id = e.person_id
                   WHERE e.state = 'active' AND e.contract_ends IS NOT NULL AND e.contract_ends < date('now')`).map((r) => row(r.id, `${r.name} — ${r.contract_ends}`)) },
  { id: 'contract-ending', area: 'people', level: 'warn', href: '#/workforce2', title: 'A contract or probation ends within thirty days',
    why: 'Renewing takes longer than a week, and so does saying goodbye properly.',
    find: () => q(`SELECT e.id, p.display_name AS name, e.contract_ends, e.probation_ends FROM hr_employee e JOIN hr_person p ON p.id = e.person_id
                   WHERE e.state = 'active' AND (e.contract_ends BETWEEN date('now') AND date('now','+30 days') OR e.probation_ends BETWEEN date('now') AND date('now','+30 days'))`)
      .map((r) => row(r.id, `${r.name} — ${r.contract_ends || r.probation_ends}`)) },
  { id: 'no-manager', area: 'people', level: 'info', href: '#/orgchart', title: 'An employee has no manager',
    why: 'Leave, lateness and blocked work all climb a line. Without one they climb nowhere.',
    // Somebody is always at the top: one person without a manager is a leader, not a gap.
    find: () => { const rows = q(`SELECT e.id, p.display_name AS name FROM hr_employee e JOIN hr_person p ON p.id = e.person_id WHERE e.state = 'active' AND e.manager_id IS NULL
                   AND NOT EXISTS (SELECT 1 FROM hr_employee r WHERE r.manager_id = e.id AND r.state = 'active')`);
    return one("SELECT COUNT(*) AS n FROM hr_employee WHERE state = 'active'").n > 1 ? rows.map((r) => row(r.id, r.name)) : []; } },
  { id: 'leave-unanswered', area: 'people', level: 'warn', href: '#/time', title: 'A leave request has waited more than three days',
    why: 'People plan around the answer, and stop asking when none comes.',
    find: () => q(`SELECT r.id, p.display_name AS name, r.starts FROM time_leave_request r JOIN hr_employee e ON e.id = r.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE r.state = 'pending' AND r.created_at < datetime('now','-3 days')`).map((r) => row(r.id, `${r.name} — ${r.starts}`)) },

  // ---- work
  { id: 'work-during-leave', area: 'work', level: 'warn', href: '#/crew', title: 'Work is due from somebody who is on leave that day',
    why: 'Two people each did their part correctly, and the work will still be late.', remedy: 'reassign',
    find: () => q(`SELECT a.id, a.title, p.display_name AS name, a.due_at, a.source FROM crew_assignments a JOIN hr_employee e ON e.id = a.employee_id JOIN hr_person p ON p.id = e.person_id
                   JOIN time_leave_request l ON l.employee_id = a.employee_id AND l.state = 'approved' AND date(a.due_at) BETWEEN l.starts AND l.ends
                   WHERE a.state IN ${OPEN_WORK} GROUP BY a.id`).map((r) => row(r.id, `${r.name}: ${r.title} — ${r.due_at.slice(0, 10)}`)) },
  { id: 'work-overdue', area: 'work', level: 'warn', href: '#/crew', title: 'Assigned work is more than two days late',
    why: 'A day is a slip; two is a decision nobody has made.',
    find: () => q(`SELECT a.id, a.title, p.display_name AS name, a.due_at FROM crew_assignments a JOIN hr_employee e ON e.id = a.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE a.state IN ${OPEN_WORK} AND a.due_at IS NOT NULL AND datetime(a.due_at) < datetime('now','-2 days')`).map((r) => row(r.id, `${r.name}: ${r.title} — ${r.due_at.slice(0, 10)}`)) },
  { id: 'work-unpicked', area: 'work', level: 'warn', href: '#/crew', title: 'Assigned work has not been picked up in two days',
    why: 'Either it was not seen or it was not wanted. Both need a word.', remedy: 'reassign',
    find: () => q(`SELECT a.id, a.title, p.display_name AS name FROM crew_assignments a JOIN hr_employee e ON e.id = a.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE a.state = 'assigned' AND a.updated_at < datetime('now','-2 days')`).map((r) => row(r.id, `${r.name}: ${r.title}`)) },
  { id: 'work-blocked', area: 'work', level: 'warn', href: '#/crew', title: 'Work has been blocked for more than a day',
    why: 'The person has said what they need. Somebody else has to move.',
    find: () => q(`SELECT a.id, a.title, a.blocker, p.display_name AS name FROM crew_assignments a JOIN hr_employee e ON e.id = a.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE a.state = 'blocked' AND a.updated_at < datetime('now','-1 day')`).map((r) => row(r.id, `${r.name}: ${r.title}${r.blocker ? ` — ${r.blocker}` : ''}`)) },
  { id: 'overloaded', area: 'work', level: 'warn', href: '#/crew', title: 'Somebody carries more than a week of open work',
    why: 'Everything they hold is late already; it just has not happened yet.',
    find: () => q(`SELECT a.employee_id AS id, p.display_name AS name, SUM(COALESCE(a.estimate_h, 4)) AS h FROM crew_assignments a JOIN hr_employee e ON e.id = a.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE a.state IN ${OPEN_WORK} GROUP BY a.employee_id HAVING h > 40`).map((r) => row(r.id, `${r.name} — ${Math.round(r.h)}h`)) },
  { id: 'task-unowned', area: 'work', level: 'warn', href: '#/tasks', title: 'A task with a date has nobody on it',
    why: 'A deadline without a name is a wish.',
    find: () => q("SELECT id, title, due_date FROM tasks WHERE state IN ('todo','doing','blocked') AND due_date IS NOT NULL AND (assignee_id IS NULL OR assignee_id = '')").map((r) => row(r.id, `${r.title} — ${r.due_date}`)) },
  { id: 'task-overdue', area: 'work', level: 'warn', href: '#/tasks', title: 'A task is past its date',
    why: 'Finish it, move it, or say it will not be done.',
    // A task this room raised is chased through its finding, not by a second finding about the task.
    find: () => q("SELECT id, title, due_date, assignee_id FROM tasks WHERE state IN ('todo','doing','blocked') AND due_date < date('now') AND created_by != ?", ACTOR).map((r) => row(r.id, `${r.title} — ${r.due_date}${r.assignee_id ? ` · ${r.assignee_id}` : ''}`)) },
  { id: 'project-still', area: 'work', level: 'info', href: '#/projects', title: 'An active project has not moved in two weeks',
    why: 'Quiet projects are finished, stuck or forgotten, and look the same from outside.',
    find: () => q(`SELECT p.id, p.name FROM projects p WHERE p.state = 'active' AND p.created_at < datetime('now','-14 days')
                   AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND (t.created_at > datetime('now','-14 days') OR t.done_at > datetime('now','-14 days')))`).map((r) => row(r.id, r.name)) },

  // ---- money
  { id: 'books-unbalanced', area: 'money', level: 'crit', href: '#/ledger', title: 'A journal entry does not balance',
    why: 'Debits equal credits or the books are wrong; there is no third state.',
    find: () => q(`SELECT j.id, j.ref, SUM(CASE WHEN l.side = 'debit' THEN l.amount ELSE -l.amount END) AS gap FROM journal j JOIN journal_lines l ON l.journal_id = j.id
                   WHERE j.state != 'draft' GROUP BY j.id HAVING ABS(gap) > 0.005`).map((r) => row(r.id, `${r.ref} — ${money(r.gap)}`)) },
  { id: 'bill-twice', area: 'money', level: 'crit', href: '#/payables', title: 'The same bill looks entered twice',
    why: 'Same vendor, same amount, same date. Paying it once is enough.',
    find: () => q(`SELECT MIN(b.id) AS id, v.name, b.amount, b.issued, COUNT(*) AS n, GROUP_CONCAT(b.ref, ', ') AS refs FROM fin_ap_bill b LEFT JOIN vendors v ON v.id = b.vendor_id
                   WHERE b.state != 'void' GROUP BY b.vendor_id, b.amount, b.issued HAVING n > 1`).map((r) => row(r.id, `${r.name || '—'}: ${money(r.amount)} × ${r.n} (${r.refs})`)) },
  { id: 'bill-overdue', area: 'money', level: 'warn', href: '#/payables', title: 'An approved bill is past due',
    why: 'It was agreed to be owed. The supplier is counting the days too.',
    find: () => q("SELECT b.id, b.ref, b.amount, b.currency, b.due FROM fin_ap_bill b WHERE b.state = 'approved' AND b.due < date('now')").map((r) => row(r.id, `${r.ref} — ${money(r.amount)} ${r.currency || ''} · ${r.due}`)) },
  { id: 'invoice-overdue', area: 'money', level: 'warn', href: '#/receivables', title: 'A customer is past due',
    why: 'Money already earned and not yet collected.',
    find: () => q("SELECT id, ref, amount, paid_amount, currency, due FROM fin_ar_invoice WHERE state = 'issued' AND due < date('now')").map((r) => row(r.id, `${r.ref} — ${money(r.amount - (r.paid_amount || 0))} ${r.currency || ''} · ${r.due}`)) },
  { id: 'same-hand', area: 'money', level: 'crit', href: '#/bank', title: 'The same person prepared and approved a payment',
    why: 'Two people is the oldest control there is, and the first one skipped in a hurry.',
    find: () => [
      ...q("SELECT id, created_by, amount FROM bank_transfer WHERE approved_by IS NOT NULL AND approved_by = created_by AND created_at > datetime('now','-90 days')").map((r) => row(`transfer:${r.id}`, `${r.created_by.replace('human:', '')} — ${money(r.amount)}`, '#/bank')),
      ...q("SELECT id, ref, created_by, amount FROM fin_ap_bill WHERE approved_by IS NOT NULL AND approved_by = created_by AND state != 'void' AND created_at > datetime('now','-90 days')").map((r) => row(`bill:${r.id}`, `${r.created_by.replace('human:', '')} — ${r.ref} ${money(r.amount)}`, '#/payables')),
      ...q("SELECT id, period, created_by FROM pay_run WHERE approved_by IS NOT NULL AND approved_by = created_by AND created_at > datetime('now','-90 days')").map((r) => row(`payroll:${r.id}`, `${r.created_by.replace('human:', '')} — ${r.period}`, '#/finops2')),
    ] },
  { id: 'expense-unanswered', area: 'money', level: 'warn', href: '#/finops2', title: 'An expense claim has waited more than a week',
    why: 'Somebody paid for the company out of their own pocket.',
    find: () => q(`SELECT x.id, p.display_name AS name, x.amount, x.currency FROM fin_expense x JOIN hr_employee e ON e.id = x.employee_id JOIN hr_person p ON p.id = e.person_id
                   WHERE x.state = 'submitted' AND x.created_at < datetime('now','-7 days')`).map((r) => row(r.id, `${r.name} — ${money(r.amount)} ${r.currency || ''}`)) },

  // ---- operations
  { id: 'stock-negative', area: 'operations', level: 'crit', href: '#/inventory', title: 'Stock is below zero',
    why: 'More left the shelf than was ever on it, so one of the moves is wrong.',
    find: () => q(`SELECT i.id, i.sku, i.name, m.warehouse_id AS w, SUM(m.qty) AS level FROM ops_stock_move m JOIN ops_item i ON i.id = m.item_id
                   GROUP BY i.id, m.warehouse_id HAVING level < 0`).map((r) => row(`${r.id}:${r.w}`, `${r.sku} ${r.name} — ${r.level}`)) },
  { id: 'stock-low', area: 'operations', level: 'warn', href: '#/inventory', title: 'Stock is below its minimum',
    why: 'The minimum was set to leave time to buy more. That time has started.',
    find: () => q(`SELECT i.id, i.sku, i.name, i.min_qty, COALESCE((SELECT SUM(qty) FROM ops_stock_move m WHERE m.item_id = i.id), 0) AS level FROM ops_item i
                   WHERE i.state = 'active' AND i.min_qty > 0 AND level < i.min_qty AND level >= 0`).map((r) => row(r.id, `${r.sku} ${r.name} — ${r.level}/${r.min_qty}`)) },
  { id: 'room-twice', area: 'operations', level: 'warn', href: '#/facilities', title: 'A room is booked twice at the same time',
    why: 'Better found now than at the door.',
    find: () => q(`SELECT a.id, b.id AS other, r.name, a.starts FROM ops_booking a JOIN ops_booking b ON b.room_id = a.room_id AND b.id > a.id AND b.starts < a.ends AND b.ends > a.starts AND b.state = 'booked'
                   JOIN ops_room r ON r.id = a.room_id WHERE a.state = 'booked' AND a.ends > datetime('now')`).map((r) => row(`${r.id}:${r.other}`, `${r.name} — ${r.starts}`)) },
  { id: 'ticket-late', area: 'operations', level: 'warn', href: '#/helpdesk', title: 'A help desk ticket is past its promise',
    why: 'The time was promised when it was opened.',
    find: () => q("SELECT id, ref, title FROM ops_ticket WHERE state IN ('open','in_progress','waiting') AND datetime(sla_due) < datetime('now')").map((r) => row(r.id, `${r.ref} — ${r.title}`)) },
  { id: 'incident-cold', area: 'operations', level: 'crit', href: '#/incidents', title: 'An incident has been open for more than a day',
    why: 'It is either over, and nobody said so, or it is not, and nobody is on it.',
    find: () => q("SELECT id, sev, title FROM incidents WHERE state = 'open' AND created_at < datetime('now','-1 day')").map((r) => row(r.id, `${r.sev} — ${r.title}`)) },
  { id: 'step-late', area: 'operations', level: 'warn', href: '#/procruns', title: 'A process step is past its time',
    why: 'Every step after it is waiting.',
    find: () => q("SELECT id, step, role, due_at FROM proc_steps WHERE state = 'active' AND datetime(due_at) < datetime('now')").map((r) => row(r.id, `${r.step} — ${r.role}`)) },

  // ---- governance
  { id: 'obligation-late', area: 'governance', level: 'crit', href: '#/regulatory', title: 'An obligation to an authority is overdue',
    why: 'The fine starts on a date, not on a reminder.',
    find: () => q("SELECT id, title, authority, due FROM adm_obligation WHERE state != 'done' AND due < date('now')").map((r) => row(r.id, `${r.title} — ${r.authority} · ${r.due}`)) },
  { id: 'obligation-soon', area: 'governance', level: 'warn', href: '#/regulatory', title: 'An obligation falls due within a week',
    why: 'A week is enough to do it calmly.',
    find: () => q("SELECT id, title, authority, due FROM adm_obligation WHERE state != 'done' AND due BETWEEN date('now') AND date('now','+7 days')").map((r) => row(r.id, `${r.title} — ${r.authority} · ${r.due}`)) },
  { id: 'licence-lapsing', area: 'governance', level: 'crit', href: '#/regulatory', title: 'A licence has lapsed or will within thirty days',
    why: 'Operating on a lapsed licence is not a paperwork problem.',
    find: () => q("SELECT id, name, authority, expires FROM adm_license WHERE state != 'renewed' AND expires < date('now','+30 days')").map((r) => row(r.id, `${r.name} — ${r.authority} · ${r.expires}`)) },
  { id: 'agreement-lapsing', area: 'governance', level: 'warn', href: '#/legal', title: 'A signed agreement expires within thirty days',
    why: 'Renewed on purpose or ended on purpose; never by default.',
    find: () => q("SELECT id, title, counterparty, expires_at FROM contracts WHERE state = 'signed' AND expires_at IS NOT NULL AND date(expires_at) BETWEEN date('now') AND date('now','+30 days')").map((r) => row(r.id, `${r.title} — ${r.counterparty} · ${r.expires_at.slice(0, 10)}`)) },
  { id: 'policy-stale', area: 'governance', level: 'info', href: '#/policies', title: 'A published policy is past its review date',
    why: 'A rule nobody has re-read is a rule nobody is sure of.',
    find: () => q("SELECT id, code, title, next_review FROM pol_docs WHERE state = 'published' AND next_review < date('now')").map((r) => row(r.id, `${r.code} ${r.title} — ${r.next_review}`)) },
  { id: 'decision-stuck', area: 'governance', level: 'warn', href: '#/approvals', title: 'Something has waited on a person for more than two days',
    why: 'The work behind it is finished and cannot leave.',
    find: () => inboxSummary().items.filter((i) => i.ageHours > 48 && i.severity !== 'low').slice(0, 50).map((i) => row(`${i.kind}:${i.id}`, `${i.title} — ${Math.round(i.ageHours / 24)}d`, i.href)) },

  // ---- the system itself
  { id: 'record-broken', area: 'system', level: 'crit', href: '#/audit', title: 'The audit record does not verify',
    why: 'Somebody or something changed the past.',
    find: () => { const v = verifyChainFast(); return v.ok ? [] : [row(`seq:${v.brokenAt}`, `#${v.brokenAt}`)]; } },
  { id: 'backup-old', area: 'system', level: 'crit', href: '#/backups', title: 'There is no backup from the last two days',
    why: 'Everything on this page lives in one file.',
    // A company in its first two days has not missed anything yet.
    find: () => (one("SELECT COUNT(*) AS n FROM backups WHERE created_at > datetime('now','-2 days')").n || !one("SELECT seq FROM audit_log WHERE occurred_at < datetime('now','-2 days') LIMIT 1")
      ? [] : [row('backup', one('SELECT MAX(created_at) AS at FROM backups').at || '—')]) },
  { id: 'run-stalled', area: 'system', level: 'warn', href: '#/runs', title: 'A machine has stalled in the middle of its work',
    why: 'It holds its place in the queue and does nothing with it.',
    find: () => q("SELECT id, agent_id, task_type FROM runs WHERE state = 'running' AND lease_until IS NOT NULL AND lease_until < datetime('now')").map((r) => row(r.id, `${r.agent_id} — ${r.task_type}`)) },
];
const BY_ID = new Map(CHECKS.map((c) => [c.id, c]));

// --------------------------------------------------------------- the sweep --

/** How long a finding waits before each step up, in hours. */
const LADDER = { crit: { tell: 0, task: 4 }, warn: { tell: 6, task: 48 }, info: { tell: null, task: null } };

/** Who a finding becomes a task for: the person named for it, or the first owner. */
const steward = () => getSetting('CONTROL_STEWARD') || one("SELECT username FROM users WHERE role = 'superadmin' AND status = 'active' ORDER BY id LIMIT 1")?.username || null;

export function sweep({ actor = ACTOR } = {}) {
  let found = 0; let cleared = 0; let acted = 0;
  const unknown = [];
  for (const c of CHECKS) {
    let rows;
    try { rows = c.find(); } catch (e) { unknown.push({ id: c.id, why: String(e.message).slice(0, 160) }); continue; }
    const live = new Map(q("SELECT * FROM ctl_findings WHERE check_id = ? AND state != 'resolved'", c.id).map((f) => [f.key, f]));
    for (const r of rows) {
      const f = live.get(r.key);
      live.delete(r.key);
      if (!f) {
        exec('INSERT INTO ctl_findings (check_id, key, level, what, href) VALUES (?,?,?,?,?)', c.id, r.key, r.level || c.level, r.what, r.href || c.href);
        found += 1;
      } else {
        // An accepted exception ends on its date and is a finding again, from the start.
        const lapsed = f.state === 'accepted' && f.accepted_until && f.accepted_until < new Date().toISOString().slice(0, 10);
        if (lapsed) exec("UPDATE ctl_findings SET state = 'open', step = 0, first_seen = datetime('now'), last_seen = datetime('now'), what = ? WHERE id = ?", r.what, f.id);
        else exec("UPDATE ctl_findings SET last_seen = datetime('now'), what = ? WHERE id = ?", r.what, f.id);
      }
    }
    // Whatever the check no longer returns has been put right, by whoever did it.
    for (const f of live.values()) {
      exec("UPDATE ctl_findings SET state = 'resolved', resolved_at = datetime('now') WHERE id = ?", f.id);
      if (f.task_id && one("SELECT id FROM tasks WHERE id = ? AND state NOT IN ('done','cancelled')", f.task_id)) setTaskState(f.task_id, { state: 'done', actor: ACTOR });
      cleared += 1;
    }
  }
  const did = climb();
  acted += did.length;
  const open = one("SELECT COUNT(*) AS n FROM ctl_findings WHERE state = 'open'").n;
  exec('INSERT INTO ctl_sweeps (checked, unknown, open, found, cleared, acted) VALUES (?,?,?,?,?,?)', CHECKS.length - unknown.length, unknown.length, open, found, cleared, acted);
  exec("DELETE FROM ctl_sweeps WHERE created_at < datetime('now','-30 days')");
  if (isHuman(actor) || did.length) {
    audit({ actorType: isHuman(actor) ? 'human' : 'system', actorId: actor, action: 'control.sweep', subjectType: 'control', subjectId: null, payload: { checked: CHECKS.length - unknown.length, unknown: unknown.length, open, found, cleared, acted: did } });
  }
  return { checked: CHECKS.length - unknown.length, unknown, open, found, cleared, acted: did };
}

/** What has waited long enough goes up a step. Returns what was done, for the record. */
function climb() {
  const did = [];
  // Handing people work unreviewed is the switch this depends on, however the others stand.
  const auto = Crew.autopilot();
  for (const f of q("SELECT *, (julianday('now') - julianday(first_seen)) * 24 AS hours FROM ctl_findings WHERE state = 'open' ORDER BY CASE level WHEN 'crit' THEN 0 ELSE 1 END, id LIMIT 500")) {
    const c = BY_ID.get(f.check_id);
    const l = LADDER[f.level] || LADDER.info;
    if (!c) continue;
    if (auto && c.remedy === 'reassign') { const r = reassign(f); if (r) { did.push(r); continue; } }
    if (f.step === 0 && l.tell != null && f.hours >= l.tell) {
      notify({ level: f.level === 'crit' ? 'crit' : 'warn', source: 'control', message: `${c.title}: ${f.what}`, subjectType: 'finding', subjectId: f.id });
      exec('UPDATE ctl_findings SET step = 1 WHERE id = ?', f.id);
      f.step = 1;
    }
    // Making work for a person by itself is something the dial has to allow. A
    // finding that already is a task, or an item on the desk, gets no second one.
    if (auto && f.step === 1 && l.task != null && f.hours >= l.task && !f.task_id && !['task-overdue', 'task-unowned', 'decision-stuck'].includes(c.id) && did.length < 10) {
      const who = steward();
      const t = createTask({ title: `${c.title}: ${f.what}`.slice(0, 190), details: `${c.why}\n\nRaised by the control room. It closes itself when the record is right.`, assigneeType: 'human', assigneeId: who, priority: f.level === 'crit' ? 'high' : 'normal', dueDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10), actor: ACTOR });
      exec('UPDATE ctl_findings SET step = 2, task_id = ? WHERE id = ?', t.id, f.id);
      did.push({ what: 'task', finding: f.id, task: t.id });
    }
  }
  return did;
}

/**
 * Work the AI handed out moves to the person with the most room; work a
 * manager gave stays where the manager put it, and is only reported.
 */
function reassign(f) {
  try {
    const a = Crew.getAssignment(Number(f.key));
    if (a.source !== 'ai') return null;
    const away = new Set(q("SELECT employee_id AS id FROM time_leave_request WHERE state = 'approved' AND ? BETWEEN starts AND ends", String(a.due_at || new Date().toISOString()).slice(0, 10)).map((r) => r.id));
    const unit = one('SELECT org_unit_id AS u FROM hr_employee WHERE id = ?', a.employee_id)?.u ?? null;
    const mates = new Set(q("SELECT id FROM hr_employee WHERE state = 'active' AND org_unit_id IS ?", unit).map((r) => r.id));
    const to = Crew.workload().filter((w) => w.employeeId !== a.employee_id && mates.has(w.employeeId) && !away.has(w.employeeId) && w.loadH < 30 && !w.overdue).sort((x, y) => x.loadH - y.loadH)[0];
    if (!to) return null;
    Crew.move(a.id, { action: 'reassign', toEmployeeId: to.employeeId, note: 'moved by the control room', asManager: true, actor: 'agent:AGT-PMO-001' });
    notify({ level: 'info', source: 'control', message: `"${a.title}" moved from ${a.employee} to ${to.name}.`, subjectType: 'crewAssignment', subjectId: a.id });
    return { what: 'reassigned', assignment: a.id, from: a.employee_id, to: to.employeeId };
  } catch { return null; }
}

/** A person decides an exception is real, says why, and until when. */
export function accept({ id, why, until, actor }) {
  if (!isHuman(actor)) refuse('a person accepts an exception', 403);
  const f = one("SELECT * FROM ctl_findings WHERE id = ? AND state = 'open'", Number(id));
  if (!f) refuse('no such open finding', 404);
  if (!String(why || '').trim()) refuse('say why it is acceptable');
  const day = String(until || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= new Date().toISOString().slice(0, 10)) refuse('an exception ends on a date after today');
  if (Date.parse(day) - Date.now() > 366 * 86400_000) refuse('an exception lasts a year at most');
  exec("UPDATE ctl_findings SET state = 'accepted', why = ?, accepted_by = ?, accepted_until = ? WHERE id = ?", String(why).trim().slice(0, 500), actor, day, f.id);
  audit({ actorType: 'human', actorId: actor, action: 'control.accepted', subjectType: 'finding', subjectId: f.id, payload: { check: f.check_id, until: day, why: String(why).trim().slice(0, 200) } });
  return one('SELECT * FROM ctl_findings WHERE id = ?', f.id);
}

export function setSteward({ username, actor }) {
  if (!isHuman(actor)) refuse('a person names the steward', 403);
  const u = one("SELECT username FROM users WHERE username = ? AND status = 'active'", String(username || ''));
  if (!u) refuse('no such active account', 404);
  setSetting('CONTROL_STEWARD', u.username);
  audit({ actorType: 'human', actorId: actor, action: 'control.steward_set', subjectType: 'user', subjectId: u.username });
  return { steward: u.username };
}

// ---------------------------------------------------------------- the dial --

export const LEVELS = {
  assisted: { label: 'Assisted', what: 'Machines prepare; people decide and hand out the work.' },
  automatic: { label: 'Automatic', what: 'Work is planned, handed out, chased and approved by itself. The heaviest decisions still wait for you.' },
  unattended: { label: 'Unattended', what: 'Nothing the platform may decide waits for a person. Money, brokers, servers and filings still do.' },
};

/** The switches behind the dial, read as they are — somebody may have moved one by hand. */
export function switches() {
  return [
    { id: 'decisions', label: 'Decisions taken without you', on: Autonomy.autonomyLevel() !== 'off', value: Autonomy.autonomyLevel(), href: '#/approvals' },
    { id: 'orchestrator', label: 'The orchestrator plans the company\'s next moves', on: Maestro.isEnabled() && Maestro.mode() === 'live', href: '#/harmony' },
    { id: 'dispatch', label: 'Work plans go to staff without being reviewed', on: Crew.autopilot(), href: '#/crew' },
    { id: 'operator', label: 'The local operator files the requests it proposes', on: getSetting('LOCAL_OPERATOR_MODE') === 'act', href: '#/localai' },
  ];
}
export function dial() {
  const s = switches();
  const on = s.filter((x) => x.on).length;
  const level = on === 0 ? 'assisted' : on === s.length ? (Autonomy.isUnattended() ? 'unattended' : 'automatic') : 'mixed';
  return { level, switches: s, levels: LEVELS, never: [...Autonomy.NEVER] };
}
export function setDial({ level, actor }) {
  if (!isHuman(actor)) refuse('how much runs by itself is an owner\'s decision', 403);
  if (!LEVELS[level]) refuse(`level is one of: ${Object.keys(LEVELS).join(', ')}`);
  const on = level !== 'assisted';
  const before = dial().level;
  Autonomy.setAutonomy(level === 'assisted' ? 'off' : level === 'unattended' ? 'unattended' : 'full', actor);
  Maestro.setEnabled(on, actor);
  if (on) Maestro.setMode('live', actor);
  Crew.setAutopilot(on, { actor });
  setSetting('LOCAL_OPERATOR_MODE', on ? 'act' : 'propose');
  audit({ actorType: 'human', actorId: actor, action: 'control.dial_set', subjectType: 'control', subjectId: level, payload: { from: before, to: level } });
  return dial();
}

// ------------------------------------------------------------------- reads --

export function overview() {
  const open = q(`SELECT * FROM ctl_findings WHERE state = 'open' ORDER BY CASE level WHEN 'crit' THEN 0 WHEN 'warn' THEN 1 ELSE 2 END, first_seen LIMIT 300`);
  const accepted = q("SELECT * FROM ctl_findings WHERE state = 'accepted' ORDER BY accepted_until LIMIT 100");
  const last = one('SELECT * FROM ctl_sweeps ORDER BY id DESC LIMIT 1') || null;
  const by = new Map();
  for (const f of open) by.set(f.check_id, (by.get(f.check_id) || 0) + 1);
  return {
    dial: dial(),
    steward: steward(),
    last,
    open,
    accepted,
    crit: open.filter((f) => f.level === 'crit').length,
    checks: CHECKS.map((c) => ({ id: c.id, area: c.area, level: c.level, title: c.title, why: c.why, href: c.href, open: by.get(c.id) || 0, remedy: c.remedy || null })),
    cleared7: one("SELECT COUNT(*) AS n FROM ctl_findings WHERE state = 'resolved' AND resolved_at > datetime('now','-7 days')").n,
    trend: q("SELECT date(created_at) AS day, MAX(open) AS open FROM ctl_sweeps GROUP BY day ORDER BY day DESC LIMIT 14").reverse(),
    ladder: LADDER,
  };
}

/** Every five minutes. */
export function controlTick() { return sweep({}); }
