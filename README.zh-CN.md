**中文** / [ENG](README.md)

# Gesture 3D Christmas Tree · V2.0

一棵由九万颗光点组成、会回应手势的圣诞树，在浏览器里运行。握拳，光点聚成一棵树；张开手，散作一条螺旋银河；伸出一、二、三根手指，送出三种祝福。每一颗光点始终是它自己，只是换了位置。

> **当前状态：** `v2.0.0`，已上线 [christmas-tree.nine19een.com](https://christmas-tree.nine19een.com/)，已在电脑、安卓和 iPhone 上实测。V1 保留在 Git 历史中（最后一个 V1 提交为 `dd0408c`）。

## 功能

- **五种形态，同一套粒子：**
  - 圣诞树、螺旋银河、花环祝福 “Merry / Christmas”、冬夜祝福、雪花纹章。
  - 每次转场都从粒子当前所在的位置出发，任何时刻、任何视角都可以中途打断。
- **手势识别在本机完成：**
  - MediaPipe Hand Landmarker 在 Web Worker 中运行，Worker 不可用时自动退回主线程。
  - 手势需要短暂停留才会确认，手只是路过不会误触发。
  - 移动手可以旋转画面，带惯性，也会抑制收手时的回摆。
  - 设备较慢时自动降低推理频率。
- **也支持鼠标、触屏和键盘：**
  - 拖动旋转，或点击左侧光点切换形态。
  - 快捷键：`T` `G` `1` `2` `3` 切换形态，`C` 手势，`V` 画面，`M` 音乐，`S` 飘雪，`R` 复位，`I` 沉浸，`F` 全屏，`H` 指南。
- **设置：**
  - 配色：翡翠金、霜银、香槟玫瑰、午夜铜四套预设，另有一套可自定义的三色配色。
  - 画质：自动、流畅、均衡、精致，切换时即时生效，不刷新页面。
  - 自转速度和飘雪速度。
  - 背景音乐：可调音量，共三首曲目，见 [CREDITS.md](CREDITS.md)。
- **响应式布局：** 适配桌面、手机竖屏和手机横屏；不支持 WebGL 2 时显示静态海报。

## 隐私

- 开启手势之前摄像头**不会打开**，开启状态也不会被记住。
- 画面只在本机的 Web Worker 中处理，图像和手部关键点都不会离开浏览器。
- three.js、MediaPipe 运行库和模型、字体、音乐全部来自本站。不使用第三方 CDN，不访问 Google 服务，没有统计分析，不使用 Cookie。
- 手势运行库和模型（约 23 MB，压缩传输约 10 MB）只在第一次开启手势时下载。
- `localStorage` 只保存画面和音乐偏好。

## 本地运行

需要 Node.js 18.17 或更高版本。项目没有 npm 依赖，不需要 `npm install`。

```bash
git clone https://github.com/nine19een/christmas-tree.git
cd christmas-tree
npm run dev          # 打开 http://127.0.0.1:5173/ （加 ?dev=1 打开开发工具）
```

```bash
npm run build        # 生成静态站点到 dist/
npm run preview      # 在 http://127.0.0.1:4173/ 预览 dist/
npm test             # 单元测试 + 仓库检查
```

在 `localhost` 上可以直接使用摄像头；用其他设备访问需要 HTTPS，例如 Vercel 的 Preview Deployment。浏览器测试、部署和素材工具见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 技术栈

- **渲染：** three.js 0.182.0（WebGL 2），自定义 GLSL 点精灵，用浮点纹理捕捉粒子状态来实现转场，UnrealBloom 泛光。
- **手部追踪：** MediaPipe Tasks Vision 1.3.0（WASM）加 Hand Landmarker float16 模型，在此基础上做几何手指分类和确认状态机。
- **界面：** 原生 HTML、CSS、JavaScript，不使用框架。
- **工具：**
  - 构建、开发服务器和检查脚本只用 Node.js 标准库。
  - 浏览器测试使用 Python + Playwright。

运行所需的文件已提交在 `public/vendor/` 中，每个文件的 SHA-256 记录在 `public/vendor/manifest.json`，因此构建过程不需要联网。目录结构和模块说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 许可

代码和项目自有素材以 [MIT 许可证](LICENSE) 发布。第三方组件（three.js、MediaPipe 及其模型、字体、Kevin MacLeod 的录音）各自适用其许可证，见 [CREDITS.md](CREDITS.md)。《Last Christmas》这首曲目不在 MIT 许可范围内，曲子的版权归原权利人。

## 历史

V1 完成于 2025 年圣诞，是一个用 React 和 React Three Fiber 制作、带照片功能、使用 MediaPipe Hands 的场景。V2.0 是一次彻底重建，以美术质量和可靠的手势为目标，先后经过视觉原型、界面、手势、美术各阶段，最后完成这次工程化收尾。详见 [CHANGELOG.md](CHANGELOG.md)。
