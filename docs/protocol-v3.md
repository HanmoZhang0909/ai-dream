# AI Dream 表达协议 v3（开放表达 + 程序不崩）

> 状态：DSH 与 MCP 渲染器已接入分层构图。DSH 另支持会话内的构图延续与复现。v2 表达仍然有效。
>
> 机器契约：[`protocol-v3.schema.json`](protocol-v3.schema.json) · CI：[`scripts/check-protocol-v3.mjs`](../scripts/check-protocol-v3.mjs) · 风格样例：`examples/v3/*.json`

## 0. 一句话立场

**给别的 AI 最大表达自由；程序不能崩；视觉上极端也没关系。**

- 自由 = 词汇开放（任意 primitive/form 名字）、结构开放（层数、变换、遮罩、关键帧、缓动、层间关系）、生成式（seed/variation/frou 类随机）、AI 自定义 macro；
- 不崩 = 资源与执行有硬边界（见 §4），任何异常降级到"至少一团光"；
- 视觉 = 不审美审查（怪、空、乱、极亮/极暗都允许），只做无障碍硬约束（闪烁频率、reduced-motion）。

## 1. 两种兼容

| 维度 | 兼容什么 | 手段 |
|---|---|---|
| AI 之间 | 不同 AI 的概念与审美 | 分层 L0–L3 + **开放词汇表** + 自定义 macro + 未知项通用降级 |
| 渲染器之间 | DSH / MCP App / 未来前端 | 能力声明 + 归一化参数 + L3→L0 降级 |
| 版本之间 | v2 / 未知新字段 | 只增不删、未知忽略、永不报错 |

## 2. 分层表达（能力档位）

| 层 | 内容 | 保底 |
|---|---|---|
| **L0** | `palette` + `intensity`（+ `name`） | 任何渲染器都懂 |
| **L1** | + `form`（6 内置形态）+ `motion`（基础动态） | DSH 未命中词条和形态时使用 spiral |
| **L2** | + `layers`（开放 primitive 名单 + 变换/遮罩/质感/方向/关系/节奏） | 未知 primitive → `fallback` → 通用 blob |
| **L3** | + `macros`（AI 自定义复合原语）+ `layers[].primitive="macro"` + `keyframes` 时间轴 | 未知 macro → fallback → blob |

`schema: 3` 仅声明"我可能用 v3 字段"，不强制。

## 3. 自由信封：开放到什么程度

### 3.1 词汇开放
`primitive` / `form` / `motion` 的键名**不再限定枚举**。AI 可以写 `"primitive": "liquid"`、`"primitive": "静默"`、`"motion": {"driftLikeRiver": {...}}`。渲染器行为：

1. 认识 → 按注册表渲染；
2. 不认识 → 看 `fallback`（若给）→ 按名字相似度猜 family（如含 `ring` 就用 ring）→ 通用 `blob`；
3. 永远不因为"名字不认识"而丢弃整块。

### 3.2 结构开放（只要在预算内）
- `layers` ≤ 8 层，每层可带 `transform`（scale/translate/rotate/skew）、`mask`（radial/linear + softness + angle）、`blend`、`grain`/`gloss`、`direction`（lean/reach/contract）、`relations`（follow/converge/split/echo）；
- 动画既可写"原语名"（breath/drift/rotate/wobble/flicker/uneven/hold/afterglow），也可写 **`keyframes` 时间轴**：`[{at:0, values:{scale:0.8,opacity:0.3}, easing:"ease-out"}, ...]`，`at` 为 0–1 归一化时间；
- `variation` 每次采样一次构图差异；`seed` 可复现。

### 3.3 AI 自定义 macro
```json
"macros": { "liquid": { "primitive": "blob", "size": 0.6, "softness": 0.9, "motion": { "wobble": { "amplitude": 0.2 } } } },
"layers": ["..."] // {"primitive":"macro","name":"liquid","fallback":"blob"}
```
macro 只能引用已注册原语与参数，不能执行代码；嵌套 macro 最多 2 层。

### 3.4 生成式
`seed` + `variation` + 原语自带随机参数（`scatter`/`drift` 等）允许每次略有不同；随机只在**采样**发生，不逐帧。

### 3.5 方向、质感、余韵的视觉语义（v3.0.7 起）

- `direction`（配合 `angle` 朝向，单位度）：
  - `lean`：朝 `angle` 方向平移约 3%、额外旋转 `angle×0.06`（轻微倾身）；
  - `reach`：朝 `angle` 方向平移约 6%、放大 1.06、旋转 `angle×0.12`（伸手/朝向某物）；
  - `contract`：向内收 2%、缩小到 0.92、反向微旋（收缩/自我保护）；
  - 未认识的 direction 记为 `unknown-direction` 并降级为无偏置（不报错）。
- `gloss`（0–1）：在层左上叠加白色高光（透明度 `0.1 + 0.32×gloss`），营造湿润/反光质感；
- `afterglow`（`hold` 秒 + `decay`）：客户端交叉淡入时，旧场景先停留 `hold` 秒，再以 `decay` 拉长淡出——表达结束后的余韵；
- 三者都是**层修饰**，可自由组合，不改变预算与安全边界。

### 3.6 在对话中复用一幅构图

`intensity` 决定图层的整体可见程度。0.6 保持各层原来的透明度，其他值按比例调整，最终夹紧在 0–1。

DSH 按模型分别重建构图。`keepLayers` 延续前一幅的运动，`recall` 找回之前的画面，`remember: true` 将本轮画法变成对话内词条，`remember: "voice"` 可将解析后的图层收为长期词。`layerEdits` 允许按从 0 开始的绘制顺序修改继承图层的部分字段。再给出非空 `layers` 就会使用新的构图。`carry` 与 `trace` 也适用于分层画面。字段优先级和示例见[表达协议](expression-protocol.md)。独立渲染器接收完整的单幅设计，不查询 DSH 历史。

### 3.7 画面细节

- `direction` 通常是字符串，角度由同层的 `angle` 给出。也可用 `{"lean":-18}` 或 `{"type":"lean","angle":-18}` 表达。外层显式角度优先，多种方向混写时忽略方向。
- 基础形态名也能用在图层里。显式 `fallback` 优先。若无明确回退，`streak` 映射为 `band`，`rain` 映射为 `lines`，`fog` 映射为 `haze`，`cloud` 映射为 `blob`。
- 未显式指定遮罩的光带、线条和旋涡会在边缘渐隐，避免移动时出现矩形截断。
- `offset: [x,y]` 按画布宽高比例平移，右和下为正。`thickness` 决定环、光带和线条的粗细。`softness` 越高，边缘越柔和。
- 雾层优先使用 `paletteSlot`，未指定时使用辅助色。`height` 改变雾的纵向范围。`particles` 依据场景种子和层序号分布，`count` 调整密度。旋转运动按整圈折返角度数值，方向保持不变。

## 4. 程序不崩：硬边界（唯一不可协商的部分）

1. 不执行 raw CSS/SVG/脚本/外部资源；只接受结构化 JSON；
2. 资源上限：`layers ≤ 8`、每层元素 ≤ 6、`particles` 总数 ≤ 800、动画元素总数 ≤ 1200、模糊映射 ≤ 96px、单次动画 ≤ 60s；
3. 只允许 `transform`/`opacity` 动画（不做布局动画）；
4. 闪烁/闪动频率上限于 3 Hz（光敏安全）；`prefers-reduced-motion` 冻结动作保留静态构图；
5. 任何参数越界 → 夹紧；非法结构 → 该层/该字段降级；渲染异常 → 捕获并回落 L0 光晕；
6. **保底不空白**：最低输出 = 一团按 palette+intensity 渲染的光。

## 5. 原语参考（不是白名单，只是"认识的"）

> 认识的按语义渲染；不认识按 §3.1 降级。以下为 v3 参考集：

几何：`blob`、`ring`、`band`、`spiral`、`lines`、`haze`、`particles`，以及任何 `macro`。
层修饰：`paletteSlot`、`blend`、`grain`、`gloss`、`direction`、`transform`、`mask`。
动态：`breath`、`drift`、`rotate`、`wobble`、`flicker`、`uneven`、`hold`、`afterglow`，以及 `keyframes`。
关系：`follow`、`converge`、`split`、`echo`。

参数全部归一化：位置 0–1、偏移 -1–1、角度为度、频率 Hz、其余 0–1。

## 6. 能力协商与降级矩阵

渲染器声明：`{"protocol":3,"primitives":[...],"motions":[...],"features":["variation","macros","keyframes","relationships","afterglow"],"limits":{...}}`。表达式可写 `requires`。

| 情况 | 行为 | 保底 |
|---|---|---|
| 未知 primitive / motion 名 | fallback → 名字相似 → blob / 丢弃该动态 | blob / 静态 |
| macro 未定义 | macro 层 fallback → blob | blob |
| 不支持 particles | blob + grain | blob |
| 层数超限 | 按 `priority`（缺省数组序）保留前 N 层 | ≥1 层 |
| 不支持 keyframes | 取首帧静态值 | 静态 |
| 不支持 variation | 忽略，seed 仅用于构图 | 静态 |
| 参数非法/越界 | 夹紧/丢弃该字段 | 仍渲染 |
| 整块不可解析 | 保持上一状态 | 上一状态 |
| 全空 | 空态 | 空态 |

降级原因需可观测（debug 数据属性/Host 日志），保住可解释性。

## 7. 版本演进

v3 主版本；字段只增不删；未知字段忽略；未知枚举走降级；`schema` 不强制。**MCP 工具契约已同步（v1.26.0）**：`mcp/app-manifest.json` 的 `protocol` 为 3，`express_emotion` 接受 layers/macros/keyframes/relations/seed/variation/afterglow（开放词汇），server 输出 `tier`/`layers`/`degradations`。

## 8. 兼容性证据：八种"别的 AI 风格"样例

`examples/v3/`：

1. `minimal.json` —— 只有颜色+强度（L0，极简型 AI）；
2. `lyrical.json` —— 多层 haze/echo/afterglow + variation（L2 自由信封）；
3. `geometric.json` —— rings/bands + hold/rotate（L2）；
4. `symbolic.json` —— 自定义 macro `sigil`（L3）；
5. `wild.json` —— **故意使用未注册 primitive 名 + keyframes + 极端参数**，验证"不认识也能降级渲染、程序不崩"；
6. `gestural.json` —— 方向原语 `lean/reach/contract` + `gloss` 高光 + `afterglow` 余韵（L2 手势型 AI）；
7. `alive.json` —— `grain` 纹理 + `gloss` 高光 + **表达级与层级 `keyframes` 同时生效**（L3），4 层组合出会呼吸/聚散的生命感。
8. `christmas.json` —— 只用现有原语拼出的节日树：三层绿色 `band` 树冠、金色 `ring` 星 + 两道 `band` 星芒、金色 `lines` 光丝、金色 `particles` 雪尘与呼吸 keyframes。

CI 校验 schema、合法引用与降级期望；渲染截图在 GUI 轮次补齐。

## 9. 实现状态

- **规划器（已实现，v1.23.0）**：`renderer/core.mjs` 的 `resolveCapabilities` / `resolvePrimitive` / `normalizeMotionV3` / `normalizeKeyframesV3` / `normalizeLayerV3` / `expressionTier` / `degradeToL0` / `planExpressionV3`；
  - 输出 `{tier, tierRequested, palette, intensity, layers, macros, keyframes, seed, variation, afterglow, transition, degradations}`；
  - 保证不抛错：任何非法/超限输入都会被夹紧、降级并记录 `degradations`，最差回落 L0 光晕；
  - 单测覆盖五个风格 fixtures、能力协商（弱渲染器 / 无 variation / 无 afterglow）、层/粒子/闪烁上限、非法 keyframes、junk 输入等（`scripts/check-renderer-core.mjs`）。
- **渲染器接入（已实现主体）**：
  - v1.24.0：客户端**静态分层渲染**——`client.js` 的 `planV3Client` + `V3Scene` 把 `layers` 变成绝对定位 CSS 层（paletteSlot/opacity/blend/blur/transform/mask/grain，primitive 解析与 core 同款回退链），用 `scripts/check-client.mjs` 在模拟会话中验证分层结果；
  - v1.25.0：**动画采样与播放**——core 的 `sampleMotionV3` / `sampleKeyframesV3` / `variationOffset` / `applyRelationsV3`；客户端 rAF 只改 `transform`/`opacity`，标签页隐藏时暂停，`prefers-reduced-motion` 静止；
  - v1.26.0：**MCP 工具契约同步**——`mcp/app-manifest.json` protocol 3，server 返回 `tier/layers/degradations`；
  - v1.27.0：**MCP iframe 渲染器支持 v3**——`resources/ai-dream.html` 渲染层/遮罩/关系/关键帧/variation，探针输出 `{protocol:3, tier, layers, primitives, animated, degradations}`；本地无头 Chrome 验证 tier L3 / 3 层 / 未知原语降级，截图 `docs/screenshot-v3-layers.png`；
  - v3.0.2：**场景过渡**——`V3Scene` 切换计划时保留上一份快照做 opacity 交叉淡入（时长由 `transition.speed/style` 决定），首次挂载淡入；动画只在每层 rAF 内、reduced-motion 瞬时；
  - DSH 使用助手回复中的表达。层级与场景关键帧的缩放、透明度相乘，切换场景时由离场画面决定余晖时长。

## 10. v3.0 完成度清单

| 部件 | 状态 | 证据 |
|---|---|---|
| 协议口径（L0–L3 / 降级矩阵 / 自由信封 / 安全边界） | ✅ | 本文档 + `check-protocol-v3` |
| 机器契约（schema + 8 份跨风格 fixtures） | ✅ | `docs/protocol-v3.schema.json`、`examples/v3/*` |
| core 规划器（能力协商/回退/夹紧/预算/永不抛错） | ✅ | `planExpressionV3` + 单测 |
| core 动画采样（motion/keyframes/关系/variation） | ✅ | `sampleMotionV3` 等 + 单测 |
| DSH 客户端渲染（静态层 + rAF 动画 + reduced-motion） | ✅ | `V3Scene` + 纹理断言 |
| MCP 工具契约 v3（manifest + server 返回 tier/降级） | ✅ | `check-mcp-manifest` / `check-mcp-server` |
| MCP iframe 渲染器 v3 | ✅ | 探针验证 + `docs/screenshot-v3-layers.png` |
| 跨 AI 风格一致性（fixtures 在 CI 中校验） | ✅ | `check-protocol-v3` |
| DSH 画布 v3 的 GUI 截图证据 | ✅ | 助手自选的 8 层表达「晨灯相慰」，见 [实测画面](screenshot-v3-dsh.png) |
| `v3.0.0` 发布 | ✅ 本地（3.0.0 tag）+ v3.0.1 补丁 | 版本/index/tag 对齐；CI 见发布记录 |

> "程序不崩"契约：所有未知/非法输入都会降级为可见输出，最差是 L0 光晕；渲染器只允许 transform/opacity 动画，闪烁 ≤3Hz，reduced-motion 冻结。
