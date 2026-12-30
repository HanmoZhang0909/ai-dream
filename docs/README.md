# AI Dream 开发文档

这里是项目的**契约层**：功能怎么定义、协议长什么样、为什么这样设计。代码是实现的真相，本目录是意图与约定的真相。

## 权威顺序（冲突时以先者为准）

1. `client.js`、`index.js`、`host/` 和 `renderer/core.mjs` 为实现依据。
2. `docs/expression-protocol.md` —— 对外表达协议契约；
3. `docs/architecture.md` —— 内部分层与宿主适配契约；
4. `docs/product.md` —— 需求、范围与路线图；
5. `README.md` / `README.en.md` —— 用户文档；
6. `docs/DETAIL.md` —— 插件管理器详情页；
7. `CHANGELOG.md` —— 版本历史。

## 文档清单

| 文档 | 作用 | 什么时候必须更新 |
|---|---|---|
| `expression-protocol.md` | 表达协议（字段、校验、降级、签名） | 任何协议字段/语义/降级顺序变化 |
| `architecture.md` | 分层、渲染引擎、Host 集成、platform 兼容 | 新增分层/宿主能力/状态机制变化 |
| `product.md` | 定位、需求、非目标、指标、路线图 | 需求增减、优先级、范围变化 |
| `DETAIL.md` | 插件管理器里展示的详情页 | 使用方式、格式示例变化 |
| `README.md` / `README.en.md` | 安装、快速上手、使用、FAQ | 安装方式、用户可见行为变化 |
| `CHANGELOG.md` | 版本历史 | 每次发版 |
| `docs/index.json` | 插件市场索引 | 每次发版（版本 + pinned commit） |
| `docs/mcp-app.md` | MCP App（ChatGPT/Claude）移植说明 | 移植形态、宿主限制、验收清单变化 |
| `docs/screenshot-*.png` | DSH 实测截图，包含独立的画布区域 | UI 大改后重拍 |
| `docs/iterations.md` | 自主迭代记录（每轮增量 + 自测证据 + 工程经验） | 每轮结束后追加 |
| `docs/protocol-v3.md` | 协议 v3：开放表达 + 程序不崩（分层/原语/降级矩阵） | 分层、原语、降级规则变化 |
| `docs/protocol-v3.schema.json` | v3 机器契约（CI 校验） | 字段/能力/上限变化 |
| `examples/v3/*.json` | 跨 AI 风格样例（极简/诗意/几何/符号/wild） | 兼容与降级语义变化（CI 校验） |
| `mcp/app-manifest.json` | 可移植的工具契约（`express_emotion`） | 协议字段/枚举/范围变化（CI 校验） |
| `mcp/server.mjs` | stdio JSON-RPC MCP server（handler 纯函数） | 工具/资源/协议方法变化（CI 单测） |
| `host/profile.mjs`、`host/memory.mjs`、`host/learning.mjs`、`host/vocabulary.mjs` | 模型签名、投影、长期词与会话内记忆 | 模型身份、上下文、词表或持久化变化 |
| `renderer/core.mjs` | 与宿主无关的渲染核心（协议规范化/插值参数；MCP 渲染器共用） | 渲染语义变化（CI 单测 + 与客户端同步复制） |
| `resources/ai-dream.html` | MCP App 渲染器骨架（`?t=` 定格、`#probe` 自检） | 渲染目标/宿主适配方式变化（CI 无头 Chrome 探针） |
| `docs/demo.html` | 独立视觉复刻页 | 视觉参数/内置色板变化 |
| `docs/gallery.html`、`docs/gallery.png`、`examples/gallery.json` | README 六幅样例的离线画廊、预览图与原始参数 | 修改参数或独立渲染器后运行 `node scripts/sync-voice.mjs --write`，检查预览图是否需要重拍 |

## 改动同步清单

- **改协议**（字段、语义、降级顺序）：`expression-protocol.md` + `index.js` 提示词 + `README`（中英使用节）+ `DETAIL.md` + `examples/moods.md` + 版本号；
- **改渲染/宿主集成**：`architecture.md` + `README` 架构节 + `CHANGELOG`；
- **改需求/范围**：`product.md` + `architecture.md` 对应章节；
- **发版**：`package.json` version + `CHANGELOG` + git tag + `docs/index.json`（新版本 + pinned commit）+ 本文档「当前状态」；
- **本地独有文档**（设计调研等）不放进仓库：避免被 npm 打包或误提交（参考 `.gitignore`）。

## 每次功能更新的 Definition of Done

一个功能不算完成，除非四件事都做了：

1. **文案全量巡检**：逐篇过 `README` / `DETAIL` / `product` / `architecture` / `protocol` / `examples`，确认与实现一致；
2. **冲突检查**：同一概念只在一个权威文档定义，其他文档引用；两处描述不一致必须先合并再继续；
3. **历史遗留删除**：被替换的字段/方案/过时状态头直接删掉，不留"旧版兼容说明"（兼容只允许写在协议文档的版本节）；
4. **可复用性检查**：新能力先判断属于哪一层（协议/渲染/宿主/状态），写进 `architecture.md` 再写代码；能被别的宿主复用的逻辑不要绑死 DSH。

自动化：`node scripts/check-docs.mjs` 会检查版本一致性、遗留术语、相对链接、状态行；CI 已接入，不通过不允许合并。

## 发布检查清单

- [ ] `npm run check` 包含共享代码一致性、Host、客户端与协议回归
- [ ] 修改共享画法后运行 `node scripts/sync-voice.mjs --write` 并复查差异
- [ ] `node scripts/check-voice.mjs` 与 `node scripts/check-replay.mjs`
- [ ] `node scripts/check-mcp-renderer.mjs` 在有 Chrome 的环境验证
- [ ] `node --check client.js`
- [ ] `node --input-type=module -e "await import('./index.js')"`
- [ ] `node scripts/check-fence-regex.mjs`
- [ ] `node scripts/check-docs.mjs`
- [ ] `node scripts/check-examples.mjs`
- [ ] `node scripts/check-config.mjs`
- [ ] `node --input-type=module -e "await import('./index.js')"`
- [ ] 对照「改动同步清单」检查文档一致
- [ ] `package.json` version / `CHANGELOG` / tag 三者一致
- [ ] `docs/index.json` 新版本 pinned commit 已存在远端
- [ ] GitHub Release（可选）
- [ ] 页面演示：刷新后画布行为与文档一致

## 写作约定

- 未实现的能力必须标注「计划/草案」，不能当事实写；
- 文档开头保留状态行：`> 状态：已实现 / 草案 / 进行中（vX.Y）`；
- 协议字段以 `expression-protocol.md` 为准，其他文档只引用不重复定义；
- 示例块必须能被当前实现解析（v2 协议）。

## 当前状态

- **工作区**采用只读画布。各模型独立设计签名，能跨会话积累和修订长期词，在对话内接续构图和找回先前的表达。`scripts/check-vocabulary.mjs` 覆盖长期词的收录、迁移、更新冲突、容量和数据边界。`scripts/check-voice.mjs` 用同一组事件比对客户端与 Host。
- **最近发布**为 `3.0.10`，市场索引对应已发布提交。
