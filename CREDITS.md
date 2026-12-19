# Credits and third-party licences

Runtime resources are served from the same origin as the page. No third-party CDN, font service or Google storage is
contacted while the page runs. The project's own licence status is described in the [README](README.md#licence).

## Runtime libraries and model (`public/vendor/`)

| Component | Version | Licence | Source |
|---|---|---|---|
| [three.js](https://threejs.org/) (`build/three.module*.js`, `three.core*.js`, post-processing passes and shaders from `examples/jsm/`) | 0.182.0 | MIT (`public/vendor/three/0.182.0/LICENSE`) | npm `three@0.182.0` |
| [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) (`vision_bundle.mjs`, WASM runtime) | 1.3.0 | Apache-2.0 (`public/vendor/mediapipe/tasks-vision/1.3.0/LICENSE`) | npm `@mediapipe/tasks-vision@1.3.0` |
| MediaPipe Hand Landmarker model (`hand_landmarker.task`, float16, version 1) | 1 | Apache-2.0 (MediaPipe model card) | `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/` |

The files are unmodified copies. The tarball integrity values and every file's SHA-256 are recorded in
`public/vendor/manifest.json`, and `npm run check` verifies them.

## Music (`public/music/`)

| Track | File | Recording | Licence |
|---|---|---|---|
| We Wish You a Merry Christmas | `we-wish-you.mp3` | Kevin MacLeod (incompetech.com), ISRC USUAN1100369, 2007 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Silent Night | `silent-night.mp3` | Kevin MacLeod (incompetech.com), ISRC USUAN1100075, 2006 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Attribution:

- "We Wish you a Merry Christmas", Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/
- "Silent Night", Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/

**Changes made:** the audio was converted to MP3 (LAME VBR q2, 44.1 kHz stereo), cover art and tags were removed,
trailing silence was trimmed to about 1.2 s, and one constant gain per track was applied for equal loudness
(−18 LUFS) with a true-peak limiter. The performance itself (notes, tempo, pitch and arrangement) is unchanged. The
script is `tools/assets/prepare_audio.py`. The SHA-256 sums of the original files are in
`tools/assets/audio-originals.sha256`.

**Where the recordings come from, and how the licence was checked (December 2026):**

- Silent Night (USUAN1100075). Incompetech's track page gives the attribution line above under CC BY 4.0. The source file `Silent_Night_ISRC_USUAN1100075.mp3` is the incompetech MP3 of that track.
- We Wish You a Merry Christmas (USUAN1100369). The source file is the Ogg file from Wikimedia Commons, "We Wish you a Merry Christmas (Kevin MacLeod ) (ISRC USUAN1100369).oga" (2 min 18 s, 3.04 MB). The author's own distribution, filmmusic.io, lists this ISRC under CC BY 4.0.
- Wikimedia Commons labels its copies of Kevin MacLeod's tracks CC BY 3.0 Unported, the licence those copies were uploaded under. The same recordings are offered by the author under CC BY 4.0, and this project uses them under CC BY 4.0.
- The exact licence tag on the Commons page for USUAN1100369 could not be retrieved during the check. This does not change the conclusion, because CC BY 4.0 comes directly from the author.

The page credits both tracks in **About** (title, author and a licence link). This file adds the changes made.

### "Last Christmas" (`original.mp3`)

| Track | File | Recording | Rights |
|---|---|---|---|
| Last Christmas | `original.mp3` | Piano performance by the project author (nine19een); the V1 background music | The recording belongs to the author. The composition "Last Christmas" (George Michael, 1984) is protected by copyright and belongs to its rights holders |

- The file was made from the author's own recording (V1 `src/assets/bgm.mp3`) with `tools/assets/prepare_audio.py`, using the same conversion and loudness steps as above.
- Only the recording is the author's. Publishing a performance of a protected song can need a licence for the composition (mechanical and public-performance rights), depending on where and how it is published. The author decided to publish it on this non-commercial site (2026-12-10).
- The MIT licence does not grant rights to the underlying composition. This release makes no additional grant for redistribution of the recording.
- About credits it as "Last Christmas · 作者版本 · 沿用 V1 版本配乐".

The build still supports local-only tracks: mark a track `"public": false` in `src/audio/tracks.json` and keep its file
in the git-ignored `music-local/`. No track is local-only at the moment.

## Typefaces

The page ships no font files. It embeds subsets (WOFF, base64 in `src/styles/fonts.css`) for the interface text.
The particle lettering is drawn from 1-bit text masks (`src/scene/text-masks.html`) that were rendered from fonts.

| Use | Typeface | Licence | How it ships |
|---|---|---|---|
| Interface, Latin | Cormorant Garamond (The Cormorant Project Authors, github.com/CatharsisFonts/Cormorant), Regular / Medium, upright and italic | SIL Open Font License 1.1 | embedded subset |
| Interface, Chinese | Noto Serif CJK SC (© 2017–2023 Adobe), Regular / Medium, limited to the characters the interface uses | SIL Open Font License 1.1 | embedded subset (CSS name `XT Serif SC`) |
| Wreath greeting "Merry / Christmas" | TeX Gyre Chorus Medium Italic (GUST e-foundry) | GUST Font License (`tools/assets/fonts/GUST-FONT-LICENSE.txt`) | pre-rendered mask only |
| Crest ring text and "2026" | Cardo Bold (David J. Perry) | SIL Open Font License 1.1 (`tools/assets/fonts/OFL-Cardo.txt`) | pre-rendered mask only |
| Winter-night greeting | lettering mask from Stage 4.0, kept unchanged | — | pre-rendered mask only |

The OFL allows embedding subsets in a web page. The subsets keep their own family names inside the font, and the
CSS name `XT Serif SC` is only a local alias. The mask generators are `tools/assets/make_text_masks.py` (TeX Gyre
Chorus and Cardo, files in `tools/assets/fonts/`) and `tools/assets/make_ui_fonts.py` (the interface subsets).

## Images

`src/assets/poster.jpg` is the static fallback picture shown without WebGL 2. It is a render of this project's own
scene. The six [gallery images](docs/images) and the [share image](public/share/tree-v2.1.jpg) are captures of the approved A+B renderer. Only the share image is copied to the site. The site icons in `public/icons/` were drawn for this project (MIT).
