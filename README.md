# Antigravity Zero-G Splash v3.0（手绘作画冲击版 · 无弹窗全屏 · 5 形态盲盒生态）

> **Google Antigravity 零重力开启动画插件** —— 双击原版 **Antigravity** 桌面/开始菜单图标直接触发 **12fps 手绘线稿煮沸 → 倾斜漫画特写分格 → 8 帧作画冲击（「破」字 + 碎裂多边形）→ 真全屏无弹窗无缝进入工作台**！  
> 内置 **Antigravity MCP 插件**（对话直接切预设/盲盒）+ 独立 **`Zero-G Studio`** 可视化换图工作台。**100% 零入侵 · 开源 MIT 协议**

---

## 为什么双击原版 `Antigravity` 图标就能播动画？

1. 运行 **`install.bat`** 后，它会自动**备份原快捷方式**，并把你桌面和开始菜单里的真实 **`Antigravity`** 图标绑定为「零重力启动入口」——你以后只需要像平时一样直接双击原版 **`Antigravity`** 图标，后台并行拉起真 `Antigravity.exe`，前台秒播 6.5 秒觉醒动画并无缝切入工作台！
2. 同时自动把 **`antigravity-plugin/`（含 MCP Server + Skill）** 装进 `~/.gemini/config/plugins/antigravity-splash/`：进到 Antigravity 里面后，直接打字就能让 AI 帮你换开启动画皮肤、切盲盒模式或打开 Studio！
3. 双击 **`uninstall.bat`** 一键还原原版快捷方式与插件，零残留。

---

## 快速上手（1 步安装）

1. 解压后双击 **`install.bat`**（自动部署到 `%LOCALAPPDATA%\AntigravityZeroGSplash`，绑定原版 `Antigravity` 图标 + 安装 MCP 插件 + 生成桌面 `Zero-G Studio` 图标）。
2. 直接双击桌面原来的 **`Antigravity`** 图标即可看到效果（按 `ESC` / `空格` / `点击` 可秒跳）。
3. 想换图、调颜色或开随机盲盒：双击桌面 **`Zero-G Studio`**，或直接在 Antigravity 对话里说：
   - *“把我的反重力开启动画改成随机盲盒模式”*
   - *“帮我把开启动画换成长刀武士 / 机甲核心，星盘改成六角量子阵”*
   - *“打开 Zero-G Studio 预览一下开启动画”*

---

## v3.0 重点修复与视觉升级

- **零弹窗 + 真全屏无边框**：Chrome Guest/Kiosk 优先（Windows Edge fallback 自动禁用微软账号同步弹窗），强制 `Topmost` 覆盖 Windows 任务栏，`16:10 / 16:9 / 21:9` 屏幕自动安全缩放绝不裁切文字。
- **全套图源降噪重烘焙**：采用 Non-Local Means 降噪 + Lanczos4 1080p 锐化 + 双边赛璐璐磨皮，彻底清除暗部噪点与压缩块，同时生成 5 套 `sketch_ink` 手绘线稿与 `impact_invert` / `impact_crimson` 高反差冲击帧。
- **12fps 手绘作画冲击流**：不再是静态大图 + 细线圆环，而是 `0.85s` 线稿笔刷刀光 → `1.32s` 眼眸/双手续力漫画倾斜分格 → `1.83s` 8 帧高燃反色「破」字冲击爆发 + 闪电裂解 → `6.5s` `22°` 对角切屏丝滑进入 Antigravity。

## 内置 5 大盲盒角色包 + 玩法矩阵

- **5 套 1080p 降噪重烘焙角色**：`01-eclipse-sovereign`（星骸日蚀 · 异瞳使徒，含闭眼→睁眼双态）、`02-astral-architect`（苍穹量子 · 赛博黑客）、`03-crimson-ronin`（赤蚀断界 · 双刀武士）、`04-celestial-oracle`（星穹神谕 · 弦月圣女）、`05-mecha-seraph`（零界机神 · 圣环核心）。
- **5 套主题 + 自定义 RGB**：`eclipse-gold` / `astral-cyan` / `crimson-zero` / `sakura-void` / `emerald-matrix`
- **4 种 3D 星盘几何**：`armillary` / `orbit-blades` / `cyber-hex` / `minimal`（支持鼠标 2.5D 视差）
- **4 种觉醒特效**：`sakuga-slash` / `constellation-burst` / `glitch-overdrive` / `eclipse-corona`
- **自定义图/音**：见 [`MJ_PROMPTS.md`](MJ_PROMPTS.md) 或 Studio 内「MJ 提示词」标签页，拖拽任意图片进 Studio 即可自动生成线稿扫描与冲击帧。

---

## License

MIT License — by **Villainy**
