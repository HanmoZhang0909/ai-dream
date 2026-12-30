// Per-model, local visual dictionaries. There is no automatic harvesting of
// messages. A word contains only a short label, an optional abstract sense and
// the parameters required to paint it. Mood intensity and chat history stay out.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  VOICE_MOTION_FIELDS, VOICE_WORD_LIMIT, clamp, normalizeEmotionEntry, normalizeMood, planExpressionV3,
} from '../renderer/core.mjs'
import { profilePath, routeKey, routeOf, VOCABULARY_RECORD } from './profile.mjs'

const positive = n => Number.isSafeInteger(n) && n > 0
const blendModes = new Set(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
  'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion',
  'hue', 'saturation', 'color', 'luminosity', 'plus-lighter', 'plus-darker'])
const slots = new Set(['core', 'tone', 'spectrum0', 'spectrum1', 'spectrum2', 'spectrum3'])
const nameOf = s => typeof s === 'string' && /^[\p{L}\p{M}][\p{L}\p{M} '’·-]{0,23}$/u.test(s.trim())
  ? s.trim() : ''
// A gloss is short prose. Models naturally separate an image from its
// meaning with a colon or dash, or put the image in quotation marks.
function senseOf(value) {
  const s = typeof value === 'string' ? value.trim() : ''
  return /^[\p{L}\p{M} '‘’“”「」『』·,，、.:：;；。…!?！？()（）—–-]{1,36}$/u.test(s) && /\p{L}/u.test(s) ? s : ''
}
const numbers = (object, keys) => Object.fromEntries(keys.filter(key => Number.isFinite(object?.[key])).map(key => [key, object[key]]))

// The open renderer can accept arbitrary macro names, extra fields and notes.
// Keep only resolved primitives, fixed enums and numeric channels on disk.
function frames(keys) {
  if (!keys) return null
  return keys.map(({ at, easing, values }) => ({
    at, values: numbers(values, ['scale', 'opacity']),
    ...(/^(ease-in|ease-out|ease-in-out|steps\(\d{1,2}\))$/.test(easing) ? { easing } : {}),
  }))
}

function paintPlan(value) {
  if (!value) return undefined
  const plan = planExpressionV3({
    kind: 'mood', layers: value.layers, keyframes: value.keyframes,
    seed: value.seed, variation: value.variation, afterglow: value.afterglow,
  })
  if (!plan.layers?.length || plan.tier === 'L0') return undefined
  const layers = plan.layers.map(layer => {
    const motion = {}
    for (const [key, fields] of Object.entries(VOICE_MOTION_FIELDS)) {
      if (layer.motion[key]) motion[key] = numbers(layer.motion[key], fields)
    }
    return {
      primitive: layer.primitive,
      paletteSlot: slots.has(layer.paletteSlot) ? layer.paletteSlot : layer.paletteSlot ? 'core' : null,
      ...numbers(layer, ['count', 'size', 'height', 'thickness', 'softness', 'opacity',
        'angle', 'rotation', 'grain', 'gloss']),
      offset: layer.offset, direction: layer.direction, relations: layer.relations,
      blend: blendModes.has(layer.blend) ? layer.blend : 'normal',
      ...(layer.transform ? { transform: layer.transform } : {}),
      ...(layer.mask ? { mask: { ...layer.mask, type: layer.mask.type === 'linear' ? 'linear' : 'radial' } } : {}),
      motion, keyframes: frames(layer.keyframes),
    }
  })
  return {
    tier: value.tier === 'L3' ? 'L3' : plan.tier, layers, seed: plan.seed,
    variation: plan.variation, keyframes: frames(plan.keyframes), afterglow: plan.afterglow,
  }
}

function recipe(input) {
  const name = nameOf(input?.name)
  const normalized = normalizeEmotionEntry(input)
  if (!name || !normalized?.palette.core || !input?.template) return null
  const v3 = paintPlan(input.template.v3)
  if (input.template.v3 && !v3) return null
  const sense = senseOf(input.sense)
  const word = {
    ...normalized, name, ...(sense ? { sense } : {}),
    template: {
      orb: normalizeMood({ orb: input.template.orb }).orb,
      trace: clamp(input.template.trace, 0, 1, 0.65),
      ...(v3 ? { v3 } : {}),
    },
  }
  return Buffer.byteLength(JSON.stringify(word)) <= 24576 ? word : null
}

export function vocabularyPath(directory, route) {
  if (!routeKey(route)) throw Error('missing vocabulary owner')
  return path.join(directory, 'vocabulary', path.basename(profilePath(directory, route)))
}

// Refuse to overwrite damaged or mismatched data. The caller can always
// continue the current chat with its local version of the word.
export function loadVocabulary(directory, route, cache) {
  const file = vocabularyPath(directory, route)
  let data, source
  try {
    if (fs.statSync(file).size > 1024 * 1024) throw Error('oversized vocabulary')
    source = fs.readFileSync(file, 'utf8')
    // Check content even when timestamps and lengths match. Only imports
    // reuse this read-only view.
    if (cache?.file === file && cache.source === source) return cache.book
    data = JSON.parse(source)
  } catch (error) {
    if (error.code === 'ENOENT') return { revision: 0, words: new Map() }
    throw error
  }
  if (data?.format !== 1 || routeKey(data.model) !== routeKey(route) || !positive(data.revision)
    || !Array.isArray(data.words) || data.words.length > VOICE_WORD_LIMIT) throw Error('invalid vocabulary')
  const words = new Map()
  for (const raw of data.words) {
    const word = recipe(raw)
    if (!word || words.has(word.name) || !positive(raw.stamp) || raw.stamp > data.revision || !positive(raw.edition)) {
      throw Error('invalid word')
    }
    words.set(word.name, { ...word, edition: raw.edition, stamp: raw.stamp })
  }
  const book = { revision: data.revision, words }
  if (cache) Object.assign(cache, { file, source, book })
  return book
}

export function wordChanges(events, route) {
  const key = routeKey(route)
  return events.filter(e => e.type === VOCABULARY_RECORD && routeKey(e.data?.model) === key).map(e => e.data)
}

export function recordedWords(changes) {
  const words = new Map()
  for (const change of changes) {
    for (const name of change.drop || []) words.delete(name)
    for (const word of change.put) words.set(word.name, word)
  }
  return words
}

// Import only changes since this author last spoke here. An existing chat
// picks up other chats' new words at a turn boundary, never retroactively.
export function importWords(directory, route, turn, events, cache) {
  const previous = recordedWords(wordChanges(events, route))
  const { words } = loadVocabulary(directory, route, cache)
  const put = [...words.values()].filter(word => previous.get(word.name)?.stamp !== word.stamp)
  const drop = [...previous.keys()].filter(name => !words.has(name))
  return put.length || drop.length ? { model: routeOf(route), turn, put, drop } : null
}

// Hold a per-owner lock only around synchronous read/compare/rename. Never
// overwrite a concurrently revised word with a design based on an old edition.
function exclusive(file, action) {
  const lock = file + '.lock'
  fs.mkdirSync(path.dirname(file), { recursive: true })
  let fd
  try {
    fd = fs.openSync(lock, 'wx', 0o600)
  } catch (error) {
    if (error.code !== 'EEXIST' || Date.now() - fs.statSync(lock).mtimeMs < 60000) throw error
    fs.unlinkSync(lock)
    fd = fs.openSync(lock, 'wx', 0o600)
  }
  try {
    return action()
  } finally {
    fs.closeSync(fd)
    try { fs.unlinkSync(lock) } catch {}
  }
}

/** Adopt or refine one finished visual word, optionally retiring one older
 * word in the same transaction. Reuse alone is never a revision. */
export function adoptWord(directory, route, turn, intent, expected) {
  const { entry, sense, retire } = intent
  const name = nameOf(entry?.name)
  const drop = retire == null ? [] : [nameOf(retire)]
  if (!name || drop.some(old => !old || old === name || !expected.has(old))) return null
  const word = recipe({ ...entry, sense: senseOf(sense) || expected.get(name)?.sense })
  if (!word) return null
  const file = vocabularyPath(directory, route)
  return exclusive(file, () => {
    const book = loadVocabulary(directory, route)
    const words = book.words
    for (const key of [name, ...drop]) {
      if (words.get(key)?.stamp !== expected.get(key)?.stamp) return null
    }
    const prior = words.get(name)
    for (const key of drop) words.delete(key)
    if (!prior && words.size >= VOICE_WORD_LIMIT) return null
    const changed = !prior || JSON.stringify(recipe(prior)) !== JSON.stringify(word)
    const revision = book.revision + 1
    const adopted = changed ? { ...word, edition: (prior?.edition || 0) + 1, stamp: revision } : prior
    if (changed || drop.length) {
      words.delete(name)
      words.set(name, adopted)
      const temp = file + '.' + randomUUID() + '.tmp'
      try {
        fs.writeFileSync(temp, JSON.stringify({
          format: 1, model: routeOf(route), revision, words: [...words.values()],
        }), { flag: 'wx', mode: 0o600, flush: true })
        fs.renameSync(temp, file)
      } finally {
        try { fs.unlinkSync(temp) } catch {}
      }
    }
    return { model: routeOf(route), turn, after: true, put: [adopted], drop }
  })
}
