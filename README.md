# Infall

A one-page site where scrolling drops you into a black hole. Each stop explains the thing you are looking at, and near the end you pick a real black hole and see how long you would last inside it.

Built with Next.js 16, React 19 and three.js. All text is ordinary HTML on top of the canvas, so the page still works without 3D or JavaScript.

## Run it

You need Node.js 20.9 or newer. There are no keys to set.

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:4330. For the production version, use `npm run build` and then `npm run start`.

## Where things are

| Path | What it does |
| --- | --- |
| `lib/story.ts` | All stop text, the three black holes and the source links |
| `lib/physics.ts` | Horizon width and survival time, worked out from mass |
| `lib/hole-shader.js` | The light bending, gas, stars and rings |
| `lib/hole-scene.ts` | Camera stops for desktop (`wide`) and phone (`tall`), scrolling and speed control |
| `components/Choose.tsx` | The black hole picker, its real-time countdown and its drawings, which are to scale |
| `components/Clocks.tsx` | The two clocks at "Time slows down here" |
| `components/Yours.tsx`, `lib/pick.ts` | The ending line about the black hole you picked |
| `components/Menu.tsx`, `lib/links.ts` | Phone menu and the section links |
| `components/Progress.tsx` | Progress bar and current section |
| `lib/fall.ts`, `components/Headline.tsx` | Headlines that bend in and fall into the hole. `PULL` sets how hard each stop pulls |
| `lib/settle.ts` | Scroll snapping between stops |
| `lib/focus.ts` | Where the hole is on screen, shared by the scene and the text |
| `app/globals.css` | Styling, phone layout and fallbacks |

Stops in `lib/story.ts` match the camera stops in `lib/hole-scene.ts` by position. Adding or reordering one means changing both.

## What is real

- The paths of light are calculated for a black hole that does not spin, as seen by someone holding still at the camera's distance.
- The gas, stars and colours are artistic.
- Widths use 4GM/c² and times use πGM/c³, with published masses. The time is the longest possible; a plain fall is shorter.

- What happens at each stop (falling gas, colour split, light bending switched on, circling ray, brightening sky) is in `act()` in `lib/hole-scene.ts`. Scroll drives it, so it also runs backwards.
- The clocks use 1/√(1 − 1/d) for someone hovering still at d horizon radii. The countdown runs at true speed, and its dot follows the longest possible fall.
- After the horizon the screen goes dark on purpose. The page says so in its footer.

## Checks

With the production site running:

```bash
npx playwright install chromium
node scripts/check.mjs
```

- `node scripts/capture.mjs stills desktop` saves a picture of every stop to `review/`. Use `phone` for the phone layout, or `video` for a recording (needs ffmpeg).
- `MOTION=1 node scripts/contrast.mjs` does the same at five moments of every stop's event. Run it after changing `act()`.
- `node scripts/contrast.mjs` measures every line of text against the picture behind it at nine window sizes. Run it after moving a camera stop.
- `node scripts/still.mjs` redraws the fallback pictures and the link preview in `public/`. Run it after changing the first view, then rebuild.

## Public copy

`compose.yaml` serves the page as plain files at https://black-hole.pilotlab.cloud, behind this server's Traefik.

- Update it with `docker compose up -d --build`. It is separate from the local preview, so changes stay private until then.
- Take it down with `docker compose down`.
- Search engines are blocked. To allow them, remove the `robots` line in `app/layout.tsx` and the `X-Robots-Tag` line in `docker/nginx.conf`.

## License

[MIT](LICENSE)
