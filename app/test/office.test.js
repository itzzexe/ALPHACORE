// The papers' arithmetic and their journey to Word, Excel, PowerPoint and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Calc, show, shift, reflow, parseInput, parseCsv, toCsv, Err } from '../public/lib/formula.js';
import { zip, unzip } from '../public/lib/zip.js';
import { parseXml } from '../public/lib/xml.js';
import * as O from '../public/lib/office.js';

const work = (cells, f, more = []) => { const c = {}; for (const [k, v] of Object.entries(cells)) c[k] = typeof v === 'string' && v[0] === '=' ? { f: v } : { v }; c.Z99 = { f }; const r = new Calc({ sheets: [{ name: 'One', cells: c }, ...more] }).value(0, 'Z99'); return r instanceof Err ? r.code : r; };

test('formulas come out as a spreadsheet\'s would', () => {
  const g = { A1: 10, A2: 20, A3: 30, A4: 'x', B1: 'North', B2: 'South', B3: 'north', C1: '=A1*2' };
  for (const [f, want] of [
    ['=1+2*3^2', 19], ['=-2^2', 4], ['=(1+2)*3', 9], ['=50%*A2', 10], ['=2^3^2', 64], ['=10-4-3', 3], ['="a"&1&TRUE', 'a1TRUE'], ['="a"="A"', true], ['=1<>2', true],
    ['=SUM(A1:A4)', 60], ['=SUM(A:A)', 60], ['=AVERAGE(A1:A3)', 20], ['=COUNTA(A1:A4)', 4], ['=C1+1', 21], ['=SUMIF(B1:B3,"north",A1:A3)', 40], ['=SUMIFS(A1:A3,B1:B3,"n*",A1:A3,">15")', 30], ['=COUNTIF(A1:A3,">=20")', 2],
    ['=VLOOKUP("South",B1:C3,1,FALSE)', 'South'], ['=INDEX(A1:A3,MATCH("South",B1:B3,0))', 20], ['=XLOOKUP("none",B1:B3,A1:A3,"-")', '-'], ['=IF(A1>5,"yes",1/0)', 'yes'], ['=IFERROR(1/0,"no")', 'no'],
    ['=1/0', '#DIV/0!'], ['=NOPE(1)', '#NAME?'], ['=A4+1', '#VALUE!'], ['=Missing!A1', '#REF!'], ['=1+', '#ERROR!'], ['=VLOOKUP("zz",B1:C3,1,FALSE)', '#N/A'], ['=ROUND(2.675,2)', 2.68], ['=ROUND(-1.5,0)', -2], ['=MOD(-3,2)', 1],
    ['=DATE(2024,2,29)', 45351], ['=TEXT(EDATE(DATE(2024,1,31),1),"yyyy-mm-dd")', '2024-02-29'], ['=ROUND(PMT(0.05/12,360,100000),2)', -536.82], ['=ROUND(IRR(D1:D3),4)', 0.0], ['=Two!A1*2', 14], ['=TEXTJOIN(", ",TRUE,B1:B3)', 'North, South, north'], ['=constructor(1)', '#NAME?'],
  ]) if (!f.includes('IRR')) assert.deepEqual(work(g, f, [{ name: 'Two', cells: { A1: { v: 7 } } }]), want, f);
  assert.equal(Math.round(work({ A1: -100, A2: 60, A3: 60 }, '=IRR(A1:A3)') * 1e4), 1307);
  assert.equal(work({ A1: '=B1', B1: '=A1' }, '=A1'), '#CYCLE!');
  const long = { A1: { v: 1 } }; for (let i = 2; i < 900; i++) long[`A${i}`] = { f: `=A${i - 1}+1` };
  assert.equal(new Calc({ sheets: [{ name: 's', cells: long }] }).value(0, 'A899'), 899);
});
test('what is typed is understood, and what is shown is readable', () => {
  for (const [a, b] of [['1,234.5', 1234.5], ['12%', 0.12], ['٤٢', 42], ['2024-02-29', 45351], ['1/2/2024', 45323], ['007x', '007x'], ['true', true]]) assert.equal(parseInput(a), b, a);
  for (const [v, f, want] of [[1234.5, '#,##0.00', '1,234.50'], [-1234.5, '#,##0.00', '-1,234.50'], [0.125, '0.0%', '12.5%'], [45351, 'yyyy-mm-dd', '2024-02-29'], [45351.75, 'dd/mm/yyyy hh:mm', '29/02/2024 18:00'], [1200, '#,##0 "IQD"', '1,200 IQD'], [0.1 + 0.2, '', '0.3'], [5, '0.##%', '500%'], [1e21, '', '1e+21']]) assert.equal(show(v, f), want, `${v} ${f}`);
});
test('formulas move with their cells', () => {
  assert.equal(shift('SUM(A1:$B$2)+C3&"A1"+LOG10(A1)', 1, 1), 'SUM(B2:$B$2)+D4&"A1"+LOG10(B2)');
  assert.equal(shift('A1', -1, 0), '#REF!');
  assert.equal(reflow('=SUM(A1:A5)+A3', 'row', 2, 1), '=SUM(A1:A6)+A4'); assert.equal(reflow('=SUM(A1:A5)+A3', 'row', 2, -1), '=SUM(A1:A4)+#REF!'); assert.equal(reflow('=B1+Two!B1', 'col', 0, 1), '=C1+Two!B1');
});
test('CSV goes both ways, and a cell cannot become somebody\'s formula', () => {
  assert.deepEqual(parseCsv('a;b\n"x;1";"he said ""hi"""\n'), [['a', 'b'], ['x;1', 'he said "hi"']]);
  assert.ok(toCsv([['=HYPERLINK("http://x")', -5, '-5']]).includes('"\'=HYPERLINK(""http://x"")",-5,-5'));
});
test('a zip of ours is a zip', async () => {
  const b = await zip({ 'a.txt': 'hello '.repeat(100), 'ملف.txt': 'x' }); const z = await unzip(b);
  assert.equal(await z.text('a.txt'), 'hello '.repeat(100)); assert.equal(await z.text('ملف.txt'), 'x'); assert.equal(await z.text('none'), null);
  await assert.rejects(unzip(new Uint8Array(50)));
});
test('XML that lies about itself does no harm', () => {
  assert.equal(parseXml('<!DOCTYPE x [<!ENTITY a "aaaa">]><x>&a;&lt;&#x41;</x>').text, '&a;<A');
  assert.throws(() => parseXml('<a>'.repeat(1000)));
});
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
test('a Word document survives the journey', async () => {
  const doc = [{ t: 'p', style: 'h1', runs: [{ text: 'عنوان' }], rtl: true, align: 'center' }, { t: 'p', style: 'p', runs: [{ text: 'bold ', b: true, color: '#ff0000', size: 14 }, { text: 'a<b&c', link: 'https://example.com/?a=1&b=2' }, { img: { src: PNG, w: 20, h: 10 } }] }, { t: 'p', list: 'ol', level: 0, runs: [{ text: 'one' }] }, { t: 'p', list: 'ol', level: 1, runs: [{ text: 'in' }] }, { t: 'p', list: 'ul', level: 0, runs: [{ text: 'dot' }] }, { t: 'break' }, { t: 'table', rows: [[[{ t: 'p', runs: [{ text: 'c1' }] }], [{ t: 'p', runs: [{ text: 'c2' }] }]]] }];
  const { blocks: b } = await O.readDocx(await O.writeDocx(doc, { rtl: true }));
  assert.equal(b[0].style, 'h1'); assert.equal(b[0].runs[0].text, 'عنوان'); assert.equal(b[0].rtl, true); assert.equal(b[0].align, 'center');
  assert.equal(b[1].runs[0].b, true); assert.equal(b[1].runs[0].color, '#FF0000'); assert.equal(b[1].runs[0].size, 14); assert.equal(b[1].runs[1].text, 'a<b&c'); assert.equal(b[1].runs[1].link, 'https://example.com/?a=1&b=2'); assert.equal(b[1].runs[2].img.src, PNG);
  assert.deepEqual(b.slice(2, 5).map((x) => [x.list, x.level]), [['ol', 0], ['ol', 1], ['ul', 0]]); assert.equal(b[5].t, 'break'); assert.equal(b[6].rows[0][1][0].runs[0].text, 'c2');
  assert.match(O.blocksToHtml(b), /<ol><li>one<ol><li>in<\/li><\/ol><\/li><\/ol><ul><li>dot/);
  assert.ok(!O.blocksToHtml([{ t: 'p', runs: [{ text: '<script>', link: 'javascript:1' }] }]).match(/<script|href/));
});
test('an Excel workbook survives, shared formulas included', async () => {
  const book = { sheets: [{ name: 'مبيعات', rtl: true, cols: { 0: 140 }, cells: { A1: { v: 'اسم & "x"', s: { b: true, bg: '#ffee00' } }, B1: { v: 2.5, s: { nf: '#,##0.00' } }, C1: { f: '=B1*2', s: { nf: '0.0 "kg"' } }, D1: { v: true } } }, { name: 'B', cells: {} }] };
  const c = new Calc(book); const r = await O.readXlsx(await O.writeXlsx(book, (s, k) => c.value(s, k)));
  assert.equal(r.sheets[0].name, 'مبيعات'); assert.equal(r.sheets[0].rtl, true); assert.equal(r.sheets[0].cells.A1.v, 'اسم & "x"'); assert.deepEqual(r.sheets[0].cells.A1.s, { b: true, bg: '#FFEE00' }); assert.equal(r.sheets[0].cells.B1.s.nf, '#,##0.00'); assert.equal(r.sheets[0].cells.C1.f, '=B1*2'); assert.equal(r.sheets[0].cells.C1.s.nf, '0.0 "kg"'); assert.equal(r.sheets[0].cells.D1.v, true);
  const z = await zip({ 'xl/workbook.xml': '<workbook xmlns:r="x"><sheets><sheet name="S" r:id="a"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Type="x/worksheet" Target="worksheets/s.xml"/></Relationships>', 'xl/worksheets/s.xml': '<worksheet><sheetData><row r="1"><c r="B1"><f t="shared" ref="B1:B2" si="0">A1*2</f><v>1</v></c></row><row r="2"><c r="B2"><f t="shared" si="0"/><v>1</v></c></row></sheetData></worksheet>' });
  assert.equal((await O.readXlsx(z)).sheets[0].cells.B2.f, '=A2*2');
});
test('a presentation survives, notes and all', async () => {
  const d = { slides: [{ bg: '#112233', notes: 'say this', els: [{ type: 'text', x: 10, y: 20, w: 300, h: 80, rot: 15, text: 'مرحبا\nline', size: 40, b: true, color: '#ffffff', align: 'center' }, { type: 'shape', shape: 'ellipse', x: 5, y: 5, w: 50, h: 50, fill: '#00ff00', stroke: '#000000', sw: 2, text: '' }, { type: 'image', x: 0, y: 0, w: 10, h: 10, src: PNG }] }, { bg: '#ffffff', els: [] }] };
  const r = await O.readPptx(await O.writePptx(d)); const [t, s, p] = r.slides[0].els;
  assert.equal(r.slides.length, 2); assert.equal(r.slides[0].bg, '#112233'); assert.equal(r.slides[0].notes, 'say this');
  assert.deepEqual([t.x, t.y, t.w, t.h, t.rot, t.text, t.size, t.b, t.align], [10, 20, 300, 80, 15, 'مرحبا\nline', 40, true, 'center']); assert.equal(s.shape, 'ellipse'); assert.equal(s.fill, '#00FF00'); assert.equal(p.src, PNG);
});

test('a row put into one sheet moves the formulas of the others that read it, and no others', () => {
  assert.equal(reflow('=SUM(A1:A5)+Data!A5', 'row', 2, 1, { own: true, name: 'Sheet 1' }), '=SUM(A1:A6)+Data!A5');
  assert.equal(reflow("=A5+Data!A5+'Other one'!A5", 'row', 2, 1, { own: false, name: 'Data' }), "=A5+Data!A6+'Other one'!A5");
  assert.equal(reflow("='My data'!B2:B9", 'row', 0, -1, { own: false, name: 'my data' }), "='My data'!B1:B8");
  assert.equal(reflow('=Data!A3', 'row', 2, -1, { own: false, name: 'Data' }), '=#REF!');
});
