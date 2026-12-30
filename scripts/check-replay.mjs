// Drive the two actual DSH slots with overlapping turns in two mounted sessions.
// The observer deliberately reports the older turn first and again after a click.
import assert from 'node:assert/strict'
import { chat, fenced, loadClient, nodes } from './client-fixture.mjs'

const observers = new Map()
class IntersectionObserver {
  constructor(report, { root }) {
    this.markers = new Set()
    this.root = root
    this.report = report
    observers.set(root, this)
  }
  observe(marker) { this.markers.add(marker) }
  unobserve(marker) { this.markers.delete(marker) }
  disconnect() { observers.delete(this.root) }
  show(...turns) {
    this.report(Array.from(this.markers, target => ({
      target, isIntersecting: turns.includes(Number(target.dataset.aiDreamSentinel)),
    })))
  }
}

const document = new EventTarget()
const { slots, react, canvas } = loadClient({
  document, IntersectionObserver,
  setTimeout: () => 1, clearTimeout: () => {},
})
const effects = []
react.useEffect = fn => effects.push(fn)
function flush() {
  const cleanups = effects.splice(0).map(fn => fn()).filter(Boolean)
  return () => cleanups.forEach(fn => fn())
}

const sentinel = slots.get('conversation.chat.turnTail')
const transcript = chat(...['a', 'b', 'c'].map(name => fenced({ kind: 'mood', name })))
function mount(id) {
  const root = Object.assign(new EventTarget(), { scrollTop: 0, clientHeight: 500, scrollHeight: 1200 })
  const jumps = []
  for (const turn of [1, 2, 3]) {
    const marker = sentinel({ sessionId: id, turn: { turn } })
    marker.props.ref.current = {
      closest: () => root,
      dataset: { aiDreamSentinel: String(turn) },
      scrollIntoView: () => jumps.push(turn),
    }
  }
  const clearMarkers = flush()

  // Capture state writes from the registered hooks. No actual timers run.
  const writes = []
  const useState = react.useState
  react.useState = value => [useState(value)[0], next => writes.push(next)]
  const tree = canvas(transcript, { id })
  react.useState = useState
  const close = flush()
  const dots = nodes(tree, node => node.props['data-ai-dream-dot'])
  const observer = observers.get(root)
  assert.equal(observer.markers.size, 3)
  return {
    jumps, writes, root,
    show: (...turns) => observer.show(...turns),
    click: turn => dots[turn - 1].props.onClick(),
    dispose() { close(); clearMarkers() },
  }
}

const first = mount('first')
const second = mount('second')
first.show(1, 2)
second.show(2, 3)
assert.equal(first.writes.at(-1), 1)
assert.equal(second.writes.at(-1), 2)
first.click(2)
first.show(1, 2, 3)
first.root.dispatchEvent(new Event('scroll'))
assert.equal(first.writes.at(-1), 2, 'centering the selected dot must not pick the previous visible marker')
assert.deepEqual(first.jumps, [2])
assert.deepEqual(second.jumps, [])
first.root.dispatchEvent(new Event('wheel'))
assert.equal(first.writes.at(-1), 1, 'a manual scroll restores viewport tracking')
first.root.scrollTop = 700
first.root.dispatchEvent(new Event('scroll'))
assert.equal(first.writes.at(-1), null, 'bottom always follows the latest expression')
assert.equal(second.writes.at(-1), 2)
first.dispose()
second.dispose()
assert.equal(observers.size, 0)
// Render the same sidebar with its replay hook positioned before the first
// expression and then on a later turn without its own expression.
function replayAt(turn) {
  const { react, canvas } = loadClient()
  const initial = react.useState
  react.useState = () => {
    react.useState = initial
    return [turn, () => {}]
  }
  return canvas(chat('plain', fenced({ kind: 'mood', name: 'warm', form: 'ring' }), 'plain',
    fenced({ kind: 'mood', name: 'curious', form: 'rain' })))
}
const silent = replayAt(1)
assert.equal(silent.props['data-ai-dream-empty'], '1')
assert.equal(nodes(silent, node => node.type.name === 'MoodView').length, 0)
assert.equal(nodes(silent, node => node.props['data-ai-dream-hint']).length, 1)
assert.equal(replayAt(3).props['data-ai-dream-form'], 'ring')
assert.equal(replayAt(null).props['data-ai-dream-form'], 'rain')
// An author can name a design in a later turn. Replay must not leak it
// backward into the word list of the frame before the definition.
{
  const { react, canvas } = loadClient()
  const initial = react.useState
  const scene = (name, remember) => fenced({ kind: 'mood', name, remember, form: 'rain' })
  const transcript = chat(scene('first', true), scene('later', true), scene('end', true))
  const labels = turn => {
    react.useState = () => {
      react.useState = initial
      return [turn, () => {}]
    }
    const tree = canvas(transcript)
    const badge = nodes(tree, n => n.type.name === 'SignatureBadge')[0].props
    return Array.from(badge.chips, chip => chip.name)
  }
  assert.deepEqual(labels(1), ['first'])
  assert.deepEqual(labels(2), ['first', 'later'])
  assert.deepEqual(labels(null), ['first', 'later', 'end'])
}
console.log('replay checks OK (silent turns, overlap, scroll, concurrent sessions, cleanup)')
