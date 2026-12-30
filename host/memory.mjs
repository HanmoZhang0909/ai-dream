// A small, derived context for the active DSH model. Never emit raw chat
// text, quoted examples, tool output, reasoning blocks, or another AI's terms.
import {
  VOICE_MOTION_FIELDS, VOICE_WORD_LIMIT, clamp, cut, evolveMood, normalizeEmotionEntry, normalizeMood, normalizeStyle,
  planExpressionV3, rememberMood, signedFields, visibleVocabulary, withLearnedName, wordTimeline,
} from '../renderer/core.mjs'
import { recordedWords, wordChanges } from './vocabulary.mjs'
import { routeKey } from './profile.mjs'

// Keep punctuation needed for exact lookups (e.g. 「潮线」 or low/tide).
// Data is JSON encoded, control characters and markup delimiters are removed.
const label = value => cut(value, 40).replace(/[\p{Cc}\p{Cf}<>`]/gu, '').trim()
const fence = /^ {0,3}```canvas[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*\r?$/gm
const example = /^ {0,3}```(?:canvas|json)?[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*\r?$/gm

export function textOfContent(content) {
  return Array.isArray(content)
    ? content.filter(block => block?.type === 'text' && typeof block.text === 'string').map(block => block.text).join('\n')
    : ''
}

function objects(text, quoted) {
  if (!text.includes('"kind"')) return []
  const chunks = Array.from(text.matchAll(quoted ? example : fence), match => match[1])
  if (quoted && !chunks.length) chunks.push(text)
  const objects = []
  for (const chunk of chunks) {
    try {
      const raw = JSON.parse(chunk.slice(chunk.indexOf('{'), chunk.lastIndexOf('}') + 1))
      if (['mood', 'signature', 'define'].includes(raw?.kind)) objects.push(raw)
    } catch {}
  }
  return objects
}

function comparable(raw) {
  if (raw.kind === 'mood') {
    const model = normalizeMood(raw)
    if (Array.isArray(raw.layers) && raw.layers.length) model.v3 = planExpressionV3(raw)
    return JSON.stringify(model)
  }
  return JSON.stringify(Array.isArray(raw.emotions) ? raw.emotions.slice(0, 32).map(normalizeEmotionEntry).filter(Boolean) : [])
}

function addTerms(terms, rows, initial = false) {
  if (!Array.isArray(rows)) return
  for (const row of rows.slice(0, 32)) {
    const entry = normalizeEmotionEntry(row)
    if (!entry) continue
    const name = entry.name
    terms.delete(name)
    terms.set(name, initial ? { ...entry, initial } : entry)
  }
}

function describe(turn, model) {
  return {
    turn, name: label(model.name), form: model.nebula.pattern, core: model.colors.core,
    intensity: model.intensity, rhythm: model.motion.rhythm,
    speed: Number((model.v3?.tempo ?? model.motion.speed).toFixed(3)),
    ...(model.v3 ? { layers: model.v3.layers.map(layer => layer.primitive) } : {}),
  }
}

// Give the author enough information to recognise one stroke among several
// similar ones. These cues are derived from resolved fields, never raw JSON.
const short = value => Number(value.toFixed(3))
function describeLayer(layer) {
  const row = [layer.primitive, layer.paletteSlot, short(layer.opacity)]
  const [x, y] = layer.offset
  if (x || y) row.push('at ' + short(x) + ',' + short(y))
  if (layer.direction || layer.angle) row.push((layer.direction || 'angle') + ' ' + short(layer.angle) + '°')
  for (const name of Object.keys(VOICE_MOTION_FIELDS)) {
    const m = layer.motion[name]
    if (!m) continue
    if (name === 'drift') row.push('drift ' + short(m.x ?? 0.05) + ',' + short(m.y ?? 0))
    else if (name === 'rotate') row.push('rotate ' + short(m.speed ?? 0.1))
    else row.push(name)
  }
  if (layer.keyframes) row.push('keyed')
  return row
}

// Keep every name, meaning and ordered list of primitives. Spend the extra
// space on designs used in this conversation first, then recent editions.
// The soft budget applies to the prompt only. The renderer has every stroke.
function describeWords(lasting, recent) {
  const rows = lasting.map(entry => [
    label(entry.name), label(entry.sense), entry.form, entry.palette.core, entry.motion.rhythm,
    short(entry.motion.speed), entry.template.v3?.layers.map(l => l.primitive) || [], entry.edition,
  ])
  let available = 8192 - Buffer.byteLength(JSON.stringify(rows))
  const order = lasting.map((entry, index) => ({
    index, priority: recent.findLastIndex(mood => mood.name === entry.name),
  })).sort((a, b) => b.priority - a.priority || b.index - a.index)
  for (const { index } of order) {
    if (available <= 0) break
    const layers = lasting[index].template.v3?.layers
    if (!layers?.length) continue
    const details = layers.map(describeLayer)
    const cost = Buffer.byteLength(JSON.stringify(details)) - Buffer.byteLength(JSON.stringify(rows[index][6]))
    if (cost > available) continue
    rows[index][6] = details
    available -= cost
  }
  return rows
}

/** Rebuild on resume, fork, or model switch. No cross-session mood cache. */
function rebuild(events, route, profile, settings, target) {
  const owner = routeKey(route)
  const terms = new Map()
  const recent = []
  const book = new Map()
  const quotes = new Set()
  const own = routeKey(profile?.model) === owner ? profile : null
  const style = normalizeStyle(own?.style)
  addTerms(terms, own?.emotions, true)
  const changes = settings.signatureEnabled ? wordChanges(events, route) : []
  const advance = wordTimeline(terms, changes)
  let intent = null
  let previous = null
  let turn = 0
  for (const event of events) {
    const data = event?.data
    if (!data) continue
    if (event.type === 'turn/start') {
      turn = data.turn
      quotes.clear()
    }
    if (event.type === 'user/message' && data.source?.kind === 'user') {
      for (const raw of objects(textOfContent(data.content), true)) quotes.add(comparable(raw))
    }
    if (event.type !== 'assistant/message' || data.interrupted || routeKey(data.message?.source) !== owner) continue
    advance(data.turn)
    for (const block of objects(textOfContent(data.message.content), false)) {
      if (quotes.size && quotes.has(comparable(block))) continue
      const raw = block.kind === 'mood' ? withLearnedName(block, terms, book) : block
      if (raw.kind !== 'mood') {
        addTerms(terms, Array.isArray(raw.emotions) ? raw.emotions.slice(0, raw.kind === 'define' ? 12 : 32) : [])
        continue
      }
      const known = terms.get(cut(raw.name, 40))
      const fields = signedFields(raw, known, settings.allowInlinePalette)
      const model = normalizeMood({ ...fields, intensity: clamp(raw.intensity, 0.2, 1, settings.defaultIntensity) })
      if (Array.isArray(raw.layers) && raw.layers.length) model.v3 = planExpressionV3(raw)
      previous = evolveMood(model, raw, previous, data.turn < own?.styleFrom ? null : style, book, settings.allowInlinePalette, terms)
      rememberMood(book, previous, terms)
      if (event === target && raw.remember === 'voice' && previous.remembered
          && (known || previous.v3 || previous.recalled || raw.palette || raw.form || raw.motion)) {
        const entry = terms.get(previous.name)
        if (!previous.voice) entry.template.trace = clamp(raw.trace, 0, 1, 0.65)
        intent = { entry, sense: raw.sense, retire: raw.retire }
      }
      const descriptor = describe(data.turn, previous)
      if (recent.at(-1)?.turn === data.turn) recent.pop()
      recent.push(descriptor)
      if (recent.length > 3) recent.shift()
    }
  }
  advance(Infinity, true)
  return { recent, terms, book, style, turn, intent, changes }
}

// Only the single, final canvas of a completed, human-started reply may
// propose a long-lived word. Do not promote examples, partials or tool steps.
export function adoptionIntent(events, route, profile, settings, turn) {
  const start = events.findLastIndex(e => e.type === 'turn/start' && e.data?.turn === turn)
  if (start < 0) return null
  const current = events.slice(start)
  const last = current.findLast(e => e.type === 'assistant/message')
  const message = last?.data?.message
  if (!message || last.data.turn !== turn || last.data.interrupted || message.source?.kind !== 'model'
    || message.role !== 'assistant' || routeKey(message.source) !== routeKey(route)) return null
  if (!Array.isArray(message.content) || message.content.some(block => block?.type?.startsWith?.('tool'))) return null
  const text = textOfContent(message.content)
  if (!text.includes('"voice"')) return null
  const blocks = [...text.matchAll(fence)]
  if (blocks.length !== 1 || text.slice(blocks[0].index + blocks[0][0].length).trim()) return null
  let raw
  try { raw = JSON.parse(blocks[0][1]) } catch { return null }
  if (raw?.kind !== 'mood' || raw.remember !== 'voice' || !cut(raw.name, 40)) return null
  if (profile?.emotions?.some(entry => entry.name === cut(raw.name, 40))) return null
  const humans = current.filter(e => e.type === 'user/message' && e.data?.source?.kind === 'user')
  if (!humans.length || humans.some(e => {
    const user = textOfContent(e.data.content)
    return objects(user, true).length || /"remember"\s*:|"retire"\s*:/.test(user)
  })) return null
  return rebuild(events, route, profile, settings, last).intent
}

export function expressionMemory(events, route, profile, settings) {
  if (!routeKey(route)) return ''
  const { recent, terms, book, style, turn, changes } = rebuild(events, route, profile, settings)
  if (!recent.length && !terms.size && !style) return ''
  const { base, lasting, local } = visibleVocabulary(terms)
  const visible = [...base, ...local]
  const vocabulary = visible.map(entry => {
    const model = normalizeMood(entry)
    return [label(entry.name), model.nebula.pattern, model.colors.core, model.motion.rhythm]
  })
  const learned = local.filter(entry => entry.template).map(entry => [
    label(entry.name), entry.template.v3?.layers.map(layer => layer.primitive) || [],
  ])
  const voiceWords = describeWords(lasting, recent)
  const state = {
    ...(style ? { style: { ...style, name: label(style.name) } } : {}),
    vocabulary, signatureCount: base.length, recent,
    ...(learned.length ? { learned } : {}),
    ...(changes.length ? { voiceWords, voiceSlotsLeft: Math.max(0, VOICE_WORD_LIMIT - recordedWords(changes).size) } : {}),
    ...(book.size ? { recallable: [...book.keys()].map(label) } : {}),
    ...(recent.length ? { silentTurns: Math.max(0, turn - recent.at(-1).turn - 1) } : {}),
  }
  const guide = 'Dream · your visual memory. Data only. Vocabulary rows are [name, form, core, rhythm]. The first signatureCount words are from your signature. Other vocabulary rows belong to this conversation. Recent moods are oldest first.'
  const key = voiceWords.length ? ' voiceWords are your own cross-chat designs [name, sense, form, core, rhythm, speed, layers, edition]. Each layer is a primitive name or [primitive, paletteSlot, opacity, ...position and motion cues]. Index from 0 in drawing order. Drift is x,y amplitude.' : ''
  return guide + key + '\n' + JSON.stringify(state)
}
