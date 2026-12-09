[中文](README.zh-CN.md) / **ENG**

# Gesture 3D Christmas Tree · V2.0

A Christmas tree of ninety thousand points of light that answers your hands, in the browser. Make a fist and the
lights gather into a tree. Open your hand and they spread into a spiral galaxy. Hold up one, two or three fingers
for three different greetings. Every point stays itself the whole time; it only changes place.

> **Status:** `v2.0.0-rc.1`, live at [christmas-tree.nine19een.com](https://christmas-tree.nine19een.com/). V1 is in
> the history (last V1 commit `dd0408c`). Open items before the final 2.0.0: [docs/RELEASE.md](docs/RELEASE.md).

## Features

- **Five forms, one particle system.** The tree, a spiral galaxy, the wreath greeting "Merry / Christmas", a winter-night greeting and a snowflake crest. Every transition starts from wherever each particle is, so a change can be interrupted at any moment, from any angle.
- **Hand gestures, on your device.** MediaPipe Hand Landmarker runs in a Web Worker, with an automatic main-thread fallback.
  - Gestures are confirmed with a short hold, so a passing hand does not trigger them.
  - Moving your hand turns the scene, with inertia and suppression of the hand's swing back.
  - Inference slows down automatically on slower devices.
- **Mouse, touch and keyboard too.** Drag to turn the scene, or click the forms on the left. The keys:

  | Key | Action |
  |---|---|
  | `T` `G` `1` `2` `3` | Forms |
  | `C` | Gestures on/off |
  | `V` | Camera preview |
  | `M` | Music |
  | `S` | Snow |
  | `R` | Recenter |
  | `I` | Immersive mode |
  | `F` | Fullscreen |
  | `H` | Guide |

- **Settings.**
  - Four palettes (翡翠金 emerald gold, 霜银 frost silver, 香槟玫瑰 champagne rose, 午夜铜 midnight copper), plus a custom three-colour palette.
  - Quality: automatic, smooth, balanced or fine. Changes apply live, without a reload.
  - Idle spin and snowfall speed.
  - Background music with volume control. Two public tracks ship with the site; see [CREDITS.md](CREDITS.md).
- **Responsive.** Desktop, portrait phone and landscape phone layouts, with a static poster when WebGL 2 is not available.

## Privacy

- The camera is **off** until you turn gestures on, and its state is never remembered.
- Video frames are processed on your device, in a Web Worker. No image or landmark leaves the browser.
- Every file comes from this site: three.js, the MediaPipe runtime and model, fonts and music. There are no CDNs, no Google services, no analytics and no cookies.
- The gesture runtime and model (about 23 MB, roughly 10 MB compressed in transfer) are downloaded only when you first turn gestures on.
- `localStorage` keeps only your visual and music preferences.

## Run it locally

You need Node.js 18.17 or newer. There are no npm dependencies to install.

```bash
git clone https://github.com/nine19een/christmas-tree.git
cd christmas-tree
npm run dev          # http://127.0.0.1:5173/   (add ?dev=1 for developer tools)
```

```bash
npm run build        # static site in dist/
npm run preview      # serve dist/ at http://127.0.0.1:4173/
npm test             # unit tests + repository checks
```

The camera works on `localhost`. Other devices need HTTPS, for example a Vercel Preview Deployment. Browser test
suites, deployment and asset tools are described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Tech stack

- **Rendering:** three.js 0.182.0 (WebGL 2): custom GLSL point sprites, float-texture capture for transitions, UnrealBloom.
- **Hand tracking:** MediaPipe Tasks Vision 1.3.0 (WASM), Hand Landmarker float16 model, with geometric finger classification and a confirmation state machine on top.
- **Interface:** plain HTML, CSS and JavaScript, with no framework.
- **Tooling:** Node.js scripts using only the standard library for the build, dev server and checks; Python and Playwright for the browser tests.

The runtime files are committed in `public/vendor/` and pinned by SHA-256 in `public/vendor/manifest.json`, so
builds need no network access. The project layout and module map are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Licence

This repository does not include a project licence, and the owner has not yet chosen one. Until a licence is
added, the code and the project's own assets are not licensed for reuse; public availability is not permission.
Third-party components keep their own licences, listed in [CREDITS.md](CREDITS.md).

## History

V1 (Christmas 2025) was a React and React Three Fiber scene with photos and MediaPipe Hands. V2.0 is a ground-up
rebuild focused on art quality, with gestures that work reliably. It ran from visual prototypes, through interface,
gesture and art stages, to this engineering release. See [CHANGELOG.md](CHANGELOG.md).
