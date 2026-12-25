// The arithmetic under the pictures, the drawings and the dashboards.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../public/lib/pivot.js';
import * as D from '../public/lib/path.js';
import * as X from '../public/lib/pixels.js';

const sales = { columns: ['day', 'who', 'amount'], rows: [['2026-01-05', 'Ali', 10], ['2026-01-20', 'Sara', 30], ['2026-02-02', 'Ali', 5], ['2026-04-02', 'Sara', null]] };
const by = (o, f) => { const r = P.pivot(sales, o, f); return Object.fromEntries(r.labels.map((l, i) => [l, r.series.map((s) => s.data[i])])); };

test('a table is gathered the way it was asked', () => {
  assert.deepEqual(by({ x: 'who', y: 'amount' }), { Ali: [15], Sara: [30] });
  assert.deepEqual(by({ x: 'day', y: 'amount', by: 'month' })['2026-01'], [40]);
  assert.deepEqual(by({ x: 'who', y: 'amount', how: 'avg' }).Ali, [7.5]);
  assert.deepEqual(by({ x: 'who', y: 'amount' }, [{ col: 'who', values: ['Sara'] }]), { Sara: [30] });
  assert.equal(P.kindOf(sales, 'day'), 'date'); assert.equal(P.kindOf(sales, 'amount'), 'number');
});

test('the biggest first, and only as many as were asked for', () => {
  const many = { columns: ['k', 'v'], rows: Array.from({ length: 12 }, (_x, i) => [`k${i}`, i + 1]) };
  const r = P.pivot(many, { x: 'k', y: 'v', sort: 'big', top: 3 });
  assert.deepEqual(r.labels, ['k11', 'k10', 'k9']); assert.deepEqual(r.series[0].data, [12, 11, 10]);
  assert.deepEqual(P.pivot(many, { x: 'k', y: 'v', sort: 'small', top: 1 }).labels, ['k0']);
});

test('a series keeps its colour when a filter hides the others', () => {
  const o = { x: 'day', y: 'amount', by: 'month', split: 'who' }; const slot = (f) => P.pivot(sales, o, f).series.find((s) => s.name === 'Sara').slot;
  assert.equal(slot([]), slot([{ col: 'who', values: ['Sara'] }]));
});

test('a column made from others, and a formula that asks for one that is not there', () => {
  const t = P.derive(sales, 'double', '[amount]*2'); assert.equal(t.columns.at(-1), 'double'); assert.equal(t.rows[1].at(-1), 60);
  assert.throws(() => P.derive(sales, 'x', '[nobody]*2'), /not in this table/);
  const h = P.fromRows([['a', 'a', ''], [1, 2, 3]]); assert.equal(new Set(h.columns).size, 3, 'no two columns share a name');
});

test('a path is read, written and split without moving', () => {
  const p = D.parse('M0 0 C0 50 100 50 100 0 L100 100 Z M10 10 h20 v20 z'); assert.equal(p.length, 2); assert.ok(p[0].closed);
  assert.deepEqual(D.parse(D.text(p)), p, 'the same path after the trip');
  const mid = D.on(p[0].pts[0], p[0].pts[1], 0.5); assert.deepEqual(mid.map(Math.round), [50, 38]);
  const n = p[0].pts.length; const s = D.split(p[0], 0, 0.5) || p[0]; assert.equal(s.pts.length, n + 1); assert.deepEqual([s.pts[1].x, s.pts[1].y].map(Math.round), [50, 38]);
  assert.deepEqual(D.bend(D.parse('M1 2L3 4'), [2, 0, 0, 2, 10, 0])[0].pts.map((q) => [q.x, q.y]), [[12, 4], [16, 8]]);
  assert.equal(D.regular(0, 0, 10, 5, 4).pts.length, 10);
  assert.ok(D.smooth(Array.from({ length: 60 }, (_x, i) => [i, 0])).pts.length < 6, 'a straight hand makes a short path');
});

const flat = (w, h, f) => ({ width: w, height: h, data: new Uint8ClampedArray(Array.from({ length: w * h }, (_x, i) => f(i % w, Math.floor(i / w))).flat()) });

test('pixels change as the slider says and no further', () => {
  const a = flat(4, 4, () => [100, 150, 200, 128]); const was = [...a.data];
  X.light(a, { light: 0, contrast: 0 }); assert.deepEqual([...a.data], was, 'nothing asked, nothing done');
  X.invert(a); X.invert(a); assert.deepEqual([...a.data], was); X.grey(a); assert.equal(a.data[0], a.data[2]); assert.equal(a.data[3], 128, 'what was see-through stays so');
  const b = flat(9, 9, (x) => (x < 4 ? [0, 0, 0, 255] : [255, 255, 255, 255])); X.blur(b, { size: 2 }); assert.ok(b.data[4 * 4] > 60 && b.data[4 * 4] < 250); assert.equal(b.data[3], 255);
});

test('the wand takes what touches, or all that is alike', () => {
  const img = flat(5, 1, (x) => (x === 2 ? [255, 0, 0, 255] : [10, 10, 10, 255])); const count = (o) => [...X.alike(img, [[0, 0]], o)].filter(Boolean).length;
  assert.equal(count({ spread: 10, touching: true }), 2); assert.equal(count({ spread: 10, touching: false }), 4);
});
