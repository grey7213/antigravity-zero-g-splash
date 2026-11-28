# Midjourney / Niji 8 生图提示词包（Antigravity Zero-G Splash v2.0 专属适配）

> 已更新至最新 **Niji 8（`--niji 8 --raw`）** 与 **Midjourney V8.2（`--v 8.2 --raw`）** 语法（新版统一用 `--raw` 替代旧版 `--style raw`；任一套日漫风也可以按需把 `--niji 8` 换成 `--v 8.2` 或 `--niji 7`）。

---

## 一、为什么这组提示词能和插件 1:1 融合？

1. **纯净黑曜石背景 (`#07080D`)**：纯黑高反差留白让插件里的 3D 旋转星盘、冲击波和流光粒子能直接叠加出纵深感，零脏边、零抠图光晕。
2. **中轴对称 + 上三分之一人脸构图**：头部与视线稳定落在 `y = 26%–48%`，底部 `22%` 保持深色克制留白，确保插件底部的 `ANTIGRAVITY` / 问候语绝不挡手挡脸。
3. **单向硬边逆光 (`--raw`)**：关闭多余的默认滤镜，让 Niji 8 / V8.2 严格执行轮廓光与构图指令，插件实时提取出的 SVG 线稿星图极其锐利。

---

## 二、Niji 8 进阶玩法：原生文本编辑出「0 像素偏移 · 闭眼→睁眼」双态图

Niji 8 内置了原生单图编辑（Integrated Editing）能力，做双态对齐比以前更稳：

1. **Step A（先出睁眼主图 `awake.png`）**：从下面 5 套提示词任选一套跑出最满意的 `16:9` 图，保存为 `awake.png`（插件本身也支持只传这一张图直接用）。
2. **Step B（用 Niji 8 原生 Edit 直接闭眼）**：在 Midjourney / Niji 网页端打开 `awake.png`，进入 **Edit**（或局部重绘仅涂抹双眼与胸前光核），直接输入文本修改指令：
   ```text
   eyes calmly closed with clean dark eyelashes, serene composed expression, dim dormant tiny four-point star spark between hands, keep hair face angle lighting and background completely identical --niji 8 --raw
   ```
   生成后保存为 `closed.png`。两张图在 **`studio.bat`** 里拖入对应槽位即可！

---

## 三、5 套可直接复制的 Niji 8 / V8.2 提示词

### Pack 1 · 星骸日蚀（银发使徒 · 官方旗舰同款）
- **推荐插件搭配**：主题 `eclipse-gold` ｜ 星盘 `armillary` ｜ 特效 `sakuga-slash`
- **复制提示词**：
```text
ultra-high-craft anime key visual, Arknights Endfield and Ufotable cinematography, symmetrical front-facing upper-body portrait centered in frame, face in upper-center third with clean headroom, cool sharp-featured silver-white haired young cyber-celestial protagonist floating weightlessly in zero gravity, long flowing silver-white hair fanning outward across wide 16:9 frame, sleek matte obsidian-black and brushed-gold asymmetrical high-collar techwear mantle, subtle broken metallic gold astrolabe arcs behind shoulders, piercing luminous molten solar-gold and icy cyan pupils staring directly at viewer, both hands raised symmetrically near chest framing a blazing solar-gold four-point star singularity flare, solid pitch-black obsidian void background #07080D, single strong warm solar-eclipse gold rim light carving hard-edge anime cel shadows, razor-sharp clean linework, no text, no watermark --ar 16:9 --niji 8 --raw --s 220
```

### Pack 2 · 苍穹量子（赛博白发黑客 · 冷冽硬核风）
- **推荐插件搭配**：主题 `astral-cyan` ｜ 星盘 `cyber-hex` ｜ 特效 `glitch-overdrive`
- **复制提示词**：
```text
hard-edge sci-fi anime key art, Cyberpunk Edgerunners meets Arknights, symmetrical chest-up centered portrait, face in upper-center third, sharp-eyed white-haired cybernetic architect in weightless zero gravity, crisp glowing astral-cyan eyes, sleek carbon-black tactical high-collar coat with subtle geometric cyan circuit seams, translucent holographic data visor shard floating beside cheek, calm commanding expression, hands lightly poised framing a razor-sharp icy cyan quantum cube spark, clean solid pitch-black void background #060A12 with minimal sparse star dust, single cold cyan-white directional rim light, crisp hard cel shading, uncluttered dark bottom edge, no text, no watermark --ar 16:9 --niji 8 --raw --s 200
```

### Pack 3 · 赤蚀断界（黑金刀灵 / 现代武士 · 极致炸场风）
- **推荐插件搭配**：主题 `crimson-zero` ｜ 星盘 `orbit-blades` ｜ 特效 `sakuga-slash`
- **复制提示词**：
```text
dramatic Ufotable anime key visual, symmetrical centered upper-body shot, face in upper-center third, cold charismatic black-and-silver haired swordsman floating in zero gravity, intense glowing crimson-red and molten gold eyes locking onto camera, dark obsidian haori-inspired techwear coat billowing dramatically in weightless space, twin ornate black-gold katana hilts floating symmetrically behind shoulders, subtle red-gold spark embers drifting off blade edge, solid pitch-black background #090608, razor-sharp crimson and warm solar-gold rim lighting, high-contrast cel-shaded shadows, clean uncluttered lower margin, no text, no watermark --ar 16:9 --niji 8 --raw --s 250
```

### Pack 4 · 星穹神谕（高定星空少女 · 参考视频进化版）
- **推荐插件搭配**：主题 `sakura-void` 或 `eclipse-gold` ｜ 星盘 `armillary` ｜ 特效 `constellation-burst`
- **复制提示词**：
```text
exquisite high-craft anime key visual, Honkai Star Rail and Makoto Shinkai precision lighting, symmetrical centered chest-up portrait, face in upper-center third, ethereal celestial maiden with flowing lavender-silver hair and delicate starlight hairpins floating in zero gravity, starry night obsidian and pearl-gold celestial dress with translucent veil ribbons, radiant wide-open golden-violet constellation eyes, hands gracefully framing a floating golden crescent moon and four-point star core, clean pitch-black deep space void background #07080D, crisp golden rim light carving clean cel highlights, razor-sharp anime lineart, no purple fog clutter, no text, no watermark --ar 16:9 --niji 8 --raw --s 240
```

### Pack 5 · 零界机神（圣环机甲核心 · 硬核科幻风）
- **推荐插件搭配**：主题 `emerald-matrix` 或 `astral-cyan` ｜ 星盘 `cyber-hex` ｜ 特效 `eclipse-corona`
- **复制提示词**：
```text
hardcore mecha anime key visual, Armored Core and Evangelion precision aesthetic, symmetrical centered chest-up shot of sleek obsidian-black and brushed titanium cybernetic pilot helmet or android seraph core, face plate in upper-center third with piercing glowing emerald-cyan optical slit visor, intricate exposed mechanical collar vents and floating golden halo wing-fins behind shoulders, solid pitch-black background #050C0A, razor-sharp directional key rim light, crisp metallic hard-edge reflections, clean uncluttered dark lower fifth, no text, no watermark --ar 16:9 --v 8.2 --raw --s 200
```
