/** Every fact here was checked against the pages in `sources`. */
type Link = readonly [name: string, url: string];
const NASA_ANATOMY: Link = ['NASA: Black hole anatomy', 'https://science.nasa.gov/universe/black-holes/anatomy/'];
const NASA_WARPED: Link = ['NASA: A black hole’s warped world', 'https://www.nasa.gov/universe/nasa-visualization-shows-a-black-holes-warped-world/'];
const NASA_BRINK: Link = ['NASA: Beyond the brink', 'https://science.nasa.gov/supermassive-black-holes/new-nasa-black-hole-visualization-takes-viewers-beyond-the-brink/'];
const WIKI_METRIC: Link = ['Wikipedia: Schwarzschild metric', 'https://en.wikipedia.org/wiki/Schwarzschild_metric'];
const WIKI_TIME: Link = ['Wikipedia: Gravitational time dilation', 'https://en.wikipedia.org/wiki/Gravitational_time_dilation'];
const WIKI_HORIZON: Link = ['Wikipedia: Event horizon', 'https://en.wikipedia.org/wiki/Event_horizon'];

/** `see` describes the picture for people who cannot see it. */
export type Stop = { id: string; title: string; text: string; see: string; source: Link; side: 'left' | 'right' };

/** Order matches the camera path in lib/hole-scene.ts. */
export const stops: Stop[] = [
  { id: 'disk', side: 'left', source: NASA_ANATOMY, title: 'The glow is falling gas', text: 'A black hole gives off no light of its own. What shines is the disk around it: hot gas, spinning fast, working its way inward until it falls in.', see: 'A black circle seen from above, ringed by a wide disk of glowing gas that runs from white at the inner edge to pink and violet.' },
  { id: 'bright-side', side: 'right', source: NASA_ANATOMY, title: 'One side looks brighter', text: 'The gas on the left is racing towards you, which makes its light brighter and bluer. On the right it is racing away, so it dims and reddens.', see: 'The disk seen almost from the side. Its left half is bright and blue-white, its right half dim and red.' },
  { id: 'arch', side: 'left', source: NASA_ANATOMY, title: 'That arch is the back of the disk', text: 'If light went straight, the hole would hide part of the far side. Instead, gravity bends that light up over the top and down underneath, so you see it anyway.', see: 'The disk edge-on, a bright band across the middle, with a glowing arch curving over the top of the black circle.' },
  { id: 'last-orbit', side: 'right', source: WIKI_METRIC, title: 'The last safe orbit', text: 'The bright inner edge of the disk is the last steady circle. Any closer and gas drops towards the horizon: the edge nothing gets back from, not even light.', see: 'A closer view from below the disk. Its bright inner edge stops short of the black circle, leaving a dark gap.' },
  { id: 'ring', side: 'left', source: NASA_WARPED, title: 'Even light goes in circles', text: 'Light can loop around the hole too. The thin line at the edge of the black is light that went around two, three or more times before it got away.', see: 'The black circle fills much of the view, outlined by a thin, sharp ring of light just inside the glowing disk.' },
  { id: 'time', side: 'right', source: NASA_BRINK, title: 'Time slows down here', text: 'The black now fills half of your sky. Hover at this height for one hour, and 1 hour 44 minutes go by for everyone far away. The lower you go, the wider the gap.', see: 'Half of the view is solid black with a straight, slanted edge. The other half holds the stars and a bright band of the disk, bent sharply beside the edge.' },
  { id: 'horizon', side: 'left', source: WIKI_HORIZON, title: 'The sky shrinks to a circle', text: 'Hover just above the horizon and look back. The whole universe has squeezed into this circle, and the bright loops in it are the disk you just passed.', see: 'Total darkness except for one round window holding all the stars, crossed by bright loops of the disk.' },
];

export type Hole = { id: 'gaia-bh3' | 'sagittarius-a' | 'm87'; name: string; about: string; suns: number; across: string; where: string; fate: string };

export const holes: Hole[] = [
  { id: 'gaia-bh3', name: 'Gaia BH3', about: 'As heavy as 33 Suns', suns: 33, across: 'Earth is 65 times as wide.', where: '2,000 light-\u2060years away.', fate: 'You would be pulled apart before you reached the horizon. Even if you got inside, it would be over in half a millisecond.' },
  { id: 'sagittarius-a', name: 'Sagittarius A*', about: '4 million Suns, centre of our galaxy', suns: 4e6, across: 'About a sixth of the way from Earth to the Sun.', where: '27,000 light-\u2060years away.', fate: 'You would cross the horizon in one piece, then have about a minute left.' },
  { id: 'm87', name: 'M87*', about: '6.5 billion Suns, in another galaxy', suns: 6.5e9, across: 'Four times as wide as Neptune’s orbit.', where: '55 million light-\u2060years away.', fate: 'You would cross the horizon in one piece, with more than a day left.' },
];

export const sources: { about: string; links: Link[] }[] = [
  { about: 'The view', links: [NASA_ANATOMY, NASA_WARPED, NASA_BRINK, WIKI_METRIC, WIKI_TIME, WIKI_HORIZON] },
  { about: 'The three black holes', links: [
    ['ESO: Gaia BH3', 'https://www.eso.org/public/news/eso2408/'],
    ['ESO: The black hole in our galaxy', 'https://www.eso.org/public/news/eso2208-eht-mw/'],
    ['ESO: First image of a black hole (M87*)', 'https://www.eso.org/public/news/eso1907/'],
  ] },
];
