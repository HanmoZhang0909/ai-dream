// Cross-chat adoption through the real host callbacks and zero-build client.
// Each test uses isolated synthetic profiles and no network.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { advanceVoices, emptyVoices, saveProfile, voiceView, VOCABULARY_RECORD } from '../host/profile.mjs'
import { expressionMemory } from '../host/memory.mjs'
import { adoptWord, loadVocabulary, vocabularyPath, wordChanges } from '../host/vocabulary.mjs'
import { VOICE_WORD_LIMIT, layerStyleV3 } from '../renderer/core.mjs'
import { chat, component, fenced, loadClient, nodes } from './client-fixture.mjs'
import { fixture, testSession, waitFor } from './host-fixture.mjs'

const a = { model: 'dream', provider: 'local' }
const b = { ...a, provider: 'other' }
const c = { ...a, model: 'cloud' }
const profile = route => ({
  version: 2, model: route, style: { name: 'echo', motif: 'ribbons', carry: 0.25 },
  emotions: ['one', 'two', 'three'].map(name => ({ name, palette: { core: '#11eeee' } })),
})
const { canvas } = loadClient()
const read = (host, session, route = a) => JSON.parse(host.context(session, route).split('\n').at(-1))
const human = text => ({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } })
const firstWord = {
  kind: 'mood', schema: 3, name: '半弦', remember: 'voice', sense: '静默里忽然升起的暖意',
  intensity: 0.87, form: 'streak', trace: 0.29, seed: 37, variation: 0.33,
  orb: { pulse: 'steady', tone: 'cool', size: 0.32 },
  motion: { speed: 0.72, amplitude: 0.21, rhythm: 'uneven' },
  palette: { base: '#091010', core: '#eebab3', tone: '#8990da', spectrum: ['#445577', '#baaabb'] },
  layers: [
    { primitive: 'band', paletteSlot: 'tone', motion: { drift: { speed: 0.32, y: 0.04 } },
      mask: { type: 'linear', angle: -18 }, direction: { lean: 17 }, thickness: 0.47, offset: [-0.03, 0.04] },
    { primitive: 'ring', motion: { breath: { depth: 0.14, rate: 0.12 } },
      relations: [{ type: 'follow', target: 0, strength: 0.44, delay: 0.12 }] },
  ],
  keyframes: [{ at: 0, values: { scale: 0.95 } }, { at: 1, values: { scale: 1.03 }, easing: 'ease-in' }],
}
const reuse = { kind: 'mood', name: firstWord.name, intensity: 0.3 }
const revise = { ...reuse, remember: 'voice', sense: '静默里的回应', palette: { core: '#cf7766' }, carry: 0 }
const publish = (h, s, e) => { s.events.push(e); h.publish(s, e) }
const begin = (h, s, turn, text = '普通的聊天') => {
  publish(h, s, { type: 'turn/start', data: { turn } })
  publish(h, s, human(text))
}
const reply = (h, s, turn, raw, route = a, options = {}) => {
  const text = typeof raw === 'string' ? raw : fenced(raw)
  publish(h, s, { type: 'assistant/message', data: {
    turn, message: { role: 'assistant', source: { kind: 'model', ...route }, content: [{ type: 'text', text }] },
    ...options,
  } })
}
const end = (h, s, turn, kind = 'completed') => publish(h, s, { type: 'turn/end', data: { turn, reason: { kind } } })
const render = (session, ...raw) => {
  const wire = voiceView(session.events.reduce(advanceVoices, emptyVoices()))
  return canvas(chat(...raw.map(fenced)), { wire })
}
const badge = tree => component(tree, 'SignatureBadge')
const plan = tree => component(tree, 'V3Scene')?.plan
const paint = tree => {
  const scene = plan(tree)
  return JSON.stringify(scene.layers.map((layer, i) => layerStyleV3(layer, scene.palette, scene.seed, i)))
}
const words = (s, route = a) => wordChanges(s.events, route)
const open = (h, route = a, text = '普通的聊天') => {
  const s = testSession(route)
  s.events[s.events.length - 1] = human(text)
  h.publish(s)
  return s
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-dream-vocabulary-'))
try {
  for (const route of [a, b, c]) saveProfile(dir, profile(route))
  const host = fixture(dir, {}, profile)
  const left = open(host)
  const stale = open(host)
  const book = () => loadVocabulary(dir, a).words
  const local = { ...firstWord, name: '一闪', remember: true }
  reply(host, left, 1, local)
  end(host, left, 1)
  assert.equal(book().size, 0)
  begin(host, left, 2)
  reply(host, left, 2, firstWord)
  assert.equal(book().size, 0)
  end(host, left, 2)
  assert.equal(book().size, 1)
  await waitFor(() => words(left).length)
  const file = vocabularyPath(dir, a)
  const stable = fs.readFileSync(file, 'utf8')
  assert.doesNotMatch(stable, /intensity|role|content|session|prompt|recent|carry|transition|一闪|普通的聊天|secret42/)
  assert.equal(book().get(firstWord.name).edition, 1)
  assert.equal(loadVocabulary(dir, b).words.size, 0)
  assert.equal(loadVocabulary(dir, c).words.size, 0)
  assert.equal(host.calls.length, 0)
  const first = render(left, local, firstWord)
  assert.equal(badge(first).lastingCount, 1)
  assert.equal(badge(first).chips.find(word => word.name === firstWord.name).sense, firstWord.sense)
  assert.equal(badge(first).chips.at(-1).name, '一闪')
  assert.equal(plan(first).palette.core, firstWord.palette.core)

  // A model in a fresh host gets the exact design, never the last mood or intensity.
  const restart = fixture(dir, {}, profile)
  const right = testSession(a)
  const early = read(restart, right)
  assert.equal(words(right).length, 0)
  assert.equal(early.voiceWords[0][0], firstWord.name)
  assert.equal(early.voiceSlotsLeft, VOICE_WORD_LIMIT - 1)
  assert.deepEqual(early.recent, [])
  assert.equal(early.recallable, undefined)
  assert.doesNotMatch(JSON.stringify(early), /一闪|secret42|intensity|offset|keyframes/)
  restart.publish(right)
  assert.deepEqual(read(restart, right), early)
  reply(restart, right, 1, reuse)
  end(restart, right, 1)
  await waitFor(() => words(right).length)
  assert.equal(fs.readFileSync(file, 'utf8'), stable)
  const used = render(right, reuse)
  assert.equal(used.props['data-ai-dream-template'], '1')
  assert.equal(used.props['data-ai-dream-carry'], '0')
  assert.equal(plan(used).intensity, 0.3)
  assert.equal(plan(used).tempo, 0.72)
  assert.equal(plan(used).palette.core, firstWord.palette.core)
  assert.equal(plan(used).seed, firstWord.seed)
  assert.deepEqual(plan(used).layers.map(l => l.primitive).join(','), 'band,ring')
  assert.equal(plan(used).layers[1].relations[0].delay, 0.12)
  assert.equal(plan(used).layers[0].mask.angle, -18)
  assert.equal(plan(used).layers[0].angle, 17)
  assert.equal(plan(used).keyframes.length, 2)
  assert.equal(paint(used), paint(first))

  // Another conversation had already started a reply without the word.
  // It cannot silently replace a newer design, even across host instances.
  reply(host, stale, 1, revise)
  end(host, stale, 1)
  assert.equal(fs.readFileSync(file, 'utf8'), stable)
  assert.equal(words(stale).length, 0)
  begin(restart, right, 2)
  reply(restart, right, 2, revise)
  end(restart, right, 2)
  await waitFor(() => words(right).length === 2)
  assert.equal(book().get(firstWord.name).edition, 2)
  assert.equal(book().get(firstWord.name).palette.core, '#cf7766')
  assert.equal(plan(render(left, local, firstWord)).palette.core, '#eebab3')
  const newSession = open(restart)
  assert.equal(read(restart, newSession).voiceWords[0].at(-1), 2)
  assert.equal(read(host, open(host, b), b).voiceWords, undefined)
  assert.equal(read(host, open(host, c), c).voiceWords, undefined)
  begin(host, left, 3)
  assert.equal(read(host, left).voiceWords[0][1], revise.sense)
  reply(host, left, 3, { ...reuse, carry: 0 })
  end(host, left, 3)
  await waitFor(() => words(left).length === 2)
  const resumed = render(left, local, firstWord, { ...reuse, carry: 0 })
  assert.equal(plan(resumed).palette.core, '#cf7766')
  assert.equal(badge(resumed).chips.find(w => w.name === firstWord.name).edition, 2)
  assert.equal(badge(resumed).chips.length, 5)
  assert.equal(plan(resumed).layers.length, 2)
  assert.equal(restart.calls.length, 0)
  // Replay an old rendering with subsequent revisions *in the same log*.
  const saved = loadClient()
  const initial = saved.react.useState
  saved.react.useState = () => {
    saved.react.useState = initial
    return [1, () => {}]
  }
  const wire = voiceView(right.events.reduce(advanceVoices, emptyVoices()))
  const old = saved.canvas(chat(fenced(reuse), fenced(revise)), { wire })
  assert.equal(badge(old).chips.at(-1).edition, 1)
  assert.equal(badge(old).chips.at(-1).sense, firstWord.sense)
  assert.equal(paint(old), paint(first))
  const current = render(right, reuse, revise)
  assert.equal(badge(current).chips.at(-1).edition, 2)
  assert.notEqual(paint(current), paint(first))
  const opened = loadClient()
  const panel = nodes(opened.canvas(chat(fenced(reuse), fenced(revise)), { wire }), n => n.type.name === 'SignatureBadge')[0]
  opened.react.useState = () => [true, () => {}]
  const view = panel.type(panel.props)
  const selected = nodes(view, n => n.props['aria-current'] === 'true')
  assert.equal(selected.length, 1)
  assert.equal(selected[0].props['data-ai-dream-edition'], 2)
  assert.equal(selected[0].props['data-ai-dream-signature-chip'], firstWord.name)
  assert.equal(nodes(view, n => n.type === 'button').length, 2, 'view and close only')
  // Temporary colour from another scene must not leak into an edition
  // created solely to refine the meaning. A partial orb edit preserves tone.
  const away = { kind: 'mood', name: 'detour', palette: { core: '#000000' } }
  const meaning = { kind: 'mood', name: firstWord.name, sense: '更轻的暖', remember: 'voice' }
  const gloss = render(newSession, away, meaning)
  assert.equal(gloss.props['data-ai-dream-carry'], '0')
  assert.equal(plan(gloss).palette.core, '#cf7766')
  const altered = render(newSession, { ...meaning, orb: { size: 0.85 } })
  const orb = component(altered, 'SignatureTrace').model.orb
  assert.equal(orb.size, 0.85)
  assert.equal(orb.pulse, 'steady')
  assert.equal(orb.tone, 'cool')
  // Real DSH gloss, including the full-width colon that used to cause a
  // silent no-op. Revise only the meaning and replay the original edition.
  const lift = open(host, c)
  const opening = { ...firstWord, name: '未合', sense: '将合未合的边界，被沉默的坚持轻轻撑开' }
  const closing = { ...reuse, name: opening.name, remember: 'voice', sense: '边界上的停留：读懂对方后，撑开与松开同是体贴' }
  reply(host, lift, 1, opening, c)
  end(host, lift, 1)
  await waitFor(() => words(lift, c).length)
  const before = render(lift, opening)
  begin(host, lift, 2)
  reply(host, lift, 2, closing, c)
  end(host, lift, 2)
  await waitFor(() => words(lift, c).length === 2)
  const edited = read(restart, open(restart, c), c).voiceWords[0]
  assert.equal(edited[1], closing.sense)
  assert.equal(edited.at(-1), 2)
  assert.equal(paint(render(lift, opening, closing)), paint(before))
  assert.equal(words(lift, c)[0].put[0].sense, opening.sense)
  // A later author can inspect its own strokes and deliberately change
  // only one. Try a variation first, then adopt it in another session.
  assert.deepEqual(edited[6][0], ['band', 'tone', 0.7, 'at -0.03,0.04', 'lean 17°', 'drift 0.05,0.04'])
  const use = { ...reuse, name: opening.name, carry: 0 }
  const variation = {
    ...use, layerEdits: [{ index: 0, direction: 'contract', angle: -9, opacity: 0.39,
      motion: { drift: { y: -0.12 } } }],
  }
  const once = open(host, c)
  reply(host, once, 1, variation, c)
  end(host, once, 1)
  await waitFor(() => words(once, c).length)
  const changed = plan(render(once, variation))
  assert.equal(changed.layers[0].direction, 'contract')
  assert.equal(changed.layers[0].angle, -9)
  assert.equal(changed.layers[0].opacity, 0.39)
  assert.equal(changed.layers[0].motion.drift.speed, 0.32)
  assert.equal(changed.layers[0].motion.drift.y, -0.12)
  assert.equal(changed.layers[0].mask.angle, -18)
  assert.equal(changed.keyframes.length, 2)
  assert.equal(JSON.stringify(changed.layers[1]), JSON.stringify(plan(render(once, use)).layers[1]))
  assert.equal(paint(render(once, variation, use)), paint(before))
  const revision = { ...variation, remember: 'voice' }
  const modify = open(restart, c)
  assert.equal(read(restart, modify, c).voiceWords[0].at(-1), 2)
  reply(restart, modify, 1, revision, c)
  end(restart, modify, 1)
  await waitFor(() => words(modify, c).length === 2)
  const next = open(host, c)
  assert.equal(read(host, next, c).voiceWords[0].at(-1), 3)
  assert.equal(read(host, next, c).voiceWords[0][1], closing.sense)
  await waitFor(() => words(next, c).length)
  assert.equal(paint(render(next, use)), paint(render(once, variation)))
  assert.equal(paint(render(lift, opening, closing)), paint(before))
  assert.equal(plan(render(next, use)).layers[0].motion.drift.y, -0.12)
  const still = { ...use, layerEdits: [{ index: 0, direction: null, motion: { drift: null } }] }
  assert.equal(plan(render(next, still)).layers[0].direction, null)
  assert.equal(plan(render(next, still)).layers[0].motion.drift, undefined)
  // In DSH the model used schema 2 and only recall + layerEdits on a
  // subsequent turn. It did not repeat the name or the schema 3 layers.
  const recalled = {
    kind: 'mood', schema: 2, recall: opening.name, intensity: 0.7,
    layerEdits: [{ index: 1, offset: [0.04, -0.05], angle: 9, opacity: 0.42 }],
  }
  const glanced = render(next, use, recalled)
  assert.equal(glanced.props['data-ai-dream-recalled'], opening.name)
  assert.equal(plan(glanced).layers[1].offset.join(','), '0.04,-0.05')
  assert.equal(plan(glanced).layers[1].angle, 9)
  assert.equal(plan(glanced).layers[1].opacity, 0.42)
  assert.equal(plan(glanced).layers[1].relations[0].delay, 0.12)
  assert.equal(paint(render(next, use, recalled, use)), paint(render(next, use)))
  assert.equal(badge(glanced).chips.find(w => w.name === opening.name).edition, 3)
  const broken = { ...revision, sense: '应该拒绝', layerEdits: [{ index: 0, angle: 12 }, { index: 7, opacity: 0.9 }] }
  reply(host, next, 1, broken, c)
  end(host, next, 1)
  assert.equal(loadVocabulary(dir, c).revision, 3)
  assert.equal(paint(render(next, broken)), paint(render(next, use)))
  assert.equal(render(next, broken).props['data-ai-dream-remembered'], undefined)

  // A dense vocabulary still lists every meaning and primitive in order.
  // Mention a word in compact form and its full cues return next turn.
  const example = words(lift, c)[0].put[0]
  const dense = Array.from({ length: VOICE_WORD_LIMIT }, (_, i) => ({
    ...example, name: '余光' + String.fromCodePoint(0x5100 + i),
    template: { ...example.template, v3: { ...example.template.v3, layers: Array(4).fill(example.template.v3.layers).flat() } },
  }))
  const log = [{ type: VOCABULARY_RECORD, data: { turn: 1, model: c, put: dense, drop: [] } }]
  const denseContext = () => JSON.parse(expressionMemory(log, c, profile(c), {
    signatureEnabled: true, allowInlinePalette: true, defaultIntensity: 0.6,
  }).split('\n').at(-1))
  const initialRows = denseContext().voiceWords
  assert.ok(Buffer.byteLength(JSON.stringify(initialRows)) <= 8192)
  assert.deepEqual(initialRows.map(r => r[0]), dense.map(w => w.name))
  assert.ok(initialRows.every(r => r[1] === example.sense && r[6].length === 8))
  assert.ok(Array.isArray(initialRows.at(-1)[6][0]))
  const compact = initialRows.find(r => r[6][0] === 'band')
  assert.ok(compact)
  log.push({ type: 'assistant/message', data: { turn: 1, message: {
    role: 'assistant', source: { kind: 'model', ...c }, content: [{ type: 'text', text: fenced({ ...use, name: compact[0] }) }],
  } } })
  const expanded = denseContext()
  assert.deepEqual(expanded.recent[0].layers, compact[6])
  assert.ok(Array.isArray(expanded.voiceWords.find(r => r[0] === compact[0])[6][0]))
  assert.ok(Buffer.byteLength(JSON.stringify(expanded.voiceWords)) <= 8192)
  // An adoption comes from only the final, complete human-started model turn.
  const untouched = fs.readFileSync(file, 'utf8')
  const suspect = { ...firstWord, name: 'private' }
  const encoded = fenced(suspect)
  for (const test of [
    { text: encoded }, { text: fenced({ ...suspect, intensity: 0.22 }) },
    { text: '{"remember":"voice"}' },
    { result: encoded + '\n' + encoded }, { result: encoded + '\nquoted example' },
    { result: encoded.slice(0, -3) }, { end: 'cancelled' }, { end: 'failed' },
    { extra: { interrupted: true } },
    { result: { ...suspect, name: 'one' } }, { result: { ...suspect, name: 'a@example.com' } },
    { result: { ...suspect, name: '12345' } }, { result: { ...suspect, name: '。'.repeat(60) } },
    { result: { kind: 'mood', name: 'nameonly', remember: 'voice' } },
    { result: { ...suspect, retire: 'missing' } }, { result: { ...suspect, remember: true } },
    { result: { ...suspect, remember: false } }, { result: { ...suspect, remember: 'yes' } },
    { result: { ...suspect, kind: 'define' } }, { result: { ...suspect, kind: 'cards' } },
    { result: { ...suspect, retire: suspect.name } },
    { extra: { message: { role: 'assistant', source: { ...a, kind: 'plugin' }, content: [{ type: 'text', text: encoded }] } } },
    { extra: { message: { role: 'assistant', source: { ...a, kind: 'model' }, content: [{ type: 'reasoning', text: encoded }] } } },
    { extra: { message: { role: 'assistant', source: { ...a, kind: 'model' }, content: [{ type: 'text', text: encoded }, { type: 'tool-call' }] } } },
  ]) {
    const s = open(host, a, test.text)
    reply(host, s, 1, test.result ?? suspect, a, test.extra)
    end(host, s, 1, test.end)
    assert.ok(fs.readFileSync(file, 'utf8') === untouched, JSON.stringify(test).slice(0, 130))
  }
  const sub = testSession(a)
  sub.header.origin = 'subagent'
  host.publish(sub)
  assert.equal(read(host, sub).voiceWords, undefined)
  reply(host, sub, 1, suspect)
  end(host, sub, 1)
  for (const settings of [{ signatureEnabled: false }, { reuseSignature: false }]) {
    const off = fixture(dir, settings, profile)
    const s = open(off)
    assert.doesNotMatch(off.context(s, a), /半弦|voiceWords.*\[\["/)
    reply(off, s, 1, suspect)
    end(off, s, 1)
  }
  assert.equal(fs.readFileSync(file, 'utf8'), untouched)
  // One model never sees another's word in the same chat.
  const mixed = open(host)
  reply(host, mixed, 1, reuse)
  end(host, mixed, 1)
  publish(host, mixed, { type: 'model/selection', data: b })
  begin(host, mixed, 2)
  assert.equal(read(host, mixed, b).voiceWords, undefined)
  reply(host, mixed, 2, reuse, b)
  end(host, mixed, 2)
  await waitFor(() => words(mixed).length && mixed.events.some(e => e.data?.model?.provider === b.provider))
  assert.equal(plan(render(mixed, reuse, reuse)), undefined)
  publish(host, mixed, { type: 'model/selection', data: a })
  begin(host, mixed, 3)
  assert.equal(read(host, mixed).voiceWords[0][0], firstWord.name)
  reply(host, mixed, 3, reuse)
  end(host, mixed, 3)
  assert.equal(plan(render(mixed, reuse, reuse, reuse)).layers.length, 2)
  assert.equal(book().get(firstWord.name).edition, 2)

  // Malformed metadata, free-form macro keys, unsupported parameters, and
  // discussion of the story must not hitch a ride on the resolved design.
  const dirty = {
    ...suspect, name: '窗沿', sense: 'contact@example.org', title: 'story42', why: 'story42',
    layers: [
      { primitive: 'ring', blend: 'story42', paletteSlot: 'story42', mask: { type: 'story42' },
        motion: { breath: { depth: 0.1, story42: 1 }, rhythm: 'story42' },
        keyframes: [{ at: 0, values: { scale: 1, story42: 1 } }, { at: 1, easing: 'story42' }] },
      { primitive: 'macro', name: 'story42' },
    ],
    macros: { story42: { primitive: 'band', opacity: 0.31 } },
  }
  const unrelated = open(host)
  const second = open(restart)
  reply(host, unrelated, 1, dirty)
  end(host, unrelated, 1)
  reply(restart, second, 1, { ...firstWord, name: '云起' })
  end(restart, second, 1)
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /story42|example.org|contact|unknown-motion|degradations|macro/)
  assert.equal(book().size, 3, 'concurrent independent words merge')
  const existing = book().get('窗沿')
  assert.equal(existing.template.v3.layers[0].motion.breath.depth, 0.1)
  assert.equal(existing.template.v3.layers[0].keyframes[0].values.scale, 1)
  assert.equal(existing.sense, undefined)
  assert.equal(existing.edition, 1)
  // No automatic eviction. An explicit retirement must succeed or fail with
  // the associated adoption. A repeated design does not create a new edition.
  const unchanged = adoptWord(dir, a, 1, { entry: existing }, book())
  assert.equal(unchanged.put[0].edition, 1)
  const candidate = name => ({ entry: { ...existing, name } })
  for (let i = book().size; i < VOICE_WORD_LIMIT; i++) {
    assert.ok(adoptWord(dir, a, 1, candidate('月' + String.fromCodePoint(0x5000 + i)), book()))
  }
  assert.equal(book().size, VOICE_WORD_LIMIT)
  const full = fs.readFileSync(file, 'utf8')
  assert.equal(adoptWord(dir, a, 1, candidate('晴'), book()), null)
  assert.equal(adoptWord(dir, a, 1, { ...candidate('晴'), retire: 'one' }, book()), null)
  assert.equal(fs.readFileSync(file, 'utf8'), full)
  const atCapacity = open(host)
  assert.equal(read(host, atCapacity).voiceWords.length, VOICE_WORD_LIMIT)
  assert.equal(read(host, atCapacity).voiceSlotsLeft, 0)
  const swap = { ...firstWord, name: '晴', retire: '云起' }
  reply(host, atCapacity, 1, swap)
  end(host, atCapacity, 1)
  await waitFor(() => words(atCapacity).length === 2)
  assert.equal(book().has('云起'), false)
  assert.equal(book().has('晴'), true)
  assert.equal(book().size, VOICE_WORD_LIMIT)
  const chips = badge(render(atCapacity, swap))
  assert.equal(chips.lastingCount, VOICE_WORD_LIMIT)
  assert.equal(chips.chips.length, VOICE_WORD_LIMIT + 3)
  assert.equal(chips.chips.some(chip => chip.name === '云起'), false)
  assert.equal(chips.chips.some(chip => chip.name === '晴'), true)
  assert.equal(badge(render(second, { ...firstWord, name: '云起' })).chips.some(w => w.name === '云起'), true)

  // A damaged book is never silently replaced by an empty one.
  fs.writeFileSync(file, '{bad')
  const fail = open(host)
  assert.equal(read(host, fail).voiceWords, undefined)
  reply(host, fail, 1, suspect)
  end(host, fail, 1)
  assert.equal(fs.readFileSync(file, 'utf8'), '{bad')
  assert.equal(host.warnings.some(line => line.includes('unavailable')), true)
  await pause(15)
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log('AI-owned cross-chat vocabulary checks OK')
