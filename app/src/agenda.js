// AGENDA — one person's days, with everything already known about them in place.
//
// Most of a calendar is written elsewhere: the meeting Core 2 called, the leave
// that was approved, the task that is due. Those are read from where they live
// and shown here; only what the person adds themselves is kept here. Times are
// stored in UTC and the console puts them on the person's own clock.
import { q, one, exec } from './db.js';
import { audit } from './audit.js';
import { tell } from './notices.js';
import { createRoom } from './calls.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
const REPEATS = ['none', 'daily', 'weekly', 'monthly'];
const iso = (v, what) => { const d = new Date(v); if (!v || Number.isNaN(d.getTime())) refuse(`${what} is not a time`); return d.toISOString(); };
const DAY = 86400e3;

/** The times an event happens between two moments. Monthly keeps the day it was given: the 31st skips short months rather than drifting. */
export function occurrences(e, from, to) {
  const start = new Date(e.starts_at); const long = new Date(e.ends_at) - start; const out = [];
  const lo = +new Date(from); const hi = +new Date(to);
  if (e.repeats === 'none') return +start < hi && +start + long >= lo ? [start.toISOString()] : [];
  if (e.repeats === 'monthly') {
    for (let i = 0; i < 1200; i++) { const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, start.getUTCDate(), start.getUTCHours(), start.getUTCMinutes())); if (+d >= hi) break; if (d.getUTCDate() === start.getUTCDate() && +d + long >= lo) out.push(d.toISOString()); }
    return out;
  }
  const step = e.repeats === 'daily' ? DAY : 7 * DAY;
  for (let t = +start + Math.max(0, Math.floor((lo - long - +start) / step)) * step; t < hi && out.length < 400; t += step) if (t + long >= lo) out.push(new Date(t).toISOString());
  return out;
}
const guests = (id) => q('SELECT g.username, g.answer, u.display_name AS name FROM agenda_guests g LEFT JOIN users u ON u.username = g.username WHERE g.event_id = ?', id);
const shape = (e, user, at) => ({ id: e.id, source: 'mine', title: e.title, place: e.place, notes: e.notes, starts: at, ends: new Date(+new Date(at) + (new Date(e.ends_at) - new Date(e.starts_at))).toISOString(), allDay: Boolean(e.all_day), repeats: e.repeats, remind: e.remind_min, room: e.room_code, owner: e.owner, mine: e.owner === user.username, guests: guests(e.id), answer: one('SELECT answer FROM agenda_guests WHERE event_id = ? AND username = ?', e.id, user.username)?.answer || null, first: e.starts_at });
const about = (username) => q("SELECT * FROM agenda_events e WHERE state = 'on' AND (owner = ?1 OR EXISTS (SELECT 1 FROM agenda_guests g WHERE g.event_id = e.id AND g.username = ?1 AND g.answer != 'no'))", username);

export function range({ user, from, to }) {
  const lo = iso(from, 'from'); const hi = iso(to, 'to');
  if (new Date(hi) - new Date(lo) > 100 * DAY) refuse('ask for a hundred days at most');
  const out = about(user.username).flatMap((e) => occurrences(e, lo, hi).map((at) => shape(e, user, at)));
  const day = (d) => String(d).slice(0, 10);
  for (const t of q("SELECT id, title, due_date FROM tasks WHERE assignee_id IN (?1, 'human:' || ?1) AND state IN ('todo','doing','blocked') AND due_date BETWEEN ?2 AND ?3", user.username, day(lo), day(hi))) out.push({ id: `task-${t.id}`, source: 'task', title: t.title, starts: `${day(t.due_date)}T00:00:00`, allDay: true, href: '#/tasks' });
  const me = one("SELECT e.id FROM hr_employee e JOIN users u ON u.person_id = e.person_id WHERE u.username = ? AND e.state = 'active'", user.username)?.id;
  if (me) {
    for (const m of q("SELECT m.id, m.title, m.scheduled_at FROM mtg_meeting m JOIN mtg_participant p ON p.meeting_id = m.id WHERE p.employee_id = ? AND m.state IN ('planned','running') AND m.scheduled_at BETWEEN ? AND ?", me, day(lo), `${day(hi)}T23:59`)) out.push({ id: `meeting-${m.id}`, source: 'meeting', title: m.title, starts: String(m.scheduled_at).replace(' ', 'T'), allDay: String(m.scheduled_at).length <= 10, href: '#/meetings' });
    for (const l of q("SELECT id, starts, ends FROM time_leave_request WHERE employee_id = ? AND state = 'approved' AND starts <= ? AND ends >= ?", me, day(hi), day(lo))) out.push({ id: `leave-${l.id}`, source: 'leave', title: 'On leave', starts: `${day(l.starts)}T00:00:00`, ends: `${day(l.ends)}T23:59:00`, allDay: true, href: '#/me' });
  }
  for (const h of q('SELECT id, day, name FROM hr_holiday WHERE day BETWEEN ? AND ?', day(lo), day(hi))) out.push({ id: `holiday-${h.id}`, source: 'holiday', title: h.name, starts: `${h.day}T00:00:00`, allDay: true });
  return { events: out.sort((a, b) => (a.starts < b.starts ? -1 : 1)), people: q("SELECT username, display_name AS name FROM users WHERE status = 'active' AND username != ? ORDER BY display_name", user.username) };
}

function fields(b) {
  const title = String(b.title || '').trim().slice(0, 200) || refuse('what is it called?');
  const starts = iso(b.starts, 'the start'); const ends = iso(b.ends || new Date(+new Date(starts) + 3600e3), 'the end');
  if (ends < starts) refuse('it ends before it starts');
  if (new Date(ends) - new Date(starts) > 60 * DAY) refuse('that is longer than sixty days');
  return { title, starts, ends, place: String(b.place || '').slice(0, 200) || null, notes: String(b.notes || '').slice(0, 4000) || null, allDay: b.allDay ? 1 : 0, repeats: REPEATS.includes(b.repeats) ? b.repeats : 'none', remind: b.remind == null || b.remind === '' ? null : Math.min(20160, Math.max(0, Number(b.remind) || 0)) };
}
function invite(id, list, user, title) {
  for (const u of new Set((list || []).map(String))) {
    if (u === user.username || !one("SELECT id FROM users WHERE username = ? AND status = 'active'", u)) continue;
    if (exec('INSERT OR IGNORE INTO agenda_guests (event_id, username) VALUES (?,?)', id, u).changes) tell(u, { source: 'agenda', title: `${user.displayName || user.username} invites you`, body: title, href: `#/agenda?event=${id}` });
  }
}
const own = (user, id) => { const e = one("SELECT * FROM agenda_events WHERE id = ? AND state = 'on'", Number(id)); if (!e || e.owner !== user.username) refuse('no such event of yours', 404); return e; };
export function create({ user, body }) {
  const f = fields(body);
  const room = body.call ? createRoom({ user, title: f.title, kind: 'room', guests: Boolean(body.guestLink) }) : null;
  const id = Number(exec('INSERT INTO agenda_events (owner, title, place, notes, starts_at, ends_at, all_day, repeats, remind_min, room_code) VALUES (?,?,?,?,?,?,?,?,?,?)', user.username, f.title, f.place, f.notes, f.starts, f.ends, f.allDay, f.repeats, f.remind, room?.code || null).lastInsertRowid);
  invite(id, body.guests, user, f.title);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'agenda.added', subjectType: 'agenda', subjectId: id, payload: { guests: (body.guests || []).length, call: Boolean(room) } });
  return { ...shape(one('SELECT * FROM agenda_events WHERE id = ?', id), user, f.starts), guestLink: room?.guestLink || null };
}
export function edit({ user, id, body }) {
  const e = own(user, id); const f = fields({ title: e.title, starts: e.starts_at, ends: e.ends_at, place: e.place, notes: e.notes, allDay: e.all_day, repeats: e.repeats, remind: e.remind_min, ...body });
  exec('UPDATE agenda_events SET title=?, place=?, notes=?, starts_at=?, ends_at=?, all_day=?, repeats=?, remind_min=?, reminded=NULL WHERE id=?', f.title, f.place, f.notes, f.starts, f.ends, f.allDay, f.repeats, f.remind, e.id);
  invite(e.id, body.guests, user, f.title);
  if (f.starts !== e.starts_at) for (const g of guests(e.id)) tell(g.username, { source: 'agenda', title: 'The time changed', body: f.title, href: `#/agenda?event=${e.id}` });
  return shape(one('SELECT * FROM agenda_events WHERE id = ?', e.id), user, f.starts);
}
export function cancel({ user, id }) {
  const e = own(user, id);
  exec("UPDATE agenda_events SET state = 'cancelled' WHERE id = ?", e.id);
  for (const g of guests(e.id)) tell(g.username, { source: 'agenda', title: 'Cancelled', body: e.title, href: '#/agenda' });
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'agenda.cancelled', subjectType: 'agenda', subjectId: e.id });
  return { ok: true };
}
export function reply({ user, id, answer }) {
  if (!['yes', 'no', 'maybe'].includes(answer)) refuse('answer yes, no or maybe');
  if (!exec('UPDATE agenda_guests SET answer = ? WHERE event_id = ? AND username = ?', answer, Number(id), user.username).changes) refuse('you were not invited to that', 404);
  const e = one('SELECT owner, title FROM agenda_events WHERE id = ?', Number(id));
  tell(e.owner, { source: 'agenda', title: `${user.displayName || user.username}: ${answer}`, body: e.title, href: `#/agenda?event=${Number(id)}` });
  return { answer };
}
/** Once a minute: whoever has something starting soon is told, once per occurrence. */
export function agendaTick(now = Date.now()) {
  let said = 0;
  for (const e of q("SELECT * FROM agenda_events WHERE state = 'on' AND remind_min IS NOT NULL")) {
    const due = occurrences(e, new Date(now).toISOString(), new Date(now + e.remind_min * 60e3 + 60e3).toISOString()).find((at) => +new Date(at) >= now - 60e3 && +new Date(at) - e.remind_min * 60e3 <= now);
    if (!due || (e.reminded && e.reminded >= due)) continue;
    exec('UPDATE agenda_events SET reminded = ? WHERE id = ?', due, e.id);
    for (const u of [e.owner, ...guests(e.id).filter((g) => g.answer !== 'no').map((g) => g.username)]) { tell(u, { source: 'agenda', title: e.title, body: e.place || null, href: e.room_code ? `#/calls?room=${e.room_code}` : `#/agenda?event=${e.id}`, ring: true }); said++; }
  }
  return said;
}
