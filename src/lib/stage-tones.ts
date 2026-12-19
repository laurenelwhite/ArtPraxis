/** Pigment strength for composition-locked early demonstrations.
 * Start with diluted master color on paper; the value plan informs the marks,
 * but must not mask the pigment in dark and midtone regions.
 */
const PAPER = [252, 250, 245] as const;
const luminance = (r: number, g: number, b: number) => .299 * r + .587 * g + .114 * b;

export function applyDilutedPigment(
  foundation: Uint8ClampedArray,
  master: Uint8ClampedArray,
  strength = .48,
): void {
  if (foundation.length !== master.length || foundation.length % 4 !== 0) {
    throw new Error("Stage and master pixels must align.");
  }
  for (let i = 0; i < foundation.length; i += 4) {
    const value = luminance(foundation[i], foundation[i + 1], foundation[i + 2]);
    const sourceValue = luminance(master[i], master[i + 1], master[i + 2]);
    // Near-white master highlights are reserved on the paper. A little
    // construction tone is retained without hiding colored shadow masses.
    const coverage = strength * Math.min(1, Math.max(0, (252 - sourceValue) / 32));
    const neutral = Math.max(0, 238 - value) * .08;
    for (let channel = 0; channel < 3; channel++) {
      foundation[i + channel] = PAPER[channel] + (master[i + channel] - PAPER[channel]) * coverage - neutral;
    }
    foundation[i + 3] = 255;
  }
}

export function deepenPigment(
  foundation: Uint8ClampedArray,
  master: Uint8ClampedArray,
  strength: number,
): void {
  if (foundation.length !== master.length || foundation.length % 4 !== 0) {
    throw new Error("Stage and master pixels must align.");
  }
  for (let i = 0; i < foundation.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      foundation[i + channel] += (master[i + channel] - foundation[i + channel]) * strength;
    }
    foundation[i + 3] = 255;
  }
}
