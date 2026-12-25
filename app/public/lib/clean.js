// Somebody else's HTML, made safe to put on a page: a shared document, a paste,
// a Word file. A list of what may stay, not of what must go — the second list
// is never finished.
const TAGS = new Set('P DIV BR H1 H2 H3 H4 H5 H6 B STRONG I EM U S STRIKE DEL SUB SUP SPAN FONT A IMG UL OL LI BLOCKQUOTE PRE CODE HR TABLE THEAD TBODY TFOOT TR TD TH COLGROUP COL FIGURE FIGCAPTION MARK SMALL'.split(' '));
const DROP = new Set('SCRIPT STYLE IFRAME OBJECT EMBED LINK META BASE TITLE TEMPLATE NOSCRIPT SVG MATH FORM INPUT BUTTON SELECT TEXTAREA VIDEO AUDIO SOURCE'.split(' '));
const CSS = new Set(['color', 'background-color', 'font-size', 'font-family', 'font-weight', 'font-style', 'text-align', 'text-decoration', 'text-decoration-line', 'line-height', 'width', 'vertical-align', 'direction', 'margin-inline-start', 'float']);
const ATTR = { A: ['href'], IMG: ['src', 'alt', 'width', 'height'], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan'], OL: ['start'], FONT: ['color', 'face', 'size'], COL: ['width'] };
const CLASS = new Set(['title', 'pg', 'subtitle']);
/** Only pictures that travel inside the document: one fetched from elsewhere tells elsewhere who is reading. */
export const okImage = (s) => /^data:image\/(png|jpeg|gif|webp|bmp);base64,[A-Za-z0-9+/=]+$/.test(s || '');
export const okLink = (s) => /^(https?:|mailto:|#)/i.test(String(s || '').trim());

export function clean(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}`, 'text/html');
  const walk = (n) => {
    for (const k of [...n.childNodes]) {
      if (k.nodeType === 3) continue;
      if (k.nodeType !== 1 || DROP.has(k.tagName.toUpperCase()) || k.namespaceURI !== 'http://www.w3.org/1999/xhtml') { k.remove(); continue; }
      walk(k);
      if (!TAGS.has(k.tagName)) { k.replaceWith(...k.childNodes); continue; }
      const style = [...k.style].filter((p) => CSS.has(p) && !/url\(|expression/i.test(k.style.getPropertyValue(p))).map((p) => `${p}:${k.style.getPropertyValue(p)}`).join(';');
      for (const a of [...k.attributes]) if (!(ATTR[k.tagName] || []).includes(a.name) && !(a.name === 'dir' && /^(rtl|ltr|auto)$/.test(a.value)) && !(a.name === 'class' && CLASS.has(a.value))) k.removeAttribute(a.name);
      if (style) k.setAttribute('style', style);
      if (k.tagName === 'A') { if (okLink(k.getAttribute('href'))) { k.target = '_blank'; k.rel = 'noopener noreferrer'; } else k.removeAttribute('href'); }
      if (k.tagName === 'IMG' && !okImage(k.getAttribute('src'))) k.remove();
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

const SVG = 'http://www.w3.org/2000/svg';
const STAGS = new Set('svg g path rect circle ellipse line polyline polygon text tspan defs linearGradient radialGradient stop image clipPath'.split(' '));
const SATTR = new Set('id d x y dx dy x1 y1 x2 y2 cx cy r rx ry fx fy width height points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-linecap stroke-linejoin opacity offset stop-color stop-opacity gradientUnits gradientTransform font-size font-family font-weight font-style text-anchor dominant-baseline letter-spacing clip-path viewBox preserveAspectRatio href direction data-n'.split(' '));
/** The same for a drawing. Returns an <svg> element, or null when there is none in it. */
export function cleanSvg(src) {
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml'); const root = doc.documentElement;
  if (root.namespaceURI !== SVG || root.localName !== 'svg') return null;
  const walk = (n) => {
    for (const k of [...n.children]) if (k.namespaceURI !== SVG || !STAGS.has(k.localName)) k.remove(); else walk(k);
    // A style attribute is unfolded into the attributes it stands for, so the editor sees one kind of colour.
    for (const d of (n.getAttribute('style') || '').split(';')) { const [p, v] = d.split(/:(.*)/); if (p && v && SATTR.has(p.trim())) n.setAttribute(p.trim(), v.trim()); }
    for (const a of [...n.attributes]) { const name = a.name === 'xlink:href' ? 'href' : a.name; const v = a.value; const bad = (/url\(/i.test(v) && !/^url\(#[\w-]+\)$/.test(v.trim())) || (name === 'href' && !okImage(v)); if (!SATTR.has(name) || bad) { if (!a.name.startsWith('xmlns')) n.removeAttributeNode(a); } else if (a.name === 'xlink:href') { n.removeAttributeNode(a); n.setAttribute('href', v); } }
  };
  walk(root); return document.importNode(root, true);
}
