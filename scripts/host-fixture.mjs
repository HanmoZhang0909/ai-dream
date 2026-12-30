// The same plugin callbacks DSH publishes, without a browser or a model request.
import assert from 'node:assert/strict'
import { installDream } from '../index.js'

const selection = data => ({ type: 'model/selection', data })
const start = turn => ({ type: 'turn/start', data: { turn } })
const human = text => ({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } })

export const waitFor = async test => {
  const stop = Date.now() + 2000
  while (!test()) {
    if (Date.now() > stop) assert.fail('expected DSH record not delivered')
    await new Promise(resolve => setTimeout(resolve, 5))
  }
}
export const sigs = session => session.events.filter(e => e.type === 'plugin:ai-dream/signature')
export const testSession = (route, extra = []) => ({
  id: 'test', header: {},
  events: [selection(route), ...extra, start(1), human('一个不应传出的秘密 secret42')],
  snapshotEvents() { return this.events },
})
export function fixture(dir, settings, response) {
  const calls = []
  const warnings = []
  let listener, memory
  const ctx = {
    systemPrompt: {
      section() {},
      context(provider) { memory = provider.text },
    },
    logger: { warn: message => warnings.push(message) },
    sessionProjections: { register() {} },
    on(name, callback) {
      assert.equal(name, 'session/event')
      listener = callback
    },
    llm: {
      async prepareCall(route) {
        return {
          config: route,
          async *stream({ messages, system }) {
            const input = JSON.parse(messages[0].content[0].text)
            calls.push({ input, system })
            yield { type: 'text-delta', text: JSON.stringify(response(route)) }
            yield { type: 'finish', reason: { kind: 'stop' } }
          },
        }
      },
    },
  }
  installDream(ctx, settings, {
    createUserMessage: m => m,
    appendPluginRecord: (session, type, data) => session.events.push({ type, data }),
  }, dir)
  return {
    calls, warnings, publish: (session, event = session.events.at(-1)) => listener(session, event),
    context: (session, modelSelection) => memory({ agent: { session }, modelSelection }),
  }
}
