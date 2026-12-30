// Exercise the selector in the shipped client instead of testing a copy of its regex.
import assert from 'node:assert/strict'
import { chat, component, fenced, loadClient, textBlock } from './client-fixture.mjs'

const { canvas, fence } = loadClient()
const mood = name => ({ kind: 'mood', name })
const first = fenced(mood('calm'))
const next = fenced(mood('curious'))
const model = snapshot => component(canvas(snapshot), 'MoodView')?.model
const empty = text => canvas(chat(text)).props['data-ai-dream-empty'] === '1'

assert.ok(empty('Emit a ```canvas block when it helps.\n\nPlain prose follows.'))
assert.ok(empty('Prose ' + first))
assert.ok(empty(first.replace('canvas', 'canvas2')))
assert.ok(empty(first.replace('canvas', 'json')))
assert.ok(empty(JSON.stringify(mood('calm'))))
assert.ok(empty('    ' + first))
assert.ok(empty(first.slice(0, -3)), 'finished transcript requires a closing fence')
assert.equal(model(chat('Some prose.\n\n' + first + '\n\nMore prose.')).name, 'calm')
assert.equal(model(chat(first + '\nmiddle\n' + next)).name, 'curious')
assert.equal(model(chat(first, next)).name, 'curious')
assert.equal(model(chat(first.replace(/^```/gm, '   ```').replaceAll('\n', '\r\n'))).name, 'calm')
assert.equal(model({ legacy: { nodes: [{ kind: 'assistant', blocks: [textBlock(first)] }] } }).name, 'calm')
assert.equal(model({ ...chat(next), legacy: { nodes: [{ kind: 'assistant', blocks: [textBlock(first)] }] } }).name, 'curious')

const preview = text => model({ ...chat(first), legacy: { partial: { blocks: [textBlock(text)] } } })
const waiting = canvas({ legacy: { partial: { blocks: [textBlock('```canvas\n{"kind":')] } } })
assert.equal(waiting.props['data-ai-dream-empty'], '1', 'an incomplete first field is not an error')
assert.equal(preview(next.slice(0, -4)).partial, true)
assert.equal(preview(next.slice(0, -4)).name, 'curious')
assert.equal(preview(next).partial, undefined)
assert.equal(preview('```canvas\n{"kind":"define","emotions":[{"name":"uncommitted"').name, 'calm')
assert.equal(preview('```canvas\n{"kind":"diagram","name":"draft"').name, 'calm')
assert.equal(preview('```canvasx\n{"name":"draft"').name, 'calm')
assert.equal(model(chat(first, '```canvas\n{"kind":"mood","intensity":}\n```')).name, 'calm')
const failed = fence({ code: '{not JSON}', streaming: false, children: 'original' })
assert.equal(failed.children.at(-1), 'original')
console.log('fence extractor OK (real client, complete and streaming)')
