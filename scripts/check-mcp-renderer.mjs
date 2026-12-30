// MCP renderer check: serves the repo and verifies resources/ai-dream.html in
// headless Chrome. Skips gracefully when Chrome is unavailable (e.g. some CI).
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import os from 'node:os'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MIME = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' }

/** Validate a dumped DOM document; returns a list of problems. */
function validateDump(stdout) {
  const problems = []
  const match = String(stdout || '').match(/\{"ok":true[^<]*\}/)
  if (!match) return { problems: ['probe JSON missing from DOM'], probe: null }
  const probe = JSON.parse(match[0])
  if (probe.protocol === 3) {
    if (probe.tier !== 'L2' && probe.tier !== 'L3') problems.push('v3 probe must report L2/L3, got ' + probe.tier)
    if (!(probe.layers >= 1)) problems.push('v3 probe must report rendered layers')
    if (!Array.isArray(probe.primitives) || probe.primitives.length !== probe.layers) problems.push('v3 probe primitives must match layers')
    if (typeof probe.animated !== 'boolean') problems.push('v3 probe must report animation support')
    if (typeof probe.degradations !== 'number') problems.push('v3 probe must report degradation count')
    return { problems, probe }
  }
  if (probe.protocol !== 2) problems.push('protocol must be 2 (v2) or 3 (v3)')
  if (probe.pattern !== 'cloud') problems.push('default form must fall back to cloud, got ' + probe.pattern)
  if (probe.intensity !== 0.7) problems.push('intensity must survive normalization, got ' + probe.intensity)
  if (probe.c0 !== '243,230,255') problems.push('core colour must come from the spec palette, got ' + probe.c0)
  if (probe.c5 !== '10,7,18') problems.push('base colour must come from the spec palette, got ' + probe.c5)
  if (typeof probe.tau !== 'number' || probe.tau <= 0) problems.push('tau must be a positive number')
  return { problems, probe }
}

// Offline validation mode: `node check-mcp-renderer.mjs --from-dump <file>`.
if (process.argv[2] === '--from-dump') {
  const file = process.argv[3]
  if (!file || !fs.existsSync(file)) {
    console.error('renderer check failed: dump file missing')
    process.exit(1)
  }
  const { problems, probe } = validateDump(fs.readFileSync(file, 'utf8'))
  if (problems.length > 0) {
    console.error('mcp renderer check failed:')
    for (const problem of problems) console.error(' - ' + problem)
    process.exit(1)
  }
  console.log('mcp renderer check OK', JSON.stringify(probe))
  process.exit(0)
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : null,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean)
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate
  return null
}

const chrome = findChrome()
if (!chrome) {
  console.log('mcp renderer check skipped: Chrome not found (set CHROME_PATH to enable)')
  process.exit(0)
}

const baseArgs = [
  '--headless=new',
  '--disable-gpu',
  '--disable-extensions',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-dev-shm-usage',
]

const server = http.createServer((request, response) => {
  const urlPath = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
  const file = path.normalize(path.join(root, urlPath))
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    response.writeHead(404); response.end('not found'); return
  }
  response.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(response)
})

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const url = `http://127.0.0.1:${port}/resources/ai-dream.html?t=1`
console.log('renderer url:', url)

// Keep the page served for offline capture: `node check-mcp-renderer.mjs --serve`.
if (process.argv[2] === '--serve') {
  console.log('serving; press Ctrl+C to stop')
  await new Promise(() => {})
}

// Chrome fetches from this process. A synchronous child would also block the server.
const runChrome = promisify(execFile)
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-dream-chrome-'))
const options = { encoding: 'utf8', timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
baseArgs.push('--user-data-dir=' + profileDir, '--virtual-time-budget=5000')
try {
  const { stdout } = await runChrome(chrome, [...baseArgs, '--dump-dom', url], options)
  const { problems, probe } = validateDump(stdout)
  if (problems.length) throw new Error(problems.join(', '))
  console.log('mcp renderer check OK', JSON.stringify(probe))

  const fixture = JSON.parse(fs.readFileSync(path.join(root, 'examples/v3/alive.json'), 'utf8'))
  const spec = Buffer.from(JSON.stringify({ ...fixture, motion: { ...fixture.motion, speed: 0.55 } }))
  const layered = url + '&spec=' + encodeURIComponent(spec.toString('base64'))
  const result = await runChrome(chrome, [...baseArgs, '--dump-dom', layered], options)
  const v3 = validateDump(result.stdout)
  if (v3.problems.length) throw new Error(v3.problems.join(', '))
  if (v3.probe.protocol !== 3 || v3.probe.tier !== 'L3' || v3.probe.layers !== 4 || v3.probe.tempo !== 0.55 || !v3.probe.animated) {
    throw new Error('expected the four-layer animated L3 fixture at 0.55× speed')
  }
  console.log('mcp layered renderer check OK', JSON.stringify(v3.probe))

  const shot = process.env.AI_DREAM_SHOT
  if (shot) {
    await runChrome(chrome, [...baseArgs, '--window-size=900,600', '--screenshot=' + shot, url], options)
    if (!fs.existsSync(shot)) throw new Error('screenshot capture failed')
    console.log('screenshot:', shot)
  }
} catch (error) {
  console.error('mcp renderer check failed:', error.message)
  process.exitCode = 1
} finally {
  server.close()
  fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 })
}
