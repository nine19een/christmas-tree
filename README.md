[中文](README.zh-CN.md) / **ENG**

# Gesture 3D Christmas Tree

[Open the tree](https://christmas-tree.nine19een.com/) · [What's new in v2.1.0](CHANGELOG.md)

Make a fist to gather the lights into a tree. Open your hand to send them spiralling into a galaxy. Follow the star through three Christmas greetings, or drag to see the lights catch on the baubles.

<p align="center">
  <a href="docs/images/emerald.jpg"><img src="docs/images/emerald.jpg" width="49%" alt="Emerald Gold · a star above red baubles and a gold garland"></a>
  <a href="docs/images/midnight.jpg"><img src="docs/images/midnight.jpg" width="49%" alt="Midnight Copper · warm lights on a dark blue tree"></a>
</p>

*Emerald Gold and Midnight Copper. Select any image to see the full render.*

## Five shapes, one set of particles

Select a dot along the edge of the screen, use the keyboard, or turn on the camera and hold a gesture briefly. Once the shape changes, you can lower your hand. Choose another shape mid-flight and the particles continue from their current positions.

| Shape | Gesture | Key |
| --- | --- | :---: |
| Christmas Tree | Fist | `T` |
| Spiral Galaxy | Open palm | `G` |
| Wreath | One finger | `1` |
| Winter Night | Two fingers | `2` |
| Snow Crest | Three fingers | `3` |

<p align="center">
  <a href="docs/images/galaxy.jpg"><img src="docs/images/galaxy.jpg" width="49%" alt="Spiral Galaxy · a bright core and curved arms"></a>
  <a href="docs/images/wreath.jpg"><img src="docs/images/wreath.jpg" width="49%" alt="Wreath · a bow and a two-line Christmas greeting"></a>
</p>
<p align="center">
  <a href="docs/images/winter.jpg"><img src="docs/images/winter.jpg" width="49%" alt="Winter Night · glowing letters in falling snow"></a>
  <a href="docs/images/snowflake.jpg"><img src="docs/images/snowflake.jpg" width="49%" alt="Snow Crest · a six-pointed crystal ringed with lettering"></a>
</p>

## Look around

- **Rotate** by dragging with a mouse or one finger, or move your hand in the camera view. Double-click, double-tap or press `R` to return to the front.
- **Choose a palette.** Start with Emerald Gold, try Frost Silver, Champagne Rose or Midnight Copper, or set separate colours for the body, lights and accents. On phones you can see the scene while choosing colours.
- **Set the pace.** Adjust idle rotation, snowfall, music and volume in settings. The browser may wait for a tap or click before playing audio. Switch between automatic quality and three manual levels without reloading.
- **Shortcuts** include `C` for hand tracking, `V` for the camera preview, `M` for music, `S` for snow, `I` for immersive mode, `F` for fullscreen where available, and `H` for the guide.

## Browser and privacy

Use a modern browser with WebGL 2. Smaller viewports start with a lighter particle layout. Without WebGL 2 the page displays a still image.

The camera is optional and starts off on each visit. It needs permission and HTTPS or localhost. Turning it on loads the hand model and WebAssembly runtime from the same site. Video and hand landmarks stay in the browser. Turning it off releases the camera. Mouse, touch and keyboard work without permission.

The app saves appearance and music preferences in `localStorage`. It uses no analytics or third-party asset requests.

## Run locally

Node.js 18.17 or newer is enough for the site. All runtime assets are in the repository.

```sh
git clone https://github.com/nine19een/christmas-tree.git
cd christmas-tree
npm run dev
```

Open [the development server](http://127.0.0.1:5173/). For a production preview, stop it and run

```sh
npm test
npm run build
npm run preview
```

Open [the preview](http://127.0.0.1:4173/). Deploy only the contents of `dist/` over HTTPS. The [development guide](docs/DEVELOPMENT.md) covers browser tests and the [local comparison tool](docs/STAGE-5.1.md). See the [release checklist](docs/RELEASE.md) for deployment.

## How it works

Three.js, custom GLSL and bloom draw the scene. Each bauble samples nearby lights on its garland, so the highlights follow the wave of light as you rotate. MediaPipe Hand Landmarker runs in a Web Worker with a main-thread fallback. The interface uses plain HTML, CSS and JavaScript. See the [architecture](docs/ARCHITECTURE.md).

The first version used React Three Fiber. V2 rebuilt the scene around a shared particle system. [v2.1.0](CHANGELOG.md) refines the ornaments, greetings and phone layouts.

## Licence

The [MIT License](LICENSE) covers the code and original project assets. See [credits and music rights](CREDITS.md) for the libraries, model, fonts and recordings. Kevin MacLeod's two recordings are credited under CC BY 4.0. The piano performance of *Last Christmas* is by nine19een. The underlying composition by George Michael remains with its rights holders and is outside the MIT licence.
