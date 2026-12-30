/** Where the hole is drawn, in CSS pixels, and how far along the journey the picture is. The scene writes it; text and clocks follow it. */
export const focus = { x: 0, y: 0, u: -1, followers: new Set<() => void>() };
