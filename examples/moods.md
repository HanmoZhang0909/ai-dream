# 表达示例（基础光、分层构图与会话记忆）

AI 每轮最多输出一个 `canvas` 块。以下示例展示助手的输出格式。把这些内容粘贴到用户消息里不会直接更新画布。

## 自定义情绪（推荐）

```canvas
{"kind":"mood","schema":2,"name":"被看穿时的不安","intensity":0.7,"palette":{"base":"#0b0a12","core":"#e8d9ff","tone":"#9a7aa6","spectrum":["#c9a3e0","#6a4b8f"]},"motion":{"speed":0.6,"amplitude":0.5,"rhythm":"uneven"},"form":"streak","transition":{"style":"burst","speed":"fast"}}
```

```canvas
{"kind":"mood","schema":2,"name":"深夜的平静","intensity":0.5,"palette":{"base":"#04080d","core":"#dff3ff","tone":"#6fb7d9","spectrum":["#8fd7f2","#2f6f8f"]},"motion":{"speed":0.4,"amplitude":0.35,"rhythm":"breathing"},"form":"cloud","transition":{"style":"dissolve","speed":"slow"}}
```

```canvas
{"kind":"mood","schema":2,"name":"如释重负","intensity":0.6,"palette":{"base":"#071012","core":"#dff6f1","tone":"#7fd1c8","spectrum":["#9be3d0","#4a9e9a"]},"motion":{"speed":0.6,"amplitude":0.5,"rhythm":"breathing"},"form":"cloud","transition":{"style":"soft","speed":"medium"}}
```

```canvas
{"kind":"mood","schema":2,"name":"突然的兴奋","intensity":0.9,"palette":{"base":"#120518","core":"#ffe0f8","tone":"#ff4f86","spectrum":["#7d63ff","#66e0ff"]},"motion":{"speed":1.4,"amplitude":0.8,"rhythm":"uneven"},"form":"spiral","transition":{"style":"burst","speed":"fast"}}
```

## 从一瞬到一个词

这是同一位助手在不同轮次可能写出的五个块。第一轮为水面一闪的光取名。它把实际完成的色板、节奏和构图收入本次对话的词表。

```canvas
{"kind":"mood","schema":3,"name":"掠光","remember":true,"intensity":0.48,"form":"streak","palette":{"base":"#08111d","core":"#fff3dc","tone":"#789fc4","spectrum":["#ffe2b8","#bde9fb"]},"motion":{"rhythm":"breathing","speed":0.7},"layers":[{"primitive":"haze","size":0.8,"paletteSlot":"tone"},{"primitive":"band","paletteSlot":"spectrum0","direction":"lean","angle":-18,"opacity":0.45,"motion":{"drift":{"x":0.14,"y":-0.02,"speed":0.4}}},{"primitive":"particles","paletteSlot":"spectrum1","count":2,"size":0.28,"opacity":0.45}]}
```

下一轮，船离开灯塔。继续原来的运动，调低亮度，保留前一幅一半的颜色与节奏。

```canvas
{"kind":"mood","name":"退岸","form":"fog","palette":{"core":"#8da4b2","tone":"#365672"},"intensity":0.34,"carry":0.5,"keepLayers":true,"trace":0.36}
```

话题转到清晨。换成新的光，不混入先前的配色。

```canvas
{"kind":"mood","name":"靠岸","form":"cloud","intensity":0.62,"carry":0,"palette":{"base":"#172331","core":"#fff1b6","tone":"#d79270"}}
```

如果想回到刚刚离岸的那一刻，可直接找回旧画面。

```canvas
{"kind":"mood","recall":"退岸"}
```

如果想用最早学到的词表达更轻的感受，就按名称引用它，指定本轮的强度。即使这幅画已经离开最近八个画面的范围，同名词条仍然可用。

```canvas
{"kind":"mood","name":"掠光","intensity":0.29,"carry":0.18}
```

## 复用内置词表

```canvas
{"kind":"mood","name":"warm","intensity":0.65}
```

```canvas
{"kind":"mood","name":"tired","intensity":0.4,"transition":{"style":"dissolve","speed":"slow"}}
```

内置 fallback：`calm` / `curious` / `uneasy` / `warm` / `tired` / `excited` / `focused` / `amused` / `neutral`。

## 只覆盖部分字段

```canvas
{"kind":"mood","name":"好奇","intensity":0.75,"palette":{"core":"#ffe9a8"},"form":"spiral","transition":{"style":"dissolve","speed":"medium"}}
```

未给出的字段优先从同名词条取得。`carry` 决定混入上一次表达的比例。

## 一份画法如何跨过几个故事

以下是简化的助手回复示例，用来说明 DSH 如何区分一次表达、临时变奏和长期修订。模型自己判断是否收录。用户粘贴这些示例不会写入词表。

**修鞋铺快打烊时**，模型画出一小片光，把它收入自己的长期词表。

```canvas
{"kind":"mood","schema":3,"name":"留半扇","remember":"voice","sense":"把最后一点余地悄悄往你这边推","intensity":0.52,"form":"streak","palette":{"base":"#15120f","core":"#ffd9a0","tone":"#c89d6d"},"layers":[{"primitive":"haze","size":0.7},{"primitive":"band","direction":"lean","angle":-16,"softness":0.8},{"primitive":"ring","motion":{"breath":{"rate":0.14,"depth":0.08}}}]}
```

**另一次对话里**，司机把末班车的门又打开了。只用同一个名字就能带回三层画法。这里改变强度和呼吸速度，原词保持不变。

```canvas
{"kind":"mood","name":"留半扇","intensity":0.62,"motion":{"speed":0.78}}
```

**读书会上**，一个人可以跳过朗读，也不用解释。AI 决定给这个词更准确的含义，保留初版的颜色与构图。

```canvas
{"kind":"mood","name":"留半扇","intensity":0.52,"remember":"voice","sense":"留一点余地，也可以是不必开口的理由"}
```

**后来拍合照时**，有人得到可以不入镜的自由。新回复只需要写名字和当下的强度。

```canvas
{"kind":"mood","name":"留半扇","intensity":0.62}
```

## 转场对比

- 细微变化：`{"style":"dissolve","speed":"slow"}` —— 慢而柔；
- 常规变化：`{"style":"soft","speed":"medium"}` —— 默认；
- 强烈变化：`{"style":"burst","speed":"fast"}` —— 快 + 亮度闪；
- 放下/告别：`{"style":"ripple","speed":"medium"}` —— 从中心扩散一圈；
- 急转：`{"style":"snap","speed":"fast"}` —— 不插值。

## 动态新增情绪（v0.5 客户端已实现）

AI 在对话里随时追加情绪定义，客户端合并进会话签名；对话里折叠成「已定义 N 个情绪」，画布保持上一次的情绪，后续 mood 块可用新名字引用。

```canvas
{"kind":"define","emotions":[{"name":"被看穿","palette":{"base":"#0b0a12","core":"#e8d9ff","tone":"#9a7aa6"},"motion":{"speed":0.6,"amplitude":0.5,"rhythm":"uneven"},"form":"streak"}]}
```

## 思维模式（次）

```canvas
{"kind":"diagram","title":"一个流程","nodes":[{"id":"a","label":"开始"},{"id":"b","label":"结束"}],"edges":[{"from":"a","to":"b"}]}
```

```canvas
{"kind":"cards","title":"三个要点","cards":[{"title":"第一","body":"一句话解释。"},{"title":"第二","body":"一句话解释。"}]}
```
