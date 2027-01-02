// Finds the picture that this computer can draw smoothly. No three.js and no page: it only sees how long each picture took.
// Steps go from 0 (everything) to LAST (the lightest); what each one means is in ui/effects.js.

export const LAST = 6;
const SLOW = 1 / 51, STEADY = 1 / 57;             // a picture every 1/60 s is the aim

/** A first guess from the name of the graphics chip. */
export function guess(chip, phone) {
  const c = String(chip ?? '');
  if (/swiftshader|llvmpipe|basic render|software/i.test(c)) return LAST;
  if (phone) return 3;
  if (/nvidia|geforce|rtx|gtx|quadro/i.test(c)) return /\b(mx ?\d{3}|9[1-4]0m?x?|[78][1-4]0m|gt ?\d{3})\b/i.test(c) ? 3 : 1;
  if (/apple/i.test(c)) return 0;
  if (/radeon.*(rx|pro) ?\w*\d{3,4}|\barc\b.*\b[ab]\d{3}/i.test(c)) return 1;
  if (/iris|\barc\b|radeon.*[67]\d0m/i.test(c)) return 3;
  if (/intel|radeon|vega|adreno|mali|qualcomm/i.test(c)) return 4;
  return 2;
}
/** Is this computer drawing without its graphics chip? */
export const noChip = (chip) => /swiftshader|llvmpipe|basic render|software/i.test(String(chip ?? ''));

/**
 * Watches the pictures. tick(dt, calm) gives the new step when it should change, and null when all is well.
 * It goes down at once when pictures come too slowly. It tries one step up only in a calm moment, never in a race, and never twice where it failed.
 */
export function makePace(step) {
  let time = 0, seen = 0, rest = 1, good = 0, pauses = 0, roof = 0, before = 0, from = null, useless = 0;
  const go = (to) => { step = to; time = seen = good = 0; rest = 0.7; return to; };
  return {
    get step() { return step; },
    /** The map or the window is another: what comes now says nothing yet. */
    wait(seconds = 1) { time = seen = good = pauses = 0; rest = Math.max(rest, seconds); },
    tick(dt, calm) {
      if (dt >= 0.12) { if (++pauses < 4) { time = seen = 0; return null; } } else pauses = 0;       // one is a pause, several in a row are a slow picture
      if (rest > 0) { rest -= Math.min(dt, 0.1); return null; }
      time += dt;
      if (++seen < 45 && time < 0.9) return null;
      const each = time / seen; time = seen = 0;
      if (each > SLOW) {
        good = 0;
        // When less work does not help, something else sets the pace (a saving mode, a slow screen): then the good picture may stay.
        if (from !== null) { useless = each > before * 0.94 ? useless + 1 : 0; if (useless >= 2) { const back = from; roof = back; from = null; useless = -1e9; return back === step ? null : go(back); } }
        if (step >= LAST || useless < 0) return null;
        from ??= step; before = each;
        roof = Math.max(roof, step + 1);
        return go(Math.min(LAST, step + (each > 1 / 22 ? 3 : each > 1 / 34 ? 2 : 1)));
      }
      from = null; if (useless > 0) useless = 0;
      good = each < STEADY ? good + 1 : 0;
      if (calm && good >= 5 && step > roof) return go(step - 1);
      return null;
    },
  };
}
