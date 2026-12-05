# Architecture

V2.0 is a static web page with no framework, no runtime npm dependencies and no backend. The rendering, gestures,
interface and music come from the Stage 1–4 prototypes. The art and product design are frozen at Stage 4.4, so
this document is mainly a map for maintenance.

## Runtime

```
index.html ─┬─ <style>      base.css · fonts.css (embedded interface font subsets) · ui.css
            ├─ markup        ui/markup.html, text masks for the particle lettering
            ├─ <script type=module>  scene        → window.XmasScene      (three.js, from vendor/ via import map)
            ├─ <script>      interface (UI)       → window.XmasUI, window.XmasGesture
            ├─ <script>      ui/dev.js            developer panel, only with ?dev=1
            └─ <script type=module>  gesture      → registers the recognizer with XmasGesture
gesture-worker.js  module Worker: MediaPipe Hand Landmarker inference (the same file is the main-thread fallback)
vendor/            three.js 0.182.0 · MediaPipe Tasks Vision 1.3.0 (JS + WASM) · hand_landmarker.task
music/             background music, fetched one track at a time
```

The three layers talk only through small global interfaces:

- **Scene** (`window.XmasScene`) handles modes, palettes, quality tier, snow, idle spin, rotation input
  (`rotateBy`, fling, recenter) and events (`xmas:mode`, recenter). Nothing in the scene knows about the DOM interface.
- **Interface** (`window.XmasUI`) handles the form rail, settings, palette picker, quality, music, camera switch and preview,
  hints, immersive mode and fullscreen. It drives the scene and defines `window.XmasGesture`, the seam through which a
  recognizer reports hand presence, candidates, confirmations, rotation and hints.
- **Gesture** is the recognizer: the camera frame pump, the Worker with automatic fallback, classification, the
  confirmation state machine, rotation and inertia, back-swing suppression, adaptive inference rate and diagnostics.
  It is loaded with the page, but nothing is downloaded until the visitor turns the camera on.

## Source layout

```
src/
  index.html                 page shell with {{slots}} filled by scripts/build.mjs
  styles/                    base.css · ui.css · fonts.css (generated: tools/assets/make_ui_fonts.py)
  ui/markup.html             interface markup (credit lines for optional tracks are marked <!--@track:id-->)
  ui/00-core.js … 09-api.js  the interface script, as ordered fragments (see below)
  ui/dev.js                  developer panel (?dev=1): simulated camera and recognizer, forced states
  scene/00-renderer.js … 11-state-loop.js   the scene module, as ordered fragments
  scene/text-masks.html      1-bit lettering masks (generated: tools/assets/make_text_masks.py)
  gesture/params.js          every gesture tuning value (frozen after the Stage 3.2 real-device tests)
  gesture/core.js            features, finger classifier, confirmation machine, rotation filter (pure, unit-tested)
  gesture/recognizer.js      camera frames → worker → core → XmasGesture; quality and rate adaptation
  gesture/diag.js            diagnostics HUD (?dev=1, key D)
  gesture/main.js            entry point
  gesture/worker.js          shipped as gesture-worker.js
  audio/tracks.json          track catalogue (public / local-only)
  assets/poster.jpg          fallback picture without WebGL 2
public/vendor/               committed self-hosted runtime + manifest.json (sha256 of every file)
public/music/                committed public tracks
music-local/                 git-ignored: local-only tracks (see CREDITS.md)
scripts/                     build.mjs · dev.mjs · serve.mjs · check.mjs (Node standard library only)
tests/                       unit/ (Node) · browser/ (Python + Playwright) · visual/ (render comparison)
tools/                       assets/ (font, mask and audio pipelines) · vendor/ (refresh public/vendor)
```

### Why the scene and the interface are "ordered fragments"

The Stage 4.4 scene was a single 830-line module and the interface was a single 430-line script. Both rely
heavily on shared top-level bindings: shader uniforms, particle buffers, and preference and state variables. Turning
them into true ES modules would mean rewriting every cross-reference, and the rendering is already final. The
migration therefore splits each file at its existing section boundaries into numbered fragments, one area per file.
The build concatenates them back in order, so each still runs as one script scope.

- The concatenated code is the Stage 4.4 code, byte for byte, apart from the documented V2.0 engineering fixes (see CHANGELOG).
- The first line of each fragment (`//@ …`) describes it and is removed by the build.
- A fragment may use anything declared in an earlier fragment of the same set. The order is defined in `scripts/build.mjs` (`SCENE_PARTS`, `UI_PARTS`).
- The gesture code is made of real ES modules. It is unit-tested in Node and bundled into the page by a small built-in bundler, so no extra requests are made.

### Where things live

| Topic | Files |
|---|---|
| Renderer, bloom, quality inputs | `scene/00-renderer.js` |
| Palettes (4 presets + custom) | `scene/01-palettes.js`, `ui/05-palette.js` |
| Tree body / galaxy / garland / ornament layouts | `scene/02-tree.js`, `scene/03-layouts.js` |
| Shared GLSL, uniforms, transitions (capture → retarget) | `scene/04-shader-lib.js` |
| Body, ornaments (A · 光粒凝珠), lights | `scene/05-body.js`, `06-ornaments.js`, `07-lights.js` |
| Sky, snowfall | `scene/08-environment.js` |
| S3 star and per-state orientation | `scene/09-star.js` |
| Greetings (wreath, winter night, crest) | `scene/10-greetings.js`, `scene/text-masks.html` |
| Modes, transitions, rotation, camera, loop, `XmasScene` | `scene/11-state-loop.js` |
| Preferences (localStorage `xmas-tree.v2.prefs`, schema v3) | `ui/01-prefs.js` |
| Camera lifecycle and gesture feedback | `ui/03-camera.js` |
| Music | `ui/04-music.js`, `audio/tracks.json` |
| Quality tiers (manual and automatic) | `ui/06-quality.js` |
| Loading veil, WebGL fallback, UI loop | `ui/08-boot.js` |
| Gesture thresholds and timing | `gesture/params.js` |

## Build

`scripts/build.mjs` fills the slots in `src/index.html`:

- styles and markup
- the concatenated scene and interface code
- the generated track catalogue (`/*@tracks*/`)
- the bundled gesture modules
- the poster as a data URI
- the import map (minified three.js by default)

It also copies `gesture-worker.js`, the three.js flavour the page references, the MediaPipe runtime and model, and
the tracks of this build into `dist/`. The page needs no runtime path configuration, because every path is
relative.

## Loading and privacy

- The camera is off by default and its state is never stored.
- Turning the camera on loads the MediaPipe runtime (about 0.5 MB of JS and one 15 MB WASM file) and the 7.8 MB model, all from this site.
- Video frames go to an on-device Worker. Nothing leaves the browser.
- Turning the camera off stops the camera tracks and closes the recognizer.
- Music is fetched only after the scene is ready, one track at a time, and only the current track.
- Stored data is limited to visual and music preferences in `localStorage`. There are no cookies, no analytics and no third-party requests.

## Developer mode

Add `?dev=1` to the page URL to enable the following:

- **Developer panel**: toggle it with the `` ` `` key. It provides a simulated camera and recognizer and forced states.
- **Gesture diagnostics HUD**: toggle it with `D`. Gesture parameter overrides are saved in `localStorage` (dev mode only).
- **`window.__cap` stepping hook**: lets tests advance the scene deterministically.
- **Prototype calibration query parameters**: values such as `bs`, `ts` and `m_tree` are read only in dev mode. Normal visits ignore every query parameter.
