// Same messages through the host's dynamic context and the distributed DSH
// client. These must agree on which model spoke and which palette was visible.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolveConfig } from '../index.js'
import { fixture as hostFixture, sigs, testSession, waitFor } from './host-fixture.mjs'
import { advanceVoices, emptyVoices, loadProfile, profilePath, routeKey, saveProfile, voiceView } from '../host/profile.mjs'
import { expressionMemory } from '../host/memory.mjs'
import { evolveMood, layerOpacity, normalizeMood, normalizeStyle, pulseTarget, pulseWave, rememberMood, VOICE_MOTIFS } from '../renderer/core.mjs'
import { chat, fenced, loadClient, component, nodes } from './client-fixture.mjs'

const a = { provider: 'p', model: 'same' }
const b = { provider: 'q', model: 'same' }
const c = { provider: 'p', model: 'elsewhere' }
const emotion = (name, color) => ({ name, palette: { core: color, base: '#090a14', tone: '#aedeed' }, form: 'ring', motion: { speed: 0.6, amplitude: 0.3, rhythm: 'uneven' } })
const profile = (model, motif = 'ribbons', color = '#cc9900') => ({
  version: 2, model, style: { motif, name: motif + ' voice', accent: color, angle: -24, period: 13, carry: 0.25, density: 5 },
  emotions: ['one', 'two', 'three'].map(name => emotion(name, color)),
})
const first = profile(a)
const other = profile(b, 'petals', '#0099cc')
const mood = options => ({ kind: 'mood', ...options })
const input = (route, turn, raw) => ({
  type: 'assistant/message',
  data: { turn, message: { source: { kind: 'model', ...route }, content: [{ type: 'text', text: typeof raw === 'string' ? raw : fenced(raw) }] } },
})
const signature = data => ({ type: 'plugin:ai-dream/signature', data })
const selection = data => ({ type: 'model/selection', data })
const start = turn => ({ type: 'turn/start', data: { turn } })
const human = text => ({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } })
const wireFor = events => voiceView(events.reduce(advanceVoices, emptyVoices()))
const readMemory = (events, who, signature) => {
  const text = expressionMemory(events, who, signature, resolveConfig())
  return text && JSON.parse(text.split('\n').at(-1))
}
const portrait = mood({ name: 'one', intensity: 0.72, trace: 0.14, layers: [{ primitive: 'ring', motion: { breath: { rate: 0.11 } } }, { primitive: 'band' }] })
const away = mood({ name: 'rainy', form: 'rain', carry: 0.5, intensity: 0.4, palette: { core: '#0099cc' } })
const again = mood({ recall: 'one' })
const { canvas } = loadClient()
const state = tree => tree.props
const basic = tree => component(tree, 'MoodView')?.model
const plan = tree => component(tree, 'V3Scene')?.plan
const badge = tree => component(tree, 'SignatureBadge')
const events = [selection(a), signature(first), start(1), input(a, 1, portrait),
  selection(b), signature(other), start(2), input(b, 2, mood({ name: 'one', carry: 1, keepLayers: true })),
  selection(a), start(3), input(a, 3, away), start(4), input(a, 4, 'silence'), start(5), input(a, 5, again)]
const conversation = messages => canvas(chat(...messages.map(fenced)), { wire: wireFor(events) })
const bMood = mood({ name: 'one', carry: 1, keepLayers: true })
const before = conversation([portrait])
const switched = conversation([portrait, bMood])
const resumed = conversation([portrait, bMood, away])
const recalled = conversation([portrait, bMood, away, { kind: 'cards', cards: [{ title: 'item' }] }, again])
assert.equal(plan(before).layers.length, 2)
assert.equal(basic(switched).colors.core, '#0099cc')
assert.equal(basic(switched).carry, 0)
assert.equal(badge(switched).voice.motif, 'petals')
assert.equal(basic(resumed).colors.core, '#669966')
assert.equal(basic(resumed).intensity, 0.4)
assert.equal(basic(resumed).motion.speed, 0.8)
assert.equal(badge(resumed).voice.motif, 'ribbons')
assert.equal(state(recalled)['data-ai-dream-recalled'], 'one')
assert.equal(state(recalled)['data-ai-dream-carry'], '0')
assert.deepEqual(plan(recalled), plan(before))
assert.equal(component(recalled, 'SignatureTrace').model.trace, 0.14)
assert.equal(readMemory(events.slice(0, -1), a, first).recent.at(-1).core, '#669966')
assert.equal(readMemory(events.slice(0, -1), a, first).silentTurns, 1)
assert.deepEqual(readMemory(events, a, first).recent.at(-1).layers, ['ring', 'band'])
assert.deepEqual(readMemory(events, b, other).recallable, ['one'])
assert.equal(readMemory(events, c, other), '')
assert.equal(readMemory(events, a, first).recent.at(-1).core, plan(recalled).palette.core)
assert.equal(wireFor([...events, signature(other)]).active, routeKey(a), 'late generation cannot change the active model')

{
  const stable = [portrait, { kind: 'cards', cards: [{ title: 'help' }] }, mood({ name: 'next', keepLayers: true, carry: 1, intensity: 0.31 })]
  const render = (...blocks) => canvas(chat(...blocks.map(fenced)), { wire: first })
  const after = render(...stable)
  assert.deepEqual(plan(after).layers, plan(before).layers)
  assert.equal(plan(after).intensity, 0.31)
  assert.equal(plan(after).palette.core, '#cc9900')
  assert.equal(state(after)['data-ai-dream-kept'], '1')
  const clockOf = tree => component(tree, 'SignatureTrace').model.compositionTurn
  assert.equal(clockOf(before), clockOf(after))
  assert.notEqual(clockOf(recalled), clockOf(before))
  const broken = render(portrait, { ...away, carry: 0, trace: 0 })
  assert.equal(basic(broken).colors.core, '#0099cc')
  assert.equal(component(broken, 'SignatureTrace'), undefined)
  assert.equal(plan(broken), undefined)
  const reinterpret = render(portrait, away, { ...again, name: 'new', keepLayers: false, intensity: 0.25, palette: { core: '#fedcba' } })
  assert.equal(plan(reinterpret), undefined)
  assert.equal(basic(reinterpret).name, 'new')
  assert.equal(basic(reinterpret).colors.core, '#fedcba')
  assert.equal(basic(reinterpret).intensity, 0.25)
  assert.equal(basic(reinterpret).motion.rhythm, 'uneven')
  assert.equal(basic(reinterpret).nebula.pattern, 'ring')
  assert.equal(basic(render({ ...again, recall: 'missing' })).recalled, undefined)
  const newLayers = [{ primitive: 'haze' }]
  assert.equal(plan(render(portrait, { ...again, layers: newLayers })).layers[0].primitive, 'haze')
  assert.equal(plan(render(portrait, { ...away, keepLayers: true, layers: newLayers })).layers.length, 1)
  const old = canvas(chat(fenced(portrait), fenced({ ...away, carry: undefined })), { wire: { ...first, styleFrom: 3 } })
  assert.equal(basic(old).voice, undefined)
  assert.equal(basic(old).carry, 0)
  const modern = render(portrait, { ...away, carry: undefined })
  assert.equal(basic(modern).carry, first.style.carry)
  const disabled = canvas(chat(fenced(portrait)), { wire: first, config: { signatureEnabled: false } })
  assert.equal(state(disabled)['data-ai-dream-voice'], undefined)
  assert.notEqual(plan(disabled).palette.core, '#cc9900')
  const locked = canvas(chat(fenced(portrait), fenced({ ...again, palette: { core: '#f00' } })), {
    wire: first, config: { allowInlinePalette: false },
  })
  assert.equal(plan(locked).palette.core, '#cc9900')
}

{
  const book = new Map()
  for (let i = 0; i < 10; i++) rememberMood(book, normalizeMood({ name: 'frame' + i }))
  assert.equal(book.size, 8)
  assert.equal(book.has('frame1'), false)
  rememberMood(book, { ...normalizeMood({ name: 'draft' }), partial: true })
  rememberMood(book, normalizeMood({ name: 'frame2', intensity: 0.3 }))
  assert.equal([...book.keys()].at(-1), 'frame2')
  assert.equal(book.has('draft'), false)
  const prior = normalizeMood({ intensity: 0.8, palette: { core: '#cee' } })
  const recalled = evolveMood(normalizeMood({}), { recall: 'frame2' }, prior, first.style, book)
  assert.equal(recalled.intensity, 0.3)
  assert.equal(recalled.carry, 0)
  assert.equal(evolveMood(normalizeMood({}), { carry: 5 }, prior, null).colors.core, '#cee')
  assert.equal(evolveMood(normalizeMood({}), { carry: -1 }, prior, null).carry, 0)
  assert.equal(evolveMood(normalizeMood({}), {}, prior, null).carry, 0)
  assert.equal(normalizeStyle({ motif: 'none' }), null)
  assert.deepEqual(normalizeStyle({ motif: 'orbits', name: '\u0000\t', angle: 300, density: 250, period: -80, carry: 50, accent: 'invalid' }),
    { motif: 'orbits', name: 'orbits', angle: 180, density: 12, period: 5, carry: 0.5, accent: '#d6daff' })
  assert.ok(layerOpacity(0.63, 1) > layerOpacity(0.63, 0.3))
  assert.notEqual(pulseWave(0.7, 'uneven'), pulseWave(0.7, 'breathing'))
  assert.equal(pulseTarget({ rhythm: 'uneven', speed: 1, amplitude: 0.4 }, { pulse: 'steady' }, 0.6).rhythm, 'steady')
  for (const motif of VOICE_MOTIFS) {
    const tree = canvas(chat(fenced(portrait)), { wire: profile(a, motif) })
    const trace = nodes(tree, n => n.type.name === 'SignatureTrace')[0]
    const svg = trace.type(trace.props)
    assert.equal(svg.type, 'svg')
    assert.equal(svg.props['aria-hidden'], true)
    assert.equal(svg.props['data-ai-dream-trace'], motif)
    const type = { ribbons: 'path', orbits: 'ellipse', constellation: 'polyline', petals: 'path' }[motif]
    assert.ok(nodes(svg, n => n.type === type).length >= first.style.density)
    assert.doesNotMatch(JSON.stringify(svg), /NaN|Infinity|undefined/)
  }
}

// Retiming is reflected in the rendered layers and the next model context.
{
  const render = (...raw) => canvas(chat(...raw.map(fenced)), { wire: first })
  const coast = mood({ name: 'continue', keepLayers: true })
  const speedUp = mood({ name: 'hurry', motion: { speed: 1.8 }, keepLayers: true, carry: 0.5 })
  const end = render(portrait, coast, speedUp)
  assert.equal(plan(before).tempo, 0.6)
  assert.equal(plan(render(portrait, coast)).tempo, 0.6)
  assert.equal(plan(end).tempo, 1.2)
  assert.equal(plan(render(portrait, coast, speedUp, again)).tempo, 0.6)
  const last = readMemory([input(a, 1, portrait), input(a, 2, coast), input(a, 3, speedUp)], a, first).recent.at(-1)
  assert.equal(last.speed, plan(end).tempo)
  const blink = mood({ name: 'blink', motion: { speed: 2 }, layers: [
    { primitive: 'particles', motion: { flicker: { rate: 3 } } },
  ] })
  assert.equal(plan(render(blink)).tempo, 1)
  assert.equal(readMemory([input(a, 1, blink)], a, first).recent[0].speed, 1)
}

// A model may coin a reusable term in the same turn as it paints it.
// A learned term outlives the short recall list and stays out of other chats.
{
  const teach = { ...portrait, name: '潮线', palette: { core: '#bb7755' }, remember: true, trace: 0.33, form: 'streak', motion: { rhythm: 'uneven' } }
  const more = Array.from({ length: 9 }, (_, i) => mood({ name: 'day' + i, form: 'rain' }))
  const say = mood({ name: '潮线', intensity: 0.42, carry: 0 })
  const blocks = [teach, ...more, say]
  const memoryEvents = blocks.flatMap((raw, i) => [start(i + 1), input(a, i + 1, raw)])
  const mem = readMemory(memoryEvents.slice(0, -2), a, first)
  assert.equal(mem.recallable.includes('潮线'), false)
  assert.deepEqual(mem.learned, [['潮线', ['ring', 'band']]])
  assert.equal(mem.vocabulary.at(-1)[2], '#bb7755')
  const render = (...blocks) => canvas(chat(...blocks.map(fenced)), { wire: first })
  const growing = Array.from({ length: 16 }, (_, i) => ({ ...teach, name: 'word' + i }))
  const full = render(...growing)
  const many = readMemory(growing.map((raw, i) => input(a, i + 1, raw)), a, first)
  assert.equal(many.signatureCount, 3)
  assert.equal(many.learned.length, 12)
  assert.equal(many.learned[0][0], 'word4')
  assert.equal(many.vocabulary.length, 15)
  assert.deepEqual(Array.from(badge(full).chips, chip => chip.name), many.vocabulary.map(row => row[0]))
  const shadow = render({ ...teach, name: 'one' })
  assert.equal(badge(shadow).chips.length, 3)
  assert.equal(badge(shadow).baseCount, 2)
  assert.equal(badge(shadow).chips.at(-1).name, 'one')
  const original = render(teach)
  const spoken = render(...blocks)
  assert.equal(state(original)['data-ai-dream-remembered'], '1')
  assert.equal(state(spoken)['data-ai-dream-template'], '1')
  assert.equal(state(spoken)['data-ai-dream-recalled'], undefined)
  assert.equal(plan(spoken).intensity, 0.42)
  assert.equal(plan(spoken).palette.core, '#bb7755')
  assert.equal(component(spoken, 'SignatureTrace').model.trace, 0.33)
  assert.equal(badge(spoken).chips.at(-1).learnedLayers, 2)
  assert.equal(badge(spoken).chips.length, first.emotions.length + 1)
  assert.deepEqual(plan(spoken).layers, plan(original).layers)
  assert.deepEqual(readMemory(memoryEvents, a, first).recent.at(-1).layers, ['ring', 'band'])
  assert.equal(readMemory(memoryEvents, b, other).learned, undefined)
  // DSH Flash chose both "name" and "recall" when the original moment
  // was already outside the recall window. A bare recall is also useful.
  for (const extra of [{ recall: '潮线' }, { name: '潮线', recall: '潮线' }]) {
    const echo = mood(extra)
    const replay = render(teach, ...more, echo)
    assert.equal(state(replay)['data-ai-dream-template'], '1')
    assert.equal(state(replay)['data-ai-dream-recalled'], undefined)
    assert.equal(state(replay)['data-ai-dream-remembered'], undefined)
    assert.deepEqual(plan(replay).layers, plan(original).layers)
    const after = readMemory([...memoryEvents.slice(0, -1), input(a, 11, echo)], a, first)
    assert.equal(after.recent.at(-1).core, plan(replay).palette.core)
    assert.equal(after.recent.at(-1).name, '潮线')
  }
  assert.equal(plan(render(say)), undefined)
  assert.equal(plan(render({ ...teach, remember: false }, say)), undefined)
  assert.equal(plan(render(teach, { ...say, keepLayers: false })), undefined)
  assert.equal(plan(render(teach, { ...say, layers: [{ primitive: 'lines' }] })).layers[0].primitive, 'lines')
  assert.equal(plan(render(teach, { kind: 'define', emotions: [emotion('潮线', '#ccc')] }, say)), undefined)
  assert.equal(state(render({ ...teach, name: undefined }))['data-ai-dream-remembered'], undefined)
  const humanCopy = { kind: 'user', data: { turn: 2, content: [{ type: 'text', text: fenced(teach) }] } }
  const copied = canvas(chat(humanCopy, fenced(teach), fenced(say)), { wire: first })
  assert.equal(plan(copied), undefined)
  assert.equal(badge(copied).chips.length, first.emotions.length)
}

// Only finished expressions can become the next model context.
{
  const ghost = input(a, 2, mood({ name: 'cancelled' }))
  ghost.data.interrupted = true
  const omit = mood({ name: 'example' })
  const typing = input(a, 4, 'private reply')
  typing.data.message.content.push({ type: 'reasoning', text: fenced(omit) })
  const ownTerm = { kind: 'define', emotions: [emotion('wind', '#112233')] }
  const rows = [start(1), input(a, 1, portrait), start(2), ghost, start(3), human(fenced(omit)), input(a, 3, omit),
    start(4), typing, start(5), input(b, 5, ownTerm), start(6), input(a, 6, 'not a fence ' + fenced(omit)), start(7)]
  const clean = readMemory(rows, a, first)
  assert.deepEqual(clean.recallable, ['one'])
  assert.equal(clean.silentTurns, 5)
  assert.doesNotMatch(JSON.stringify(clean), /example|private|cancelled|wind/)
  const late = readMemory([...rows, input(a, 7, ownTerm), start(8), input(a, 8, mood({ name: 'wind', carry: 0 }))], a, first)
  assert.equal(late.vocabulary.at(-1)[0], 'wind')
  assert.equal(late.recent.at(-1).core, '#112233')
  for (let i = 7; i < 24; i++) rows.push(start(i), input(a, i, mood({ name: 'm' + i })))
  const bounded = readMemory(rows, a, first)
  assert.equal(bounded.recent.length, 3)
  assert.equal(bounded.recallable.length, 8)
  assert.equal(bounded.recallable[0], 'm16')
}

// Exercise the plugin callbacks with an in-memory DSH host and local test folder.
const fixture = (dir, settings, response = profile) => hostFixture(dir, settings, response)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-dream-voices-'))
try {
  const host = fixture(dir)
  const left = testSession(a)
  const right = testSession(a)
  const request = { type: 'request/header', data: { header: { config: a } } }
  host.publish(left)
  host.publish(left, request)
  host.publish(right)
  await waitFor(() => sigs(left).length && sigs(right).length)
  assert.equal(host.calls.length, 1)
  assert.deepEqual(host.calls[0].input, { model: a.model, language: 'Chinese' })
  assert.equal(sigs(left).length, 1)
  assert.equal(sigs(left)[0].data.styleFrom, 1)
  assert.deepEqual(sigs(left)[0].data, sigs(right)[0].data)
  assert.equal(loadProfile(dir, a).style.motif, 'ribbons')
  assert.equal(loadProfile(dir, b), null)
  assert.notEqual(profilePath(dir, a), profilePath(dir, b))
  assert.notEqual(profilePath(dir, a), profilePath(dir, c))
  assert.equal(path.dirname(profilePath(dir, { provider: 'p', model: '../a/b' })), path.join(dir, 'signatures'))
  left.events.push(input(a, 1, portrait), start(2))
  assert.match(host.context(left, a), /"recallable":\["one"\]/)
  assert.doesNotMatch(host.context(right, a), /recallable|secret42/)
  assert.doesNotMatch(fs.readFileSync(profilePath(dir, a), 'utf8'), /secret42|recent|layers|styleFrom/)
  assert.equal(host.context(left, b), '')
  left.events.push(selection(b), human('hello'))
  host.publish(left)
  await waitFor(() => sigs(left).length === 2)
  assert.equal(sigs(left).at(-1).data.styleFrom, 2)
  assert.deepEqual(host.calls[1].input, { model: b.model, language: 'English' })
  assert.doesNotMatch(host.context(left, b), /recallable/)
  assert.equal(loadProfile(dir, b).model.provider, 'q')
  assert.equal(fs.readdirSync(path.join(dir, 'signatures')).length, 2)
  assert.deepEqual(host.warnings, [])

  const reused = testSession(a)
  const restart = fixture(dir)
  assert.match(restart.context(reused, a), /ribbons/)
  restart.publish(reused)
  await waitFor(() => sigs(reused).length)
  assert.equal(restart.calls.length, 0)
  assert.doesNotMatch(restart.context(reused, a), /recallable/)
  const local = fixture(dir, { reuseSignature: false }, () => profile(a, 'constellation'))
  const fresh = testSession(a)
  assert.equal(local.context(fresh, a), '')
  local.publish(fresh)
  await waitFor(() => sigs(fresh).length)
  assert.equal(sigs(fresh)[0].data.style.motif, 'constellation')
  assert.equal(loadProfile(dir, a).style.motif, 'ribbons')
  const off = fixture(dir, { signatureEnabled: false })
  off.publish(fresh)
  assert.equal(off.context(fresh, a), '')
  assert.equal(off.calls.length, 0)
  const helper = testSession(c)
  helper.header.origin = 'subagent'
  restart.publish(helper)
  assert.equal(restart.calls.length, 0)

  const old = { ...profile(c), style: undefined, version: 1 }
  const oldFile = profilePath(dir)
  fs.writeFileSync(oldFile, JSON.stringify(old))
  assert.equal(loadProfile(dir, c).version, 1)
  assert.equal(loadProfile(dir, { provider: b.provider, model: c.model }), null)
  const preserved = fixture(dir, {}, () => ({ style: { motif: 'petals' } }))
  const oldChat = testSession(c)
  preserved.publish(oldChat)
  await waitFor(() => sigs(oldChat).length)
  assert.deepEqual(preserved.calls[0].input.existingVocabulary, old.emotions.map(e => [e.name, e.form, e.palette.core]))
  assert.equal(fs.readFileSync(oldFile, 'utf8'), JSON.stringify(old))
  assert.equal(loadProfile(dir, c).style.motif, 'petals')
  assert.equal(saveProfile(dir, { ...first, emotions: first.emotions.slice(0, 2) }), null)
  const broken = fixture(dir, { reuseSignature: false }, () => ({}))
  const attempt = testSession(a)
  broken.publish(attempt)
  await waitFor(() => broken.warnings.length)
  assert.equal(sigs(attempt).length, 0)
  assert.equal(broken.context(attempt, a), '')
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log('AI visual language, per-model memory and DSH lifecycle checks OK')
