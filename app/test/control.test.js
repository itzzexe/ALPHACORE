// The control room and the institution kits.
//
// A check earns its place by catching the thing and by staying quiet about
// what only looks like it, so each is given both. Then the rest of the promise:
// nobody ticks a finding off, it leaves when the record is right; it climbs by
// itself; an exception has a reason and an end; and a check that could not run
// is not counted as passed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.ALPHACORE_MOCK = 'true';
process.env.ALPHACORE_DB = 'data/test-control.db';
process.env.ALPHACORE_MEMORY_DIR = 'data/test-control-files/memory';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const suffix of ['', '-wal', '-shm']) {
  try { fs.rmSync(path.join(root, 'data', `test-control.db${suffix}`)); } catch { /* first run */ }
}
const { one, q, exec } = await import('../src/db.js');
await import('../src/api.js');
const C = await import('../src/control.js');
const I = await import('../src/institution.js');
const Crew = await import('../src/crew.js');
const Autonomy = await import('../src/autonomy.js');
const { createPerson, employ } = await import('../src/core2/identity.js');
const { createTask } = await import('../src/pm.js');
const { sectionCatalog, SURFACES } = await import('../src/links.js');
const { expandTemplate } = await import('../src/approvals.js');
const { verifyChain } = await import('../src/audit.js');
const ME = 'human:owner';
const day = (n) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
const open = (id) => q("SELECT * FROM ctl_findings WHERE check_id = ? AND state = 'open'", id);
const hire = (name, no) => employ({ personId: createPerson({ displayName: name, actor: ME }).id, employeeNo: no, actor: ME }).id;
const ali = hire('Ali', 'E-1'); const sara = hire('Sara', 'E-2');

test('every check runs against the real schema, and a new company is clean', () => {
  const r = C.sweep({ actor: ME });
  assert.deepEqual(r.unknown, []);
  assert.equal(r.checked, C.CHECKS.length);
  assert.deepEqual(q("SELECT check_id, what FROM ctl_findings WHERE level != 'info'"), []);
});

test('a contradiction between two right entries is found, and leaves when the record is right', () => {
  const pol = one("SELECT id FROM time_leave_policy LIMIT 1")?.id ?? Number(exec("INSERT INTO time_leave_policy (name, leave_type) VALUES ('Annual', 'annual')").lastInsertRowid);
  exec("INSERT INTO time_leave_request (employee_id, policy_id, starts, ends, days, state, created_by) VALUES (?,?,?,?,?,'approved',?)", ali, pol, day(2), day(5), 4, ME);
  const mine = Crew.assign({ employeeId: ali, title: 'Report', dueAt: `${day(3)}T10:00:00.000Z`, actor: ME });
  Crew.assign({ employeeId: ali, title: 'Before the leave', dueAt: `${day(1)}T10:00:00.000Z`, actor: ME });
  C.sweep();
  assert.deepEqual(open('work-during-leave').map((f) => f.key), [String(mine.id)]);
  // A manager's own assignment is reported, not moved, whatever the dial says.
  Crew.setAutopilot(true, { actor: ME });
  C.sweep();
  assert.equal(Crew.getAssignment(mine.id).employee_id, ali);
  Crew.move(mine.id, { action: 'reassign', toEmployeeId: sara, asManager: true, actor: ME });
  assert.equal(C.sweep().cleared, 1);
  assert.equal(open('work-during-leave').length, 0);
  // Work the AI handed out does move, to somebody with room, and says who moved it.
  const ai = Crew.assign({ employeeId: ali, title: 'Planned by AI', dueAt: `${day(4)}T10:00:00.000Z`, source: 'ai', actor: 'agent:AGT-PMO-001' });
  C.sweep();
  assert.equal(Crew.getAssignment(ai.id).employee_id, sara);
  Crew.setAutopilot(false, { actor: ME });
});

test('double bookings, duplicate bills and a payment one person both made and approved', () => {
  const room = Number(exec("INSERT INTO ops_room (name) VALUES ('Hall')").lastInsertRowid);
  const cols = q("SELECT name FROM pragma_table_info('ops_booking')").map((c) => c.name);
  const book = (s, e) => { const row = { room_id: room, title: 'x', starts: s, ends: e, booked_by: ME, created_by: ME, employee_id: ali, state: 'booked' }; const use = Object.keys(row).filter((k) => cols.includes(k)); exec(`INSERT INTO ops_booking (${use}) VALUES (${use.map(() => '?')})`, ...use.map((k) => row[k])); };
  book(`${day(1)} 10:00`, `${day(1)} 11:00`); book(`${day(1)} 11:00`, `${day(1)} 12:00`);
  C.sweep(); assert.equal(open('room-twice').length, 0, 'one ends as the next begins');
  book(`${day(1)} 10:30`, `${day(1)} 10:45`);
  C.sweep(); assert.equal(open('room-twice').length, 1);
  const vendor = one('SELECT id FROM vendors LIMIT 1')?.id ?? Number(exec("INSERT INTO vendors (name, service) VALUES ('V', 'x')").lastInsertRowid);
  const bill = (ref, amount, by, ok) => exec("INSERT INTO fin_ap_bill (vendor_id, ref, amount, issued, due, state, created_by, approved_by) VALUES (?,?,?,?,?,?,?,?)", vendor, ref, amount, day(0), day(20), ok ? 'approved' : 'draft', by, ok);
  bill('A-1', 100, ME, 'human:other'); bill('A-2', 250, ME, null);
  C.sweep(); assert.equal(open('bill-twice').length + open('same-hand').length, 0);
  bill('A-3', 100, ME, ME);
  C.sweep(); assert.equal(open('bill-twice').length, 1); assert.equal(open('same-hand').length, 1);
});

test('a finding climbs by itself, makes one task, and closes it when the record is right', () => {
  Crew.setAutopilot(true, { actor: ME });
  exec("INSERT INTO users (username, display_name, pass, role, perms, status) VALUES ('owner', 'Owner', 'x:y', 'superadmin', '[\"*\"]', 'active')");
  C.setSteward({ username: 'owner', actor: ME });
  exec("INSERT INTO adm_obligation (title, authority, due, created_by) VALUES ('Annual filing', 'Registrar', ?, ?)", day(-1), ME);
  C.sweep();
  const f = open('obligation-late')[0];
  assert.equal(f.step, 1, 'told at once');
  assert.equal(f.task_id, null);
  exec("UPDATE ctl_findings SET first_seen = datetime('now','-5 hours') WHERE id = ?", f.id);
  C.sweep(); C.sweep();
  const t = one('SELECT * FROM tasks WHERE id = ?', open('obligation-late')[0].task_id);
  assert.equal(t.assignee_id, 'owner');
  assert.equal(q("SELECT id FROM tasks WHERE title LIKE '%Annual filing%'").length, 1);
  assert.equal(one("SELECT actor_type FROM audit_log WHERE action = 'task.created' AND subject_id = ?", String(t.id)).actor_type, 'system', 'the record does not say a person did it');
  exec("UPDATE adm_obligation SET state = 'done'");
  C.sweep();
  assert.equal(one('SELECT state FROM tasks WHERE id = ?', t.id).state, 'done');
  Crew.setAutopilot(false, { actor: ME });
});

test('an exception needs a person, a reason and an end, and comes back after it', () => {
  createTask({ title: 'Old thing', dueDate: day(-3), assigneeId: 'owner', actor: ME });
  C.sweep();
  const f = open('task-overdue').find((x) => x.what.includes('Old thing'));
  assert.throws(() => C.accept({ id: f.id, why: 'x', until: day(3), actor: 'agent:AGT-DEP-001' }), /a person/);
  assert.throws(() => C.accept({ id: f.id, why: ' ', until: day(3), actor: ME }), /why/);
  assert.throws(() => C.accept({ id: f.id, why: 'x', until: day(-1), actor: ME }), /after today/);
  C.accept({ id: f.id, why: 'Waiting for the ministry', until: day(3), actor: ME });
  C.sweep();
  assert.ok(!open('task-overdue').some((x) => x.id === f.id));
  exec('UPDATE ctl_findings SET accepted_until = ? WHERE id = ?', day(-1), f.id);
  C.sweep();
  assert.ok(open('task-overdue').some((x) => x.id === f.id));
});

test('a check that cannot run is unknown, not passed, and its findings are left alone', () => {
  const c = C.CHECKS.find((x) => x.id === 'task-overdue');
  const real = c.find; const before = open('task-overdue').length;
  c.find = () => { throw new Error('no such table'); };
  const r = C.sweep();
  c.find = real;
  assert.deepEqual(r.unknown.map((u) => u.id), ['task-overdue']);
  assert.equal(r.checked, C.CHECKS.length - 1);
  assert.equal(open('task-overdue').length, before);
});

test('the dial moves every switch together, only by a person, and never covers money', () => {
  assert.throws(() => C.setDial({ level: 'unattended', actor: 'agent:AGT-DEP-001' }), /owner/);
  assert.equal(C.setDial({ level: 'automatic', actor: ME }).level, 'automatic');
  assert.equal(Autonomy.autonomyLevel(), 'full');
  assert.equal(C.setDial({ level: 'unattended', actor: ME }).level, 'unattended');
  assert.ok(C.dial().never.includes('payout') && C.dial().never.includes('serverCommand'));
  Crew.setAutopilot(false, { actor: ME });
  assert.equal(C.dial().level, 'mixed', 'a switch moved by hand shows');
  const off = C.setDial({ level: 'assisted', actor: ME });
  assert.equal(off.level, 'assisted');
  assert.ok(off.switches.every((s) => !s.on));
});

test('every kit is seen before it exists, applies whole, and twice changes nothing', () => {
  for (const k of I.overview().kits) for (const lang of ['en', 'ar']) {
    const v = I.preview({ kit: k.id, lang });
    const codes = new Set();
    for (const u of v.units) { assert.ok(!u.parent || codes.has(u.parent), `${k.id}: ${u.code} before its parent`); assert.ok(!codes.has(u.code), `${k.id}: ${u.code} twice`); codes.add(u.code); }
  }
  assert.throws(() => I.preview({ kit: 'constructor' }), /a kit is one of/);
  assert.throws(() => I.apply({ kit: 'government', actor: 'agent:AGT-DEP-001' }), /a person/);
  const units = one('SELECT COUNT(*) AS n FROM hr_org_unit').n;
  const v = I.preview({ kit: 'government', lang: 'ar' });
  const a = I.apply({ kit: 'government', lang: 'ar', actor: ME });
  assert.equal(a.made.units, v.units.filter((u) => !u.exists).length);
  assert.equal(one('SELECT COUNT(*) AS n FROM hr_org_unit').n, units + a.made.units);
  assert.equal(one("SELECT state FROM pol_docs WHERE title = 'تفويض الصلاحيات'").state, 'draft', 'a policy from a kit is not in force until somebody publishes it');
  assert.deepEqual(I.apply({ kit: 'government', lang: 'ar', actor: ME }).made, { units: 0, positions: 0, leave: 0, policies: 0, tasks: 0 });
});

test('the three departments are in the catalogue, in one surface each, and in the roles', () => {
  const ids = new Set(sectionCatalog().map((s) => s.id));
  for (const id of ['deputy', 'control', 'institution']) {
    assert.ok(ids.has(id), id);
    assert.equal(SURFACES.filter((s) => s.departments.includes(id)).length, 1, id);
  }
  assert.ok(expandTemplate('observer').includes('deputy.use'));
  assert.ok(!expandTemplate('observer').includes('control.manage'));
  assert.equal(verifyChain().ok, true);
});
