# Changelog

## 2.1.0 · 2026-12-19

- The baubles sit in darker gaps between branches. A passing wave on the garland now leaves a moving reflection on their curved surfaces.
- Emerald Gold opens the scene. The four presets and the three-colour editor carry through all five shapes.
- Refined the wreath's bow and lettering, the balance of the snow crest and the legibility of the winter greeting. The spiral galaxy uses more of the available height on portrait screens.
- Separated the title and toolbar on narrow screens. The mobile palette picker keeps the scene in view.
- Kept the [local art comparison](docs/STAGE-5.1.md) for maintainers. Public builds omit the diagnostic UI, calibration overrides and camera simulator.
- When WebGL 2 is unavailable, the page now displays its poster without attempting to start the renderer.
- Added bilingual galleries and sharing metadata, release file checks, mobile layout tests and deterministic rendering checks. The three public recordings and their [credits](CREDITS.md) are unchanged.

## 2.0.0 · 2026-12-13

The first stable V2 release was tested by hand on desktop, Android and iPhone. These results apply to v2.0.0.

- MIT License for the code and the project's own assets (third-party items and the "Last Christmas" composition excluded; see README and CREDITS).
- Site icon: a small emerald-and-gold tree with a star (`public/icons/`: SVG favicon, 32 px PNG, 180 px home-screen icon).
- "Last Christmas" ships again as the third track. The recording is the author's own piano performance (see `CREDITS.md`); the About credit reads "作者版本 · 沿用 V1 版本配乐".
- V2 went live on `main` and at christmas-tree.nine19een.com.
- Fix: hand gestures did nothing on iPhone. Camera frames were told apart and paced only by the video's `mediaTime`; when a browser reports a camera `mediaTime` that never advances (reproduced in Chromium by freezing it; the likely iOS Safari behaviour), no frame ever reached the model. The frame pump now falls back to the presented-frame counter and the page clock after three stuck frames. Browsers whose `mediaTime` advances behave exactly as before.
- Developer HUD: `?dev=1&hud=1` opens the gesture diagnostics at load (phones have no D key), with video state, frame clock and user agent.

## 2.0.0-rc.1 · 2026-12-05 · release candidate (branch `feat/v2-rebuild`)

V2.0 is a complete rebuild. Its art and product design were frozen at Stage 4.4. This release turns the Stage 4.4
prototype into a maintainable project. **It draws exactly what Stage 4.4 drew:** 44 of 44 deterministic
real-render comparisons are pixel-identical, covering 5 forms × 5 palettes, transitions, interruptions, later-time
motion, turned views and portrait.

### The product (developed in Stages 1–4)

- **Five forms of one particle system:** tree, spiral galaxy, wreath greeting, winter-night greeting and snowflake crest.
  - Transitions are direct and interruptible.
  - The S3 particle-condensed star changes orientation with each form.
  - Ornaments use A · 光粒凝珠 (grain density 3.0).
  - The winter night moves continuously, and the crest has a rotating band and continuous radial light waves.
- **On-device hand gestures** (MediaPipe Hand Landmarker in a Worker, with main-thread fallback):
  - Gestures are confirmed with protection against accidental triggers.
  - Moving the hand rotates the scene, with inertia and back-swing suppression.
  - Inference adapts its rate to the device.
- **Interface:**
  - Form rail and guide.
  - Camera switch and preview bauble.
  - Four palettes plus a custom palette.
  - Automatic and manual quality.
  - Idle-spin and snowfall speeds.
  - Background music on by default (autoplay-policy aware), with volume control.
  - Immersive mode and fullscreen.
  - Responsive layouts.
- **Privacy:**
  - The camera is off by default.
  - Frames never leave the device.
  - No third-party requests.

### Engineering (Stage 5)

- **New project structure.** It has no framework and no runtime npm dependencies.
  - The scene and interface are split into ordered source fragments by area.
  - The gesture code is ES modules.
  - The build, dev server, preview server and checks are Node.js scripts using only the standard library.
- **Self-hosted runtime.** three.js 0.182.0, MediaPipe Tasks Vision 1.3.0 and the hand model are committed in `public/vendor/` and pinned by SHA-256. Builds need no network access.
- **Production build.** It uses minified three.js; the change was verified pixel-identical.
- **Music licensing.**
  - The music catalogue moved to `src/audio/tracks.json`.
  - Public builds ship only the two CC BY 4.0 tracks.
  - The V1 background music ("Last Christmas", licence unconfirmed) is local-only: `music-local/`, `npm run dev`, `npm run build:local`. The track list and credits adapt.
- **Production page.** The prototype calibration query parameters (`?bs=`, `?ts=`, `?m_tree=` …) are now read only in developer mode (`?dev=1`).
- **Text fixes.** The leftover prototype hint "原型阶段：手势识别尚未接入…" now reads "手势识别没能载入 · 镜面仅作预览". The file:// hint now points to `npm run preview` instead of `start.bat`.
- **Vercel configuration.** The build and output are defined in the repository. Responses get `nosniff`, a referrer policy, a camera-only Permissions-Policy and cache headers for versioned runtime files.
- **Tests.** The Stage 3–4 suites are kept and re-pointed to the new build, and run from `npm test`, `npm run test:browser` and `npm run test:real`. Added: repository checks (`npm run check`) and the visual comparison tool (`tests/visual/compare.py`).
- **Removed from this branch.** These remain in the Git history:
  - the V1 React/TypeScript/R3F sources
  - the V1 MediaPipe Hands files
  - the V1 photo feature
  - `src/assets/bgm.mp3`
  - `tree.jpg`

  Also left out: the Stage experiments and labs, the candidate switches, the Stage patch scripts, and the history-only identity tests (kept in the local stage archive).

## 1.0.0 · 2025-12-24 · V1 (branch `main`)

React 19 + React Three Fiber scene with local photos, MediaPipe Hands gestures (fist, open hand, pinch) and
background music. It is live at the existing Vercel deployment.
