# V2.0 release checklist

State at `v2.0.0` (2026-12-13): **released.**

- The engineering work is done and the art and product design are frozen.
- V2 is live on `main` and at christmas-tree.nine19een.com (since 2026-12-10).
- Only defect, compatibility, security and necessary performance fixes are allowed from here on.

## Decisions for the owner

1. **"Last Christmas": decided (2026-12-10).** The recording is the author's own piano performance and ships in
   every build as the third track. The composition itself remains protected (see `CREDITS.md`).
2. **The V1 copy in Git history** (`867c0fe`, `src/assets/bgm.mp3`) is the same recording by the author, so nothing needs removing.
3. **Project licence: decided (2026-12-13).** MIT for the code and the project's own assets (`LICENSE`).

## Verification that needs real devices

**Done by hand (2026-12-13):** desktop, Android and iPhone all work, including gestures. iPhone gestures needed
the frame-clock fix in 2.0.0 (see CHANGELOG). The detailed checklist below stays as the reference for future fixes.

The automated suites use Chromium with software rendering and a fake camera. They prove the code paths but say
nothing about real hands, real GPUs or Safari.

- [ ] **iPhone Safari** (iOS 16 or newer, and the oldest iOS you want to support):
  - The page loads.
  - WebGL 2 works, and the poster fallback appears when it does not.
  - Module Worker and WASM inference work. Check the main-thread fallback if the Worker fails.
  - The camera permission prompt and the front camera work.
  - The gesture confirmation feel.
  - Music after the first tap; the silent switch and the lock screen.
  - Immersive mode, fullscreen (where supported), portrait and landscape layouts, safe areas.
  - Auto quality and frame rate on an older iPhone, and thermals after about 5 minutes.
- [ ] **Android Chrome:** the same checks, plus a low-end device for auto quality and the inference rate.
- [ ] **Windows / macOS desktop on a real GPU:**
  - Frame rate in every form and palette at "fine".
  - Run gestures and music together for 10 minutes; watch memory, and check that turning the camera off releases it (the camera LED goes off).
- [ ] **Real hands:** the five gestures, rotation and flick, both hands, glasses, dim rooms and backlight. This was tested in Stage 3.2; re-check the final build once.
- [ ] **Timing.** If `real-gesture-integration-small` misses on a slow machine, re-run it on a real GPU. Do not widen its thresholds.

## Deployment

- [ ] **Preview Deployment of `feat/v2-rebuild`.** Vercel creates one per pushed branch if the Git integration is enabled.
  - Confirm that the project picks up `vercel.json`: build `npm run build`, output `dist`, no framework preset.
  - Confirm that the response headers are present, and that `.wasm` files are served as `application/wasm`.
  - Check that Deployment Protection matches who should see previews.
- [ ] Use the preview's HTTPS address for the phone tests above.
- [ ] **Optional hardening:** add a Content-Security-Policy. It needs `'unsafe-inline'` for the inlined page and `'wasm-unsafe-eval'` for MediaPipe, so test it on iOS Safari before enabling it.
- [ ] **Before switching production:**
  - Tag V1 (for example `v1.0.0` at `dd0408c`) for an easy rollback.
  - Open a pull request `feat/v2-rebuild` → `main`.
  - After merging, check the production build log and the live site, and keep the previous deployment ready for instant rollback in Vercel.

## Release materials (planned for just before Christmas)

The following are deliberately not part of this candidate:

- README cover image
- demo GIF and video
- screenshots
- social and community posts

## Done in Stage 5 (for reference)

- **Formal project structure.** It builds reproducibly with no network access and no npm dependencies.
- **Visual identity with Stage 4.4.** 44 of 44 shots are pixel-identical, and a negative control proves that the comparison detects a 1/255 colour change.
- **Browser and real-dependency suites.** They pass; the results are in the Stage 5 archive.
- **Music isolation.**
  - `npm run check` enforces both.
- **Third-party hosts.** None are used at runtime, and the runtime files are pinned by SHA-256.
