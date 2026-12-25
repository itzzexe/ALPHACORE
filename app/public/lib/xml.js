// Just enough XML for office files, the same in the browser and in the tests.
// Names lose their prefix: whoever wrote the file chose it, and it says nothing.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const un = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e] ?? m; const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; });
export const xesc = (s) => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

class Node {
  constructor(name, attrs) { this.name = name; this.attrs = attrs; this.kids = []; this.own = ''; }
  get text() { return this.own + this.kids.map((k) => k.text).join(''); }
  one(name) { return this.kids.find((k) => k.name === name) || null; }
  all(name) { return this.kids.filter((k) => k.name === name); }
  /** Down a path of names: at('rPr', 'sz') */
  at(...path) { let n = this; for (const p of path) { n = n?.one(p); } return n || null; }
  find(name, out = []) { for (const k of this.kids) { if (k.name === name) out.push(k); k.find(name, out); } return out; }
}
export function parseXml(src) {
  const root = new Node('', {}); const stack = [root];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<![^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (let m; (m = re.exec(src));) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.own += m[1];
    else if (m[2]) { if (stack.length > 1) stack.pop(); } else if (m[3]) {
      const attrs = {}; for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].replace(/^.*:/, (p) => (p === 'r:' ? 'r_' : ''))] = un(a[2] ?? a[3]);
      const n = new Node(m[3].replace(/^.*:/, ''), attrs); top.kids.push(n);
      if (!m[5]) { if (stack.length > 400) throw new Error('that file is nested too deeply'); stack.push(n); }
    } else if (m[6]) { if (!top.kids.length || m[6].trim()) top.own += un(m[6]); }
  }
  return root.kids[0] || root;
}
