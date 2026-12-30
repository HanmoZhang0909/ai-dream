// Exercise the same path-based host loader a linked DSH plugin uses.
// Pass DSH_ENTRY to test a real installation without touching its sessions.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-dream-loader-'))
const argv = process.argv[1]
try {
  const root = path.join(dir, 'node_modules', '@deepseek-ai', 'dsh')
  if (!process.env.DSH_ENTRY) {
    for (const [name, member] of [['dsh-session', 'appendPluginRecord'], ['dsh-llm', 'createUserMessage']]) {
      const base = path.join(root, 'node_modules', '@deepseek-ai', name, 'lib')
      fs.mkdirSync(base, { recursive: true })
      fs.writeFileSync(path.join(base, 'index.js'), 'export function ' + member + '() {}')
    }
    fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}')
  }
  process.argv[1] = process.env.DSH_ENTRY || path.join(root, 'lib', 'bin.js')
  const { apply } = await import('../index.js')
  const warnings = []
  apply({ systemPrompt: { section() {} }, logger: { warn: value => warnings.push(value) }, on() {} })
  assert.deepEqual(warnings, [], 'a linked installation must find its DSH session and LLM exports')
  console.log('DSH runtime loader OK (' + (process.env.DSH_ENTRY ? 'installed' : 'fixture') + ')')
} finally {
  process.argv[1] = argv
  fs.rmSync(dir, { recursive: true, force: true })
}
