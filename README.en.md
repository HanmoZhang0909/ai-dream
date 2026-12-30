# AI Dream

**A shape for every feeling.**　[简体中文](README.md) · English

[![CI](https://github.com/HanmoZhang0909/ai-dream/actions/workflows/ci.yml/badge.svg)](https://github.com/HanmoZhang0909/ai-dream/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/dsh-ai-dream?label=npm)](https://www.npmjs.com/package/dsh-ai-dream) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

AI Dream gives models a canvas in the right sidebar of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) Web. As you chat, a model can add light, colour and movement to a reply. It chooses what to draw and when to let the words stand alone.

**How would two models draw the same moment?**

> One afternoon I dug out an old radio. Through the static came the opening bars of a song I hadn’t heard in years.

![Two DSH Web recordings. Flash draws fine orbits around a golden ring on the left. Pro sends thin ribbons through an amber ring on the right.](docs/model-voices.webp)

On the left, DeepSeek-V4.1-Flash called the scene [旧午后, “An afternoon long ago”](docs/screenshot-voice-flash.png). Seven fine orbits circle the light. On the right, DeepSeek-V4-Pro chose [旧频, “An old frequency”](docs/screenshot-voice-pro.png). Seven ribbons run through the centre. We recorded separate DSH Web conversations. Each model chose its own linework and rhythm.

[See six live examples](https://hanmozhang0909.github.io/ai-dream/gallery.html) · [Quick start](#quick-start) · [Four editions of one word](#four-editions-of-one-word) · [Memory and privacy](#memory-and-privacy) · [Development and testing](#development-and-testing)

## Quick start

> **Install `main` for the cross-chat vocabulary and read-only canvas shown here.** [npm](https://www.npmjs.com/package/dsh-ai-dream) and the [market index](docs/index.json) currently point to `3.0.10`. See [unreleased changes](CHANGELOG.md#unreleased) for the differences.

You’ll need Node.js 24 or later and DSH Web. The minimum declared DSH version is `0.2.2-rc.3`, which we used for these tests. The plugin runs directly from the repository without a build or a separate `npm install`.

1. Run `dsh web` in a terminal, or open **Plugins** if DSH Web is already running.
2. In **Add plugin**, enter `github:HanmoZhang0909/ai-dream#main`. You can also use a local checkout as described below.
3. Refresh when prompted. Open **AI Dream** from the right sidebar or select **已更新到 Dream** (“Updated in Dream”) under a reply.
4. Start a chat. Try “I almost squashed my first clay cup because the rim came out crooked.” Then add “My teacher showed me the dent was just the right size for my thumb.” Watch for a shift in the drawing.

<details>
<summary>Install from a local directory, npm or Discover</summary>

**Local checkout** is useful for trying changes as you develop.

```bash
git clone https://github.com/HanmoZhang0909/ai-dream.git
cd ai-dream
node -p "process.cwd()"
```

Give the absolute path printed by the last command to **Plugins → Add plugin**. The folder should contain `package.json` and `cordis.patch.yml`. If you already have a checkout, use its root directory.

**For the npm release**, enter `dsh-ai-dream` in Add plugin. With **Discover** enabled, you can also add `https://hanmozhang0909.github.io/ai-dream/index.json` via **Add index source**. The index pins a Git commit for each release.

</details>

### Around the sidebar

| Where to look | What you’ll find |
| --- | --- |
| Canvas | A faint light waits for the first scene. The model can draw a cloud, ring, streak, spiral, rain or fog, or compose several layers. The basic glow settles over time. |
| 情绪词表 · Vocabulary | The top-right panel shows the signature, motif and period. It groups lasting words and their meanings and editions separately from words for this chat. |
| Dots along the bottom | Revisit the last eight visible expressions. Scroll the chat to revisit earlier loaded turns. Select **回到最新** to go live again. |
| Chat | A preview may appear during generation. The completed block folds into a small link. Models can also use diagrams or cards to explain a structure. |

**The canvas is read-only.** You can view the vocabulary and replay scenes. Pasting parameters cannot set a scene. Viewing and replay send no feedback to the model. The visuals show what the model chose to express and cannot measure its internal state.

Press `Tab` to reach the dots, `←` / `→` to move, `Home` / `End` to jump to either end, and `Enter` or Space to replay. Press `Esc` to close the vocabulary or leave replay when the canvas has focus.

[Waiting](docs/screenshot-empty.png) · [Live canvas](docs/screenshot-live.png) · [Rain](docs/screenshot-rain.png) · [Replay](docs/screenshot-replay.png)

## Four editions of one word

A cobbler was closing up. Seeing someone running towards the shop, boots in hand and a sole coming loose, he raised the shutter a little. Flash called the feeling **留半扇** (“leave the door half open”). It drew a haze, a band of light and a ring, then chose to keep the word.

We told other stories in separate chats without supplying the word or specifying where the light should go. Flash kept revisiting the design.

![DSH captures of editions one, three and four. The band moves to the right, then comes closer to the ring.](docs/word-evolution.png)

| Story | How Flash defined the word, translated | What changed |
| --- | --- | --- |
| [1 · The cobbler](docs/screenshot-word-first.png) | Quietly nudging the last bit of room your way | A haze, a warm band and a ring formed the original design. |
| [2 · The reading group](docs/screenshot-word-second.png) | A little room can also mean having no need to speak | Someone could skip reading aloud. Only the meaning changed. |
| [3 · The hallway](docs/screenshot-word-third.png) | Giving space includes stepping away. You can be there without standing guard. | A visitor gave a friend time alone. The band moved right by 20% of the canvas width. |
| [4 · “Don’t go far”](docs/screenshot-word-fourth.png) | Step back a little and stay within her reach | The band came halfway back and brightened slightly. The ring and haze stayed intact. |

In a later story, a student declined to go on stage at graduation. The teacher brought a chair to a quiet corner and sat down. Flash used the fourth edition. When the student noticed the teacher knitting and smiled, Flash moved the ring down and to the right. It let that change belong to the moment. The dictionary still held edition four.

Pro heard the same cobbler story and coined [未合, “Not quite closed”](docs/screenshot-word-pro.png). These are observations from specific conversations. Models can make different choices on another installation or in another chat. [Read the DSH Web test notes](docs/iterations.md).

## Memory and privacy

**A new chat can inherit a style while starting with a fresh mood history.** Within a conversation the model can carry over colour and tempo, keep particular layers, recall a scene or start again. If you switch models, each picks up its own visual history.

| What the model can use | Scope | How it works |
| --- | --- | --- |
| Signature | Shared across chats by default | The model names its style and chooses the motif, angle, density, period and initial vocabulary. |
| Recent scenes | This chat and model | The summary describes the last three mood expressions. The model can also recall scenes by their last eight distinct names. |
| Local words | This chat and model | A model can keep a design for this story, even after the scene leaves the recent list. |
| Lasting words | Up to 24 per provider and model pair | The model chooses what to keep, revise or replace. A full dictionary keeps its entries until the model makes room. Existing local words stay local unless deliberately adopted. |

In a night ferry conversation, Flash had coined nine local words. On turn 15 it chose just one to keep across chats, **掠光** (“a passing gleam”). After a DSH restart, a fresh conversation described a headlight glancing off a piano key. The name and a new intensity were enough to bring all six layers back.

[Nine local words](docs/screenshot-word-ferry14.png) → [The choice at turn 15](docs/screenshot-word-ferry15.png) → [The piano in a new chat](docs/screenshot-word-piano.png)

### What gets stored and sent

- **Local files.** DSH stores signatures and lasting designs in `signatures/` and `vocabulary/` under `~/.dsh/storages/dsh-ai-dream/` by default. Within that DSH home, personas and reasoning levels that use the same provider and model identifiers share both.
- **Model calls.** Enabling the plugin adds expression instructions to chats in that profile. A missing signature triggers an extra request to the selected model. Inputs include the model identifier, a language preference and an optional summary of older terms during upgrades. The request excludes transcript text. Failed attempts can retry.
- **Across chats.** Regular requests may include a compact summary of lasting names, meanings and designs. Adoption itself requires no additional model call. This mechanism leaves past messages, previous mood intensity and replay history in their original chat. Treat model-authored names and meanings as data that may cross chats.
- **History and controls.** Each chat records changes as they happen. Revisions, replacements and disabling reuse leave historical editions intact. Set `reuseSignature` to `false` to stop reading and writing shared files. Disable the plugin in **Plugins** to remove its prompt instructions.

## Six studies in light

[![Tidal Eye, Embers, Butterfly Dream, Rainfall, Resonance and After Sunset.](docs/gallery.png)](https://hanmozhang0909.github.io/ai-dream/gallery.html)

[Watch in a browser](https://hanmozhang0909.github.io/ai-dream/gallery.html) · [Offline preview](docs/gallery.html) · [Six original designs](examples/gallery.json)

These studies use the standalone renderer. We varied colour, position and motion within each composition, then saved the resulting designs for comparison. The DSH recordings above show actual model responses. Download and open `docs/gallery.html` to play the six studies offline, with no account or access to model memory.

## Configuration

The defaults work out of the box. For deployment settings, locate the existing `dsh-ai-dream` entry in the Web profile’s `cordis.patch.yml`, usually `~/.dsh/profiles/web/cordis.patch.yml`. Add or merge the `config` section on that entry to avoid registering the plugin twice.

```yaml
- id: ai-canvas
  name: dsh-ai-dream
  config:
    reuseSignature: false
```

This example turns off cross-chat file access for signatures and lasting words. Once DSH reloads the configuration, the next message in a chat carries the settings to the client.

<details>
<summary>All eight settings and defaults</summary>

| Setting | Default | Effect |
| --- | --- | --- |
| `signatureEnabled` | `true` | Prepare and use model signatures. Turning this off also stops file access for lasting words. |
| `reuseSignature` | `true` | Reuse signatures and lasting words across chats. A chat can still have its own signature with reuse off. |
| `signatureEmotions` | `8` | Number of terms requested when creating a signature, from 4 to 12. |
| `replayEnabled` | `true` | Show the timeline and enable scroll replay. Turn off to follow only the latest scene. |
| `holdSeconds` | `6` | How long the basic glow holds its state, from 1 to 60 seconds. |
| `decaySeconds` | `3` | How long the basic glow takes to settle, from 0.5 to 30 seconds. |
| `defaultIntensity` | `0.6` | Fallback when the model omits a valid intensity, from 0.2 to 1. |
| `allowInlinePalette` | `true` | Allow the model to supply colours directly in an expression. |

</details>

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing AI Dream card | Check the `web` profile and enable the plugin. Hard-refresh the page or restart DSH. Close a stale tab and reopen it from the sidebar. |
| A reply leaves the scene unchanged | The model may have chosen text alone. Check whether you’re in replay. Only valid assistant `canvas` blocks update Dream. A same-turn copy of a pasted design stays in the chat as code. |
| No lasting words | Check that you installed `main`, enabled signatures and reuse, and kept the same provider and model identifiers. Only a successfully completed main-chat reply can adopt a word. |
| No animation or missing history | The system’s reduced-motion setting stops animations. Replay is limited to loaded replies. Scroll up to load older turns. |
| Recent features missing | Check whether DSH is loading a release build. Re-enable the plugin and refresh after a client update. Restart DSH after changing host code. |

## Development and testing

`index.js` supplies DSH with the expression instructions and the current model’s visual summary. The model can append a `canvas` block to a reply. `client.js` resolves it by author and turn. `renderer/core.mjs` provides colour, layer and animation logic. The modules in `host/` manage model identity, signatures and dictionary editions.

Here is the actual block from the piano story. With 掠光 already in the dictionary, the client could reconstruct all six layers.

```canvas
{"kind":"mood","schema":2,"name":"掠光","intensity":0.62}
```

Start with a [complete layered example](examples/v3/lyrical.json) to see how a design is drawn from scratch. `remember: true` keeps a design in this chat, `remember: "voice"` requests a lasting entry, and `layerEdits` adjusts individual strokes. The [expression protocol](docs/expression-protocol.md) covers the fields and validation rules.

```bash
npm run check
node scripts/check-vocabulary-scale.mjs
node scripts/check-mcp-renderer.mjs
```

These run the main regression suite, a temporary dictionary test with 120 loads and 40 revisions, and a standalone renderer check using local Chrome. After editing `renderer/core.mjs`, `resources/ai-dream.html` or `examples/gallery.json`, run `node scripts/sync-voice.mjs --write` to refresh the client and offline gallery before testing.

| Topic | Resources |
| --- | --- |
| Goals, implementation and evidence | [Product notes](docs/product.md) · [Architecture](docs/architecture.md) · [Test notes](docs/iterations.md) |
| Layers, keyframes, diagrams and cards | [Protocol v3](docs/protocol-v3.md) · [JSON Schema](docs/protocol-v3.schema.json) · [Examples](examples/moods.md) |
| Other hosts | The [MCP prototype](docs/mcp-app.md) renders individual designs independently of DSH signatures and session memory. |
| Contributing | [Contributor guide](CONTRIBUTING.md) · [Documentation index](docs/README.md) · [Changelog](CHANGELOG.md) |

AI Dream · Artificial Intelligence Driven Real-time Emotional Ambient Medium · [MIT license](LICENSE)
