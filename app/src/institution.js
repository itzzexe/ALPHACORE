// Institution kits — the first month of paperwork, in one act.
//
// An empty platform asks a ministry and a clinic the same blank questions. A
// kit answers the ones that are the same everywhere for that kind of place:
// the units, the posts in them, the leave types, the first policies as drafts,
// and the list of what only they can answer. A person sees all of it before
// any of it exists, applies it once, and edits it afterwards like anything
// else. Applying twice adds what is missing and touches nothing that is there.
import { q, one, exec } from './db.js';
import { audit } from './audit.js';
import { createOrgUnit, createPosition } from './core2/identity.js';
import { createPolicy } from './core2/time.js';
import { createDoc } from './policies.js';
import { createTask } from './pm.js';
import { KITS, COMMON } from './institution/kits.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };

export function overview() {
  return {
    kits: Object.entries(KITS).map(([id, k]) => ({ id, name: k.en, nameAr: k.ar, what: k.what, units: k.units.length, posts: k.units.reduce((a, x) => a + x.positions.length, 0), policies: k.policies.length + COMMON.policies.length })),
    applied: q('SELECT * FROM org_kits ORDER BY id DESC LIMIT 20').map((r) => ({ ...r, made: JSON.parse(r.made) })),
    now: { units: one('SELECT COUNT(*) AS n FROM hr_org_unit').n, posts: one('SELECT COUNT(*) AS n FROM hr_position').n, people: one("SELECT COUNT(*) AS n FROM hr_employee WHERE state = 'active'").n },
  };
}

function kitOf(id) { const k = Object.hasOwn(KITS, id) ? KITS[id] : null; if (!k) refuse(`a kit is one of: ${Object.keys(KITS).join(', ')}`, 404); return k; }
const speech = (lang) => (lang === 'ar' ? 'ar' : 'en');

/** Everything the kit would add, with what is already there marked. */
export function preview({ kit, lang = 'en' }) {
  const k = kitOf(kit); const l = speech(lang);
  return {
    kit, lang: l, name: k[l],
    units: k.units.map((x) => {
      const there = one('SELECT id FROM hr_org_unit WHERE name = ?', x[l]);
      return { code: x.code, name: x[l], parent: x.parent, exists: Boolean(there), positions: x.positions.map((y) => ({ title: y[l], count: y.count, exists: Boolean(there && one('SELECT id FROM hr_position WHERE title = ? AND org_unit_id = ?', y[l], there.id)) })) };
    }),
    leave: COMMON.leave.map((x) => ({ name: x[l], days: x.days, exists: Boolean(one('SELECT id FROM time_leave_policy WHERE name = ?', x[l])) })),
    policies: [...COMMON.policies, ...k.policies].map((x) => ({ kind: x.kind, title: x.title[l], body: x.body[l], exists: Boolean(one('SELECT id FROM pol_docs WHERE title = ?', x.title[l])) })),
    tasks: [...COMMON.tasks, ...k.tasks].map((x) => ({ title: x[l], days: x.days, exists: Boolean(one("SELECT id FROM tasks WHERE title = ? AND state != 'cancelled'", x[l])) })),
  };
}

export function apply({ kit, lang = 'en', actor }) {
  if (!String(actor || '').startsWith('human:')) refuse('a person decides the shape of the organisation', 403);
  const v = preview({ kit, lang });
  const made = { units: 0, positions: 0, leave: 0, policies: 0, tasks: 0 };
  const ids = new Map();
  // Parents come before children in every kit, so one pass is enough.
  for (const x of v.units) {
    let unit = one('SELECT id FROM hr_org_unit WHERE name = ?', x.name);
    if (!unit) { unit = createOrgUnit({ name: x.name, code: x.code, parentId: x.parent ? ids.get(x.parent) : null, actor }); made.units += 1; }
    ids.set(x.code, unit.id);
    for (const y of x.positions) {
      if (one('SELECT id FROM hr_position WHERE title = ? AND org_unit_id = ?', y.title, unit.id)) continue;
      createPosition({ title: y.title, orgUnitId: unit.id, headcount: y.count, actor });
      made.positions += 1;
    }
  }
  for (const x of COMMON.leave) {
    const name = x[v.lang];
    if (one('SELECT id FROM time_leave_policy WHERE name = ?', name)) continue;
    createPolicy({ name, leaveType: x.type, daysPerYear: x.days, needsDocument: x.doc, actor });
    made.leave += 1;
  }
  for (const x of v.policies) if (!x.exists) { createDoc({ kind: x.kind, title: x.title, body: x.body, actor }); made.policies += 1; }
  const due = (n) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
  const pri = new Map([...COMMON.tasks, ...KITS[kit].tasks].map((x) => [x[v.lang], x.priority]));
  for (const x of v.tasks) if (!x.exists) { createTask({ title: x.title, assigneeType: 'human', assigneeId: actor.slice(6), priority: pri.get(x.title), dueDate: due(x.days), actor }); made.tasks += 1; }
  const id = Number(exec('INSERT INTO org_kits (kit, made, applied_by) VALUES (?,?,?)', kit, JSON.stringify(made), actor).lastInsertRowid);
  audit({ actorType: 'human', actorId: actor, action: 'institution.kit_applied', subjectType: 'orgKit', subjectId: id, payload: { kit, lang: v.lang, ...made } });
  return { id, kit, made };
}
