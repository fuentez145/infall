/** Sizes and times for a black hole that does not spin, worked out from its mass alone. */
const G = 6.6743e-11, C = 299792458, SUN = 1.98847e30;

/** Width of the horizon in kilometres: 4GM/c². */
export const widthKm = (suns: number) => (4 * G * SUN * suns) / C ** 2 / 1000;

/** The longest anyone can last between the horizon and the centre, in seconds: πGM/c³. */
export const longestSeconds = (suns: number) => (Math.PI * G * SUN * suns) / C ** 3;

/** Hours that pass far away while someone hovers for one hour at this many horizon radii: 1/√(1 − 1/d). */
export const hoursAway = (d: number) => 1 / Math.sqrt(1 - 1 / d);
export function sayHours(hours: number) {
  if (hours >= 10) return `${Math.round(hours)} hours`;
  const all = Math.round(hours * 60), h = Math.floor(all / 60), m = all % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
}

/** How close to the centre someone is, 1 at the horizon and 0 at the centre, after this share of the longest possible time. */
export function heightLeft(share: number) {
  let lo = 0, hi = Math.PI;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if ((mid + Math.sin(mid)) / Math.PI < share) lo = mid; else hi = mid; }
  return (1 + Math.cos(lo)) / 2;
}

/** Things to measure against, in kilometres. */
export const EARTH_WIDTH = 12742, EARTH_TO_SUN = 149.6e6, SUN_WIDTH = 1.3927e6, NEPTUNE_ORBIT_WIDTH = 2 * 30.07 * EARTH_TO_SUN;

const round = (n: number, digits = 2) => Number(n.toPrecision(digits)).toLocaleString('en-US');

export function sayWidth(km: number) {
  if (km >= 1e9) return `${round(km / 1e9)} billion km`;
  if (km >= 1e6) return `${round(km / 1e6)} million km`;
  return `${round(km, 3)} km`;
}

export function sayTime(s: number) {
  if (s < 1) return `${round(s * 1000, 1)} milliseconds`;
  if (s < 120) return `${round(s)} seconds`;
  return `${round(s / 3600)} hours`;
}
