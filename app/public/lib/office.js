// Word, Excel and PowerPoint files, in and out.
//
// What these programs share with ours is what survives the journey: words and
// their look, tables, pictures, formulas, shapes and where they stand. What
// they have and we do not — macros above all — is left behind unread.
import { unzip, zip } from './zip.js';
import { parseXml, xesc } from './xml.js';
import { key, unkey, shift } from './formula.js';

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target, ext]) => `<Relationship Id="${id}" Type="${/^http/.test(type) ? type : `${REL}/${type}`}" Target="${xesc(target)}"${ext ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;
const types = (over) => `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>${over.map(([p, t]) => `<Override PartName="${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`;
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const PIC = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
/** data: address → bytes and kind, for the three kinds an office file may carry. */
const picture = (src) => { const m = /^data:image\/(png|jpeg|gif);base64,([A-Za-z0-9+/=]+)$/.exec(src || ''); return m ? { ext: m[1], bytes: unb64(m[2]) } : null; };
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (m) return m[1].toUpperCase(); const s = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c || ''); if (s) return (s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toUpperCase(); const r = /^rgba?\((\d+), *(\d+), *(\d+)/.exec(c || ''); return r ? r.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase() : null; };
const relMap = async (z, part) => { const i = part.lastIndexOf('/'); const x = await z.text(`${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`); const out = {}; if (x) for (const r of parseXml(x).all('Relationship')) out[r.attrs.Id] = { type: r.attrs.Type.split('/').pop(), ext: r.attrs.TargetMode === 'External', target: r.attrs.TargetMode === 'External' ? r.attrs.Target : resolve(part.slice(0, i), r.attrs.Target) }; return out; };
function resolve(dir, t) { if (t.startsWith('/')) return t.slice(1); const p = dir.split('/'); for (const s of t.split('/')) if (s === '..') p.pop(); else if (s !== '.') p.push(s); return p.join('/'); }
const image = async (z, rel) => { const kind = PIC[rel?.target.split('.').pop().toLowerCase()]; const b = kind && !rel.ext && await z.bytes(rel.target); return b ? `data:${kind};base64,${b64(b)}` : null; };
const ARAB = /[\u0590-\u08ff\ufb1d-\ufefc]/;

// -------------------------------------------------------------------- Word --
// A document is a list of blocks: { t: 'p', style, align, rtl, list, level, runs } · { t: 'table', rows: [[blocks]] } · { t: 'hr' } · { t: 'break' }

const STYLES = { title: ['Title', 28], h1: ['heading 1', 20], h2: ['heading 2', 16], h3: ['heading 3', 13], quote: ['Quote', 11], code: ['Code', 10] };
export async function writeDocx(blocks, { title = '', rtl = false } = {}) {
  const files = {}; const links = [['rId1', 'styles', 'styles.xml'], ['rId2', 'numbering', 'numbering.xml']]; let pics = 0; let nums = 0; const lists = [];
  const run = (r) => {
    if (r.img) { const p = picture(r.img.src); if (!p) return ''; const n = ++pics; const id = `rId${links.length + 1}`; files[`word/media/image${n}.${p.ext}`] = p.bytes; links.push([id, 'image', `media/image${n}.${p.ext}`]); const w = Math.min(624, r.img.w || 400); const h = Math.round(((r.img.h || 300) * w) / (r.img.w || 400)); const [cx, cy] = [w * 9525, h * 9525].map(Math.round);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}" descr="${xesc(r.img.alt || '')}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="Picture ${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; }
    if (r.br) return '<w:r><w:br/></w:r>';
    const c = hex(r.color); const bg = hex(r.bg); const sz = r.size ? Math.round(r.size * 2) : 0; const font = r.font && xesc(r.font);
    const pr = `${font ? `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>` : ''}${r.b ? '<w:b/><w:bCs/>' : ''}${r.i ? '<w:i/><w:iCs/>' : ''}${r.s ? '<w:strike/>' : ''}${c ? `<w:color w:val="${c}"/>` : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}${r.u ? '<w:u w:val="single"/>' : ''}${bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : ''}${r.va ? `<w:vertAlign w:val="${r.va === 'sup' ? 'superscript' : 'subscript'}"/>` : ''}${ARAB.test(r.text) ? '<w:rtl/>' : ''}`;
    const out = `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(r.text)}</w:t></w:r>`;
    if (!/^(https?:|mailto:)/i.test(r.link || '')) return out;
    const id = `rId${links.length + 1}`; links.push([id, 'hyperlink', r.link, true]); return `<w:hyperlink r:id="${id}">${out}</w:hyperlink>`;
  };
  let open = null;
  const block = (b, i, all) => {
    if (b.t === 'table') { const cols = Math.max(1, ...b.rows.map((r) => r.length)); return `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="A0A8B8"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${'<w:gridCol/>'.repeat(cols)}</w:tblGrid>${b.rows.map((r) => `<w:tr>${Array.from({ length: cols }, (_x, c) => `<w:tc><w:tcPr><w:tcW w:w="${Math.round(5000 / cols)}" w:type="pct"/></w:tcPr>${(r[c]?.length ? r[c] : [{ t: 'p', runs: [] }]).map(block).join('')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${all && all[i + 1]?.t !== 'p' ? '<w:p/>' : ''}`; }
    if (b.t === 'hr') return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="A0A8B8"/></w:pBdr></w:pPr></w:p>';
    if (b.t === 'break') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    if (b.list) { if (!open || open.kind !== b.list || !all || all[i - 1]?.list == null) { open = { kind: b.list, id: ++nums }; lists.push(open); } } else open = null;
    const jc = { center: 'center', right: b.rtl ? 'left' : 'right', left: b.rtl ? 'right' : 'left', justify: 'both' }[b.align];
    const pr = `${STYLES[b.style] ? `<w:pStyle w:val="${b.style}"/>` : ''}${b.list ? `<w:numPr><w:ilvl w:val="${b.level || 0}"/><w:numId w:val="${open.id}"/></w:numPr>` : ''}${b.rtl ? '<w:bidi/>' : ''}${jc ? `<w:jc w:val="${jc}"/>` : ''}`;
    return `<w:p>${pr ? `<w:pPr>${pr}</w:pPr>` : ''}${(b.runs || []).map(run).join('')}</w:p>`;
  };
  const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${REL}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"`;
  files['word/document.xml'] = `${HEAD}<w:document ${NS}><w:body>${blocks.map(block).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>${rtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`;
  files['word/styles.xml'] = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${Object.entries(STYLES).map(([id, [n, s]]) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${n}"/><w:basedOn w:val="Normal"/>${/^h\d$/.test(id) ? `<w:pPr><w:outlineLvl w:val="${id[1] - 1}"/></w:pPr>` : ''}<w:rPr>${id === 'code' ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : id === 'quote' ? '<w:i/><w:iCs/>' : '<w:b/><w:bCs/>'}<w:sz w:val="${s * 2}"/><w:szCs w:val="${s * 2}"/></w:rPr></w:style>`).join('')}</w:styles>`;
  const lvl = (kind) => Array.from({ length: 9 }, (_x, l) => `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="${kind === 'ol' ? ['decimal', 'lowerLetter', 'lowerRoman'][l % 3] : 'bullet'}"/><w:lvlText w:val="${kind === 'ol' ? `%${l + 1}.` : ['•', '◦', '▪'][l % 3]}"/><w:pPr><w:ind w:left="${720 * (l + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join('');
  files['word/numbering.xml'] = `${HEAD}<w:numbering ${NS}>${lists.map((l) => `<w:abstractNum w:abstractNumId="${l.id}">${lvl(l.kind)}</w:abstractNum>`).join('')}${lists.map((l) => `<w:num w:numId="${l.id}"><w:abstractNumId w:val="${l.id}"/></w:num>`).join('')}</w:numbering>`;
  files['word/_rels/document.xml.rels'] = rels(links);
  files['docProps/core.xml'] = `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xesc(title)}</dc:title></cp:coreProperties>`;
  return zip({ '[Content_Types].xml': types([['/word/document.xml', 'wordprocessingml.document.main'], ['/word/styles.xml', 'wordprocessingml.styles'], ['/word/numbering.xml', 'wordprocessingml.numbering']]).replace('</Types>', '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'), '_rels/.rels': rels([['rId1', 'officeDocument', 'word/document.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']]), ...files });
}
export async function readDocx(bytes) {
  const z = await unzip(bytes); const src = await z.text('word/document.xml'); if (!src) throw new Error('that is not a Word document');
  const link = await relMap(z, 'word/document.xml'); const styles = {}; const nums = {};
  const st = await z.text('word/styles.xml'); if (st) for (const s of parseXml(st).all('style')) { const n = (s.one('name')?.attrs.val || '').toLowerCase(); const h = /^heading (\d)/.exec(n); styles[s.attrs.styleId] = { style: h ? `h${Math.min(3, h[1])}` : n === 'title' ? 'title' : /quote/.test(n) ? 'quote' : n === 'code' ? 'code' : null, num: s.at('pPr', 'numPr') }; }
  const nm = await z.text('word/numbering.xml'); if (nm) { const x = parseXml(nm); const abs = {}; for (const a of x.all('abstractNum')) abs[a.attrs.abstractNumId] = a.all('lvl').map((l) => l.one('numFmt')?.attrs.val); for (const n of x.all('num')) nums[n.attrs.numId] = abs[n.one('abstractNumId')?.attrs.val] || []; }
  const on = (n) => Boolean(n) && !['0', 'false', 'none'].includes(n.attrs.val);
  async function runs(p, href = null, out = []) {
    for (const k of p.kids) {
      if (k.name === 'hyperlink') await runs(k, link[k.attrs.r_id]?.ext ? link[k.attrs.r_id].target : null, out);
      else if (['ins', 'smartTag', 'sdt', 'sdtContent', 'fldSimple'].includes(k.name)) await runs(k, href, out);
      else if (k.name === 'r') {
        const q = k.one('rPr'); const g = (n) => q?.one(n); const look = { b: on(g('b')) || on(g('bCs')) && on(g('rtl')), i: on(g('i')), u: on(g('u')), s: on(g('strike')), color: hex(g('color')?.attrs.val) && `#${hex(g('color').attrs.val)}`, bg: hex(g('shd')?.attrs.fill) ? `#${hex(g('shd').attrs.fill)}` : g('highlight') && on(g('highlight')) ? { yellow: '#FFF176', green: '#A5D6A7', cyan: '#80DEEA', magenta: '#F48FB1', red: '#EF9A9A', blue: '#90CAF9' }[g('highlight').attrs.val] || '#FFF176' : null, size: g('sz') ? Number(g('sz').attrs.val) / 2 : null, font: g('rFonts')?.attrs.ascii || null, va: { superscript: 'sup', subscript: 'sub' }[g('vertAlign')?.attrs.val] || null, link: href };
        for (const x of k.kids) {
          if (x.name === 't') out.push({ ...look, text: x.text }); else if (x.name === 'tab') out.push({ ...look, text: '\t' }); else if (x.name === 'br' || x.name === 'cr') out.push(x.attrs.type === 'page' ? { page: true } : { br: true });
          else if (x.name === 'drawing') { const blip = x.find('blip')[0]; const e = x.find('extent')[0]; const src2 = await image(z, link[blip?.attrs.r_embed]); if (src2) out.push({ img: { src: src2, w: Math.round((e?.attrs.cx || 3810000) / 9525), h: Math.round((e?.attrs.cy || 2857500) / 9525), alt: x.find('docPr')[0]?.attrs.descr || '' } }); }
        }
      }
    }
    return out;
  }
  async function body(n) {
    const out = [];
    for (const k of n.kids) {
      if (k.name === 'sdt') out.push(...await body(k.one('sdtContent') || k));
      else if (k.name === 'tbl') { const rows = []; for (const r of k.all('tr')) { const cells = []; for (const c of r.all('tc')) cells.push(await body(c)); rows.push(cells); } out.push({ t: 'table', rows }); } else if (k.name === 'p') {
        const pr = k.one('pPr'); const s = styles[pr?.one('pStyle')?.attrs.val] || {}; const np = pr?.one('numPr') || s.num; const id = np?.one('numId')?.attrs.val; const level = Number(np?.one('ilvl')?.attrs.val || 0); const rs = await runs(k); const rtl = on(pr?.one('bidi')); const jc = pr?.one('jc')?.attrs.val;
        if (pr?.one('pBdr')?.one('bottom') && !rs.length) { out.push({ t: 'hr' }); continue; }
        const b = { t: 'p', style: s.style || 'p', rtl, align: { center: 'center', both: 'justify', right: rtl ? 'left' : 'right', end: rtl ? 'left' : 'right' }[jc] || null, runs: rs.filter((r) => !r.page) };
        if (id && id !== '0' && !/^h\d$/.test(b.style)) { b.list = (nums[id]?.[level] || 'bullet') === 'bullet' ? 'ul' : 'ol'; b.level = level; }
        if (rs.some((r) => r.page)) { if (!b.runs.length) { out.push({ t: 'break' }); continue; } out.push(rs[0].page ? { t: 'break' } : b, rs[0].page ? b : { t: 'break' }); } else out.push(b);
      }
    }
    return out;
  }
  return { blocks: await body(parseXml(src).one('body')) };
}
export function blocksToHtml(blocks) {
  const run = (r) => {
    if (r.br) return '<br>'; if (r.img) return `<img src="${r.img.src}" width="${Math.round(r.img.w)}" height="${Math.round(r.img.h)}" alt="${xesc(r.img.alt || '')}">`;
    const css = [r.color && `color:${r.color}`, r.bg && `background-color:${r.bg}`, r.size && `font-size:${r.size}pt`, r.font && `font-family:${r.font.replace(/[^\p{L}\p{N} -]/gu, '')}`].filter(Boolean).join(';');
    let h = xesc(r.text); if (css) h = `<span style="${xesc(css)}">${h}</span>`; for (const [k, tag] of [['b', 'b'], ['i', 'i'], ['u', 'u'], ['s', 's']]) if (r[k]) h = `<${tag}>${h}</${tag}>`; if (r.va) h = `<${r.va}>${h}</${r.va}>`;
    return /^(https?:|mailto:)/i.test(r.link || '') ? `<a href="${xesc(r.link)}">${h}</a>` : h;
  };
  let html = ''; const open = []; const close = (n) => { while (open.length > n) html += `</li></${open.pop()}>`; };
  for (const b of blocks) {
    if (b.t === 'p' && b.list) { const want = (b.level || 0) + 1; close(want); if (open.length === want && open[want - 1] !== b.list) close(want - 1); if (open.length === want) html += '</li><li>'; while (open.length < want) { html += `<${b.list}><li>`; open.push(b.list); } html += b.runs.map(run).join(''); continue; }
    close(0); if (b.t === 'hr') { html += '<hr>'; continue; } if (b.t === 'break') { html += '<div class="pg"></div>'; continue; }
    if (b.t === 'table') { html += `<table><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${blocksToHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; continue; }
    const tag = { h1: 'h1', h2: 'h2', h3: 'h3', title: 'h1', quote: 'blockquote', code: 'pre' }[b.style] || 'p'; const at = `${b.style === 'title' ? ' class="title"' : ''}${b.align ? ` style="text-align:${b.align}"` : ''}${b.rtl ? ' dir="rtl"' : ''}`;
    html += `<${tag}${at}>${b.runs.map(run).join('') || '<br>'}</${tag}>`;
  }
  close(0); return html;
}

// ------------------------------------------------------------------- Excel --
// A book is { sheets: [{ name, cells: { A1: { v | f, s } }, cols: { 0: px } }] }; a style is { b, i, u, c, bg, al, nf }

const BUILTIN = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 14: 'yyyy-mm-dd', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'yyyy-mm-dd hh:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00' };
export async function writeXlsx(book, valueOf = () => null) {
  const fonts = ['<font><sz val="11"/><name val="Calibri"/></font>']; const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']; const fmts = []; const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>']; const seen = new Map();
  const put = (list, x) => { const i = list.indexOf(x); return i >= 0 ? i : list.push(x) - 1; };
  const style = (s) => {
    if (!s) return 0; const id = JSON.stringify(s); if (seen.has(id)) return seen.get(id);
    const font = put(fonts, `<font>${s.b ? '<b/>' : ''}${s.i ? '<i/>' : ''}${s.u ? '<u/>' : ''}<sz val="11"/>${hex(s.c) ? `<color rgb="FF${hex(s.c)}"/>` : ''}<name val="Calibri"/></font>`); const fill = hex(s.bg) ? put(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex(s.bg)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const nf = !s.nf ? 0 : Number(Object.keys(BUILTIN).find((k) => BUILTIN[k] === s.nf && k < 37) || 164 + put(fmts, s.nf));
    const n = xfs.push(`<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${s.al ? ' applyAlignment="1"' : ''}>${s.al ? `<alignment horizontal="${s.al}"/>` : ''}</xf>`) - 1; seen.set(id, n); return n;
  };
  const files = {}; const names = new Set();
  book.sheets.forEach((sh, si) => {
    const rows = new Map(); for (const k in sh.cells) { const p = unkey(k); if (!p) continue; if (!rows.has(p.r)) rows.set(p.r, []); rows.get(p.r).push([p.c, k]); }
    const cell = (k) => { const c = sh.cells[k]; const s = style(c.s); const at = `r="${k}"${s ? ` s="${s}"` : ''}`; const v = c.f ? valueOf(si, k) : c.v; const f = c.f ? `<f>${xesc(c.f.replace(/^=/, ''))}</f>` : '';
      if (v == null || v === '') return f || s ? `<c ${at}>${f}</c>` : ''; if (typeof v === 'number') return `<c ${at}>${f}<v>${v}</v></c>`; if (typeof v === 'boolean') return `<c ${at} t="b">${f}<v>${v ? 1 : 0}</v></c>`; if (typeof v === 'object') return `<c ${at} t="e">${f}<v>${xesc(String(v))}</v></c>`;
      return f ? `<c ${at} t="str">${f}<v>${xesc(v)}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`; };
    const cols = Object.entries(sh.cols || {}).sort((a, b) => a[0] - b[0]).map(([c, w]) => `<col min="${+c + 1}" max="${+c + 1}" width="${(w / 7).toFixed(2)}" customWidth="1"/>`).join('');
    files[`xl/worksheets/sheet${si + 1}.xml`] = `${HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${sh.rtl ? ' rightToLeft="1"' : ''}/></sheetViews>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${[...rows].sort((a, b) => a[0] - b[0]).map(([r, cs]) => `<row r="${r + 1}">${cs.sort((a, b) => a[0] - b[0]).map(([, k]) => cell(k)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  });
  const nameOf = (s, i) => { let n = s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || `Sheet${i + 1}`; while (names.has(n.toLowerCase())) n = `${n.slice(0, 27)} ${i + 1}`; names.add(n.toLowerCase()); return n; };
  files['xl/workbook.xml'] = `${HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${book.sheets.map((s, i) => `<sheet name="${xesc(nameOf(s, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`;
  files['xl/styles.xml'] = `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xesc(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs></styleSheet>`;
  files['xl/_rels/workbook.xml.rels'] = rels([...book.sheets.map((_s, i) => [`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`]), [`rId${book.sheets.length + 1}`, 'styles', 'styles.xml']]);
  return zip({ '[Content_Types].xml': types([['/xl/workbook.xml', 'spreadsheetml.sheet.main'], ['/xl/styles.xml', 'spreadsheetml.styles'], ...book.sheets.map((_s, i) => [`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet'])]), '_rels/.rels': rels([['rId1', 'officeDocument', 'xl/workbook.xml']]), ...files });
}
export async function readXlsx(bytes) {
  const z = await unzip(bytes); const wb = await z.text('xl/workbook.xml'); if (!wb) throw new Error('that is not an Excel workbook');
  const link = await relMap(z, 'xl/workbook.xml'); const ss = await z.text('xl/sharedStrings.xml'); const shared = ss ? parseXml(ss).all('si').map((s) => (s.one('t') ? s.one('t').text : s.all('r').map((r) => r.one('t')?.text || '').join(''))) : [];
  const stx = await z.text('xl/styles.xml'); let looks = [];
  if (stx) {
    const x = parseXml(stx); const fmt = { ...BUILTIN }; for (const f of x.one('numFmts')?.all('numFmt') || []) fmt[f.attrs.numFmtId] = f.attrs.formatCode;
    const rgb = (n) => { const h = hex(String(n?.attrs.rgb || '').slice(-6)); return h ? `#${h}` : null; }; const fonts = (x.one('fonts')?.all('font') || []).map((f) => ({ b: Boolean(f.one('b')) && f.one('b').attrs.val !== '0', i: Boolean(f.one('i')) && f.one('i').attrs.val !== '0', u: Boolean(f.one('u')), c: rgb(f.one('color')) })); const fills = (x.one('fills')?.all('fill') || []).map((f) => (f.at('patternFill')?.attrs.patternType === 'solid' ? rgb(f.at('patternFill', 'fgColor')) : null));
    looks = (x.one('cellXfs')?.all('xf') || []).map((q) => { const s = { ...fonts[q.attrs.fontId], bg: fills[q.attrs.fillId], nf: fmt[q.attrs.numFmtId], al: { left: 'left', center: 'center', right: 'right' }[q.one('alignment')?.attrs.horizontal] }; for (const k in s) if (!s[k] || (k === 'c' && s[k] === '#000000')) delete s[k]; return Object.keys(s).length ? s : null; });
  }
  const sheets = []; let total = 0;
  for (const s of parseXml(wb).one('sheets')?.all('sheet') || []) {
    const src = await z.text(link[s.attrs.r_id]?.target || ''); if (!src) continue; const x = parseXml(src); const cells = {}; const cols = {}; const sh = {};
    for (const c of x.one('cols')?.all('col') || []) for (let i = +c.attrs.min; i <= Math.min(+c.attrs.max, +c.attrs.min + 60); i++) if (c.attrs.width) cols[i - 1] = Math.round(c.attrs.width * 7);
    let rn = -1;
    for (const r of x.one('sheetData')?.all('row') || []) { rn = r.attrs.r ? r.attrs.r - 1 : rn + 1; let cn = -1;
      for (const c of r.all('c')) {
        const at = c.attrs.r ? unkey(c.attrs.r) : { r: rn, c: cn + 1 }; cn = at.c; const raw = c.one('v')?.text; const fx = c.one('f'); const out = {}; const st = looks[c.attrs.s];
        if (fx) { if (fx.attrs.t === 'shared' && !fx.text) { const b = sh[fx.attrs.si]; if (b) out.f = `=${shift(b.f, at.r - b.r, at.c - b.c)}`; } else if (fx.text) { out.f = `=${fx.text.replace(/_xlfn\.|_xlws\./g, '')}`; if (fx.attrs.t === 'shared') sh[fx.attrs.si] = { f: fx.text, ...at }; } }
        if (!out.f) { const t = c.attrs.t; const v = t === 's' ? shared[raw] : t === 'inlineStr' ? c.find('t').map((n) => n.text).join('') : raw === undefined ? undefined : t === 'b' ? raw === '1' : t === 'str' || t === 'e' || t === 'd' ? raw : Number(raw); if (v !== undefined) out.v = v; }
        if (st) out.s = st; if ('v' in out || out.f || out.s?.bg) { if (++total > 400_000) throw new Error('that workbook has more cells than this can hold'); cells[key(at.r, at.c)] = out; }
      } }
    sheets.push({ name: s.attrs.name, cells, cols, ...(x.at('sheetViews', 'sheetView')?.attrs.rightToLeft === '1' ? { rtl: true } : {}) });
  }
  if (!sheets.length) throw new Error('that workbook has no sheets');
  return { sheets };
}

// -------------------------------------------------------------- PowerPoint --
// A deck is { slides: [{ bg, notes, els: [{ type: text|shape|image, x, y, w, h, rot, … }] }] } on a stage of 1280 × 720

const EMU = 9525; const GEO = { rect: 'rect', round: 'roundRect', ellipse: 'ellipse', triangle: 'triangle', diamond: 'diamond', arrow: 'rightArrow', star: 'star5', hexagon: 'hexagon', line: 'line' }; const OEG = Object.fromEntries(Object.entries(GEO).map(([a, b]) => [b, a]));
export async function writePptx(deck, { title = '' } = {}) {
  const NS = `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`; const files = {}; const over = []; let pics = 0;
  const solid = (c) => (hex(c) ? `<a:solidFill><a:srgbClr val="${hex(c)}"/></a:solidFill>` : '<a:noFill/>'); const e = (n) => Math.round(n * EMU);
  const group = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const text = (x) => `<p:txBody><a:bodyPr wrap="square" lIns="45720" rIns="45720" tIns="0" bIns="0" anchor="${{ middle: 'ctr', bottom: 'b' }[x.valign] || 't'}"/><a:lstStyle/>${String(x.text || '').split('\n').map((l) => { const rtl = ARAB.test(l); const bullet = x.bullets && l.trim(); return `<a:p><a:pPr algn="${{ center: 'ctr', right: 'r', left: 'l' }[x.align] || (rtl ? 'r' : 'l')}"${rtl ? ' rtl="1"' : ''}${bullet ? ' marL="285750" indent="-285750"' : ''}>${bullet ? '<a:buChar char="•"/>' : '<a:buNone/>'}</a:pPr>${l ? `<a:r><a:rPr lang="${rtl ? 'ar-SA' : 'en-US'}" sz="${Math.round((x.size || 24) * 75)}"${x.b ? ' b="1"' : ''}${x.i ? ' i="1"' : ''}${x.u ? ' u="sng"' : ''}>${solid(x.color || '#000000')}${x.font ? `<a:latin typeface="${xesc(x.font)}"/><a:cs typeface="${xesc(x.font)}"/>` : ''}</a:rPr><a:t>${xesc(l)}</a:t></a:r>` : ''}</a:p>`; }).join('')}</p:txBody>`;
  deck.slides.forEach((s, i) => {
    const n = i + 1; const link = [['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']];
    const els = s.els.map((x, k) => {
      const id = k + 2; const xf = `<a:xfrm${x.rot ? ` rot="${Math.round((((x.rot % 360) + 360) % 360) * 60000)}"` : ''}><a:off x="${e(x.x)}" y="${e(x.y)}"/><a:ext cx="${e(Math.max(0, x.w))}" cy="${e(Math.max(0, x.h))}"/></a:xfrm>`;
      if (x.type === 'image') { const p = picture(x.src); if (!p) return ''; const m = ++pics; files[`ppt/media/image${m}.${p.ext}`] = p.bytes; const rid = `rId${link.length + 1}`; link.push([rid, 'image', `../media/image${m}.${p.ext}`]); return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}" descr="${xesc(x.alt || '')}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xf}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`; }
      const shape = x.type === 'shape'; return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${shape ? 'Shape' : 'Text'} ${id}"/><p:cNvSpPr${shape ? '' : ' txBox="1"'}/><p:nvPr/></p:nvSpPr><p:spPr>${xf}<a:prstGeom prst="${shape ? GEO[x.shape] || 'rect' : 'rect'}"><a:avLst/></a:prstGeom>${shape && x.shape !== 'line' ? solid(x.fill) : '<a:noFill/>'}${x.stroke && x.sw ? `<a:ln w="${e(x.sw)}">${solid(x.stroke)}</a:ln>` : ''}</p:spPr>${text(x)}</p:sp>`;
    }).join('');
    files[`ppt/slides/slide${n}.xml`] = `${HEAD}<p:sld ${NS}><p:cSld><p:bg><p:bgPr>${solid(s.bg || '#FFFFFF')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${group}${els}</p:spTree></p:cSld></p:sld>`; over.push([`/ppt/slides/slide${n}.xml`, 'presentationml.slide']);
    if (s.notes) { link.push([`rId${link.length + 1}`, 'notesSlide', `../notesSlides/notesSlide${n}.xml`]); files[`ppt/notesSlides/notesSlide${n}.xml`] = `${HEAD}<p:notes ${NS}><p:cSld><p:spTree>${group}<p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/>${text({ text: s.notes, size: 16 })}</p:sp></p:spTree></p:cSld></p:notes>`; files[`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`] = rels([['rId1', 'slide', `../slides/slide${n}.xml`], ['rId2', 'notesMaster', '../notesMasters/notesMaster1.xml']]); over.push([`/ppt/notesSlides/notesSlide${n}.xml`, 'presentationml.notesSlide']); }
    files[`ppt/slides/_rels/slide${n}.xml.rels`] = rels(link);
  });
  const clr = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'; const has = deck.slides.some((s) => s.notes); const N = deck.slides.length; const f3 = (x) => x.repeat(3);
  const theme = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="AlphaCore"><a:themeElements><a:clrScheme name="AlphaCore">${[['dk1', '0A1324'], ['lt1', 'FFFFFF'], ['dk2', '16224A'], ['lt2', 'E9EEF5'], ['accent1', '257DE0'], ['accent2', 'F47230'], ['accent3', '00B894'], ['accent4', 'F2A600'], ['accent5', 'EE7FAC'], ['accent6', '008A17'], ['hlink', '0A6A93'], ['folHlink', '6A4CE2']].map(([k, c]) => `<a:${k}><a:srgbClr val="${c}"/></a:${k}>`).join('')}</a:clrScheme><a:fontScheme name="AlphaCore"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="AlphaCore"><a:fillStyleLst>${f3('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:fillStyleLst><a:lnStyleLst>${f3('<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>')}</a:lnStyleLst><a:effectStyleLst>${f3('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst><a:bgFillStyleLst>${f3('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
  Object.assign(files, {
    'ppt/presentation.xml': `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId${N + 1}"/></p:sldMasterIdLst>${has ? `<p:notesMasterIdLst><p:notesMasterId r:id="rId${N + 3}"/></p:notesMasterIdLst>` : ''}<p:sldIdLst>${deck.slides.map((_s, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${1280 * EMU}" cy="${720 * EMU}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([...deck.slides.map((_s, i) => [`rId${i + 1}`, 'slide', `slides/slide${i + 1}.xml`]), [`rId${N + 1}`, 'slideMaster', 'slideMasters/slideMaster1.xml'], [`rId${N + 2}`, 'theme', 'theme/theme1.xml'], ...(has ? [[`rId${N + 3}`, 'notesMaster', 'notesMasters/notesMaster1.xml']] : [])]),
    'ppt/slideMasters/slideMaster1.xml': `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${solid('#FFFFFF')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${group}</p:spTree></p:cSld>${clr}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`, 'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': `${HEAD}<p:sldLayout ${NS} type="blank"><p:cSld name="Blank"><p:spTree>${group}</p:spTree></p:cSld></p:sldLayout>`, 'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]), 'ppt/theme/theme1.xml': theme,
    ...(has ? { 'ppt/notesMasters/notesMaster1.xml': `${HEAD}<p:notesMaster ${NS}><p:cSld><p:spTree>${group}</p:spTree></p:cSld>${clr}</p:notesMaster>`, 'ppt/notesMasters/_rels/notesMaster1.xml.rels': rels([['rId1', 'theme', '../theme/theme2.xml']]), 'ppt/theme/theme2.xml': theme } : {}),
  });
  over.push(['/ppt/presentation.xml', 'presentationml.presentation.main'], ['/ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster'], ['/ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout'], ['/ppt/theme/theme1.xml', 'theme'], ...(has ? [['/ppt/notesMasters/notesMaster1.xml', 'presentationml.notesMaster'], ['/ppt/theme/theme2.xml', 'theme']] : []));
  void title; return zip({ '[Content_Types].xml': types(over), '_rels/.rels': rels([['rId1', 'officeDocument', 'ppt/presentation.xml']]), ...files });
}
export async function readPptx(bytes) {
  const z = await unzip(bytes); const pr = await z.text('ppt/presentation.xml'); if (!pr) throw new Error('that is not a PowerPoint presentation');
  const P = parseXml(pr); const link = await relMap(z, 'ppt/presentation.xml'); const size = P.one('sldSz')?.attrs || {}; const scale = Math.min(1280 / ((size.cx || 12192000) / EMU), 720 / ((size.cy || 6858000) / EMU)); const u = (v) => Math.round(((v || 0) / EMU) * scale * 10) / 10;
  const themeRel = Object.values(link).find((l) => l.type === 'theme'); const scheme = {}; const th = themeRel && await z.text(themeRel.target); if (th) for (const c of parseXml(th).find('clrScheme')[0]?.kids || []) scheme[c.name] = c.kids[0]?.attrs.lastClr || c.kids[0]?.attrs.val;
  const colour = (f) => { const c = f?.name === 'solidFill' ? f.kids[0] : f?.one('solidFill')?.kids[0] || f?.at('gradFill', 'gsLst', 'gs')?.kids[0]; const v = !c ? null : c.name === 'schemeClr' ? scheme[{ tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' }[c.attrs.val] || c.attrs.val] : c.attrs.lastClr || c.attrs.val; return hex(v) ? `#${hex(v)}` : null; };
  const slides = [];
  for (const s of P.one('sldIdLst')?.all('sldId') || []) {
    const part = link[s.attrs.r_id]?.target; const src = part && await z.text(part); if (!src) continue; const rel = await relMap(z, part); const X = parseXml(src); const els = [];
    // A placeholder without a place of its own stands where its layout puts it.
    const lay = Object.values(rel).find((r) => r.type === 'slideLayout'); const lx = lay && parseXml(await z.text(lay.target) || '<x/>'); const places = {}; for (const sp of lx?.find('sp') || []) { const ph = sp.at('nvSpPr', 'nvPr', 'ph'); const x = sp.at('spPr', 'xfrm'); if (ph && x) { places[ph.attrs.type || ph.attrs.idx] = x; places[`i${ph.attrs.idx}`] = x; } }
    const walk = async (n) => {
      for (const k of n.kids) {
        if (k.name === 'grpSp') { await walk(k); continue; } if (k.name !== 'sp' && k.name !== 'pic' && k.name !== 'cxnSp') continue;
        const ph = k.at('nvSpPr', 'nvPr', 'ph'); const x = k.at('spPr', 'xfrm') || (ph && (places[ph.attrs.type || ph.attrs.idx] || places[`i${ph.attrs.idx}`])); const off = x?.one('off')?.attrs || {}; const ext = x?.one('ext')?.attrs || {}; const title = /title/i.test(ph?.attrs.type || '');
        const box = x ? { x: u(off.x), y: u(off.y), w: u(ext.cx), h: u(ext.cy), rot: Math.round((x.attrs.rot || 0) / 60000) } : { x: 80, y: title ? 60 : 200, w: 1120, h: title ? 110 : 420, rot: 0 };
        if (k.name === 'pic') { const img = await image(z, rel[k.at('blipFill', 'blip')?.attrs.r_embed]); if (img) els.push({ type: 'image', ...box, src: img }); continue; }
        const paras = k.one('txBody')?.all('p') || []; const text = paras.map((p) => p.kids.map((r) => (r.name === 'br' ? '\n' : r.one('t')?.text || '')).join('')).join('\n').replace(/\n+$/, ''); const rp = paras.map((p) => p.at('r', 'rPr')).find(Boolean); const ap = paras[0]?.one('pPr')?.attrs || {};
        const geo = k.at('spPr', 'prstGeom')?.attrs.prst; const fill = k.at('spPr', 'noFill') ? null : colour(k.one('spPr')); const ln = k.at('spPr', 'ln'); const drawn = !ph && geo && (fill || (ln && !ln.one('noFill')) || k.name === 'cxnSp') && k.at('nvSpPr', 'cNvSpPr')?.attrs.txBox !== '1';
        const look = { text, size: rp?.attrs.sz ? Math.round((rp.attrs.sz / 75) * scale) : title ? 52 : 26, b: rp?.attrs.b === '1' || (title && rp?.attrs.b !== '0'), i: rp?.attrs.i === '1', u: rp?.attrs.u === 'sng', color: colour(rp) || (scheme.dk1 ? `#${scheme.dk1}` : '#111111'), align: { ctr: 'center', r: 'right', l: 'left' }[ap.algn] || (ARAB.test(text) ? 'right' : 'left'), valign: { ctr: 'middle', b: 'bottom' }[k.at('txBody', 'bodyPr')?.attrs.anchor] || 'top', bullets: Boolean(ph && !title && !/subTitle|ctrTitle/i.test(ph.attrs.type || '') && paras.length) };
        if (drawn) els.push({ type: 'shape', shape: k.name === 'cxnSp' ? 'line' : OEG[geo] || 'rect', ...box, ...look, fill, stroke: colour(ln), sw: ln ? Math.max(1, Math.round((ln.attrs.w || 9525) / EMU)) : 0 }); else if (text) els.push({ type: 'text', ...box, ...look });
      }
    };
    await walk(X.at('cSld', 'spTree') || { kids: [] }); const nr = Object.values(rel).find((r) => r.type === 'notesSlide'); let notes = '';
    if (nr) { const nx = await z.text(nr.target); if (nx) notes = parseXml(nx).find('sp').filter((sp) => sp.at('nvSpPr', 'nvPr', 'ph')?.attrs.type === 'body').map((sp) => (sp.one('txBody')?.all('p') || []).map((p) => p.find('t').map((t) => t.text).join('')).join('\n')).join('\n'); }
    slides.push({ bg: colour(X.at('cSld', 'bg', 'bgPr')) || '#FFFFFF', notes, els });
  }
  if (!slides.length) throw new Error('that presentation has no slides');
  return { slides };
}
