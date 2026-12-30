// Optional, offline longevity check. Every read with the host cache is
// compared to a fresh read of the same file. Timings are informational.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expressionMemory } from '../host/memory.mjs'
import { VOCABULARY_RECORD } from '../host/profile.mjs'
import { adoptWord, importWords, loadVocabulary, vocabularyPath } from '../host/vocabulary.mjs'
import { VOICE_WORD_LIMIT, normalizeMood, planExpressionV3 } from '../renderer/core.mjs'

const route = { provider: 'isolated', model: 'test' }
const settings = { signatureEnabled: true, reuseSignature: true, allowInlinePalette: true }
const layers = Array.from({ length: 8 }, (_, i) => ({
  primitive: ['band', 'ring', 'particles', 'haze'][i % 4], paletteSlot: 'tone',
  direction: i % 2 ? 'lean' : 'reach', offset: [(i + 1) / 30, -i / 100], angle: i * 3.333, opacity: 0.4252,
  motion: { breath: { rate: 0.17, depth: 0.15 }, drift: { x: 0.11111, y: -0.22222, speed: 0.22 } },
  relations: i ? [{ type: 'follow', target: i - 1, delay: 0.3 }] : [],
}))
const template = { orb: normalizeMood({}).orb, trace: 0.65, v3: planExpressionV3({ kind: 'mood', layers }) }
const design = (i, speed = 1) => ({
  entry: {
    name: '心' + String.fromCodePoint(0x6001 + i), form: 'ring', template,
    palette: { base: '#111221', core: '#ff733f', tone: '#66aab3', spectrum: ['#123abc', '#ffffff'] },
    motion: { speed, amplitude: 0.5, rhythm: 'steady' },
  },
  sense: '惊喜之后慢慢安静下来又发现心底细微的欢腾',
})
const summary = log => JSON.parse(expressionMemory(log, route, null, settings).split('\n').at(-1))
const dir = fs.mkdtempSync(join(tmpdir(), 'dream-cycle-'))
const event = data => ({ type: VOCABULARY_RECORD, data })
const fresh = [], cached = []
const cache = {}
function read(times, memory) {
  const start = performance.now()
  const log = [event(importWords(dir, route, 1, [], memory))]
  const state = summary(log)
  times.push(performance.now() - start)
  return { log, state }
}
const median = times => Number(times.sort((a, b) => a - b)[Math.floor(times.length / 2)].toFixed(2))

try {
  for (let i = 0; i < VOICE_WORD_LIMIT; i++) {
    assert.ok(adoptWord(dir, route, i + 1, design(i), loadVocabulary(dir, route).words))
  }
  const history = [event(importWords(dir, route, 1, [], cache))]
  const initial = summary(history)
  let maxBytes = 0
  for (let i = 0; i < 120; i++) {
    const a = i % 2 ? read(fresh) : read(cached, cache)
    const b = i % 2 ? read(cached, cache) : read(fresh)
    assert.deepEqual(a, b)
    const { log, state } = a
    assert.equal(state.voiceSlotsLeft, 0)
    assert.equal(state.voiceWords.length, VOICE_WORD_LIMIT)
    assert.ok(state.voiceWords.every(word => word[1] && word[6].length === layers.length))
    assert.ok(Buffer.byteLength(JSON.stringify(state.voiceWords)) <= 8192)
    maxBytes = Math.max(maxBytes, Buffer.byteLength(JSON.stringify(state)))
    assert.equal(state.recent.length, 0)
    assert.equal(state.recallable, undefined)
    assert.equal(importWords(dir, route, 2, log, cache), null)
    if (i % 3) continue
    // Another writer changes a word between two observations, frequently
    // without changing the file length. Only that edition should be imported.
    assert.ok(adoptWord(dir, route, 1, design(0, (50 + i) / 100), loadVocabulary(dir, route).words))
    const delta = importWords(dir, route, 2, log, cache)
    assert.equal(delta.put.length, 1)
    assert.equal(delta.drop.length, 0)
    assert.equal(delta.put[0].edition, 2 + i / 3)
  }
  assert.deepEqual(summary(history), initial)
  const book = loadVocabulary(dir, route)
  const edition = book.words.get(design(0).entry.name).edition
  assert.equal(edition, 41)
  assert.equal(initial.voiceWords[0].at(-1), 1)
  assert.equal(fs.readdirSync(join(dir, 'vocabulary')).length, 1)
  console.log('Vocabulary scale checks OK', {
    sessions: cached.length, words: book.words.size, layersPerWord: layers.length, edition,
    maxSummaryBytes: maxBytes, fileBytes: fs.statSync(vocabularyPath(dir, route)).size,
    medianFreshMs: median(fresh), medianCachedMs: median(cached),
  })
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
