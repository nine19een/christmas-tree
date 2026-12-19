# Architecture

v2.1.0 is a static web page with a WebGL 2 scene, a DOM interface and optional on-device hand tracking. The Node build only uses the standard library.

## Runtime

```
index.html ─┬─ <style>      base.css · fonts.css (embedded interface font subsets) · ui.css
            ├─ markup        ui/markup.html, text masks for the particle lettering
            ├─ <script type=module>  scene        → window.XmasScene      (three.js, from vendor/ via import map)
            ├─ <script>      interface (UI)       → window.XmasUI, window.XmasGesture
            ├─ <script>      ui/dev.js            local development build only, opt in with ?dev=1
            └─ <script type=module>  gesture      → registers the recognizer with XmasGesture
gesture-worker.js  module Worker: MediaPipe Hand Landmarker inference (the same file is the main-thread fallback)
vendor/            three.js 0.182.0 · MediaPipe Tasks Vision 1.3.0 (JS + WASM) · hand_landmarker.task
music/             background music, fetched one track at a time
icons/ · share/    browser icons and social preview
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
public/icons/ · public/share/  icons and social preview
music-local/                 git-ignored: local-only tracks (see CREDITS.md)
scripts/                     build.mjs · dev.mjs · serve.mjs · check.mjs · compare.mjs (Node standard library only)
tests/                       unit/ (Node) · browser/ (Python + Playwright) · visual/ (render comparison)
tools/                       art/ (comparison) · assets/ (font, mask and audio pipelines) · vendor/ (refresh public/vendor)
```

### Why the scene and the interface are "ordered fragments"

Scene fragments share shader uniforms and particle buffers. Interface fragments share preferences and UI state. The build joins each set into one script scope.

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
| Body, ornaments (A+B · 光粒凝珠), lights | `scene/05-body.js`, `06-ornaments.js`, `07-lights.js` |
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

## Rendering

On first load a viewport below 600,000 CSS pixels in area selects 42,000 body particles and 30 baubles. Larger views use 90,000 and 44. Rotating a phone changes framing and insets while keeping the original particle buffers. Quality changes affect rendering resolution independently.

The two layouts have separate attachment tables. A places ornaments in gaps and shades the tree locally. B samples a bulb and its neighbours along one strand and projects their moving light onto the sphere. A+B is fixed in production. The star travels between shapes while the transition shader captures the current particle positions before each retarget. See the [comparison guide](STAGE-5.1.md).

## Build

`scripts/build.mjs` fills the slots in `src/index.html`:

- styles and markup
- the concatenated scene and interface code
- the generated track catalogue (`/*@tracks*/`)
- the bundled gesture modules
- the poster as a data URI
- the import map (minified three.js by default)

It also copies `gesture-worker.js`, the three.js flavour the page references, the MediaPipe runtime and model, and
the tracks, icons and share image into `dist/`. Asset requests use relative paths. Open Graph and Twitter metadata point to the production homepage in `package.json`.

## Loading and privacy

- The camera is off by default and its state is never stored.
- Turning the camera on loads the MediaPipe runtime (about 0.5 MB of JS and one 15 MB WASM file) and the 7.8 MB model, all from this site.
- Frames are processed in a Worker or, if needed, on the main thread. Video and landmarks stay in the browser.
- Turning the camera off stops the camera tracks and closes the recognizer.
- Music is fetched only after the scene is ready, one track at a time, and only the current track.
- Stored data is limited to visual and music preferences in `localStorage`. There are no cookies, no analytics and no third-party requests.

## Developer mode

Only the dev server, local comparison tool and dedicated test builds request `development: true`. The default build removes `/*@dev*/` blocks, the panel and gesture HUD. The normal test site and production preview use separate, uninstrumented HTML. With `npm run dev`, add `?dev=1` to enable the following.

- **Developer panel**: toggle it with the `` ` `` key. It provides a simulated camera and recognizer and forced states.
- **Gesture diagnostics HUD**: toggle it with `D`. Gesture parameter overrides are saved in `localStorage` (dev mode only).
- **`window.__cap` stepping hook**: lets tests advance the scene deterministically.
- **Prototype calibration query parameters**: values such as `bs`, `ts` and `m_tree` are read only in dev mode. Normal visits ignore every query parameter.
