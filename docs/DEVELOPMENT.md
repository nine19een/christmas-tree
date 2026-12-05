# Development, build, test and deployment

## Requirements

- **Node.js 18.17 or newer.** That is all a build needs. There are no npm dependencies, so `npm install` is not needed. Running it does nothing.
- **For the browser tests only:** Python 3.10 or newer, with `pip install playwright pillow numpy` and `python -m playwright install chromium`. The real-dependency suite also needs Google Chrome (set `XT_CHROME` if it is not at `/usr/bin/google-chrome`). The autoplay suite needs a display, which it gets from `xvfb-run` on Linux.
- **For the asset tools only:** Python with Pillow and NumPy (text masks), fontTools and Noto Serif CJK (interface font subsets), or ffmpeg (music).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Builds into `.dev/` and serves it at http://127.0.0.1:5173/. It includes local-only music if present and uses unminified three.js. It rebuilds when `src/`, `public/` or `music-local/` change; reload the page after a rebuild. Add `?dev=1` for the developer tools. |
| `npm run build` | Production build into `dist/`. This is what gets deployed: public tracks only, minified three.js. |
| `npm run build:local` | The same build plus local-only music, into `dist-local/`. Use it on your own machine only, and **never deploy it**. |
| `npm run preview` | Serves `dist/` at http://127.0.0.1:4173/ with the deployment's headers (from `vercel.json`) and byte ranges. |
| `npm run check` | Repository and build checks: vendor hashes, music isolation, no third-party hosts, no credentials or local paths. |
| `npm test` | Unit tests (Node) followed by `npm run check`. |
| `npm run test:browser` | Browser suites with stand-ins for three.js and MediaPipe. They take about 10 minutes and are deterministic. |
| `npm run test:real` | Real three.js (software GL) plus the real MediaPipe runtime, WASM and model, using Chrome's fake camera. |
| `npm run test:all` | Everything above. |

Extra flags: `node scripts/build.mjs --out <dir> --local-music --three-full` and
`node scripts/serve.mjs <dir> --port <n> --host <ip> --open --no-cache`.

### Local-only music

Put the processed file at `music-local/original.mp3`. The folder is git-ignored, and `prepare_audio.py` writes
there. `npm run dev` and `npm run build:local` then offer the third track ("Last Christmas"). Without the file, or
with `npm run build`, the page offers the two public tracks, and a stored choice of the missing track falls back to
the default. Read `CREDITS.md` before publishing anything with this track.

## Tests

`tests/run.mjs` builds two sites under `tests/.tmp/`:

- `dist-public` is identical to `npm run build`.
- `dist-full` adds the local-only track. If `music-local/` is empty, a TEST-ONLY stand-in copy of a public file is used, so the three-track music tests can run.

The runner then executes the suites. The results go to `tests/results/` (git-ignored).

| Suite | What it covers |
|---|---|
| `unit/test-logic.mjs`, `test-gesture.mjs`, `test-rotation.mjs` | Finger features and classifier, confirmation timing, dwell and cancel, rotation, inertia, back-swing suppression and parameter merging, on synthetic hands |
| `browser/func.py` | 48 functional checks: shortcuts, rail, recenter, snow, camera states, music toggle, immersive mode, guide, settings, palettes, live quality, auto quality, WebGL fallback, and no developer surface in production. Runs on both test sites. |
| `browser/gesture_integration.py` | The real page with a fake camera and a scripted recognizer: confirmations, rotation, worker failure, fallback, model 404, camera lifecycle and release |
| `browser/rotation.py` | Gesture rotation feel: yaw and pitch limits, fling, recenter, arbitration with pointer drag |
| `browser/music.py`, `music_autoplay.py` | The three-track music system with fault injection, plus first-visit behaviour under the browser's real autoplay policy (headed browser) |
| `browser/speeds.py`, `settings.py`, `ui_layout.py`, `font.py` | Idle spin and snowfall speeds, the settings layout at desktop, portrait and landscape sizes, guide layout, and embedded-font coverage of every CJK string |
| `browser/real/real_mediapipe.py` | The real MediaPipe runtime, WASM and model in the Worker and on the main thread, the camera on and off cycle, no requests to other hosts, nothing downloaded before the camera is turned on |
| `browser/real/preview_smoke.py` | The production artifact (`dist-public`) served by `scripts/serve.mjs` with the deployment headers, opened in Chrome without stand-ins or dev mode: headers, WASM MIME type, byte ranges, nothing of the gesture runtime before the camera, music after the first click, real gestures with music playing, camera release, no console errors, no failed or third-party requests |
| `visual/compare.py` | Pixel comparison of two builds with real three.js and a deterministic clock: 5 states × 5 palettes, transitions, interruptions, later-time motion, turned views and portrait. Run it by hand (see below). |

```bash
# compare a build against a reference build (each folder: page + gesture-worker.js + vendor/)
python tests/visual/compare.py <ref dir> <ref page> dist index.html /tmp/visual
```

**Timing-sensitive checks.** A few gesture-integration checks measure real time (confirmation within N ms, inertia
decay). With the stand-in renderer they are stable. Under real software rendering on a small CI-class machine,
frames can be slow enough that single checks miss by a few milliseconds. `real-gesture-integration-small` is
therefore informational. Do not widen its thresholds to make it pass. Re-run it, or run it on a real GPU.

## Deployment (Vercel)

`vercel.json` sets the build to `npm run build` with output in `dist/` (no framework preset). It also sets these
response headers:

- `nosniff`
- referrer policy
- a `Permissions-Policy` that allows the camera only for this origin
- long-lived caching for the versioned `vendor/three/0.182.0/` and `vendor/mediapipe/tasks-vision/1.3.0/` folders, and seven days for the model and the music

Builds need no network access, and visitors never contact a third-party host.

- **Production** follows the project's production branch, currently `main`, which is still V1. Do not merge V2 into `main` or change the production branch until the release checklist (`docs/RELEASE.md`) is done.
- **Preview.** Every pushed branch gets a Vercel Preview Deployment, if the Git integration is enabled for the project. Previews do not affect the production domain. Before sharing a preview link, check that Deployment Protection is set the way you want. A preview is the easiest HTTPS address for testing the camera on a phone.
- **Other static hosts:** upload `dist/` as it is. The paths are relative. The server must send `application/wasm` for `.wasm` files and should support byte ranges for the music.

## Updating dependencies

The runtime is committed in `public/vendor/` and pinned in `tools/vendor/deps.json`. To upgrade:

1. Edit the version and destination in `deps.json`.
2. Run `python tools/vendor/fetch_vendor.py --force`. It downloads from npm or npmmirror and verifies the sha512 integrity. The model comes from Google storage; if storage.googleapis.com is unreachable, download the model by hand and the script picks it up.
3. Update `THREE_VERSION` in `scripts/build.mjs` or the paths in `src/gesture/params.js`.
4. Run `npm run check`, `npm run test:all` and the visual comparison against the previous build.

## Regenerating assets

These are only needed when text or music changes. The art is frozen, so normally none of them are.

- `python tools/assets/make_text_masks.py` regenerates the wreath and crest lettering masks in `src/scene/text-masks.html`. It reproduces the current file byte for byte.
- `python tools/assets/make_ui_fonts.py` regenerates the interface font subsets in `src/styles/fonts.css`. Run it when interface text gains new CJK characters; `font.py` fails when a string falls back to a system font.
- `python tools/assets/prepare_audio.py <originals>` regenerates the music files.
