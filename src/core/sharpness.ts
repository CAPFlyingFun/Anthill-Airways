// ============================================================================
// sharpness.ts — 🔍 SCREEN SHARPNESS (v1.4.1)
//
// Joshua, 2026-12-03: "my iPhone can render sharpness at x3, not x2… maybe add an auto setting plus manual… I had the
// CCBS add x3, and seems to actually run and look smoother". How many of the screen's own pixels are drawn for each
// CSS pixel: AUTO is the screen's own (up to 3), and steps down by itself if the game can't keep up (tycoonMain's auto
// quality); 1×, 2× or 3× by hand is held there (only the shadows step down). Never more than the screen has.
// Kept on this device (not in a save slot): it's about the phone, not the game.
// ============================================================================

export type Sharpness = 'auto' | 1 | 2 | 3;
const KEY = 'anthill-sharpness';
/** In the order the Settings button steps through them. */
export const SHARPNESS_STEPS: Sharpness[] = ['auto', 1, 2, 3];

export function loadSharpness(): Sharpness {
  try {
    const v = localStorage.getItem(KEY);
    if (v === '1' || v === '2' || v === '3') return Number(v) as 1 | 2 | 3;
  } catch { /* (no storage: auto) */ }
  return 'auto';
}
export function saveSharpness(s: Sharpness) {
  try { localStorage.setItem(KEY, String(s)); } catch { /* (it holds until the page is loaded again) */ }
}

/** The screen's own pixels to a CSS pixel, held to 1..3. */
export const screenRatio = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));

/** What is drawn at first: the screen's own for AUTO, or what was set by hand (never more than the screen has). */
export const sharpnessRatio = (s: Sharpness) => (s === 'auto' ? screenRatio() : Math.min(s, screenRatio()));

/**
 * AUTO's steps down when the game can't keep up (shadows first, then pixels): the screen's own, then 2, 1.75, 1.5.
 * By hand, its own number throughout (only the shadows step down).
 */
export function qualitySteps(s: Sharpness): { pixelRatio: number; shadow: number }[] {
  const top = sharpnessRatio(s);
  if (s !== 'auto') return [{ pixelRatio: top, shadow: 2048 }, { pixelRatio: top, shadow: 1024 }, { pixelRatio: top, shadow: 512 }];
  const steps = [{ pixelRatio: top, shadow: 2048 }, { pixelRatio: top, shadow: 1024 }];
  for (const r of [2, 1.75, 1.5]) if (r < top) steps.push({ pixelRatio: r, shadow: r <= 1.5 ? 512 : 1024 });
  return steps;
}

/** The button's words: "🔍 Sharpness: Auto (3×)", "🔍 Sharpness: 2×". */
export function sharpnessLabel(s: Sharpness, now: number) {
  const x = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(2)}×`;
  return s === 'auto' ? `🔍 Sharpness: Auto (${x(now)} now)` : `🔍 Sharpness: ${x(s)}${s > screenRatio() ? ` (this screen: ${x(screenRatio())})` : ''}`;
}
