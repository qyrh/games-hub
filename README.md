# 棋牌游戏中心 · games-hub

在线地址：<https://qyrh.github.io/games-hub/>

纯前端、离线可玩的棋牌与小游戏合集：每个游戏就是一个 HTML 文件（+ `assets/` 共享库），
双击即可在浏览器打开，不需要构建、不需要服务器、不依赖任何 CDN。
棋牌类的 AI 全部在浏览器本地实时运算（α-β 搜索 / 置换表 / 蒙特卡洛 / 约束推理）。

## 游戏清单（23 款）

| 文件 | 名称 |
| --- | --- |
| `2048.html` | 2048 · 合并数字 |
| `bigtwo.html` | 锄大地 · Big Two AI |
| `blackjack.html` | 二十一点 · 基本策略 AI |
| `checkers.html` | 跳棋 · AI对弈 + 争先残局 |
| `chess.html` | 国际象棋 · 强AI对弈 + 将杀残局 |
| `connect4.html` | 重力四子棋 |
| `doudizhu.html` | 斗地主残局 · 开局唯一正解 |
| `flappy.html` | 跳柱子 · 竹林飞跃 |
| `go.html` | 围棋 · AI对弈 + 死活残局 |
| `gomoku.html` | 五子棋 · 强AI对弈 + 残局挑战 |
| `hex.html` | 六贯棋 · Hex 对战 |
| `holdem.html` | 德州扑克 · 蒙特卡洛 AI |
| `jungle.html` | 斗兽棋 · 强AI对弈 + 残局挑战 |
| `ludo.html` | 飞行棋 · AI对弈 + 竞速残局 |
| `mahjong.html` | 麻将馆 · 多规则 AI |
| `mario.html` | 冒险小子 · 平台跳跃 |
| `minesweeper.html` | 扫雷对战 · 逻辑博弈 |
| `paodekuai.html` | 跑得快 · 算牌 AI + 残局挑战 |
| `reversi.html` | 黑白棋 · 终局精算 AI |
| `sheep.html` | 羊了个羊 · 三消叠层 |
| `suika.html` | 合成星球 · 宇宙进化 |
| `wukong.html` | 黑神话·悟空 — Web 同人竖切片 |
| `xiangqi.html` | 中国象棋 · 强AI对弈 + 残局挑战 |

## 目录结构

```
index.html          中心页（游戏列表）
assets/common.js    共享库：DOM / 浮层 / 音效 / 存储 / 随机数 / 通用 α-β 搜索引擎 / 页面壳
assets/style.css    共享样式（深绿毡面主题，移动端优先）
<game>.html         各游戏，单文件自包含
```

## 加一个游戏

1. 新建 `<id>.html`，引入 `assets/style.css` 与 `assets/common.js`，用 `C.shell({ title, barActions })` 生成页面壳。
2. 在 `index.html` 的列表里加一张卡片。
3. 提交推送即可（GitHub Pages 自动部署）。

写页面时注意两个容易踩的坑：

- `C.h(tag, attrs)` **不支持 `html:` 属性**（会被当成普通 attribute 写到标签上，子元素不会生成）。
  需要插入 HTML 时请先 `C.h` 创建元素，再赋 `innerHTML`，或者用 `text:` / 子节点参数。
- 画布类游戏必须自己实现 `layout()`（按窗口尺寸重设 canvas 宽高 + `setTransform(dpr…)` + `draw()`），
  并监听 `resize`；页面末尾是 `layout(); newGame();`。漏写 `layout()` 会让整页脚本在启动时抛错、按钮全无。

## 本地运行

直接双击 `index.html`，或起一个静态服务：

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

## 说明

- 象棋 / 国象的开局库由 chessdb.cn 云端提供（可选，联网时启用），其余计算全部在本地完成。
- 音效为 WebAudio 实时合成，无外部音频资源。
- 进度（难度、残局关卡等）存浏览器 `localStorage`。
