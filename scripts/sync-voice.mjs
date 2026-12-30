// Keep the distributed DSH client zero-build. Maintain shared blocks in core.
import fs from 'node:fs'
const clientPath = new URL('../client.js', import.meta.url)
const core = fs.readFileSync(new URL('../renderer/core.mjs', import.meta.url), 'utf8')
const client = fs.readFileSync(clientPath, 'utf8')
let updated = client
for (const name of ['voice', 'layers', 'chips']) {
  const body = '// BEGIN shared ' + name + '[\\s\\S]*?^'
  const end = '// END shared ' + name
  const source = core.match(new RegExp('^' + body + end, 'm'))?.[0]
  const block = new RegExp('^    ' + body + '    ' + end, 'm')
  if (!source || !block.test(updated)) throw Error('missing shared ' + name + ' markers')
  const copy = source.replace(/^export /gm, '').replace(/^(?=.)/gm, '    ')
  updated = updated.replace(block, () => copy)
}
if (updated !== client) {
  if (!process.argv.includes('--write')) throw Error('run node scripts/sync-voice.mjs --write to refresh the client')
  fs.writeFileSync(clientPath, updated)
}

// The README gallery also works from file://, without imports or fetch.
const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const gallery = read('docs/gallery.html')
const designs = JSON.parse(read('examples/gallery.json'))
const coreImport = /import \{[^}]+\} from '\.\.\/renderer\/core\.mjs'/
const scene = read('resources/ai-dream.html').trim()
if (!coreImport.test(scene)) throw Error('missing core import in the standalone renderer')
let preview = gallery
for (const [id, content] of [
  ['designs', JSON.stringify(designs, null, 2)],
  ['scene', scene.replace(coreImport, () => core.trim().replaceAll('\r\n', '\n'))],
]) {
  const block = new RegExp('(<script [^>]*id="' + id + '">)[\\s\\S]*?</script>')
  if (!block.test(preview)) throw Error('missing gallery block ' + id)
  preview = preview.replace(block, (_, start) => start + '\n' + content.replaceAll('</script>', '<\\/script>') + '\n</script>')
}
if (preview !== gallery) {
  if (!process.argv.includes('--write')) throw Error('run node scripts/sync-voice.mjs --write to refresh the gallery')
  fs.writeFileSync(new URL('../docs/gallery.html', import.meta.url), preview)
}
console.log('shared renderer matches the client and offline README gallery')
