**中文** / [ENG](README.md)

# Gesture 3D Christmas Tree · 手势粒子圣诞树

[在线体验](https://christmas-tree.nine19een.com/) · [v2.1.0 更新记录](CHANGELOG.md)

握拳，灯光聚成一棵圣诞树。张开手掌，树上的光点舒展成螺旋银河。跟随那颗星，依次点亮三种圣诞祝福。轻轻转动树身，还能看到金色光波掠过彩珠的瞬间。

<p align="center">
  <a href="docs/images/emerald.jpg"><img src="docs/images/emerald.jpg" width="49%" alt="翡翠金 · 星顶与金色灯串下的红珠"></a>
  <a href="docs/images/midnight.jpg"><img src="docs/images/midnight.jpg" width="49%" alt="午夜铜 · 深蓝枝叶间的暖铜色灯光"></a>
</p>

*左为翡翠金，右为午夜铜。点击任一画面可查看原图。*

## 同一群光点，五种形态

点击屏幕边缘的光点，按快捷键，或开启摄像头并短暂保持手势。形态切换后就可以放下手。转场途中随时可以改选，粒子会从当下的位置飞向新形态。

| 形态 | 手势 | 按键 |
| --- | --- | :---: |
| 圣诞树 | 握拳 | `T` |
| 螺旋银河 | 张开手掌 | `G` |
| 花环祝福 | 伸出一根手指 | `1` |
| 冬夜祝福 | 伸出两根手指 | `2` |
| 雪花纹章 | 伸出三根手指 | `3` |

<p align="center">
  <a href="docs/images/galaxy.jpg"><img src="docs/images/galaxy.jpg" width="49%" alt="螺旋银河 · 明亮星核和弧形旋臂"></a>
  <a href="docs/images/wreath.jpg"><img src="docs/images/wreath.jpg" width="49%" alt="花环祝福 · 蝴蝶结下的两行花体字"></a>
</p>
<p align="center">
  <a href="docs/images/winter.jpg"><img src="docs/images/winter.jpg" width="49%" alt="冬夜祝福 · 飘雪中的发光字"></a>
  <a href="docs/images/snowflake.jpg"><img src="docs/images/snowflake.jpg" width="49%" alt="雪花纹章 · 字环中的六角冰晶"></a>
</p>

## 换个角度看

- **旋转与复位**　用鼠标或单指拖动，也可以在镜头前移动手掌。双击、轻点两下或按 `R` 回到正面。
- **配色**　默认翡翠金，另有霜银、香槟玫瑰和午夜铜。自定义配色可以分别调整主体、光和点缀。在手机上选色时，画面会保持可见。
- **节奏与画质**　在设置中调整自转、飘雪、曲目和音量。部分浏览器需要先点一下页面才能播放音乐。自动画质与三档手动画质可随时切换。
- **更多快捷键**　`C` 开关手势，`V` 切换摄像头预览，`M` 音乐，`S` 飘雪，`I` 沉浸模式，`F` 全屏（需浏览器支持），`H` 操作指南。

## 浏览器与隐私

建议使用支持 WebGL 2 的现代浏览器。较小的视口会在首次加载时采用轻量粒子布局。WebGL 2 不可用时显示静态画面。

每次进入页面，摄像头默认关闭。在 HTTPS 或 localhost 下主动开启并授权后，页面会从本站加载手势模型和 WebAssembly 运行库。视频画面和手部关键点只在浏览器内处理，关闭手势即释放摄像头。拒绝授权也能用鼠标、触屏和键盘操作。

应用仅用 `localStorage` 保存画面与音乐偏好。运行资源由本站提供，页面没有接入统计服务。

## 本地运行

使用 Node.js 18.17 或更新版本。运行所需的资源已随仓库提供，无需另装 npm 依赖。

```sh
git clone https://github.com/nine19een/christmas-tree.git
cd christmas-tree
npm run dev
```

打开[本地开发页面](http://127.0.0.1:5173/)。若要体验正式构建，可以停止开发服务，再运行以下命令。

```sh
npm test
npm run build
npm run preview
```

打开[正式构建预览](http://127.0.0.1:4173/)。部署时只将 `dist/` 内的文件发布到 HTTPS 站点。浏览器测试见[开发指南](docs/DEVELOPMENT.md)，另有[本地艺术对照工具](docs/STAGE-5.1.md)和[发布清单](docs/RELEASE.md)。

## 技术与沿革

场景使用 Three.js、自定义 GLSL 着色器和辉光效果。每颗光粒凝珠采样附近的灯串，转动视角时，珠面高光会随灯串光波一起移动。MediaPipe Hand Landmarker 优先在 Web Worker 中运行，必要时回退到主线程。界面使用原生 HTML、CSS 和 JavaScript。详见[架构说明](docs/ARCHITECTURE.md)。

初版采用 React Three Fiber。V2 围绕共享粒子系统重写了场景，[v2.1.0](CHANGELOG.md) 进一步打磨了挂饰、祝福形态和手机布局。

## 许可证与署名

代码与项目原创资源采用 [MIT 许可证](LICENSE)。第三方组件、模型、字体和音乐的许可边界详见[署名与版权说明](CREDITS.md)。两首 Kevin MacLeod 的录音按 CC BY 4.0 署名。《Last Christmas》的钢琴演奏录音来自 nine19een，George Michael 创作的原曲版权归相应权利人所有，不在 MIT 授权范围内。
