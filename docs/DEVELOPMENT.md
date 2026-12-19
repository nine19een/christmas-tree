# Development, build, test and deployment

## Requirements

- **Node.js 18.17 or newer.** That is all a build needs. There are no npm dependencies, so `npm install` is not needed.
- **Browser tests** need Python 3.10+, `python -m pip install playwright pillow numpy fonttools` and `python -m playwright install chromium`. Set `PYTHON` if your interpreter is not `python3` on Unix or `python` on Windows. The autoplay test uses a display by default. Use `XT_HEADLESS=1` for headless runs. Linux without a display also needs `xvfb-run`.
- **Real dependencies** need Chrome (`XT_CHROME`, default `/usr/bin/google-chrome`) and [Noto Color Emoji 2.047](https://github.com/googlefonts/noto-emoji/blob/60ac8a9e2f287318f0fd667e09208b8a9dd13453/fonts/NotoColorEmoji.ttf). Set `XT_EMOJI_FONT` to the local TTF file. The [comparison guide](STAGE-5.1.md) lists its checksum and graphics options. The fixtures are synthetic. These tests never evaluate the accuracy of gestures made by a person.
- **For the asset tools only:** Python with Pillow and NumPy (text masks), fontTools and Noto Serif CJK (interface font subsets), or ffmpeg (music).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Builds into `.dev/` and serves it at http://127.0.0.1:5173/. It includes local-only music if present and uses unminified three.js. It rebuilds when `src/`, `public/` or `music-local/` change; reload the page after a rebuild. Add `?dev=1` for the developer tools. |
| `npm run compare` | Serves the historical reference and local A / A+B development builds on port 5174. See [Stage 5.1](STAGE-5.1.md). |
| `npm run build` | Production build into `dist/`. This is what gets deployed: public tracks only, minified three.js. |
| `npm run build:local` | The same build plus local-only music, into `dist-local/`. Use it on your own machine only, and **never deploy it**. |
| `npm run preview` | Serves `dist/` at http://127.0.0.1:4173/ with the deployment's headers (from `vercel.json`) and byte ranges. |
| `npm run check` | Repository and build checks: vendor hashes, music isolation, no third-party hosts, no credentials or local paths. |
| `npm test` | Unit tests (Node) followed by `npm run check`. |
| `npm run test:browser` | Browser suites with stand-ins for three.js and MediaPipe. Includes desktop and mobile layouts. |
| `npm run test:real` | Real three.js (software GL) plus the real MediaPipe runtime, WASM and model, using Chrome's fake camera. |
| `npm run test:all` | Unit, browser and real-dependency suites. Run `npm run check` separately. |

Extra flags: `node scripts/build.mjs --out <dir> --local-music --three-full` and
`node scripts/serve.mjs <dir> --port <n> --host <ip> --open --no-cache`.

### Local-only music

All three tracks are public at the moment. The mechanism stays available: a track marked `"public": false` in
`src/audio/tracks.json` is read from the git-ignored `music-local/` and included only by `npm run dev` and
`npm run build:local`. Without its file, or with `npm run build`, the page leaves the track out, and a stored
choice of it falls back to the default.

## Tests

Run one suite at a time. `tests/run.mjs` shares temporary sites under `tests/.tmp/` and removes them on completion unless called with `--keep`. For example, `npm run test:real -- --keep` retains the synthetic camera video.

- `dist-public` is identical to `npm run build`.
- `dist-full` also allows optional local tracks. Both builds currently have the same three public tracks.
- Only the loopback test server routes explicit `?dev=1` requests to separate diagnostic HTML. Frame tests use `art-preview`. The preview smoke test uses the production server and checks that diagnostic parameters have no effect.

The runner then executes the suites. The results go to `tests/results/` (git-ignored).

| Suite | What it covers |
|---|---|
| `unit/*.mjs` | Finger features and classifier, confirmation timing, dwell and cancel, rotation, inertia, back-swing suppression and parameter merging, on synthetic hands |
| `browser/func.py` | Functional checks include shortcuts, rail, recenter, snow, camera states, music toggle, immersive mode, guide, settings, palettes, live quality, auto quality, WebGL fallback, and no developer surface in production. Runs on both test sites. |
| `browser/gesture_integration.py` | The real page with a fake camera and a scripted recognizer: confirmations, rotation, worker failure, fallback, model 404, camera lifecycle and release |
| `browser/rotation.py` | Gesture rotation feel: yaw and pitch limits, fling, recenter, arbitration with pointer drag |
| `browser/music.py`, `music_autoplay.py` | The three-track music system with fault injection, plus first-visit behaviour under the browser's real autoplay policy (headed browser) |
| `browser/speeds.py`, `settings.py`, `ui_layout.py`, `font.py` | Idle spin and snowfall speeds, the settings layout at desktop, portrait and landscape sizes, guide layout, and embedded-font coverage of every CJK string |
| `browser/real/real_mediapipe.py` | The real MediaPipe runtime, WASM and model in the Worker and on the main thread, the camera on and off cycle, no requests to other hosts, nothing downloaded before the camera is turned on |
| `browser/real/preview_smoke.py` | The production artifact (`dist-public`) served by `scripts/serve.mjs` with the deployment headers, opened in Chrome without stand-ins or dev mode: headers, WASM MIME type, byte ranges, nothing of the gesture runtime before the camera, music after the first click, real gestures with music playing, camera release, no console errors, no failed or third-party requests |
| `browser/mobile_art.py` | New touch contexts at phone sizes before navigation, toolbar clearance, palette previews and settings. Repeated with real Three.js. |
| `browser/real/art_frames.py` | Both particle layouts, ornament placement, reflection and transitions on the local diagnostic build |
| `visual/compare.py` | Pixel comparison of two builds with real three.js and a deterministic clock: 5 states × 5 palettes, transitions, interruptions, later-time motion, turned views and portrait. Run it by hand (see below). |

```bash
# Both builds must expose the local frame clock. Use a matching reference for an equality test.
npm run compare -- --build-only
python tests/visual/compare.py <reference-directory> index.html .compare/current index.html tests/results/visual
```

**Timing-sensitive checks.** A few gesture-integration checks measure real time (confirmation within N ms, inertia
decay). With the stand-in renderer they are stable. Under real software rendering on a small CI-class machine,
frames can be slow enough that single checks miss by a few milliseconds. Keep the original thresholds. Investigate failures in `real-gesture-integration-small` and rerun with `XT_NATIVE_GL=1` if appropriate.

## Release smoke test

For a manual release run, keep the synthetic test video with `npm run test:real -- --keep`. Start `npm run preview` after building, then run the following in another terminal.

```sh
python tests/browser/real/release_smoke.py
```

This test uses a fresh browser profile, the real WebGL and MediaPipe assets, a simulated camera and touch contexts. It covers all five shapes, palette selection, synthetic input to the colour fields, three tracks, reload, permission denial and disabled WebGL. Results include screenshots under `tests/results/`. Only use the explicit `--production` flag to verify the official domain after deployment. The command never deploys anything.

## Deployment (Vercel)

`vercel.json` sets the build to `npm run build` with output in `dist/` (no framework preset). It also sets these
response headers:

- `nosniff`
- referrer policy
- a `Permissions-Policy` that allows the camera only for this origin
- long-lived caching for the versioned `vendor/three/0.182.0/` and `vendor/mediapipe/tasks-vision/1.3.0/` folders, and seven days for the model and the music

Builds need no network access, and visitors never contact a third-party host.

- **Production** follows `main` on the existing Vercel project. Verify the deployed commit and [official domain](https://christmas-tree.nine19een.com/) before tagging. See [RELEASE.md](RELEASE.md).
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

- `python tools/assets/make_text_masks.py` regenerates the wreath and crest lettering masks in `src/scene/text-masks.html`. Check generated changes against the reference renders.
- `python tools/assets/make_ui_fonts.py` regenerates the interface font subsets in `src/styles/fonts.css`. Run it when interface text gains new CJK characters; `font.py` fails when a string falls back to a system font.
- `python tools/assets/prepare_audio.py <originals>` regenerates the music files.
