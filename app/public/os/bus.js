// One company tab, many windows. The outer page holds the line to the server
// and the call; a window inside it listens and speaks through that page.
export const framed = document.documentElement.classList.contains('framed');
export const root = (() => { try { return framed && window.parent.location.origin === location.origin ? window.parent : window; } catch { return window; } })();
root.deskBus ||= new EventTarget();
/** Hear one kind of message from the server for as long as `el` is on the page. */
export function hear(type, el, fn) {
  const bus = root.deskBus;
  const on = (e) => { if (el && !el.isConnected) { bus.removeEventListener(type, on); return; } fn(e.detail); };
  bus.addEventListener(type, on);
  // A window that closes leaves its listener behind in the outer page otherwise.
  if (framed) window.addEventListener('pagehide', () => bus.removeEventListener(type, on), { once: true });
  return () => bus.removeEventListener(type, on);
}
export const deliver = (msg) => root.deskBus.dispatchEvent(new CustomEvent(msg.type, { detail: msg }));
export const speak = (obj) => root.deskSpeak?.(obj);
/** Open a program: a window on the desktop, a page anywhere else. */
export function openApp(route) { if (root.deskOpen) root.deskOpen(route); else location.hash = `#/${route}`; }
