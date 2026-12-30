// Load the shipped zero-build factory and capture the same slots DSH registers.
// Shallow-render only. Browser tests cover effects, layout and native scrolling.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

export function loadClient(environment = {}) {
  const slots = new Map()
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useMemo: fn => fn(),
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useRef: current => ({ current }),
    useId: () => 'fixture',
    useEffect: () => {},
  }
  const reads = []
  let bundle
  const window = {
    __ModuleLoader__: { load: item => { bundle = item } },
    localStorage: {
      getItem(key) {
        reads.push(key)
        return key === 'ai-dream:calibration' ? '{"intensityBias":0.4}' : null
      },
    },
    __AI_DREAM_FORCE_V3: { layers: [{ primitive: 'spiral' }] },
    __AI_DREAM_FORCE_PARTIAL: true,
    __AI_DREAM_FORCE_FORM: 'rain',
  }
  const sandbox = { window }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  const client = bundle.factory(name => {
    assert.equal(name, 'react')
    return react
  })
  client.apply({
    effect: () => {},
    slots: {
      inject: (_, register) => register(),
      register: ({ name }, render) => slots.set(name, render),
    },
  })

  Object.assign(sandbox, environment)
  const render = slots.get('sidebar.right.pane.tab')
  const fence = slots.get('conversation.chat.markdown.fence')
  function canvas(snapshot, { id = 'fixture', wire, config } = {}) {
    return render({
      sessionId: id,
      useChat: select => select(snapshot),
      useProjection: key => key === 'emotionSignature' ? wire : config,
    })
  }
  return { canvas, fence, reads, slots, react, window }
}

export function nodes(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate))
  if (!tree || typeof tree !== 'object') return []
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.children, predicate)]
}

export const component = (tree, name) => nodes(tree, node => node.type.name === name)[0]?.props
export const textBlock = text => ({ kind: 'text', text })
export const fenced = value => ['```canvas', JSON.stringify(value), '```'].join('\n')
export const chat = (...messages) => {
  const nodes = new Map(messages.map((message, index) => [index, typeof message === 'string'
    ? { kind: 'assistant-step', data: { turn: index + 1, blocks: [textBlock(message)] } }
    : message]))
  return { nodes, order: Array.from(nodes.keys()) }
}
