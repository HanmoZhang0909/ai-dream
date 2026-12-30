// DSH signature identity and persistence. Only a model's chosen visual
// vocabulary is durable here. Conversations and per-turn colours stay in DSH.
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { clamp, FORMS, hexColor, normalizeStyle, pick, RHYTHMS } from '../renderer/core.mjs'

export const SIGNATURE_RECORD = 'plugin:ai-dream/signature'
export const VOCABULARY_RECORD = 'plugin:ai-dream/vocabulary'

export function routeOf(source) {
  if (typeof source?.provider !== 'string' || !source.provider.trim()
    || typeof source.model !== 'string' || !source.model.trim()) return null
  return { provider: source.provider, model: source.model }
}

// Keep provider and model separate. For example, a/b + c differs from a + b/c.
export function routeKey(route) {
  return routeOf(route) ? JSON.stringify([route.provider, route.model]) : ''
}

export function lastSignatureOf(events, route) {
  if (!Array.isArray(events)) return null
  const key = routeKey(route)
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event?.type !== SIGNATURE_RECORD || !event.data?.emotions?.length) continue
    if ((!key || routeKey(event.data.model) === key) && Array.isArray(event.data.emotions)) return event.data
  }
  return null
}

export function normalizeEmotion(raw) {
  if (!raw || typeof raw !== 'object') return null
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 12) : ''
  if (!name) return null
  const core = hexColor(raw.palette?.core) || '#eef4ff'
  const tone = hexColor(raw.palette?.tone) || core
  const spectrum = Array.isArray(raw.palette?.spectrum)
    ? raw.palette.spectrum.map(hexColor).filter(Boolean).slice(0, 4) : []
  while (spectrum.length < 2) spectrum.push(spectrum.length ? tone : core)
  return {
    name, palette: { base: hexColor(raw.palette?.base) || '#05070c', core, tone, spectrum },
    motion: {
      speed: clamp(raw.motion?.speed, 0.2, 2, 1),
      amplitude: clamp(raw.motion?.amplitude, 0.1, 1, 0.5),
      rhythm: pick(raw.motion?.rhythm, RHYTHMS, 'breathing'),
    },
    form: pick(raw.form, FORMS, 'cloud'),
  }
}

function cleanSignature(raw, route) {
  const model = routeOf(route)
  if (!model || !Array.isArray(raw?.emotions)) return null
  const terms = new Map()
  for (const candidate of raw.emotions.slice(0, 32)) {
    const entry = normalizeEmotion(candidate)
    if (entry) terms.set(entry.name, entry)
    if (terms.size === 12) break
  }
  if (terms.size < 3) return null
  const style = normalizeStyle(raw.style)
  return {
    version: style ? 2 : 1,
    generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt.slice(0, 32) : new Date().toISOString(),
    model, ...(style ? { style } : {}), emotions: [...terms.values()],
  }
}

export function parseSignature(text, route, previous) {
  if (typeof text !== 'string') return null
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const raw = JSON.parse(text.slice(start, end + 1))
    // A legacy owner gets to design a new motif without renaming old emotions.
    const matched = previous && routeKey(previous.model) === routeKey(route)
    return cleanSignature({ style: raw.style, emotions: matched ? previous.emotions : raw.emotions }, route)
  } catch {
    return null
  }
}

export function profilePath(dir, route) {
  const key = routeKey(route)
  if (!key) return path.join(dir, 'signature.json')
  const file = createHash('sha256').update(key).digest('hex') + '.json'
  return path.join(dir, 'signatures', file)
}

export function loadProfile(dir, route) {
  const key = routeKey(route)
  const paths = key ? [profilePath(dir, route), profilePath(dir)] : [profilePath(dir)]
  for (const file of paths) {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (key && routeKey(raw.model) !== key) continue
      const profile = cleanSignature(raw, raw.model)
      if (profile) return profile
    } catch {
      // An absent or unreadable file must not prevent a new model speaking.
    }
  }
  return null
}

export function saveProfile(dir, signature) {
  const profile = cleanSignature(signature, signature?.model)
  if (!profile) return null
  const file = profilePath(dir, profile.model)
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(temp, JSON.stringify(profile), { flag: 'wx', mode: 0o600 })
    fs.renameSync(temp, file)
    return file
  } catch {
    try { fs.unlinkSync(temp) } catch {}
    return null
  }
}

// The UI chat nodes do not include the model route. Record just the changes,
// using the actual assistant message source for completed turns. A delayed
// signature may populate a profile but must never switch the active author.
export function advanceVoices(state, event) {
  if (!event?.data) return state
  const data = event.data
  if (event.type === VOCABULARY_RECORD) {
    const key = routeKey(data.model)
    if (!key || !Number.isSafeInteger(data.turn) || !Array.isArray(data.put)) return state
    const log = state.vocabulary?.[key] || []
    return { ...state, vocabulary: { ...state.vocabulary, [key]: [...log, data] } }
  }
  if (event.type === SIGNATURE_RECORD) {
    const key = routeKey(data.model) || 'legacy'
    if (!Array.isArray(data.emotions) || !data.emotions.length) return state
    return { ...state, active: state.active || key, profiles: { ...state.profiles, [key]: data } }
  }
  if (event.type === 'model/selection' || event.type === 'request/header') {
    const key = routeKey(event.type === 'model/selection' ? data : data.header?.config)
    return !key || key === state.active ? state : { ...state, active: key }
  }
  if (event.type !== 'assistant/message' || !Number.isSafeInteger(data.turn)) return state
  const key = routeKey(data.message?.source) || state.active
  if (!key) return state
  const changes = key === state.changes.at(-1)?.key ? state.changes : [...state.changes, { turn: data.turn, key }]
  return { ...state, lastTurn: data.turn, changes }
}

export function emptyVoices() {
  return { active: '', lastTurn: 0, profiles: {}, changes: [], vocabulary: {} }
}

export function voiceView(state) {
  return { ...state.profiles[state.active], ...state }
}
