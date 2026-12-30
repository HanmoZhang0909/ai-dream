// DSH publishes the messages of a turn before turn/end. Read incoming designs
// at the turn boundary and publish immutable deltas outside event dispatch.
import { adoptionIntent } from './memory.mjs'
import { lastSignatureOf, loadProfile, routeKey, routeOf, VOCABULARY_RECORD } from './profile.mjs'
import { adoptWord, importWords, recordedWords, wordChanges } from './vocabulary.mjs'

export function createWordMemory(runtime, directory, settings, warn) {
  const turns = new WeakMap()
  const pending = new WeakMap()
  // The last validated dictionary only. Reads still check the actual file
  // every turn, including when two DSH processes share an author.
  const lastRead = {}
  const enabled = session => runtime && settings.signatureEnabled && settings.reuseSignature
    && session.header?.origin !== 'subagent'

  function publish(session, change) {
    const queue = pending.get(session) || new Set()
    const record = { type: VOCABULARY_RECORD, data: change }
    queue.add(record)
    pending.set(session, queue)
    setTimeout(() => {
      try {
        runtime.appendPluginRecord(session, record.type, record.data)
      } catch {
        warn('cannot attach a vocabulary change to this conversation')
      } finally {
        queue.delete(record)
      }
    }, 0)
  }

  function withPending(session, events) {
    const queue = pending.get(session)
    return queue?.size ? [...events, ...queue] : events
  }

  // DSH can assemble runtime context before it publishes the user's message.
  // Peek once for both paths. Only a live event can append the import record.
  function before(session, route, source, live = false) {
    const key = routeKey(route)
    if (!key || !enabled(session)) return source
    const events = withPending(session, source)
    const start = events.findLast(e => e.type === 'turn/start' || e.type === 'turn/end')
    if (start?.type !== 'turn/start' || !Number.isSafeInteger(start.data?.turn)) return events
    const turn = start.data.turn
    let state = turns.get(session)
    if (!state || state.turn !== turn) {
      state = { turn, routes: new Map() }
      turns.set(session, state)
    }
    let request = state.routes.get(key)
    if (!request) {
      request = { live: false, change: null, failed: false }
      state.routes.set(key, request)
      try {
        const loaded = events.some(e => e.type === VOCABULARY_RECORD && e.data?.turn === turn
          && routeKey(e.data.model) === key)
        if (!loaded) request.change = importWords(directory, route, turn, events, lastRead)
      } catch {
        request.failed = true
        warn('vocabulary unavailable, keeping the session copy')
      }
    }
    if (live && !request.live) {
      request.live = true
      if (request.change) publish(session, request.change)
    }
    if (!request.live && request.change) return [...events, { type: VOCABULARY_RECORD, data: request.change }]
    return live ? withPending(session, source) : events
  }

  function finish(session, event, source) {
    const state = turns.get(session)
    if (!state || state.turn !== event.data?.turn) return
    turns.delete(session)
    if (!enabled(session) || event.data?.reason?.kind !== 'completed') return
    const events = withPending(session, source)
    const last = events.findLast(e => e.type === 'assistant/message')
    const route = routeOf(last?.data?.message?.source)
    const request = state.routes.get(routeKey(route))
    if (!request?.live || request.failed) return
    try {
      const profile = lastSignatureOf(events, route) || loadProfile(directory, route)
      const intent = adoptionIntent(events, route, profile, settings, state.turn)
      if (!intent) return
      const expected = recordedWords(wordChanges(events, route))
      const change = adoptWord(directory, route, state.turn, intent, expected)
      if (change) publish(session, change)
      else warn('word stayed local (invalid, full or a newer edition exists)')
    } catch {
      warn('word stayed local because the vocabulary could not be updated')
    }
  }

  return { before, finish }
}
