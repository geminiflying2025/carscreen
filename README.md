# smart · 车机沉浸氛围屏 (smart.chenchen.city)

面向车机中控屏、平板与桌面的纯前端沉浸式视觉合集。所有场景均基于 Three.js WebGL / GLSL 着色器 / High-DPI Canvas 实时渲染，并内置 Web Audio API 程序合成环境音效，**零外部 CDN / MP3 依赖**，地库弱网也能快速打开。

## 场景列表

| 场景 | 访问地址 | 类别 | 特色 |
| --- | --- | --- | --- |
| 苍穹星海 · 3D 沉浸星空（主打） | `/starry/` | 深空自然 | 银河星云、5 组星座连线、流星雨互动、穹顶/穿梭/环绕三视角 |
| 星河粒子圣诞树 | `/christmas/` | 节日庆典 | 3D 发光粒子树、星云散开变形、3D 烟花秀、八音盒双曲 |
| 极光穹顶 · 冰湖倒影 | `/aurora/` | 深空自然 | GLSL 实时极光幕布、冰湖水波倒影、冬日飘雪、北欧氛围音 |
| 深海荧光水母 | `/jellyfish/` | 创意光影 | 3D 生物发光水母、菲涅尔边缘光、触屏发光涟漪、深海音效 |
| 盛世烟花 · 跨年倒计时 | `/fireworks/` | 节日庆典 | 5 种烟花弹型、水面映辉、跨年倒计时、10 秒演示、触屏燃放 |
| 月夜落樱 · 氛围光时钟 | `/sakura/` | 实用美学 | 3D 落樱流萤、明月剪影、车主迎宾语、纪念天数、纯净赏景 |

## 常用交互与快捷键

- **`F`**：切换全屏（若车机或 iOS 浏览器不支持，会有轻提示）
- **`H`**：收起 / 展开底部控制栏（控制栏空闲 5 秒也会自动淡出）
- **触屏 / 鼠标**：各场景支持拖拽视角、点击放流星 / 放烟花 / 激发水母发光涟漪
- **URL 参数定制**：
  - `/christmas/?title=Merry%20Christmas`
  - `/fireworks/?title=2027%20新年快乐`

## 本地开发

```bash
npm install
npm run dev      # 开发预览
npm run build    # 构建 dist/
npm run preview  # 本地预览生产构建
```

## 部署

构建产物 `dist/` 部署至 `flareserver:/opt/carscreen/dist`，通过 Nginx + Let's Encrypt HTTPS 托管于 `https://smart.chenchen.city/`。
