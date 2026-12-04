// ============================================================================
// screenFit.ts — 📱 THE GAME FILLS THE IPHONE'S WHOLE SCREEN (v1.4.2)
//
// Joshua's iPhone 15 Plus, 2026-12-03: a flat green strip under the gate buttons, the page's own colour, where the
// game stops short of the bottom of the screen. PocketForge had the same, and found the cause (its commits d9e86d2,
// 569d5e7, e7df423, a8dbab2; this file is its autoHide.ts screen part, adapted): an iPhone Home Screen app can lay its
// page out a status bar short of the screen (873 of 932 points), and with Safari's PAGE ZOOM on (a Home Screen app takes
// its website's: his is 115%) the page is never the screen's width, so a check for "the whole screen" never matched.
//
//  - The screen's own height is known (screen.width / height). In a Home Screen app the page is given it, in the page's
//    own pixels (the screen's points over the page's zoom): --app-h on <html>, and the game's layers with it (style.css,
//    html.fit-tall). Which way the phone is held, and the zoom, are read by the window's WIDTH, which an iPhone tells
//    right; its height is what it tells short.
//  - Looked at again as the game opens, on a resize, a turn, the visible area changing, and coming back to the app --
//    and each again 0.1, 0.25, 0.6 and 1.2 s later (an iPhone tells the new size late).
//  - When the window is short, WebKit is asked to lay the page out afresh (the page taken away and put back in one go:
//    nothing is drawn between), at most once every 3 s, never while a text box is being typed in.
//  - The manifest asks for "standalone", not "fullscreen" (vite.config.ts): WebKit bug 301994, the status bar left
//    showing in a fullscreen Home Screen app on iOS 26.1 on. iOS reads that only when the app is added to the Home Screen.
// ============================================================================

/** The most an iPhone's report is believed to fall short by (a status bar and a little): more is something else. */
const SHORT_MOST = 120;
/** Safari's page zoom steps (aA › − / +, Settings › Safari › Page Zoom). */
const ZOOMS = [0.5, 0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3];

/** Opened from the Home Screen (iOS's own flag, or the app's display mode as the browser says it). */
function homeScreenApp(): boolean {
  if ((navigator as { standalone?: boolean }).standalone) return true;
  try {
    return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches;
  } catch {
    return false;
  }
}

/** The page's zoom, and the screen's size across and down as held (in its points); null where it isn't the whole screen zoomed. */
function zoomedScreen(): { zoom: number; across: number; down: number } | null {
  const long = Math.max(screen.width, screen.height), short = Math.min(screen.width, screen.height);
  const w = window.innerWidth, hh = window.innerHeight;
  if (!(w > 0 && hh > 0 && long > 0)) return null;
  const upright = hh >= w;
  const across = upright ? short : long, down = upright ? long : short;
  const raw = across / w;
  const step = ZOOMS.find((z) => Math.abs(raw - z) <= z * 0.015);
  if (step === undefined) return null;
  // (a window taller, at that zoom, than the screen: an iPad's split view, not the whole screen zoomed)
  if (hh * step > down + 2) return null;
  return { zoom: step, across, down };
}

/** The screen's full height for a Home Screen app, in the page's own pixels; otherwise null (the page as laid out). */
function fullScreenHeight(): number | null {
  if (!homeScreenApp()) return null;
  const z = zoomedScreen();
  if (!z) return null;
  const doc = document.documentElement?.clientHeight ?? 0;
  const laid = doc > 0 ? Math.min(window.innerHeight, doc) : window.innerHeight;
  const short = z.down - laid * z.zoom;
  return short >= -2 && short <= SHORT_MOST ? Math.ceil(z.down / z.zoom) : null;
}

/** A text box being typed in (the keyboard up): the page is left where the phone put it. */
function typing(): boolean {
  const a = document.activeElement as HTMLElement | null;
  if (!a) return false;
  if (a.isContentEditable || a.tagName === 'TEXTAREA') return true;
  return a.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|color|file)$/i.test((a as HTMLInputElement).type);
}

/** WebKit asked to lay the page out afresh while the window is short of the screen (at most every 3 s). */
let healedAt = -Infinity;
function healViewport() {
  if (!document.body || !homeScreenApp() || typing()) return;
  const z = zoomedScreen();
  if (!z) return;
  const gap = z.down - window.innerHeight * z.zoom;
  if (gap < 20 || gap > SHORT_MOST) return;
  const now = performance.now();
  if (now - healedAt < 3000) return;
  healedAt = now;
  const body = document.body, was = body.style.display;
  body.style.display = 'none';
  void body.offsetHeight;
  body.style.display = was;
  void body.offsetHeight;
}

/** The page put back at its top: an iPhone can leave it shifted up after a turn or coming back. The game never scrolls. */
function unshift() {
  if (typing()) return;
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
}

let kept = '';
function fit() {
  healViewport();
  unshift();
  const h = fullScreenHeight();
  const v = h ? `${h}px` : '';
  if (v === kept) return;
  kept = v;
  const root = document.documentElement;
  if (v) root.style.setProperty('--app-h', v); else root.style.removeProperty('--app-h');
  root.classList.toggle('fit-tall', !!v);
  // (the game's own size is read off #app on a resize: told so)
  window.dispatchEvent(new Event('resize'));
}

let later: number[] = [];
function fitSoon() {
  fit();
  for (const t of later) window.clearTimeout(t);
  later = [100, 250, 600, 1200].map((ms) => window.setTimeout(fit, ms));
}

/** Keep the game the screen's whole height (call once, as the game starts). */
export function keepScreenHeight() {
  window.addEventListener('resize', () => { if (!fitting) { fitting = true; try { fitSoon(); } finally { fitting = false; } } });
  window.addEventListener('orientationchange', fitSoon);
  window.addEventListener('pageshow', fitSoon);
  window.addEventListener('focus', fitSoon);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fitSoon(); });
  window.visualViewport?.addEventListener('resize', fitSoon);
  try { screen.orientation?.addEventListener('change', fitSoon); } catch { /* (older Safari) */ }
  window.addEventListener('scroll', () => { if (window.scrollY || window.scrollX) requestAnimationFrame(unshift); }, { passive: true });
  fitSoon();
}
// (the resize this file sends itself is not answered again)
let fitting = false;

/** What the phone reports, in a line (for a screenshot, if the strip comes back). */
export function screenLine(): string {
  const z = zoomedScreen(), full = fullScreenHeight();
  return `📱 window ${window.innerWidth}×${window.innerHeight} · page ${document.documentElement.clientHeight} · screen ${screen.width}×${screen.height}`
    + (z ? (z.zoom !== 1 ? ` · zoom ${Math.round(z.zoom * 100)}%` : '') : ' · zoom ?')
    + ` · ${homeScreenApp() ? 'app' : 'browser'}${full ? ` · full ${full}` : ' · full —'}`;
}
