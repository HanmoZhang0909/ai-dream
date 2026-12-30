// Exercise the actual host prompt and production slots, without a model or DSH installation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { apply } from '../index.js'
import { planExpressionV3 } from '../renderer/core.mjs'
import { chat, component, fenced, loadClient, nodes, textBlock } from './client-fixture.mjs'

const { canvas, fence, reads, window } = loadClient()
const model = tree => component(tree, 'MoodView')?.model
const dots = tree => nodes(tree, node => node.props['data-ai-dream-dot']).map(node => node.props)
const chips = tree => component(tree, 'SignatureBadge').chips
const warm = { kind: 'mood', name: 'warm', intensity: 0.38, form: 'ring' }
const note = fenced(warm)
const userData = { turn: 1, blocks: [textBlock(note)] }

for (const allowInlinePalette of [true, false]) {
  let prompt
  apply({
    systemPrompt: { section: section => { prompt = section.text } },
    on() {},
  }, { allowInlinePalette, calibrationEnabled: true })
  assert.doesNotMatch(prompt, /calibrat|校准|intensityBias/i)
  assert.match(prompt, /human user has read-only access/i)
  assert.match(prompt, /Viewing and replay need no permission/)
  assert.match(prompt, /"remember":"voice"/)
  assert.match(prompt, /answer in plain text only for that turn/i)
  assert.match(prompt, /Only the assistant authors Dream/)
  assert.match(prompt, /motion ON THE LAYER/)
  const examples = Array.from(prompt.matchAll(/^```canvas\n(.*)\n```$/gm))
  assert.equal(examples.length, 1, 'the model sees one complete example')
  const example = JSON.parse(examples[0][1])
  assert.equal(Boolean(example.palette), allowInlinePalette)
  assert.equal(model(canvas(chat(prompt))).intensity, example.intensity)
  assert.equal(fence({ code: examples[0][1] }).children[0].type, 'button')
}

// A user, a tool or a quoted block cannot set the expression, even on a fresh tab.
for (const kind of ['user', 'user-message', 'tool-result', 'system']) {
  const view = canvas({
    ...chat({ kind, data: userData }),
    legacy: { nodes: [{ kind, ...userData }] },
  })
  assert.equal(view.props['data-ai-dream-empty'], '1')
  assert.equal(dots(view).length, 0)
}
const view = canvas(chat(note, { kind: 'user', data: userData }), { config: { calibrationEnabled: true, intensityBias: 0.4 } })
assert.equal(model(view).intensity, 0.38)
assert.equal(view.props['data-ai-dream-form'], 'ring')
assert.equal(view.props['data-ai-dream-partial'], '0')
assert.deepEqual(dots(view).map(dot => dot['data-ai-dream-dot']), ['1'])
const buttons = nodes(view, node => node.type === 'button')
assert.ok(buttons.every(({ props }) => props['data-ai-dream-dot'] || props['data-ai-dream-dismiss']))
assert.equal(nodes(view, node => ['textarea', 'input', 'select'].includes(node.type)).length, 0)
assert.equal(window.__AI_DREAM_SET_V3, undefined)
assert.equal(dots(canvas(chat(note), { config: { replayEnabled: false } })).length, 0)
assert.deepEqual([...new Set(reads)], ['ai-dream:onboarded:v1'])

// Mirror a real DSH exchange. A direct copy in the assistant's answer must
// remain an example, even when mirrored in the legacy snapshot or streaming.
const human = (text, turn = 1, kind = 'user') => ({
  kind, location: { turn: { turn } }, data: { content: [{ type: 'text', text }] },
})
const answer = (text, turn = 1, status = 'done') => ({
  kind: 'assistant-step', data: { turn, status, blocks: [textBlock(text)] },
})
const copy = JSON.stringify({ form: 'ring', name: 'warm', kind: 'mood', intensity: 0.38, schema: 2 }, null, 2)
const echo = ['```canvas', copy, '```'].join('\n')
const next = fenced({ kind: 'mood', name: 'curious', form: 'rain' })
for (const input of [note, note.replace('canvas', 'json'), '设置画布 ' + JSON.stringify(warm)]) {
  const snapshot = {
    ...chat(human(input), answer(echo)),
    legacy: { nodes: [{ kind: 'assistant', blocks: [textBlock(echo)] }] },
  }
  const result = canvas(snapshot)
  assert.equal(result.props['data-ai-dream-empty'], '1')
  assert.equal(dots(result).length, 0)
  assert.equal(fence({ code: copy, useChat: fn => fn(snapshot), children: 'quoted' }), 'quoted')
  assert.equal(model(canvas(chat(human(input), answer(next)))).name, 'curious', 'a different assistant expression is allowed')
  assert.deepEqual(dots(canvas(chat(human(input), answer(echo), human('继续', 2), answer(echo, 2))))
    .map(dot => dot['data-ai-dream-dot']), ['2'], 'a quote does not ban a future choice')
}
const prior = chat(answer(next), human(note, 2, 'steering'))
for (const partial of [echo.slice(0, -5), echo]) {
  assert.equal(model(canvas({ ...prior, legacy: { partial: { turn: 2, blocks: [textBlock(partial)] } } })).name, 'curious')
  const ongoing = canvas(chat(answer(next), human(note, 2), answer(partial, 2, 'running')))
  assert.equal(model(ongoing).name, 'curious')
  assert.equal(ongoing.props['data-ai-dream-partial'], '0')
}
assert.equal(canvas({ legacy: { nodes: [
  { kind: 'user', ...human(note).data }, { kind: 'assistant', ...answer(echo).data },
] } }).props['data-ai-dream-empty'], '1')
assert.equal(canvas({ legacy: { partial: { kind: 'user', ...userData } } }).props['data-ai-dream-empty'], '1')
assert.equal(model(canvas(chat(answer(next.slice(0, -4), 1, 'running')))).partial, true)

const name = '虚惊回甘'
const definition = { name, palette: { core: '#12bbbb' }, form: 'streak' }
const added = fenced({ kind: 'define', emotions: [definition] })
const reference = fenced({ kind: 'mood', name })
const wire = { emotions: [{ name: '晴', palette: { core: '#ffa' }, form: 'cloud' }] }
const options = { wire, id: 'first' }
assert.equal(chips(canvas(chat(human(added), answer(added)), options)).length, 1, 'a copied definition cannot change the vocabulary')
const defined = canvas(chat(note, added), options)
assert.equal(model(defined).name, 'warm')
assert.deepEqual(Array.from(chips(defined), chip => chip.name), ['晴', name])
assert.equal(dots(defined).length, 1)
const recalled = canvas(chat(note, added, reference), options)
assert.equal(model(recalled).colors.core, '#12bbbb')
assert.equal(model(recalled).nebula.pattern, 'streak')
assert.equal(dots(recalled).length, 2)
assert.equal(chips(canvas(chat(), { id: 'other', wire })).length, 1)
assert.notEqual(model(canvas(chat(reference), { id: 'other' })).colors.core, '#12bbbb')
assert.notEqual(model(canvas(chat(reference, added), options)).colors.core, '#12bbbb', 'no retroactive definition')
const full = { emotions: Array.from({ length: 12 }, (_, i) => ({ ...definition, name: String(i) })) }
const recent = chips(canvas(chat(added), { wire: full }))
assert.equal(recent.length, 13, 'the original twelve words keep their places alongside the new one')
assert.equal(recent.at(-1).name, name)
const restricted = { config: { allowInlinePalette: false, defaultIntensity: 0.24 } }
const unsigned = { kind: 'mood', name: 'other', palette: { core: '#a12345' } }
const fallback = model(canvas(chat(fenced(unsigned)), restricted))
assert.notEqual(fallback.colors.core, '#a12345')
assert.equal(fallback.intensity, 0.24)
assert.equal(model(canvas(chat(reference))).intensity, 0.6, 'config is scoped to one canvas')
const custom = { ...unsigned, name, layers: [{ primitive: 'ring' }] }
assert.equal(component(canvas(chat(added, fenced(custom)), restricted), 'V3Scene').plan.palette.core, definition.palette.core)

// Compare real zero-build plans to the portable renderer. A string check for a
// data attribute alone missed these fields being dropped before the view.
for (const file of fs.readdirSync(new URL('../examples/v3/', import.meta.url)).filter(name => name.endsWith('.json'))) {
  const spec = JSON.parse(fs.readFileSync(new URL('../examples/v3/' + file, import.meta.url)))
  const tree = canvas(chat(fenced(spec)))
  if (!spec.layers?.length) {
    assert.equal(model(tree).kind, 'mood')
    continue
  }
  const plan = structuredClone(component(tree, 'V3Scene').plan)
  const expected = planExpressionV3(spec)
  assert.equal(plan.tier, expected.tier, file)
  assert.deepEqual(plan.afterglow, expected.afterglow, file)
  assert.equal(plan.keyframes?.length, expected.keyframes?.length, file)
  assert.equal(plan.layers.length, expected.layers.length, file)
  for (const [i, layer] of plan.layers.entries()) {
    const other = expected.layers[i]
    assert.deepEqual(layer, other, file + ' layer ' + i)
  }
}
assert.equal(model(canvas(chat(fenced({ ...warm, layers: [], keyframes: [] })))).name, 'warm')
{
  const sample = { ...warm, layers: [
    { primitive: 'band', direction: { lean: -18 }, offset: [0.25, -0.1] },
    { primitive: 'haze', paletteSlot: 'spectrum0' },
  ], palette: { tone: '#777ccc', spectrum: ['#44cc65', '#ffeab3'] } }
  const scene = nodes(canvas(chat(fenced(sample))), n => n.type.name === 'V3Scene')[0]
  const groups = nodes(scene.type(scene.props), n => n.props['data-ai-dream-v3-layer'] != null)
  assert.equal(groups[0].props['data-ai-dream-v3-direction'], 'lean')
  assert.match(groups[0].props.style.transform, /translate\(25\.00%, -10\.00%\)/)
  assert.match(groups[1].props.style.background, /#44cc65/)
}
// A retry loop previously left every node at depth zero (a 1914px-wide row).
const flow = {
  kind: 'diagram',
  nodes: [...'abcdefghij'].map(id => ({ id, label: id })),
  edges: ['ab', 'bc', 'bj', 'cd', 'cj', 'de', 'di', 'ef', 'eh', 'hi', 'ij', 'fg', 'ja']
    .map(([from, to]) => ({ from, to })),
}
for (const count of [12, 13]) {
  const tree = canvas(chat(fenced({ ...flow, edges: flow.edges.slice(0, count) })))
  const diagram = nodes(tree, node => node.type.name === 'DiagramView')[0]
  const svg = diagram.type(diagram.props)
  const rects = nodes(svg, node => node.type === 'rect')
  const edges = nodes(svg, node => node.type === 'path' && node.props.markerEnd)
  const [, , width] = nodes(svg, node => node.type === 'svg')[0].props.viewBox.split(' ').map(Number)
  assert.equal(edges.length, count)
  assert.equal(rects.length, 10)
  assert.equal(new Set(rects.map(rect => rect.props.y)).size, 8)
  assert.ok(width <= 646)
  if (count === 13) assert.match(edges.at(-1).props.d, / H .* V .* H /, 'route retry outside the nodes')
}
console.log('client checks OK (assistant-only feed, vocabulary, session isolation, v3, cyclic diagrams)')
