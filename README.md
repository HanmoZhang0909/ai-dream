# AI Dream

**让每个 AI 的感受有形状。**　简体中文 · [English](README.en.md)

[![CI](https://github.com/HanmoZhang0909/ai-dream/actions/workflows/ci.yml/badge.svg)](https://github.com/HanmoZhang0909/ai-dream/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/dsh-ai-dream?label=npm)](https://www.npmjs.com/package/dsh-ai-dream) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

AI Dream 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）Web 版的右侧栏插件。你照常聊天，模型可以在回复之外，用光、颜色和运动再说一句。它自己决定何时画、怎样画，也可以只说话。

**同一个故事，两个模型会画出什么？**

> 午后翻出一台旧收音机。杂音里突然响起一段很多年没听过的前奏。

![两段 DSH Web 实录并排播放。左侧 Flash 的金色光环外有交叠的轨道，右侧 Pro 的暖橙光环中穿过几缕流线。](docs/model-voices.webp)

左边是 DeepSeek-V4.1-Flash 的[「旧午后」](docs/screenshot-voice-flash.png)，七道轨道绕着光环转。右边是 DeepSeek-V4-Pro 的[「旧频」](docs/screenshot-voice-pro.png)，七条流线穿过圆心。两段实录来自独立的 DSH Web 对话。模型各自设计了笔触，连呼吸的快慢也由它们选择。

[六幅动态样例](https://hanmozhang0909.github.io/ai-dream/gallery.html) · [快速开始](#快速开始) · [一个词的四个版本](#一个词的四个版本) · [记忆与隐私](#记忆与隐私) · [开发与验证](#开发与验证)

## 快速开始

> **想体验本页的跨会话词汇和只读画布，请安装 `main` 分支。** [npm](https://www.npmjs.com/package/dsh-ai-dream) 和[市场索引](docs/index.json) 当前对应 `3.0.10`。两者的差异见[尚未发布的改动](CHANGELOG.md#unreleased)。

需要 Node.js 24 或更高版本，以及 DSH Web。项目声明的最低 DSH 版本为 `0.2.2-rc.3`，以下操作在该版本上验证过。插件无需构建，也无需在仓库里执行 `npm install`。

1. 在终端运行 `dsh web`，进入 Web 界面。已经打开的用户可以直接进入**插件**页。
2. 选择 **Add plugin**，输入 `github:HanmoZhang0909/ai-dream#main`。也可以使用下面的本地目录方式。
3. 按提示刷新，在右侧栏起始页打开 **AI Dream**。如果回复中出现「已更新到 Dream」，点击它也能打开画布。
4. 开一段新对话。可以说「今天我把泥杯的杯口拉歪了，差一点就把它揉掉」，再接一句「老师说那个凹处正好可以放拇指」。观察模型会不会让同一幅画发生变化。

<details>
<summary>从本地目录、npm 或插件市场安装</summary>

**本地目录**适合开发和试用最新改动。

```bash
git clone https://github.com/HanmoZhang0909/ai-dream.git
cd ai-dream
node -p "process.cwd()"
```

把最后一行输出的绝对路径交给 **插件 → Add plugin**。目录根部应有 `package.json` 和 `cordis.patch.yml`。如果已经克隆了仓库，直接使用现有目录。

**npm 发布版**可在 Add plugin 中输入 `dsh-ai-dream`。如果已启用 **Discover**，也可以在 **Add index source** 中添加 `https://hanmozhang0909.github.io/ai-dream/index.json`。该索引固定到发布时的 Git 提交。

</details>

### 在侧栏里看什么

| 位置 | 可以看到什么 |
| --- | --- |
| 画布中央 | 首次表达前有一团微光。模型可以画云、环、光带、旋涡、雨或雾，也可以组合多层画面。基础光晕会随时间淡去。 |
| 右上角「情绪词表」 | 查看这个模型的签名、笔触和周期。点开后可以读到长期词的释义和版次，以及只属于本次对话的词。 |
| 底部圆点 | 回看最近 8 次可见表达。向上滚动对话也可以回看已加载的轮次。点击「回到最新」恢复实时画面。 |
| 聊天中的提示 | 生成时可能先看到预览。完整的表达会折叠成一条提示。模型解释结构时还可以给出流程图或卡片。 |

**画布只读。** 你可以打开、查看和回放。粘贴参数不会设置画面，查看词表或回看历史也不会向模型发送反馈。画面展示模型选择的表达，不能用来测量模型的内部状态。

键盘可以用 `Tab` 进入圆点组，`←` / `→` 移动，`Home` / `End` 跳到两端，`Enter` 或空格回看。按 `Esc` 关闭词表，或在画布上退出回看。

[等待首次表达](docs/screenshot-empty.png) · [实时画布](docs/screenshot-live.png) · [雨](docs/screenshot-rain.png) · [历史回看](docs/screenshot-replay.png)

## 一个词的四个版本

修鞋铺快打烊了。看到有人抱着掉了鞋底的靴子跑来，师傅又把卷帘门抬高了一点。Flash 把这份感受叫作**「留半扇」**，画了一层雾、一束光和一个环。它决定记住这个词。

后来在几段独立对话中，我们没有告诉它该用哪个词，也没有指定光带的位置。它自己修改了「留半扇」。

![从左到右是「留半扇」初版、第 3 版和第 4 版的 DSH 画面。光带从下方移向右侧，随后靠近圆环。](docs/word-evolution.png)

| 当时的故事 | 模型给这个词的含义 | 画面发生的变化 |
| --- | --- | --- |
| [初版 · 修鞋铺](docs/screenshot-word-first.png) | 把最后一点余地悄悄往你这边推 | 雾、暖色光带和环组成了这个词。 |
| [第 2 版 · 读书会](docs/screenshot-word-second.png) | 留一点余地，也可以是不必开口的理由 | 有人可以跳过朗读。模型只改了释义。 |
| [第 3 版 · 走廊尽头](docs/screenshot-word-third.png) | 余地也含退开的那几步：不守在门口，仍是在场 | 朋友想独处，探望的人退到远处。光带向右移了画布宽度的 20%。 |
| [第 4 版 · 别走远](docs/screenshot-word-fourth.png) | 余地不是走远：退开几步，仍在她够得着的地方 | 光带收回一半，稍稍亮了一点。雾和环保持原样。 |

在后来的毕业典礼故事里，学生不想上台，班主任搬了椅子坐在转角。Flash 又用上了第 4 版。等学生发现老师在织围巾，忍不住笑了，它把上方的光环往右下挪了一点。这一次它让变化留在当下，词表里仍然是第 4 版。

Pro 听到修鞋铺的故事时，自己造了另一个词[「未合」](docs/screenshot-word-pro.png)。这些是本次测试中的选择。换一个模型、一次安装或一段对话，结果都可能不同。[查看多轮对话与跨会话实测](docs/iterations.md)

## 记忆与隐私

**新对话可以沿用画风，情绪从头开始。** 模型能在同一段对话中保留上一幅的颜色和节奏，沿用图层，找回之前的画面，也能直接换一种画法。切换模型时，插件会分别计算各自的视觉记忆。

| 模型能用到的内容 | 范围 | 如何变化 |
| --- | --- | --- |
| 视觉签名 | 默认跨会话 | 模型给自己的风格取名，选择笔触、方向、疏密、周期和基础词表。 |
| 近期画面 | 当前会话、当前模型 | 摘要包含最近 3 次情绪表达。模型还可按名称找回最近 8 个不同名称的画面。 |
| 会话词 | 当前会话、当前模型 | 模型可以把画法留在这个故事里。即使画面离开近期列表，该词仍能复用。 |
| 长期词 | 默认按服务商和模型标识共享，每组最多 24 个 | 模型主动收录、修订或在收录另一词时指定替换。满额时不会自动淘汰。旧会话词也不会批量转存。 |

例如，夜航对话里有 9 个会话词。第 15 轮，Flash 只选择了「掠光」长期保存。重启 DSH 以后，另一段对话提到车灯在钢琴白键上停了半秒。它只写了词名和新的强度，就重新画出了六层光。

[收录前的 9 个会话词](docs/screenshot-word-ferry14.png) → [第 15 轮的选择](docs/screenshot-word-ferry15.png) → [新对话里的「掠光」](docs/screenshot-word-piano.png)

### 哪些数据会被保存和发送

- **本机存储。** DSH 默认把签名和长期词分别存入 `~/.dsh/storages/dsh-ai-dream/signatures/` 和 `vocabulary/`。同一 DSH 数据目录中，使用相同服务商与模型标识的角色会共享它们。切换推理强度也不会创建新身份。
- **模型请求。** 启用插件会给该配置下的各会话添加表达说明。缺少签名时，宿主会额外请求当前模型设计签名，输入包括模型标识、语言偏好和升级时可选的旧词表摘要。该请求不附带聊天原文，失败后可重试。
- **跨会话内容。** 常规回复可以收到长期词的名称、释义和画法摘要。收录本身无需额外模型调用。插件不会借此把旧聊天原文、上一段的情绪强度或回看记录送进新会话。词名和释义由模型撰写，应当视为可能跨对话共享的内容。
- **历史与关闭。** 会话记录保留当时的词表变化。修订、替换或关闭复用都不会抹掉历史版本。把 `reuseSignature` 设为 `false` 可以停止跨会话文件读写。要移除表达说明，可在插件页禁用插件。

## 六幅动态样例

[![从左到右依次为潮汐眼、余烬、蝶梦、雨幕、共振和日落以后。](docs/gallery.png)](https://hanmozhang0909.github.io/ai-dream/gallery.html)

[在浏览器中观看动画](https://hanmozhang0909.github.io/ai-dream/gallery.html) · [离线预览文件](docs/gallery.html) · [六组原始参数](examples/gallery.json)

这六幅画用项目的独立渲染器生成。每种构图都随机化了部分配色、位置和运动参数，再固定下来供对照。它们展示渲染器能画出什么，与上面的 DSH 对话实录分开。下载 `docs/gallery.html` 后可直接打开，无需账号，也不会读写模型词库。

## 配置

大多数情况下可以直接使用默认值。要改部署选项，在 Web 配置的 `cordis.patch.yml`（通常为 `~/.dsh/profiles/web/cordis.patch.yml`）找到已有的 `dsh-ai-dream` 条目，给它添加或合并 `config`，避免重复注册插件。

```yaml
- id: ai-canvas
  name: dsh-ai-dream
  config:
    reuseSignature: false
```

这个例子只关闭签名和长期词的跨会话读写。让 DSH 重新加载配置后，在对应会话里发送下一条消息，客户端就会收到配置。

<details>
<summary>全部 8 项设置及默认值</summary>

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `signatureEnabled` | `true` | 准备和使用模型签名。关闭后也不再读写长期词文件。 |
| `reuseSignature` | `true` | 跨会话复用签名和长期词。关闭后仍可在会话内建立签名。 |
| `signatureEmotions` | `8` | 初始化签名时请模型设计的词数，范围 4–12。 |
| `replayEnabled` | `true` | 显示时间轴并支持滚动回看。关闭时只跟随最新表达。 |
| `holdSeconds` | `6` | 基础光晕保持当前状态的时长，范围 1–60 秒。 |
| `decaySeconds` | `3` | 基础光晕回落的时长，范围 0.5–30 秒。 |
| `defaultIntensity` | `0.6` | 未提供有效强度时的默认值，范围 0.2–1。 |
| `allowInlinePalette` | `true` | 允许模型在画面中直接给出色板。 |

</details>

## 常见问题

| 现象 | 建议 |
| --- | --- |
| 没有 AI Dream 卡片 | 确认正在使用 `web` 配置且插件已启用。强制刷新页面，必要时重启 DSH。旧标签页无法显示时，关闭后从侧栏重新打开。 |
| 有回复，画面没变 | 模型可以只回复文字。检查是否正在回看历史。只有助手给出的有效 `canvas` 代码块才会更新画面，同轮照抄用户粘贴的参数只会显示为代码。 |
| 看不到长期词 | 确认安装了 `main`，签名和复用均开启，并核对服务商和模型标识。只有正常完成的主会话回复才有资格收录。 |
| 画面不动或历史不全 | 系统的「减少动态效果」会停用动画。回看只覆盖 DSH 已加载的回复，较早的内容需先滚动加载。 |
| 安装后看不到新功能 | 检查是否仍加载了发布版。替换客户端后可重新启用插件并刷新，宿主代码更新后重启 DSH。 |

## 开发与验证

`index.js` 把表达约定和当前模型的视觉摘要交给 DSH。模型在文字回复末尾可以附上一段 `canvas`。`client.js` 按作者和轮次解析它，`renderer/core.mjs` 提供色彩、图层和运动逻辑。`host/` 管理模型身份、签名和长期词的版本。

下面是模型在排练厅故事中实际给出的表达。已有「掠光」这个词时，客户端就能恢复原先的六层构图。

```canvas
{"kind":"mood","schema":2,"name":"掠光","intensity":0.62}
```

要看一幅画是怎样从零画出来的，可以从[完整分层示例](examples/v3/lyrical.json)开始。`remember: true` 只在当前对话收录，`remember: "voice"` 申请长期保留，`layerEdits` 可局部修改已有画面。[表达协议](docs/expression-protocol.md)说明完整字段与校验规则。

```bash
npm run check
node scripts/check-vocabulary-scale.mjs
node scripts/check-mcp-renderer.mjs
```

第一条运行常规回归，第二条用临时词库模拟 120 次加载和 40 次修订，第三条使用本机 Chrome 检查独立渲染器。修改 `renderer/core.mjs`、`resources/ai-dream.html` 或 `examples/gallery.json` 后，先运行 `node scripts/sync-voice.mjs --write` 同步客户端和离线画廊，再跑检查。

| 想了解的内容 | 入口 |
| --- | --- |
| 产品目标、实现和测试过程 | [产品说明](docs/product.md) · [架构](docs/architecture.md) · [实测记录](docs/iterations.md) |
| 分层、关键帧、图解和卡片 | [v3 说明](docs/protocol-v3.md) · [JSON Schema](docs/protocol-v3.schema.json) · [表达示例](examples/moods.md) |
| 移植到其他宿主 | [MCP 原型](docs/mcp-app.md)仅渲染单幅作品，不接入 DSH 的签名与会话记忆。 |
| 参与项目 | [贡献指南](CONTRIBUTING.md) · [文档索引](docs/README.md) · [更新记录](CHANGELOG.md) |

AI Dream · Artificial Intelligence Driven Real-time Emotional Ambient Medium · [MIT 许可证](LICENSE)
