/**
 * Client half of the AI canvas bundle (zero-build lazy-CJS factory).
 *
 * Registers:
 *  - a right-sidebar tab type `ai-canvas` plus its body,
 *  - the guide card that opens that tab,
 *  - a Markdown fence layer for the `canvas` language that replaces the raw
 *    JSON with a compact, clickable pill in the conversation.
 *
 * The body reads the latest ```canvas fence out of the live Chat snapshot and
 * renders it as an SVG diagram or a card grid. No durable state.
 */
window.__ModuleLoader__.load({
  id: 'dsh-ai-dream',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PKG = 'dsh-ai-dream'
    const KIND = 'ai-canvas'
    const NAME = 'Dream'

    const MAX_NODES = 10
    const MAX_EDGES = 14
    const MAX_CARDS = 6
    const TONES = new Set(['default', 'accent', 'warn', 'good'])

    /** Default expression when the assistant has not expressed anything yet. */
    const MOOD_DEFAULT = {
      kind: 'mood',
      mood: 'neutral',
      intensity: 0.35,
      transition: { style: 'soft', speed: 'medium' },
      nebula: { pattern: 'spiral', density: 0.55, activity: 0.45 },
      orb: { size: 0.5, pulse: 'breathe', tone: 'neutral' },
      neurons: [],
    }

    /** Mood = the subconscious background emotion: ambient tint + flowing spectrum. */
    const MOODS = {
      neutral: { base: '#05070c', tint: '#5f7bb8', spectrum: ['#dbe8ff', '#8fb0d9', '#5f7bb8', '#c9d6ff'], core: '#eef4ff' },
      calm: { base: '#03070c', tint: '#2f9fb5', spectrum: ['#5fd0e0', '#2f8fa6', '#4aa8ff', '#8ee6d8'], core: '#e6fbff' },
      curious: { base: '#0a0702', tint: '#d08a1e', spectrum: ['#ffc247', '#f2b93f', '#ff9f43', '#ffe9a8'], core: '#fff6dd' },
      uneasy: { base: '#0b0710', tint: '#7a4f9e', spectrum: ['#a06bb0', '#6a4b8f', '#d9534f', '#c9a3e0'], core: '#f2e6ff' },
      warm: { base: '#100705', tint: '#c2563a', spectrum: ['#ff9a6b', '#ff7aa8', '#d9534f', '#ffd9c5'], core: '#fff0e8' },
      tired: { base: '#0a0c0f', tint: '#5b6672', spectrum: ['#8f98a6', '#6b7482', '#b9c2cc', '#4a5361'], core: '#eef2f6' },
      excited: { base: '#120518', tint: '#b2308f', spectrum: ['#ff4f86', '#7d63ff', '#66e0ff', '#ffb02e'], core: '#fff0f8' },
      focused: { base: '#030712', tint: '#3b6fe0', spectrum: ['#6fa8ff', '#3b6fe0', '#1d3a8a', '#b7d4ff'], core: '#eaf2ff' },
      amused: { base: '#0d0710', tint: '#c2557e', spectrum: ['#ffb3c9', '#aef0d2', '#ffe6a3', '#ff9ec4'], core: '#fff5fa' },
    }

    /** How each mood drifts: duration factor and easing. */
    const MOTION = {
      neutral: { speed: 1.0, timing: 'ease-in-out' },
      calm: { speed: 1.3, timing: 'ease-in-out' },
      curious: { speed: 0.8, timing: 'ease-in-out' },
      uneasy: { speed: 0.45, timing: 'steps(2, end)' },
      warm: { speed: 1.0, timing: 'ease-in-out' },
      tired: { speed: 1.8, timing: 'ease-in-out' },
      excited: { speed: 0.5, timing: 'ease-in-out' },
      focused: { speed: 1.2, timing: 'ease-in-out' },
      amused: { speed: 0.7, timing: 'ease-in-out' },
    }

    const TRANSITION_STYLES = ['soft', 'ripple', 'burst', 'dissolve', 'snap']
    const TRANSITION_SPEEDS = { slow: 2400, medium: 1100, fast: 480 }
    const NEBULA_PATTERNS = ['spiral', 'ring', 'cloud', 'streak', 'rain', 'fog']
    const ORB_PULSES = ['steady', 'breathe', 'flicker']
    const ORB_TONES = ['warm', 'cool', 'neutral', 'bright']

    function clamp(value, min, max, fallback) {
      const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
      return Math.min(max, Math.max(min, number))
    }

    function pick(value, allowed, fallback) {
      return allowed.indexOf(value) >= 0 ? value : fallback
    }

    const FONT = 'inherit'
    const EDGE = 'var(--dsw-alias-border-l4, #b6b6b6)'
    const NODE_FILL = 'var(--dsw-alias-bg-layer-1, #ffffff)'
    const NODE_STROKE = 'var(--dsw-alias-border-l2, #d9d9d9)'
    const LABEL = 'var(--dsw-alias-label-primary, #1a1a1a)'
    const LABEL_2 = 'var(--dsw-alias-label-secondary, #555)'
    const CAPTION = 'var(--dsw-alias-label-caption, #aaa)'
    const BG = 'var(--dsw-alias-bg-base, #fff)'
    const BORDER = 'var(--dsw-alias-border-l2, #e0e0e0)'
    const LAYER_BG = 'var(--dsw-alias-bg-layer-1, #fff)'
    const ACCENT = 'var(--dsw-alias-state-business-primary, #4c8dff)'
    const WARN = 'var(--dsw-alias-state-warn-primary, #e8a020)'
    const GOOD = 'var(--dsw-alias-state-success-primary, var(--dsw-alias-state-business-primary, #3aa76d))'

    /** Set in `apply`; lets the conversation pill open the sidebar tab. */
    /** Open the canvas tab; returns whether the host accepted the request. */
    let openCanvas = () => false

    // ---------------------------------------------------------------- parsing

    function cut(value, max) {
      if (typeof value !== 'string') return ''
      const text = value.trim()
      if (!text) return ''
      return text.length > max ? text.slice(0, max - 1) + '…' : text
    }

    function toneOf(value) {
      return TONES.has(value) ? value : 'default'
    }

    const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

    function hexColor(value) {
      if (typeof value !== 'string') return null
      const text = value.trim()
      return HEX_COLOR.test(text) ? text.toLowerCase() : null
    }

    /**
     * Resolve the palette of one expression (protocol v2):
     * AI-authored colours take precedence, the built-in mood palette is the fallback.
     */
    function resolveColors(raw, moodKey) {
      const base = MOODS[moodKey] || MOODS.neutral
      const source = raw.palette && typeof raw.palette === 'object' ? raw.palette : {}
      const custom = {
        base: hexColor(source.base),
        core: hexColor(source.core),
        tone: hexColor(source.tone),
        spectrum: Array.isArray(source.spectrum)
          ? source.spectrum.map(hexColor).filter(Boolean).slice(0, 4)
          : [],
      }
      const anyCustom = custom.base || custom.core || custom.tone || custom.spectrum.length > 0
      if (!anyCustom) {
        return { base: base.base, tint: base.tint, spectrum: base.spectrum.slice(), core: base.core }
      }
      const core = custom.core || custom.spectrum[0] || base.core
      const tone = custom.tone || custom.spectrum[1] || base.spectrum[1]
      return {
        base: custom.base || base.base,
        tint: custom.tone || base.tint,
        core,
        spectrum: [
          custom.spectrum[0] || core,
          custom.spectrum[1] || tone,
          custom.spectrum[2] || custom.spectrum[0] || tone,
          custom.spectrum[3] || custom.spectrum[1] || core,
        ],
      }
    }

    /**
     * Session emotion signature (v0.5): name -> palette/motion/form.
     * Fed by the host projection (host-side init) and by `define` blocks (the
     * model adding an emotion mid-conversation). Client memory only for now.
     */
    const SIGNATURE = new Map()

    /** Runtime configuration from the host (v0.6); mirrored locally for rendering. */
    const CONFIG = {
      holdSeconds: 6,
      decaySeconds: 3,
      defaultIntensity: 0.6,
      allowInlinePalette: true,
      replayEnabled: true,
      calibrationEnabled: true,
    }

    function applyConfig(raw) {
      if (!raw || typeof raw !== 'object') return
      const num = (value, min, max, fallback) => (
        typeof value === 'number' && Number.isFinite(value)
          ? Math.min(max, Math.max(min, value))
          : fallback
      )
      CONFIG.holdSeconds = num(raw.holdSeconds, 1, 60, CONFIG.holdSeconds)
      CONFIG.decaySeconds = num(raw.decaySeconds, 0.5, 30, CONFIG.decaySeconds)
      CONFIG.defaultIntensity = num(raw.defaultIntensity, 0.2, 1, CONFIG.defaultIntensity)
      CONFIG.allowInlinePalette = raw.allowInlinePalette !== false
      CONFIG.replayEnabled = raw.replayEnabled !== false
      CONFIG.calibrationEnabled = raw.calibrationEnabled !== false
    }

    function signatureEntry(name) {
      return name ? SIGNATURE.get(name) || null : null
    }

    /** Session emotion history (v1.0): newest last, capped. */
    const HISTORY = []

    /** User calibration (v1.0): a small intensity bias applied to every expression. */
    const CALIBRATION = { intensityBias: 0 }
    const CALIBRATION_KEY = 'ai-dream:calibration'
    const SIGNATURE_CACHE_KEY = 'ai-dream:signature'

    function loadLocalState() {
      try {
        const calibration = JSON.parse(window.localStorage.getItem(CALIBRATION_KEY) || 'null')
        if (calibration && typeof calibration.intensityBias === 'number') {
          CALIBRATION.intensityBias = Math.min(0.4, Math.max(-0.4, calibration.intensityBias))
        }
      } catch {
        // storage unavailable: defaults stand
      }
    }

    function saveCalibration() {
      try {
        window.localStorage.setItem(CALIBRATION_KEY, JSON.stringify(CALIBRATION))
      } catch {
        // ignore storage failures
      }
    }

    const CALIBRATION_NOTE_MS = 1600

    /** Mirror of renderer/core.mjs calibrationNoteFor (unit-tested there). */
    function calibrationNoteFor(bias, delta) {
      const next = Math.round(Math.min(0.4, Math.max(-0.4, (typeof bias === 'number' ? bias : 0) + (typeof delta === 'number' ? delta : 0))) * 100) / 100
      if (Math.abs(next) >= 0.4 - 1e-9) return '已到上限 · 只影响画面'
      return delta > 0 ? '更亮了 · 只影响画面' : '更淡了 · 只影响画面'
    }

    /** Mirror of renderer/core.mjs calibrationSnippet: copy-ready model-side calibration. */
    function calibrationSnippet(bias) {
      const value = typeof bias === 'number' && Number.isFinite(bias) ? bias : 0
      const rounded = Math.round(Math.min(0.4, Math.max(-0.4, value)) * 100) / 100
      const intensity = Math.round(Math.min(1, Math.max(0.2, 0.6 + rounded)) * 100) / 100
      const tone = rounded === 0 ? null : rounded > 0 ? '画布偏好更亮/更强' : '画布偏好更淡/更弱'
      return { bias: rounded, intensity, tone, json: tone ? JSON.stringify({ tone, intensity }) : null }
    }

    /**
     * "Sync to AI" (v1.20): export the canvas calibration as a copy-ready
     * calibration.json snippet, so users can feed it to the model-side channel.
     */
    function CalibrationSync(props) {
      const bias = props && typeof props.bias === 'number' ? props.bias : 0
      const [open, setOpen] = React.useState(false)
      const buttonRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const textareaRef = React.useRef(null)
      const snippet = calibrationSnippet(bias)

      React.useEffect(() => {
        if (!open || typeof document === 'undefined') return undefined
        const onKey = event => {
          if (event.key !== 'Escape' || event.isComposing) return
          const target = event.target
          if (target && target.closest && target.closest('input, [contenteditable="true"]')) return
          setOpen(false)
          if (buttonRef.current) buttonRef.current.focus()
        }
        const onPointer = event => {
          const panel = panelRef.current
          const button = buttonRef.current
          if (panel && panel.contains(event.target)) return
          if (button && button.contains(event.target)) return
          setOpen(false)
        }
        document.addEventListener('keydown', onKey)
        document.addEventListener('mousedown', onPointer, true)
        const textarea = textareaRef.current
        if (textarea && typeof textarea.focus === 'function') textarea.focus()
        return () => {
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('mousedown', onPointer, true)
        }
      }, [open])

      const close = () => {
        setOpen(false)
        if (buttonRef.current && typeof buttonRef.current.focus === 'function') buttonRef.current.focus()
      }
      const selectAll = () => {
        const textarea = textareaRef.current
        if (!textarea) return
        textarea.focus()
        if (typeof textarea.select === 'function') textarea.select()
      }

      return h('div', { style: { position: 'relative' } },
        h('button', {
          ref: buttonRef,
          type: 'button',
          'data-ai-dream-sync': '1',
          'aria-expanded': open ? 'true' : 'false',
          'aria-controls': 'ai-dream-sync-panel',
          'aria-label': '把画布校准同步给 AI（可选择复制配置）',
          title: '导出模型侧校准配置',
          onClick: () => setOpen(value => !value),
          style: {
            border: '0.5px solid ' + BORDER,
            background: 'rgba(8,12,20,0.55)',
            color: LABEL_2,
            borderRadius: 6,
            minHeight: 24,
            padding: '3px 8px',
            fontSize: 11,
            font: 'inherit',
            cursor: 'pointer',
          },
        }, '同步给 AI'),
        open
          ? h('div', {
            ref: panelRef,
            id: 'ai-dream-sync-panel',
            role: 'dialog',
            tabIndex: -1,
            'data-ai-dream-sync-panel': '1',
            'aria-label': '同步校准给 AI',
            style: {
              position: 'absolute',
              right: 0,
              bottom: 'calc(100% + 8px)',
              width: 300,
              maxHeight: 320,
              overflow: 'auto',
              background: 'rgba(6,9,16,0.97)',
              border: '0.5px solid rgba(255,255,255,0.22)',
              borderRadius: 10,
              padding: '10px 12px',
              boxShadow: '0 8px 26px rgba(0,0,0,0.5)',
              color: '#dfe7f2',
              textAlign: 'left',
            },
          },
          h('div', {
            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
          },
          h('div', { style: { fontSize: 12, fontWeight: 600, color: '#e9f0ff' } }, '同步校准给 AI'),
          h('button', {
            type: 'button',
            'data-ai-dream-sync-close': '1',
            onClick: close,
            'aria-label': '关闭同步面板',
            style: {
              width: 24,
              height: 24,
              borderRadius: 6,
              border: '0.5px solid rgba(255,255,255,0.2)',
              background: 'transparent',
              color: '#c8d2e0',
              font: 'inherit',
              cursor: 'pointer',
            },
          }, '✕')),
          h('div', {
            'data-ai-dream-sync-state': '1',
            style: { fontSize: 11, lineHeight: 1.5, color: '#c8d2e0', marginBottom: 6 },
          }, snippet.tone
            ? '画布偏' + (snippet.bias > 0 ? '强' : '弱') + ' ' + snippet.bias.toFixed(2) + '（只影响画面；强度取 0.6+bias）'
            : '当前校准为 0（不需要同步）'),
          snippet.json
            ? h('textarea', {
              ref: textareaRef,
              readOnly: true,
              'data-ai-dream-sync-text': '1',
              value: snippet.json,
              rows: 2,
              style: {
                width: '100%',
                boxSizing: 'border-box',
                background: 'rgba(255,255,255,0.06)',
                color: '#e9f0ff',
                border: '0.5px solid rgba(255,255,255,0.2)',
                borderRadius: 6,
                padding: '6px 8px',
                font: '11px/1.4 ui-monospace, monospace',
                resize: 'none',
              },
            })
            : null,
          snippet.json
            ? h('div', {
              style: { fontSize: 10.5, lineHeight: 1.55, color: '#8b96a6', marginTop: 6 },
            },
            '写入文件并重载插件后，AI 会照此表达。文件：',
            h('code', { style: { color: '#c8d2e0', wordBreak: 'break-all' } }, '%USERPROFILE%\\.dsh\\storages\\dsh-ai-dream\\calibration.json'),
            '（macOS/Linux：~/.dsh/storages/dsh-ai-dream/calibration.json）',
            h('br'),
            '会整份覆盖该文件；对本机所有会话与 AI 回复生效；数字可改；JSON 写错会被忽略。')
            : null,
          snippet.json
            ? h('div', { style: { display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' } },
              h('button', {
                type: 'button',
                'data-ai-dream-sync-select': '1',
                onClick: selectAll,
                style: {
                  border: '0.5px solid rgba(255,255,255,0.24)',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#e9f0ff',
                  borderRadius: 6,
                  padding: '2px 8px',
                  font: 'inherit',
                  fontSize: 10.5,
                  cursor: 'pointer',
                },
              }, '全选'),
              h('span', { style: { fontSize: 10, color: '#78838f' } }, '然后 Ctrl+C 复制'))
            : null)
          : null)
    }

    // One-time onboarding flag (v1.12): explain the canvas controls once per browser.
    const ONBOARD_KEY = 'ai-dream:onboarded:v1'
    // Test hook: window.__AI_DREAM_FORCE_ONBOARD (CDP preload) or ?ai-dream-onboard=1
    // forces the hint and disables auto-hide; no effect for real users.
    const FORCE_ONBOARD = (typeof window !== 'undefined' && window.__AI_DREAM_FORCE_ONBOARD === true)
      || (typeof location !== 'undefined' && /[?&]ai-dream-onboard=1/.test(location.search))
    // Test hook: window.__AI_DREAM_FORCE_EMPTY (CDP preload) forces the waiting state.
    const FORCE_EMPTY = (typeof window !== 'undefined' && window.__AI_DREAM_FORCE_EMPTY === true)
    // Test hook: window.__AI_DREAM_FORCE_FORM forces one renderer form (rain/fog/...).
    const FORCE_FORM = (typeof window !== 'undefined' && typeof window.__AI_DREAM_FORCE_FORM === 'string')
      ? window.__AI_DREAM_FORCE_FORM
      : null
    // Test hook: window.__AI_DREAM_FORCE_PARTIAL injects a partial (streaming) model.
    const FORCE_PARTIAL = (typeof window !== 'undefined' && window.__AI_DREAM_FORCE_PARTIAL === true)
    // Test hook: window.__AI_DREAM_FORCE_V3 injects a full v3 expression for GUI checks.
    const FORCE_V3 = (typeof window !== 'undefined' && window.__AI_DREAM_FORCE_V3 && typeof window.__AI_DREAM_FORCE_V3 === 'object')
      ? window.__AI_DREAM_FORCE_V3
      : null

    // Empty-state ring animation, injected once; reduced motion is handled in CSS.
    if (typeof document !== 'undefined' && !document.getElementById('ai-dream-style')) {
      const style = document.createElement('style')
      style.id = 'ai-dream-style'
      style.textContent = '@keyframes aiDreamEmptyPulse{0%,100%{opacity:.3}50%{opacity:.65}}'
        + 'button[data-ai-dream-signature-btn]:focus-visible,button[data-ai-dream-signature-close]:focus-visible'
        + '{outline:1px solid rgba(255,255,255,0.6) !important; outline-offset:2px}'
        + 'button[data-ai-dream-dot]:focus-visible'
        + '{outline:2px solid rgba(255,255,255,0.95) !important; outline-offset:2px; box-shadow:0 0 0 3px rgba(0,0,0,0.65) !important}'
        + '@media (prefers-reduced-motion: reduce){[data-ai-dream-empty-ring]{animation:none !important}}'
      document.head.appendChild(style)
    }

    function readOnboarded() {
      if (FORCE_ONBOARD) return false
      try {
        return window.localStorage.getItem(ONBOARD_KEY) === '1'
      } catch {
        return false
      }
    }

    function markOnboarded() {
      try {
        window.localStorage.setItem(ONBOARD_KEY, '1')
      } catch {
        // ignore storage failures
      }
    }

    /** Cross-session signature cache: names keep resolving before the host init finishes. */
    function loadCachedSignature() {
      try {
        const cached = JSON.parse(window.localStorage.getItem(SIGNATURE_CACHE_KEY) || 'null')
        return cached && Array.isArray(cached.emotions) ? cached.emotions : null
      } catch {
        return null
      }
    }

    function saveCachedSignature(emotions) {
      try {
        window.localStorage.setItem(SIGNATURE_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), emotions }))
      } catch {
        // ignore storage failures
      }
    }

    function recordHistory(model) {
      if (!model || model.kind !== 'mood') return
      const name = model.name || model.mood || ''
      HISTORY.push({ name, intensity: model.intensity, at: Date.now() })
      if (HISTORY.length > 24) HISTORY.shift()
    }

    /** Validate one signature entry (shared by `signature` and `define` blocks). */
    function normalizeEmotionEntry(raw) {
      if (!raw || typeof raw !== 'object') return null
      const name = cut(raw.name, 40)
      if (!name) return null
      const palette = raw.palette && typeof raw.palette === 'object' ? raw.palette : {}
      const colors = {
        base: hexColor(palette.base),
        core: hexColor(palette.core),
        tone: hexColor(palette.tone),
        spectrum: Array.isArray(palette.spectrum)
          ? palette.spectrum.map(hexColor).filter(Boolean).slice(0, 4)
          : [],
      }
      if (!colors.base && !colors.core && !colors.tone && !colors.spectrum.length) return null
      const motion = raw.motion && typeof raw.motion === 'object' ? raw.motion : {}
      return {
        name,
        palette: colors,
        motion: {
          speed: clamp(motion.speed, 0.2, 2, 1),
          amplitude: clamp(motion.amplitude, 0.1, 1, 0.5),
        },
        form: pick(raw.form, NEBULA_PATTERNS, 'cloud'),
      }
    }

    function normalize(raw) {
      if (!raw || typeof raw !== 'object') return null
      const kind = raw.kind
      const title = cut(raw.title, 48)
      if (kind === 'diagram') {
        const source = Array.isArray(raw.nodes) ? raw.nodes : []
        const nodes = []
        const known = new Set()
        for (const item of source) {
          if (nodes.length >= MAX_NODES) break
          if (!item || typeof item !== 'object') continue
          const id = cut(item.id, 32)
          if (!id || known.has(id)) continue
          known.add(id)
          nodes.push({
            id,
            label: cut(item.label, 40) || id,
            detail: cut(item.detail, 120),
            tone: toneOf(item.tone),
          })
        }
        if (!nodes.length) return null
        const edges = []
        if (Array.isArray(raw.edges)) {
          for (const item of raw.edges) {
            if (edges.length >= MAX_EDGES) break
            if (!item || typeof item !== 'object') continue
            const from = cut(item.from, 32)
            const to = cut(item.to, 32)
            if (!known.has(from) || !known.has(to) || from === to) continue
            edges.push({ from, to })
          }
        }
        return { kind, title, nodes, edges }
      }
      if (kind === 'mood') {
        const name = cut(raw.name, 40)
        // A signed emotion supplies palette/motion/form; inline values win field by field.
        const entry = signatureEntry(name)
        let merged = entry
          ? {
            ...entry,
            ...raw,
            palette: {
              ...(entry.palette || {}),
              ...(raw.palette && typeof raw.palette === 'object' ? raw.palette : {}),
            },
            motion: {
              ...(entry.motion || {}),
              ...(raw.motion && typeof raw.motion === 'object' ? raw.motion : {}),
            },
            form: raw.form || entry.form,
          }
          : raw
        if (entry && CONFIG.allowInlinePalette === false) {
          merged = { ...merged, palette: entry.palette }
        }
        const moodKey = Object.prototype.hasOwnProperty.call(MOODS, merged.mood)
          ? merged.mood
          : Object.prototype.hasOwnProperty.call(MOODS, name) ? name : 'neutral'
        const transition = merged.transition && typeof merged.transition === 'object' ? merged.transition : {}
        const nebula = merged.nebula && typeof merged.nebula === 'object' ? merged.nebula : {}
        const orb = merged.orb && typeof merged.orb === 'object' ? merged.orb : {}
        const motion = merged.motion && typeof merged.motion === 'object' ? merged.motion : {}
        const form = typeof merged.form === 'string' && NEBULA_PATTERNS.indexOf(merged.form) >= 0 ? merged.form : null
        return {
          kind,
          name,
          mood: moodKey,
          colors: resolveColors(merged, moodKey),
          intensity: clamp(merged.intensity, 0.2, 1, CONFIG.defaultIntensity),
          motion: {
            speed: clamp(motion.speed, 0.2, 2, 1),
            amplitude: clamp(motion.amplitude, 0.1, 1, 0.5),
          },
          transition: {
            style: pick(transition.style, TRANSITION_STYLES, 'soft'),
            speed: pick(transition.speed, Object.keys(TRANSITION_SPEEDS), 'medium'),
          },
          nebula: {
            pattern: pick(form || nebula.pattern, NEBULA_PATTERNS, 'spiral'),
            density: clamp(nebula.density, 0.1, 1, 0.6),
            activity: clamp(nebula.activity, 0.1, 1, 0.5),
          },
          orb: {
            size: clamp(orb.size, 0.1, 1, 0.5),
            pulse: pick(orb.pulse, ORB_PULSES, 'breathe'),
            tone: pick(orb.tone, ORB_TONES, 'neutral'),
          },
        }
      }
      if (kind === 'signature' || kind === 'define') {
        const limit = kind === 'signature' ? 32 : 12
        const emotions = (Array.isArray(raw.emotions) ? raw.emotions : [])
          .map(normalizeEmotionEntry)
          .filter(Boolean)
          .slice(0, limit)
        return emotions.length ? { kind, emotions } : null
      }
      if (kind === 'cards') {
        const source = Array.isArray(raw.cards) ? raw.cards : []
        const cards = []
        for (const item of source) {
          if (cards.length >= MAX_CARDS) break
          if (!item || typeof item !== 'object') continue
          cards.push({
            title: cut(item.title, 48) || '—',
            body: cut(item.body, 200),
            tone: toneOf(item.tone),
          })
        }
        return cards.length ? { kind, title, cards } : null
      }
      return null
    }

    function parseCanvas(code) {
      if (typeof code !== 'string' || !code.trim()) return null
      const body = code.trim()
      let parsed
      try {
        parsed = JSON.parse(body)
      } catch {
        const match = body.match(/\{[\s\S]*\}/)
        if (!match) return null
        try {
          parsed = JSON.parse(match[0])
        } catch {
          return null
        }
      }
      const model = normalize(parsed)
      if (model && (Array.isArray(parsed.layers) || (parsed.macros && typeof parsed.macros === 'object') || Array.isArray(parsed.keyframes))) {
        model.v3 = planV3Client(parsed)
      }
      return model
    }

    // ------------------------------------------------- protocol v3 rendering
    // Client-side planner mirror (the authoritative planner is renderer/core.mjs;
    // both are covered by tests/parity asserts). Unknown vocabulary never fails.

    const V3_CLIENT_PRIMITIVES = ['blob', 'ring', 'band', 'spiral', 'lines', 'haze', 'particles', 'macro']
    const V3_CLIENT_LIMIT_LAYERS = 8

    function v3Clamp(value, min, max, fallback) {
      return typeof value === 'number' && Number.isFinite(value)
        ? Math.min(max, Math.max(min, value))
        : fallback
    }

    function v3GuessFamily(name) {
      const text = String(name || '').toLowerCase()
      for (const hint of ['ring', 'spiral', 'blob', 'haze', 'particles', 'lines', 'band']) {
        if (text.indexOf(hint) >= 0) return hint
      }
      return 'blob'
    }

    function v3ResolvePrimitive(layer, macros, depth) {
      const source = layer && typeof layer === 'object' ? layer : {}
      const raw = typeof source.primitive === 'string' ? source.primitive.trim() : ''
      const known = value => V3_CLIENT_PRIMITIVES.indexOf(value) >= 0
      if (known(raw) && raw !== 'macro') return raw
      if (raw === 'macro') {
        const macro = macros[source.name]
        if (macro && depth < 2) return v3ResolvePrimitive(macro, macros, depth + 1)
      }
      const fallback = typeof source.fallback === 'string' ? source.fallback : ''
      if (known(fallback) && fallback !== 'macro') return fallback
      return v3GuessFamily(raw || source.name)
    }

    function v3NormalizeLayer(layer, index, macros, total) {
      const source = layer && typeof layer === 'object' ? layer : {}
      const out = {
        primitive: v3ResolvePrimitive(source, macros, 0),
        paletteSlot: typeof source.paletteSlot === 'string' ? source.paletteSlot : null,
        count: Math.round(v3Clamp(source.count, 1, 6, 1)),
        size: v3Clamp(source.size, 0, 1, 0.5),
        softness: v3Clamp(source.softness, 0, 1, 0.5),
        opacity: v3Clamp(source.opacity, 0, 1, 0.7),
        angle: v3Clamp(source.angle, -180, 180, 0),
        blend: typeof source.blend === 'string' ? source.blend : 'normal',
        grain: v3Clamp(source.grain, 0, 1, 0),
        rotation: v3Clamp(source.rotation, -180, 180, 0),
        relations: [],
      }
      if (source.transform && typeof source.transform === 'object') {
        const t = source.transform
        out.transform = {
          scale: v3Clamp(t.scale, 0.05, 4, 1),
          rotate: v3Clamp(t.rotate, -180, 180, 0),
          skew: v3Clamp(t.skew, -45, 45, 0),
          translate: Array.isArray(t.translate) ? [v3Clamp(t.translate[0], -1, 1, 0), v3Clamp(t.translate[1], -1, 1, 0)] : null,
        }
      }
      if (source.mask && typeof source.mask === 'object') {
        out.mask = {
          type: typeof source.mask.type === 'string' ? source.mask.type : 'radial',
          softness: v3Clamp(source.mask.softness, 0, 1, 0.5),
          angle: v3Clamp(source.mask.angle, -180, 180, 0),
        }
      }
      out.motion = source.motion && typeof source.motion === 'object' ? source.motion : {}
      if (Array.isArray(source.keyframes)) out.keyframes = source.keyframes
      if (Array.isArray(source.relations)) {
        for (const relation of source.relations.slice(0, 3)) {
          if (!relation || ['follow', 'converge', 'split', 'echo'].indexOf(relation.type) < 0) continue
          const target = Number(relation.target)
          if (!Number.isFinite(target) || target < 0 || target >= total) continue
          out.relations.push({ type: relation.type, target: Math.round(target) })
        }
      }
      return out
    }

    function planV3Client(expression) {
      const raw = expression && typeof expression === 'object' ? expression : {}
      const macros = raw.macros && typeof raw.macros === 'object' ? raw.macros : {}
      const sourceLayers = Array.isArray(raw.layers) ? raw.layers.slice(0, V3_CLIENT_LIMIT_LAYERS).length : 0
      const layers = []
      if (Array.isArray(raw.layers)) {
        for (const layer of raw.layers.slice(0, V3_CLIENT_LIMIT_LAYERS)) {
          layers.push(v3NormalizeLayer(layer, layers.length, macros, sourceLayers))
        }
      }
      const paletteSource = raw.palette && typeof raw.palette === 'object' ? raw.palette : {}
      const hex = value => (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim().toLowerCase() : null)
      return {
        tier: layers.length > 0 ? 'L2' : 'L1',
        layers,
        seed: Number.isFinite(raw.seed) ? Math.max(0, Math.round(raw.seed)) : 0,
        variation: v3Clamp(raw.variation, 0, 1, 0),
        intensity: v3Clamp(raw.intensity, 0.2, 1, 0.6),
        palette: {
          base: hex(paletteSource.base) || '#05070c',
          core: hex(paletteSource.core) || '#cfe0ff',
          tone: hex(paletteSource.tone) || '#5f7bb8',
          spectrum: Array.isArray(paletteSource.spectrum) ? paletteSource.spectrum.map(hex).filter(Boolean).slice(0, 4) : [],
        },
      }
    }

    function v3PaletteColor(palette, slot) {
      if (!palette) return '#cfe0ff'
      if (slot === 'tone') return palette.tone || palette.core
      if (slot && slot.indexOf('spectrum') === 0) {
        const index = Number(slot.slice('spectrum'.length)) || 0
        return palette.spectrum[index] || palette.tone || palette.core
      }
      return palette.core
    }

    function v3LayerBackground(layer, palette) {
      const core = v3PaletteColor(palette, layer.paletteSlot)
      const tone = palette.tone || core
      const spectrum1 = palette.spectrum[1] || tone
      const size = Math.round(20 + layer.size * 60)
      const angle = Math.round(layer.angle || 0)
      if (layer.primitive === 'ring') {
        const inner = Math.max(8, size - 26)
        return 'radial-gradient(circle closest-side, transparent ' + inner + '%, ' + core + ' ' + (inner + 4) + '%, transparent ' + (inner + 16) + '%)'
      }
      if (layer.primitive === 'band') {
        return 'linear-gradient(' + angle + 'deg, transparent 30%, ' + core + ' 50%, transparent 70%)'
      }
      if (layer.primitive === 'spiral') {
        return 'conic-gradient(from ' + angle + 'deg, transparent 0%, ' + spectrum1 + ' 18%, transparent 36%, ' + core + ' 62%, transparent 100%)'
      }
      if (layer.primitive === 'lines') {
        return 'repeating-linear-gradient(' + (angle || 100) + 'deg, transparent 0 14px, ' + core + ' 15px 16px, transparent 17px 30px)'
      }
      if (layer.primitive === 'haze') {
        return 'radial-gradient(ellipse closest-side, ' + tone + ' 0%, transparent 96%)'
      }
      if (layer.primitive === 'particles') {
        return 'radial-gradient(circle at 28% 36%, ' + core + ' 0 1.5px, transparent 2.5px), radial-gradient(circle at 68% 62%, ' + tone + ' 0 1.5px, transparent 2.5px), radial-gradient(circle at 44% 74%, ' + core + ' 0 1px, transparent 2px)'
      }
      return 'radial-gradient(circle closest-side, ' + core + ' 0%, ' + tone + ' ' + size + '%, transparent 96%)'
    }

    // Animation mirrors of renderer/core.mjs samplers (deterministic, bounded).
    function v3HashUnit(seed, index) {
      let x = (Math.imul(Math.round(seed || 0) | 0, 374761393) + Math.imul(Math.round(index || 0) | 0, 668265263)) | 0
      x = Math.imul(x ^ (x >>> 13), 1274126177)
      x = (x ^ (x >>> 16)) >>> 0
      return x / 4294967295
    }

    function v3VariationOffset(seed, variation, index) {
      const amount = v3Clamp(variation, 0, 1, 0)
      return (v3HashUnit(seed, index) * 2 - 1) * amount
    }

    function v3Easing(name, progress) {
      const value = Math.min(1, Math.max(0, typeof progress === 'number' && Number.isFinite(progress) ? progress : 0))
      if (name === 'ease-in') return value * value
      if (name === 'ease-out') return 1 - (1 - value) * (1 - value)
      if (name === 'ease-in-out') return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2
      const steps = /^steps\((\d{1,2})\)$/.exec(typeof name === 'string' ? name : '')
      if (steps) {
        const count = Math.max(1, Math.min(20, Number(steps[1])))
        return Math.floor(value * count) / count
      }
      return value
    }

    function v3SampleKeyframes(keyframes, progress) {
      if (!Array.isArray(keyframes) || keyframes.length < 2) return {}
      const frames = keyframes.filter(frame => frame && Number.isFinite(frame.at)).slice(0, 12)
      if (frames.length < 2) return {}
      const t = v3Clamp(progress, 0, 1, 0)
      let from = frames[0]
      let to = frames[frames.length - 1]
      for (let index = 0; index < frames.length - 1; index += 1) {
        const a = frames[index]
        const b = frames[index + 1]
        if (t >= a.at && t <= b.at) {
          from = a
          to = b
          break
        }
      }
      const span = to.at - from.at
      const local = span <= 0 ? 0 : v3Easing(to.easing, (t - from.at) / span)
      const out = {}
      const keys = new Set(Object.keys(from.values || {}).concat(Object.keys(to.values || {})))
      keys.forEach(key => {
        const a = from.values && Number.isFinite(from.values[key]) ? from.values[key] : null
        const b = to.values && Number.isFinite(to.values[key]) ? to.values[key] : null
        if (a === null && b === null) return
        if (a === null) out[key] = b
        else if (b === null) out[key] = a
        else out[key] = a + (b - a) * local
      })
      return out
    }

    function v3SampleMotion(motion, tSeconds, reducedMotion) {
      const source = motion && typeof motion === 'object' ? motion : {}
      const t = Math.max(0, Number.isFinite(tSeconds) ? tSeconds : 0)
      const base = { dx: 0, dy: 0, scale: 1, rotate: 0, opacity: 1 }
      if (reducedMotion) return base
      if (source.hold && typeof source.hold === 'object') {
        const hold = v3Clamp(source.hold.holdSeconds, 0.5, 20, 2)
        if (t < hold) return base
      }
      const tau = 2 * Math.PI
      let scale = 1
      let rotate = 0
      let dx = 0
      let dy = 0
      let opacity = 1
      if (source.breath && typeof source.breath === 'object') {
        const rate = v3Clamp(source.breath.rate, 0.05, 2, 0.3)
        const depth = v3Clamp(source.breath.depth, 0, 0.3, 0.06)
        scale *= 1 + depth * Math.sin(tau * rate * t)
        opacity *= 1 - depth * 0.35 * (0.5 + 0.5 * Math.sin(tau * rate * t + Math.PI))
      }
      if (source.drift && typeof source.drift === 'object') {
        const x = v3Clamp(source.drift.x, -0.3, 0.3, 0.05)
        const y = v3Clamp(source.drift.y, -0.3, 0.3, 0)
        const speed = v3Clamp(source.drift.speed, 0, 2, 0.4)
        dx += x * 100 * Math.sin(tau * (0.05 + 0.05 * speed) * t)
        dy += y * 100 * Math.sin(tau * (0.04 + 0.04 * speed) * t + 0.7)
      }
      if (source.rotate && typeof source.rotate === 'object') {
        rotate += v3Clamp(source.rotate.speed, -1, 1, 0.1) * 60 * t
      }
      if (source.wobble && typeof source.wobble === 'object') {
        const amplitude = v3Clamp(source.wobble.amplitude, 0, 0.3, 0.08)
        const frequency = v3Clamp(source.wobble.frequency, 0.1, 2, 0.4)
        scale *= 1 + amplitude * Math.sin(tau * frequency * t)
        dx += amplitude * 12 * Math.cos(tau * frequency * t)
      }
      if (source.flicker && typeof source.flicker === 'object') {
        const rate = v3Clamp(source.flicker.rate, 0.5, 3, 1.6)
        const depth = v3Clamp(source.flicker.depth, 0, 0.4, 0.1)
        opacity *= 1 - depth * (0.5 + 0.5 * Math.sin(tau * rate * t))
      }
      if (source.uneven && typeof source.uneven === 'object') {
        const rate = v3Clamp(source.uneven.rate, 0.1, 4, 0.8)
        const clusters = v3Clamp(source.uneven.clusters, 2, 5, 3)
        const envelope = Math.sin(tau * rate * t + Math.sin(tau * 0.23 * t) * clusters)
        opacity *= 1 - 0.12 * (0.5 + 0.5 * envelope)
        scale *= 1 + 0.03 * envelope
      }
      return {
        dx: Math.max(-80, Math.min(80, dx)),
        dy: Math.max(-80, Math.min(80, dy)),
        scale: Math.max(0.2, Math.min(3, scale)),
        rotate: Math.max(-720, Math.min(720, rotate)),
        opacity: Math.max(0, Math.min(1, opacity)),
      }
    }

    function v3ApplyRelations(layers, tSeconds, reducedMotion) {
      const list = Array.isArray(layers) ? layers : []
      const own = list.map(layer => v3SampleMotion(layer.motion, tSeconds, reducedMotion))
      const result = own.map(item => Object.assign({}, item))
      list.forEach((layer, index) => {
        if (!layer || !Array.isArray(layer.relations)) return
        layer.relations.forEach(relation => {
          if (!relation || !Number.isFinite(relation.target) || relation.target < 0 || relation.target >= list.length) return
          if (relation.target === index) return
          const strength = v3Clamp(relation.strength, 0, 1, 0.5)
          const delay = v3Clamp(relation.delay, 0, 2, 0)
          const delayed = delay > 0 ? v3SampleMotion(list[relation.target].motion, Math.max(0, tSeconds - delay), reducedMotion) : own[relation.target]
          const out = result[index]
          if (relation.type === 'follow') {
            out.dx += delayed.dx * strength
            out.dy += delayed.dy * strength
          } else if (relation.type === 'converge') {
            out.dx -= delayed.dx * strength * 0.5
            out.dy -= delayed.dy * strength * 0.5
            out.scale *= 1 - strength * 0.05
          } else if (relation.type === 'split') {
            out.dx -= delayed.dx * strength
            out.dy -= delayed.dy * strength
          } else if (relation.type === 'echo') {
            out.dx += delayed.dx * strength * 0.6
            out.dy += delayed.dy * strength * 0.6
            out.opacity *= 0.65 + 0.35 * strength
          } else {
            return
          }
          out.dx = Math.max(-80, Math.min(80, out.dx))
          out.dy = Math.max(-80, Math.min(80, out.dy))
          out.scale = Math.max(0.2, Math.min(3, out.scale))
          out.opacity = Math.max(0, Math.min(1, out.opacity))
        })
      })
      return result
    }

    /** v3 scene: layers rendered as absolutely positioned CSS layers (no layout animation). */
    /** One absolutely positioned v3 layer node. */
    // Mirror of directionTransformV3 in renderer/core.mjs.
    function v3DirectionTransform(layer) {
      const source = layer && typeof layer === 'object' ? layer : {}
      const angle = Math.max(-180, Math.min(180, Number.isFinite(source.angle) ? source.angle : 0))
      const radians = (angle * Math.PI) / 180
      const out = { dx: 0, dy: 0, scale: 1, rotate: 0 }
      if (source.direction === 'lean') {
        out.dx = Math.cos(radians) * 3
        out.dy = Math.sin(radians) * 3
        out.rotate = angle * 0.06
      } else if (source.direction === 'reach') {
        out.dx = Math.cos(radians) * 6
        out.dy = Math.sin(radians) * 6
        out.scale = 1.06
        out.rotate = angle * 0.12
      } else if (source.direction === 'contract') {
        out.dx = -Math.cos(radians) * 2
        out.dy = -Math.sin(radians) * 2
        out.scale = 0.92
        out.rotate = angle * -0.04
      }
      return out
    }

    function v3LayerNode(layer, index, palette, refs, bases, groupKey) {
      const blur = Math.round(4 + (1 - layer.softness) * 8)
      const baseTransform = layer.transform
        ? 'translate(' + Math.round((layer.transform.translate ? layer.transform.translate[0] : 0) * 100)
          + '%, ' + Math.round((layer.transform.translate ? layer.transform.translate[1] : 0) * 100) + '%) '
          + 'scale(' + (Number.isFinite(layer.transform.scale) ? layer.transform.scale : 1) + ') '
          + 'rotate(' + (Number.isFinite(layer.transform.rotate) ? Math.round(layer.transform.rotate) : 0) + 'deg)'
          + (Number.isFinite(layer.transform.skew) ? ' skew(' + Math.round(layer.transform.skew) + 'deg)' : '')
        : 'rotate(' + Math.round(layer.rotation || 0) + 'deg)'
      const bias = v3DirectionTransform(layer)
      const transform = bias.dx === 0 && bias.dy === 0 && bias.scale === 1 && bias.rotate === 0
        ? baseTransform
        : baseTransform + ' translate3d(' + bias.dx.toFixed(2) + '%, ' + bias.dy.toFixed(2) + '%, 0)'
          + ' scale(' + bias.scale.toFixed(3) + ') rotate(' + bias.rotate.toFixed(2) + 'deg)'
      if (bases) bases.current[index] = transform
      const layerBackground = v3LayerBackground(layer, palette)
      const background = layer.gloss > 0.05
        ? 'radial-gradient(circle at 30% 24%, rgba(255,255,255,' + (0.1 + layer.gloss * 0.32).toFixed(2) + ') 0%, transparent 46%), ' + layerBackground
        : layerBackground
      const style = {
        position: 'absolute',
        inset: 0,
        opacity: layer.opacity,
        mixBlendMode: layer.blend || 'normal',
        background,
        filter: 'blur(' + blur + 'px)',
        transform,
        transformOrigin: '50% 50%',
        pointerEvents: 'none',
      }
      if (layer.mask) {
        const softness = Math.round(40 + layer.mask.softness * 60)
        const maskImage = layer.mask.type === 'linear'
          ? 'linear-gradient(' + Math.round(layer.mask.angle) + 'deg, black 0%, black ' + (100 - softness) + '%, transparent 100%)'
          : 'radial-gradient(circle closest-side, black 0%, black ' + (100 - softness) + '%, transparent 100%)'
        style.maskImage = maskImage
        style.WebkitMaskImage = maskImage
      }
      return h('div', {
        key: groupKey + '-' + index,
        ref: node => { if (refs) refs.current[index] = node },
        'data-ai-dream-v3-layer': String(index),
        'data-ai-dream-v3-primitive': layer.primitive,
        'data-ai-dream-v3-direction': layer.direction || '',
        'data-ai-dream-v3-gloss': layer.gloss > 0.05 ? '1' : '0',
        style,
      })
    }

    /** v3 scene: layered CSS layers with a cross-fade between expression plans. */
    function V3Scene(props) {
      const plan = props && props.plan ? props.plan : {}
      const transition = (props && props.transition) || { style: 'soft', speed: 'medium' }
      const duration = Math.max(220, Math.min(1600, tauFor(transition.speed, transition.style) || 900))
      // Afterglow: the leaving scene lingers (`hold`) and then decays slower (`decay`).
      const afterglow = plan && plan.afterglow && typeof plan.afterglow === 'object' ? plan.afterglow : null
      const holdMs = afterglow ? Math.max(0, Math.min(10, Number.isFinite(afterglow.hold) ? afterglow.hold : 0)) * 1000 : 0
      const fadeMs = afterglow
        ? Math.max(220, Math.min(2400, duration * (1 + Math.max(0.5, Math.min(20, afterglow.decay || 6)) / 10)))
        : duration
      const [view, setView] = React.useState({ current: plan, previous: null })
      const [currentFade, setCurrentFade] = React.useState(0)
      const [previousFade, setPreviousFade] = React.useState(1)
      const planRef = React.useRef(plan)
      const currentNodes = React.useRef([])
      const currentBases = React.useRef([])
      const previousNodes = React.useRef([])
      const previousBases = React.useRef([])

      // Fade the scene in on mount (the old v2 engine glides; the v3 scene fades).
      React.useEffect(() => {
        const raf = requestAnimationFrame(() => setCurrentFade(1))
        return () => cancelAnimationFrame(raf)
      }, [])

      // Cross-fade between plans: keep the previous layers as a snapshot while the
      // new plan fades in, so scroll-replay and new expressions transition smoothly.
      React.useEffect(() => {
        if (planRef.current === plan) return undefined
        planRef.current = plan
        setView(state => ({ current: plan, previous: state.current }))
        setCurrentFade(0)
        setPreviousFade(1)
        const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
          setCurrentFade(1)
          setPreviousFade(0)
        }))
        const timer = setTimeout(() => setView(state => ({ current: state.current, previous: null })), holdMs + fadeMs + 160)
        return () => {
          cancelAnimationFrame(raf)
          clearTimeout(timer)
        }
      }, [plan, duration, holdMs, fadeMs])

      const currentLayers = Array.isArray(view.current.layers) ? view.current.layers : []
      const currentPalette = view.current.palette || { base: '#05070c', core: '#cfe0ff', tone: '#5f7bb8', spectrum: [] }
      const animated = currentLayers.some(layer => (layer.motion && Object.keys(layer.motion).length > 0)
        || (layer.keyframes && layer.keyframes.length >= 2)
        || (layer.relations && layer.relations.length > 0))
        || Boolean(view.current.keyframes && view.current.keyframes.length >= 2)
      const hasGrain = currentLayers.some(layer => layer.grain > 0.05)

      React.useEffect(() => {
        if (!animated || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return undefined
        const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        if (reduced) return undefined
        const layers = currentLayers
        const planCurrent = view.current
        let frame = 0
        let started = 0
        const loop = now => {
          if (!started) started = now
          const t = (now - started) / 1000
          if (!document.hidden) {
            const samples = v3ApplyRelations(layers, t, false)
            currentNodes.current.forEach((node, index) => {
              if (!node) return
              const layer = layers[index] || {}
              const sample = samples[index] || { dx: 0, dy: 0, scale: 1, rotate: 0, opacity: 1 }
              const offset = v3VariationOffset(planCurrent.seed || 0, planCurrent.variation || 0, index)
              const keys = layer.keyframes && layer.keyframes.length >= 2
                ? v3SampleKeyframes(layer.keyframes, (t % 6) / 6)
                : (planCurrent.keyframes && planCurrent.keyframes.length >= 2 ? v3SampleKeyframes(planCurrent.keyframes, (t % 6) / 6) : null)
              const scale = sample.scale * (keys && Number.isFinite(keys.scale) ? keys.scale : 1)
              const dx = sample.dx + offset * 6
              const dy = sample.dy + offset * 4
              node.style.transform = (currentBases.current[index] || '')
                + ' translate3d(' + dx.toFixed(2) + '%, ' + dy.toFixed(2) + '%, 0)'
                + ' scale(' + scale.toFixed(3) + ') rotate(' + sample.rotate.toFixed(2) + 'deg)'
              const opacity = (typeof layer.opacity === 'number' ? layer.opacity : 0.7) * sample.opacity
                * (keys && Number.isFinite(keys.opacity) ? keys.opacity : 1)
              node.style.opacity = String(Math.max(0, Math.min(1, opacity)))
            })
          }
          frame = requestAnimationFrame(loop)
        }
        frame = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(frame)
      }, [animated, view.current])

      return h('div', {
        'data-ai-dream-v3': '1',
        'data-ai-dream-v3-layers': String(currentLayers.length),
        'data-ai-dream-v3-animated': animated ? '1' : '0',
        'data-ai-dream-v3-fading': view.previous ? '1' : '0',
        'data-ai-dream-v3-afterglow': afterglow ? '1' : '0',
        style: { position: 'absolute', inset: 0, background: currentPalette.base, overflow: 'hidden' },
      },
      view.previous
        ? h('div', {
          'data-ai-dream-v3-group': 'previous',
          style: {
            position: 'absolute',
            inset: 0,
            opacity: previousFade,
            transition: 'opacity ' + fadeMs + 'ms cubic-bezier(0.22, 0.61, 0.36, 1) ' + holdMs + 'ms',
          },
        }, (Array.isArray(view.previous.layers) ? view.previous.layers : []).map((layer, index) => v3LayerNode(
          layer, index, view.previous.palette || currentPalette, previousNodes, previousBases, 'prev',
        )))
        : null,
      h('div', {
        'data-ai-dream-v3-group': 'current',
        style: {
          position: 'absolute',
          inset: 0,
          opacity: currentFade,
          transition: 'opacity ' + duration + 'ms cubic-bezier(0.22, 0.61, 0.36, 1)',
        },
      }, currentLayers.map((layer, index) => v3LayerNode(layer, index, currentPalette, currentNodes, currentBases, 'cur'))),
      hasGrain
        ? h('div', {
          'aria-hidden': true,
          style: {
            position: 'absolute',
            inset: 0,
            opacity: 0.16,
            backgroundImage: GRAIN,
            pointerEvents: 'none',
          },
        })
        : null)
    }
    // ------------------------------------------------------------- extraction

    // A fence only counts when it opens at the start of a line (Markdown rule):
    // inline mentions like "emit a ```canvas block" must not match.
    const FENCE = /^ {0,3}```canvas[^\n]*\n([\s\S]*?)^ {0,3}```/gm

    function canvasFences(text) {
      const found = []
      if (typeof text !== 'string' || text.indexOf('canvas') < 0) return found
      const pattern = new RegExp(FENCE.source, 'gm')
      let match
      while ((match = pattern.exec(text)) !== null) found.push(match[1])
      return found
    }

    function blocksText(blocks) {
      if (!Array.isArray(blocks)) return ''
      let out = ''
      for (const block of blocks) {
        if (block && block.kind === 'text' && typeof block.text === 'string') out += block.text + '\n'
      }
      return out
    }

    // Blocks from different turns are joined by this separator so the feed stays
    // a cheap, stable string for useChat selectors.
    const FEED_SEP = '\n\u0000\n'

    // Streaming (v1.16): an unterminated ```canvas fence is folded as a partial
    // mood so the canvas follows the model while it is still writing.
    const PARTIAL_MARK = '\u0002'

    function extractPartialCanvas(text) {
      if (typeof text !== 'string' || text.length === 0) return null
      const match = /^ {0,3}```canvas[^\n]*\n([\s\S]*)$/m.exec(text)
      if (!match) return null
      const body = match[1]
      if (/^ {0,3}```/m.test(body)) return null
      return body.slice(0, 20000)
    }

    function parsePartialMood(code) {
      if (typeof code !== 'string' || code.trim().length === 0) return null
      const nameMatch = /"name"\s*:\s*"([^"\\]{1,40})"/.exec(code)
      const intensityMatch = /"intensity"\s*:\s*(-?\d+(?:\.\d+)?)/.exec(code)
      const formMatch = /"form"\s*:\s*"([a-z]+)"/.exec(code)
      const moodMatch = /"mood"\s*:\s*"([a-z]{1,20})"/.exec(code)
      const palette = {}
      for (const key of ['base', 'core', 'tone']) {
        const match = new RegExp('"' + key + '"\\s*:\\s*"(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})"').exec(code)
        if (match) palette[key] = match[1].toLowerCase()
      }
      const hexes = Array.from(code.matchAll(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g))
        .map(match => '#' + match[1].toLowerCase())
        .slice(0, 4)
      if (!palette.core && hexes.length > 0) palette.core = hexes[0]
      if (!palette.base && hexes.length > 1) palette.base = hexes[1]
      const found = Boolean(nameMatch || intensityMatch || formMatch || moodMatch || palette.core || palette.base)
      if (!found) return null
      const partial = { kind: 'mood' }
      if (nameMatch) partial.name = nameMatch[1]
      if (moodMatch) partial.mood = moodMatch[1]
      if (intensityMatch) partial.intensity = Number(intensityMatch[1])
      if (formMatch && ['cloud', 'ring', 'streak', 'spiral', 'rain', 'fog'].indexOf(formMatch[1]) >= 0) partial.form = formMatch[1]
      if (palette.core || palette.base || palette.tone) partial.palette = palette
      return partial
    }

    /**
     * Selector: every ```canvas fence in the loaded transcript, in order.
     * `define` blocks can appear in any turn, so the canvas tab folds the whole
     * timeline instead of only the newest block.
     */
    function canvasFeed(snapshot) {
      if (!snapshot) return null
      const codes = []
      let lastText = ''

      const store = snapshot.nodes
      const order = snapshot.order
      if (store && Array.isArray(order)) {
        for (let index = 0; index < order.length; index += 1) {
          const node = store.get(order[index])
          if (!node || node.kind !== 'assistant-step' || !node.data) continue
          const turn = typeof node.data.turn === 'number' ? node.data.turn : ''
          const text = blocksText(node.data.blocks)
          lastText = text
          for (const code of canvasFences(text)) codes.push(turn + '\u0001' + code)
        }
      }

      const legacyNodes = snapshot.legacy && snapshot.legacy.nodes
      if (Array.isArray(legacyNodes)) {
        for (const node of legacyNodes) {
          if (!node || node.kind !== 'assistant') continue
          const text = blocksText(node.blocks)
          lastText = text
          for (const code of canvasFences(text)) codes.push('\u0001' + code)
        }
      }

      const partial = snapshot.legacy && snapshot.legacy.partial
      if (partial) {
        const text = blocksText(partial.blocks)
        lastText = text
        for (const code of canvasFences(text)) codes.push('\u0001' + code)
      }

      const streamingText = extractPartialCanvas(lastText)
      if (streamingText) codes.push(PARTIAL_MARK + streamingText)

      return codes.length ? codes.join(FEED_SEP) : null
    }

    // ------------------------------------------------------- timeline replay

    /**
     * Scroll-replay store (v1.1): turn sentinels report their viewport position,
     * and the canvas renders the emotion of the turn nearest the viewport top.
     */
    const timelineStore = { turn: null, atBottom: false, listeners: new Set() }
    const sentinelTops = new Map()

    function notifyTimeline() {
      for (const listener of timelineStore.listeners) listener()
    }

    function setTopTurn(turn) {
      if (timelineStore.turn === turn) return
      timelineStore.turn = turn
      notifyTimeline()
    }

    function setAtBottom(value) {
      if (timelineStore.atBottom === value) return
      timelineStore.atBottom = value
      notifyTimeline()
    }

    function reportSentinel(turn, top) {
      if (top === null) sentinelTops.delete(turn)
      else sentinelTops.set(turn, top)
      let bestTurn = null
      let bestTop = Infinity
      for (const [candidate, candidateTop] of sentinelTops) {
        if (candidateTop < bestTop) {
          bestTurn = candidate
          bestTop = candidateTop
        }
      }
      setTopTurn(bestTurn)
    }

    function useTopTurn() {
      const [turn, setTurn] = React.useState(timelineStore.turn)
      React.useEffect(() => {
        const listener = () => setTurn(timelineStore.turn)
        timelineStore.listeners.add(listener)
        listener()
        return () => {
          timelineStore.listeners.delete(listener)
        }
      }, [])
      return turn
    }

    /** Whether the transcript is scrolled near its bottom (live mode). */
    function useTimelineAtBottom() {
      const [atBottom, setLocal] = React.useState(timelineStore.atBottom)
      React.useEffect(() => {
        const listener = () => setLocal(timelineStore.atBottom)
        timelineStore.listeners.add(listener)
        listener()
        return () => {
          timelineStore.listeners.delete(listener)
        }
      }, [])
      return atBottom
    }

    /** 1px sentinel in the turn-tail row; reports whether this turn is near the viewport top. */
    function TurnSentinel(props) {
      const ref = React.useRef(null)
      // `turnTail` receives a TurnLocation object ({ turn, status, ... }), not a bare number.
      const rawTurn = props ? props.turn : undefined
      const turn = rawTurn && typeof rawTurn === 'object' && typeof rawTurn.turn === 'number'
        ? rawTurn.turn
        : typeof rawTurn === 'number' ? rawTurn : null
      React.useEffect(() => {
        const element = ref.current
        if (!element || turn === null || typeof IntersectionObserver === 'undefined') return undefined
        const root = element.closest('[data-conversation-scroll]')
        const observer = new IntersectionObserver(entries => {
          for (const entry of entries) {
            reportSentinel(turn, entry.isIntersecting ? entry.boundingClientRect.top : null)
          }
        }, { root: root || null, threshold: 0 })
        observer.observe(element)
        return () => {
          reportSentinel(turn, null)
          observer.disconnect()
        }
      }, [turn])
      return h('div', {
        ref,
        'aria-hidden': true,
        'data-ai-dream-sentinel': String(turn === null ? 'none' : turn),
        style: {
          height: 1,
          width: '100%',
          opacity: 0,
          pointerEvents: 'none',
        },
      })
    }

    // ---------------------------------------------------------------- layout

    const NODE_W = 168
    const NODE_H = 58
    const GAP_X = 26
    const GAP_Y = 54

    function layoutDiagram(nodes, edges) {
      const ids = nodes.map(node => node.id)
      const known = new Set(ids)
      const outgoing = new Map(ids.map(id => [id, []]))
      const indegree = new Map(ids.map(id => [id, 0]))
      for (const edge of edges) {
        if (!known.has(edge.from) || !known.has(edge.to)) continue
        outgoing.get(edge.from).push(edge.to)
        indegree.set(edge.to, indegree.get(edge.to) + 1)
      }

      const depth = new Map(ids.map(id => [id, 0]))
      const queue = ids.filter(id => indegree.get(id) === 0)
      for (let head = 0; head < queue.length; head += 1) {
        const current = queue[head]
        for (const next of outgoing.get(current)) {
          depth.set(next, Math.max(depth.get(next), depth.get(current) + 1))
          indegree.set(next, indegree.get(next) - 1)
          if (indegree.get(next) === 0) queue.push(next)
        }
      }

      const layers = []
      for (const node of nodes) {
        const level = depth.get(node.id) || 0
        ;(layers[level] || (layers[level] = [])).push(node.id)
      }
      for (let index = 0; index < layers.length; index += 1) {
        if (!layers[index]) layers[index] = []
      }

      const widest = Math.max(1, ...layers.map(layer => layer.length))
      const width = widest * NODE_W + (widest - 1) * GAP_X
      const positions = new Map()
      layers.forEach((layer, level) => {
        const rowWidth = layer.length * NODE_W + Math.max(0, layer.length - 1) * GAP_X
        const startX = (width - rowWidth) / 2
        layer.forEach((id, index) => {
          positions.set(id, { x: startX + index * (NODE_W + GAP_X), y: level * (NODE_H + GAP_Y) })
        })
      })
      const height = Math.max(1, layers.length) * NODE_H + Math.max(0, layers.length - 1) * GAP_Y
      return { positions, width, height }
    }

    function wrapLabel(label, maxChars) {
      const text = String(label || '')
      if (text.length <= maxChars) return [text]
      const lines = [text.slice(0, maxChars)]
      if (text.length > maxChars) {
        lines.push(text.length > maxChars * 2 ? text.slice(maxChars, maxChars * 2 - 1) + '…' : text.slice(maxChars))
      }
      return lines
    }

    function toneStroke(tone) {
      if (tone === 'accent') return ACCENT
      if (tone === 'warn') return WARN
      if (tone === 'good') return GOOD
      return NODE_STROKE
    }

    // -------------------------------------------------------------- rendering

    const GRAIN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="140" height="140" filter="url(#n)" opacity="0.42"/></svg>'
    const GRAIN = 'url("data:image/svg+xml,' + encodeURIComponent(GRAIN_SVG) + '")'

    function hexToRgb(hex) {
      const value = hex.replace('#', '')
      const full = value.length === 3 ? value.split('').map(part => part + part).join('') : value
      const number = parseInt(full, 16)
      return [(number >> 16) & 255, (number >> 8) & 255, number & 255]
    }

    function mixHex(a, b, amount) {
      const left = hexToRgb(a)
      const right = hexToRgb(b)
      const to = value => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
      return '#' + to(left[0] + (right[0] - left[0]) * amount)
        + to(left[1] + (right[1] - left[1]) * amount)
        + to(left[2] + (right[2] - left[2]) * amount)
    }

    function rgbString(channel) {
      return 'rgb(' + Math.round(channel[0]) + ' ' + Math.round(channel[1]) + ' ' + Math.round(channel[2]) + ')'
    }

    function copyChannels(channel) {
      return [channel[0], channel[1], channel[2]]
    }

    const PATTERN_BLUR = { cloud: 46, ring: 30, streak: 34, spiral: 52, rain: 26, fog: 72 }

    const FORM_LABELS = { cloud: '云', ring: '环', streak: '带', spiral: '旋', rain: '雨', fog: '雾' }

    function formLabel(form) {
      return typeof form === 'string' && typeof FORM_LABELS[form] === 'string' ? FORM_LABELS[form] : null
    }

    function gradientFor(pattern, uid) {
      if (pattern === 'ring') {
        return `radial-gradient(circle, transparent 34%, var(--aic_${uid}_c0) 43%, var(--aic_${uid}_c1) 53%, var(--aic_${uid}_c2) 64%, transparent 76%)`
      }
      if (pattern === 'streak') {
        return `linear-gradient(90deg, transparent 10%, var(--aic_${uid}_c0) 40%, var(--aic_${uid}_c1) 56%, transparent 90%)`
      }
      if (pattern === 'spiral') {
        return `conic-gradient(from 0deg, transparent 0%, var(--aic_${uid}_c1) 16%, transparent 33%, var(--aic_${uid}_c3) 50%, transparent 68%, var(--aic_${uid}_c0) 84%, transparent 100%)`
      }
      if (pattern === 'rain') {
        return `radial-gradient(circle, color-mix(in srgb, var(--aic_${uid}_c0) 45%, transparent) 0%, color-mix(in srgb, var(--aic_${uid}_c1) 28%, transparent) 42%, transparent 72%), repeating-linear-gradient(102deg, transparent 0 22px, color-mix(in srgb, var(--aic_${uid}_c2) 40%, transparent) 23px 24px, transparent 25px 46px)`
      }
      if (pattern === 'fog') {
        return `radial-gradient(ellipse at 50% 55%, color-mix(in srgb, var(--aic_${uid}_c1) 40%, transparent) 0%, transparent 70%), linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--aic_${uid}_c1) 52%, transparent) 28%, color-mix(in srgb, var(--aic_${uid}_c2) 42%, transparent) 55%, color-mix(in srgb, var(--aic_${uid}_c0) 28%, transparent) 72%, transparent 92%)`
      }
      return `radial-gradient(circle, #ffffff 0%, var(--aic_${uid}_c0) 22%, var(--aic_${uid}_c1) 44%, var(--aic_${uid}_c2) 60%, transparent 78%)`
    }

    /** Interpolation time constant: how fast the glow glides to a new target. */
    function tauFor(speed, style) {
      const base = speed === 'slow' ? 1600 : speed === 'fast' ? 380 : 900
      const factor = style === 'dissolve' ? 1.4 : style === 'burst' ? 0.45 : style === 'ripple' ? 0.9 : 1.1
      return style === 'snap' ? 0 : base * factor
    }

    function targetFrom(model) {
      const palette = model.colors || MOODS[model.mood] || MOODS.neutral
      const intensity = model.intensity == null ? 0.6 : model.intensity
      const nebula = model.nebula || MOOD_DEFAULT.nebula
      const orb = model.orb || MOOD_DEFAULT.orb
      const transition = model.transition || MOOD_DEFAULT.transition
      const motion = model.motion || { speed: 1, amplitude: 0.5 }
      const toneColor = orb.tone === 'warm' ? '#ff9a6b'
        : orb.tone === 'cool' ? '#66d8ff'
          : orb.tone === 'bright' ? '#ffffff'
            : palette.core
      return {
        c0: hexToRgb(palette.core),
        c1: hexToRgb(toneColor),
        c2: hexToRgb(palette.spectrum[1]),
        c3: hexToRgb(palette.spectrum[0]),
        c4: hexToRgb(mixHex(palette.tint, palette.base, 0.88)),
        c5: hexToRgb(palette.base),
        w: 44 + orb.size * 54,
        px: 230 + orb.size * 380,
        h: 26 + intensity * 12,
        op: 0.6 + intensity * 0.3,
        blur: PATTERN_BLUR[nebula.pattern] || 46,
        rot: nebula.pattern === 'streak' ? -16 : 0,
        intensity,
        pattern: nebula.pattern,
        pulseSpeed: (orb.pulse === 'flicker' ? 5.2 : orb.pulse === 'steady' ? 0.5 : 2.2) * motion.speed,
        pulseAmp: (orb.pulse === 'steady' ? 0.012 : orb.pulse === 'flicker' ? 0.05 : 0.03 * (0.5 + intensity))
          * (0.5 + motion.amplitude),
        spin: (12 - intensity * 4) * motion.speed,
        style: transition.style,
        speed: transition.speed,
      }
    }

    function copyTarget(target) {
      return {
        ...target,
        c0: copyChannels(target.c0),
        c1: copyChannels(target.c1),
        c2: copyChannels(target.c2),
        c3: copyChannels(target.c3),
        c4: copyChannels(target.c4),
        c5: copyChannels(target.c5),
      }
    }

    /**
     * Continuous emotional glow: one persistent scene driven by requestAnimationFrame.
     * A new canvas block only replaces the TARGET; every frame interpolates colours,
     * size, opacity, blur and rotation towards it with the timing the assistant chose.
     * With no new input the glow slowly decays back towards baseline.
     */
    function MoodView({ model, revision }) {
      const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
      const reduced = typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const targetRef = React.useRef(targetFrom(model))
      targetRef.current = targetFrom(model)
      const firstRef = React.useRef(targetRef.current)
      const stateRef = React.useRef(copyTarget(targetRef.current))
      const metaRef = React.useRef({
        lastChangeAt: typeof performance !== 'undefined' ? performance.now() : 0,
        blend: 1,
        pattern: firstRef.current.pattern,
        previousPattern: null,
        spiral: 0,
        phase: 0,
        flash: 0,
        rippleAt: -1,
      })

      const rootRef = React.useRef(null)
      const wrapRef = React.useRef(null)
      const layerARef = React.useRef(null)
      const layerBRef = React.useRef(null)
      const glowRef = React.useRef(null)
      const rippleRef = React.useRef(null)
      const flashRef = React.useRef(null)

      const applyRef = React.useRef(null)
      applyRef.current = () => {
        const state = stateRef.current
        const meta = metaRef.current
        const current = targetRef.current
        const root = rootRef.current
        const wrap = wrapRef.current
        const glow = glowRef.current
        const layerA = layerARef.current
        const layerB = layerBRef.current
        const ripple = rippleRef.current
        const flash = flashRef.current
        if (root) {
          for (const name of ['c0', 'c1', 'c2', 'c3', 'c4', 'c5']) {
            root.style.setProperty(`--aic_${uid}_${name}`, rgbString(state[name]))
          }
        }
        if (wrap) {
          wrap.style.width = 'min(' + state.w.toFixed(2) + '%, ' + state.px.toFixed(1) + 'px)'
          if (current.pattern === 'streak') {
            wrap.style.aspectRatio = 'auto'
            wrap.style.height = state.h.toFixed(2) + '%'
          } else {
            wrap.style.height = 'auto'
            wrap.style.aspectRatio = '1'
          }
          wrap.style.transform = 'translate(-50%,-50%) rotate(' + (state.rot + meta.spiral).toFixed(2) + 'deg)'
        }
        if (glow) {
          const pulse = 1 + Math.sin(meta.phase) * current.pulseAmp
          glow.style.filter = 'blur(' + state.blur.toFixed(1) + 'px)'
          glow.style.opacity = String(Math.min(1, state.op * (meta.flash > 0 ? 1 + meta.flash * 0.7 : 1)))
          glow.style.transform = 'scale(' + pulse.toFixed(4) + ')'
        }
        if (meta.blend < 1) {
          meta.blend = Math.min(1, meta.blend + 0.03)
          if (layerA) layerA.style.opacity = String(meta.blend)
          if (layerB) layerB.style.opacity = String(1 - meta.blend)
          if (meta.blend >= 1 && layerB) {
            layerB.style.opacity = '0'
            layerB.style.background = 'none'
            meta.previousPattern = null
          }
        }
        if (flash) {
          if (meta.flash > 0) {
            meta.flash = Math.max(0, meta.flash - 0.035)
            flash.style.opacity = String(meta.flash * 0.32)
          } else {
            flash.style.opacity = '0'
          }
        }
        if (ripple) {
          if (meta.rippleAt >= 0) {
            const now = typeof performance !== 'undefined' ? performance.now() : 0
            const span = current.speed === 'fast' ? 700 : current.speed === 'slow' ? 1900 : 1100
            const progress = (now - meta.rippleAt) / span
            if (progress >= 1) {
              meta.rippleAt = -1
              ripple.style.opacity = '0'
            } else {
              ripple.style.transform = 'translate(-50%,-50%) scale(' + (0.25 + progress * 1.9).toFixed(3) + ')'
              ripple.style.opacity = String(0.55 * (1 - progress))
            }
          }
        }
      }

      // Initial paint: set size, blur, opacity, layer gradients once.
      React.useEffect(() => {
        const first = firstRef.current
        const meta = metaRef.current
        if (layerARef.current) {
          layerARef.current.style.background = gradientFor(first.pattern, uid)
          layerARef.current.style.opacity = '1'
        }
        if (wrapRef.current) {
          wrapRef.current.style.width = 'min(' + first.w.toFixed(2) + '%, ' + first.px.toFixed(1) + 'px)'
          if (first.pattern === 'streak') {
            wrapRef.current.style.aspectRatio = 'auto'
            wrapRef.current.style.height = first.h.toFixed(2) + '%'
          }
        }
        if (glowRef.current) {
          glowRef.current.style.filter = 'blur(' + first.blur.toFixed(1) + 'px)'
          glowRef.current.style.opacity = String(first.op)
        }
        meta.pattern = first.pattern
        if (applyRef.current) applyRef.current()
      }, [uid])

      // New target: reset timing, kick pattern crossfade and effects.
      React.useEffect(() => {
        const meta = metaRef.current
        const next = targetRef.current
        if (next.pattern !== meta.pattern) {
          meta.previousPattern = meta.pattern
          meta.pattern = next.pattern
          meta.blend = 0
          if (layerBRef.current && layerARef.current) {
            layerBRef.current.style.background = layerARef.current.style.background
            layerBRef.current.style.opacity = '1'
            layerARef.current.style.background = gradientFor(next.pattern, uid)
            layerARef.current.style.opacity = '0'
          }
        }
        meta.lastChangeAt = typeof performance !== 'undefined' ? performance.now() : 0
        meta.flash = next.style === 'burst' ? 1 : 0
        meta.rippleAt = next.style === 'ripple' ? meta.lastChangeAt : -1
        if (reduced && applyRef.current) applyRef.current()
      }, [revision, uid, reduced])

      React.useEffect(() => {
        if (reduced) {
          stateRef.current = copyTarget(targetRef.current)
          if (applyRef.current) applyRef.current()
          return undefined
        }
        let raf = 0
        let last = performance.now()
        const step = (now) => {
          const dt = Math.min(64, now - last)
          last = now
          const state = stateRef.current
          const meta = metaRef.current
          const current = targetRef.current
          const tau = tauFor(current.speed, current.style)
          const k = tau <= 0 ? 1 : 1 - Math.exp(-dt / tau)
          const idle = now - meta.lastChangeAt
          const hold = CONFIG.holdSeconds * 1000
          const decay = idle > hold ? Math.min(1, (idle - hold) / (CONFIG.decaySeconds * 1000)) : 0
          const alive = 1 - decay * 0.45

          for (const name of ['w', 'px', 'h', 'blur', 'rot']) {
            state[name] += (current[name] - state[name]) * k
          }
          state.op += (current.op * alive - state.op) * Math.min(1, k + 0.02)
          for (const name of ['c0', 'c1', 'c2', 'c3', 'c4', 'c5']) {
            const from = state[name]
            const to = current[name]
            from[0] += (to[0] - from[0]) * k
            from[1] += (to[1] - from[1]) * k
            from[2] += (to[2] - from[2]) * k
          }
          meta.phase += (dt / 1000) * current.pulseSpeed * Math.PI * 2
          if (current.pattern === 'spiral') {
            meta.spiral += (dt / 1000) * current.spin
          } else if (Math.abs(meta.spiral) > 0.01) {
            meta.spiral += (0 - meta.spiral) * k
          } else {
            meta.spiral = 0
          }
          if (applyRef.current) applyRef.current()
          raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
        return () => cancelAnimationFrame(raf)
      }, [reduced, uid])

      return h('div', {
        ref: rootRef,
        style: {
          [`--aic_${uid}_c0`]: rgbString(firstRef.current.c0),
          [`--aic_${uid}_c1`]: rgbString(firstRef.current.c1),
          [`--aic_${uid}_c2`]: rgbString(firstRef.current.c2),
          [`--aic_${uid}_c3`]: rgbString(firstRef.current.c3),
          [`--aic_${uid}_c4`]: rgbString(firstRef.current.c4),
          [`--aic_${uid}_c5`]: rgbString(firstRef.current.c5),
          position: 'relative',
          width: '100%',
          height: '100%',
          minHeight: 240,
          overflow: 'hidden',
          background: `radial-gradient(circle at 50% 46%, var(--aic_${uid}_c4) 0%, var(--aic_${uid}_c5) 70%)`,
        },
      },
        h('div', {
          ref: wrapRef,
          style: {
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%,-50%)',
          },
        },
          h('div', {
            ref: glowRef,
            style: { position: 'absolute', inset: 0, pointerEvents: 'none' },
          },
            h('div', {
              ref: layerARef,
              style: { position: 'absolute', inset: 0, opacity: 0 },
            }),
            h('div', {
              ref: layerBRef,
              style: { position: 'absolute', inset: 0, opacity: 0 },
            }),
          ),
        ),
        h('div', {
          style: {
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(0,0,0,.5) 100%)',
          },
        }),
        h('div', {
          style: {
            position: 'absolute',
            inset: 0,
            backgroundImage: GRAIN,
            opacity: 0.05,
            mixBlendMode: 'overlay',
            pointerEvents: 'none',
          },
        }),
        h('div', {
          ref: flashRef,
          style: {
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,.9) 0%, transparent 62%)',
            opacity: 0,
            pointerEvents: 'none',
          },
        }),
        h('div', {
          ref: rippleRef,
          style: {
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: '44%',
            aspectRatio: '1',
            borderRadius: '50%',
            border: `1px solid var(--aic_${uid}_c1)`,
            transform: 'translate(-50%,-50%) scale(.25)',
            opacity: 0,
            pointerEvents: 'none',
          },
        }),
      )
    }

    function DiagramView({ model }) {
      const markerId = 'ai-canvas-arrow-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
      const marker = 'url(#' + markerId + ')'
      const { positions, width, height } = React.useMemo(
        () => layoutDiagram(model.nodes, model.edges),
        [model],
      )

      const edgeEls = model.edges.map((edge, index) => {
        const from = positions.get(edge.from)
        const to = positions.get(edge.to)
        if (!from || !to) return null
        let path
        if (from.y === to.y) {
          const x1 = from.x + NODE_W
          const y1 = from.y + NODE_H / 2
          const x2 = to.x
          const y2 = to.y + NODE_H / 2
          path = `M ${x1} ${y1} C ${x1 + 44} ${y1}, ${x2 - 44} ${y2}, ${x2} ${y2}`
        } else {
          const x1 = from.x + NODE_W / 2
          const y1 = from.y + NODE_H
          const x2 = to.x + NODE_W / 2
          const y2 = to.y
          path = `M ${x1} ${y1} C ${x1} ${y1 + 28}, ${x2} ${y2 - 28}, ${x2} ${y2}`
        }
        return h('path', {
          key: 'edge-' + index,
          d: path,
          fill: 'none',
          stroke: EDGE,
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          markerEnd: marker,
        })
      })

      const nodeEls = model.nodes.map(node => {
        const point = positions.get(node.id)
        if (!point) return null
        const lines = wrapLabel(node.label, 10)
        const centerY = point.y + NODE_H / 2
        const firstY = centerY - ((lines.length - 1) * 17) / 2 + 4
        const texts = lines.map((line, index) =>
          h('text', {
            key: 'text-' + index,
            x: point.x + NODE_W / 2,
            y: firstY + index * 17,
            textAnchor: 'middle',
            fill: LABEL,
            fontFamily: FONT,
            fontSize: 12.5,
          }, line),
        )
        return h('g', { key: node.id },
          h('rect', {
            x: point.x,
            y: point.y,
            width: NODE_W,
            height: NODE_H,
            rx: 10,
            fill: NODE_FILL,
            stroke: toneStroke(node.tone),
            strokeWidth: node.tone === 'default' ? 1 : 1.6,
          }),
          node.detail ? h('title', null, node.detail) : null,
          ...texts,
        )
      })

      return h('div', { style: { overflowX: 'auto', overflowY: 'hidden', padding: '2px 2px 10px' } },
        h('svg', {
          viewBox: `0 0 ${width} ${height}`,
          style: { display: 'block', width: width + 'px', height: height + 'px', margin: '0 auto' },
          role: 'img',
        },
          h('defs', null,
            h('marker', {
              id: markerId,
              viewBox: '0 0 10 10',
              refX: 9,
              refY: 5,
              markerWidth: 6,
              markerHeight: 6,
              orient: 'auto-start-reverse',
            }, h('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: EDGE })),
          ),
          edgeEls,
          nodeEls,
        ))
    }

    function CardsView({ model }) {
      return h('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          paddingBottom: '12px',
        },
      }, model.cards.map((card, index) =>
        h('div', {
          key: index,
          style: {
            border: '0.5px solid ' + BORDER,
            borderLeft: '3px solid ' + toneStroke(card.tone),
            borderRadius: 10,
            padding: '10px 12px',
            background: LAYER_BG,
          },
        },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: LABEL } }, card.title),
          card.body
            ? h('div', { style: { fontSize: 12, lineHeight: 1.55, color: LABEL_2, marginTop: 4 } }, card.body)
            : null,
        )))
    }

    function ParseErrorState() {
      return h('div', {
        style: {
          minHeight: '42vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          textAlign: 'center',
          color: WARN,
          fontSize: 12.5,
          lineHeight: 1.6,
        },
      },
        h('div', { style: { fontSize: 26, lineHeight: 1 } }, '⚠'),
        h('div', null, '这一版的画布数据没能解析'),
        h('div', { style: { color: CAPTION } }, '原文保留在对话里，可以让 AI 重新画一次'),
      )
    }

    // Mirror of renderer/core.mjs signatureChips (unit-tested there).
    const SIGNATURE_VIEW_LIMIT = 12

    function signatureChips(entries, limit) {
      const max = Number.isInteger(limit) && limit > 0 ? limit : SIGNATURE_VIEW_LIMIT
      if (!Array.isArray(entries)) return []
      const seen = new Set()
      const chips = []
      for (const entry of entries) {
        if (!entry || typeof entry !== 'object') continue
        const name = typeof entry.name === 'string' ? entry.name.trim() : ''
        if (!name || seen.has(name)) continue
        seen.add(name)
        const palette = entry.palette && typeof entry.palette === 'object' ? entry.palette : {}
        const core = typeof palette.core === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(palette.core.trim())
          ? palette.core.trim().toLowerCase()
          : '#9a7aa6'
        const chip = { name, core }
        const label = formLabel(entry.form)
        if (label) chip.form = label
        chips.push(chip)
        if (chips.length >= max) break
      }
      return chips
    }

    // Mirror of renderer/core.mjs nextDotTurn (unit-tested there).
    function nextDotTurn(turns, currentTurn, direction) {
      if (!Array.isArray(turns) || turns.length === 0) return null
      const index = turns.indexOf(currentTurn)
      if (index < 0) return turns[0]
      if (direction === 'home') return turns[0]
      if (direction === 'end') return turns[turns.length - 1]
      const step = direction === 'previous' ? -1 : 1
      const next = index + step
      if (next < 0 || next >= turns.length) return currentTurn
      return turns[next]
    }

    /**
     * "Emotion signature" viewer (v1.15): top-right pill that anchors a small
     * popover listing the emotions the AI defined for this session.
     */
    function SignatureBadge(props) {
      const chips = Array.isArray(props && props.chips) ? props.chips : []
      const [open, setOpen] = React.useState(false)
      const buttonRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const panelId = 'ai-dream-signature-panel'

      React.useEffect(() => {
        if (!open || typeof document === 'undefined') return undefined
        const onKey = event => {
          if (event.key === 'Escape') setOpen(false)
        }
        const onPointer = event => {
          const panel = panelRef.current
          const button = buttonRef.current
          if (panel && panel.contains(event.target)) return
          if (button && button.contains(event.target)) return
          setOpen(false)
        }
        document.addEventListener('keydown', onKey)
        document.addEventListener('mousedown', onPointer, true)
        const panel = panelRef.current
        if (panel && typeof panel.focus === 'function') panel.focus()
        return () => {
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('mousedown', onPointer, true)
        }
      }, [open])

      const close = () => {
        setOpen(false)
        if (buttonRef.current && typeof buttonRef.current.focus === 'function') buttonRef.current.focus()
      }

      if (chips.length === 0) return null
      return h('div', { style: { position: 'absolute', top: 10, right: 10, zIndex: 5 } },
        h('button', {
          ref: buttonRef,
          type: 'button',
          'data-ai-dream-signature-btn': '1',
          'aria-expanded': open ? 'true' : 'false',
          'aria-controls': panelId,
          'aria-label': '查看 AI 的情绪词表，共 ' + String(chips.length) + ' 个',
          title: '查看 AI 自己定义的情绪词表',
          onClick: () => setOpen(value => !value),
          style: {
            minHeight: 24,
            padding: '2px 10px',
            borderRadius: 999,
            border: '0.5px solid rgba(255,255,255,0.18)',
            background: 'rgba(4,6,12,0.72)',
            color: '#c8d2e0',
            fontSize: 11,
            font: 'inherit',
            cursor: 'pointer',
          },
        }, '情绪词表 · ' + String(chips.length)),
        open
          ? h('div', {
            ref: panelRef,
            id: panelId,
            role: 'dialog',
            tabIndex: -1,
            'aria-label': 'AI 的情绪词表',
            'data-ai-dream-signature-panel': '1',
            style: {
              position: 'absolute',
              top: '100%',
              right: 0,
              marginTop: 6,
              width: 220,
              maxHeight: 260,
              overflow: 'auto',
              background: 'rgba(6,9,16,0.96)',
              border: '0.5px solid rgba(255,255,255,0.2)',
              borderRadius: 10,
              padding: '10px 12px',
              boxShadow: '0 6px 24px rgba(0,0,0,0.45)',
              outline: 'none',
            },
          },
          h('div', {
            style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
          },
          h('div', { style: { color: '#e9f0ff', fontSize: 12, fontWeight: 600 } }, '情绪签名'),
          h('button', {
            type: 'button',
            'data-ai-dream-signature-close': '1',
            onClick: close,
            'aria-label': '关闭情绪词表',
            style: {
              width: 24,
              height: 24,
              borderRadius: 6,
              border: '0.5px solid rgba(255,255,255,0.2)',
              background: 'transparent',
              color: '#c8d2e0',
              font: 'inherit',
              cursor: 'pointer',
            },
          }, '✕')),
          h('div', {
            style: { color: '#8b96a6', fontSize: 10.5, lineHeight: 1.4, marginBottom: 8 },
          }, 'AI 自己定义的情绪词表'),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            chips.map(chip => h('div', {
              key: chip.name,
              'data-ai-dream-signature-chip': chip.name,
              style: { display: 'flex', alignItems: 'center', gap: 8, color: '#dfe7f2', fontSize: 11.5 },
            },
            h('span', {
              'aria-hidden': true,
              style: { width: 8, height: 8, borderRadius: '50%', background: chip.core, flex: '0 0 auto' },
            }),
            h('span', null, chip.name),
            chip.form
              ? h('span', { style: { color: '#8b96a6', fontSize: 10, marginLeft: 4 } }, '形态 · ' + chip.form)
              : null))))
          : null)
    }

    function CanvasBody(props) {
      const feed = props.useChat(canvasFeed)
      // Host-side emotion signature (v0.5) and runtime config (v0.6) projections.
      const wire = props.useProjection ? props.useProjection('emotionSignature') : undefined
      const wireConfig = props.useProjection ? props.useProjection('aiDreamConfig') : undefined
      const [bump, setBump] = React.useState(0)
      // Test hook: lets the local GUI self-test swap the forced v3 expression at
      // runtime to verify the cross-fade (never used in normal sessions).
      const [testV3, setTestV3] = React.useState(null)
      React.useEffect(() => {
        if (typeof window === 'undefined') return undefined
        window.__AI_DREAM_SET_V3 = spec => setTestV3({ spec, at: Date.now() })
        return () => { try { delete window.__AI_DREAM_SET_V3 } catch {} }
      }, [])
      const [flashTurn, setFlashTurn] = React.useState(null)
      const [onboarding, setOnboarding] = React.useState(() => !readOnboarded())
      const [onboardingFading, setOnboardingFading] = React.useState(false)
      const [returning, setReturning] = React.useState(false)
      const [calibrationNote, setCalibrationNote] = React.useState(null)
      const [dotFocusTurn, setDotFocusTurn] = React.useState(null)
      const [streamingVisible, setStreamingVisible] = React.useState(false)
      const [partialStale, setPartialStale] = React.useState(false)
      const calibrationNoteTimer = React.useRef(0)
      const backToLatestRef = React.useRef(null)
      // The onboarding hint is only "used up" once it has actually been rendered.
      const onboardingShownRef = React.useRef(false)
      const topTurnRaw = useTopTurn()
      const atBottom = useTimelineAtBottom()
      const topTurn = CONFIG.replayEnabled === false || atBottom ? null : topTurnRaw

      const dismissOnboarding = () => {
        onboardingShownRef.current = true
        setOnboarding(false)
        markOnboarded()
      }

      // Esc while the replay hint is visible: jump back to the newest turn.
      React.useEffect(() => {
        if (typeof document === 'undefined') return undefined
        const onKey = event => {
          if (event.key !== 'Escape') return
          if (event.isComposing) return
          const target = event.target
          if (target && target.closest) {
            if (target.closest('input, textarea, select, [contenteditable="true"]')) return
            if (target.closest('[data-ai-dream-signature-panel]')) return
          }
          if (!document.querySelector('[data-ai-dream-hint]')) return
          if (backToLatestRef.current) {
            event.preventDefault()
            backToLatestRef.current()
          }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [])

      React.useEffect(() => () => {
        if (calibrationNoteTimer.current) clearTimeout(calibrationNoteTimer.current)
      }, [])

      // Track "near the bottom" so a short last turn cannot keep replay mode alive.
      React.useEffect(() => {
        if (typeof document === 'undefined') return undefined
        let scroll = null
        let timer = 0
        const update = () => {
          if (!scroll) return
          setAtBottom(scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 48)
        }
        const attach = () => {
          scroll = document.querySelector('[data-conversation-scroll]')
          if (!scroll) {
            timer = setTimeout(attach, 1200)
            return
          }
          update()
          scroll.addEventListener('scroll', update, { passive: true })
        }
        attach()
        return () => {
          if (timer) clearTimeout(timer)
          if (scroll) scroll.removeEventListener('scroll', update)
        }
      }, [])

      React.useEffect(() => {
        loadLocalState()
      }, [])

      // Fold the whole timeline in order: `define`/`signature` blocks register
      // emotions, and the last non-define block is what belongs on screen.
      const timeline = React.useMemo(() => {
        applyConfig(wireConfig)
        // The host signature supplies palettes for name-only moods; transcript
        // `define` blocks are folded afterwards so the model can still add to it.
        if (wire && Array.isArray(wire.emotions)) {
          for (const entry of wire.emotions) {
            const normalized = normalizeEmotionEntry(entry)
            if (normalized) SIGNATURE.set(normalized.name, normalized)
          }
          saveCachedSignature(wire.emotions)
        } else if (SIGNATURE.size === 0) {
          const cached = loadCachedSignature()
          if (cached) {
            for (const entry of cached) {
              const normalized = normalizeEmotionEntry(entry)
              if (normalized) SIGNATURE.set(normalized.name, normalized)
            }
          }
        }
        if (feed == null) return { latest: null, parsedAny: false, turnModels: new Map(), latestTurn: null }
        let latest = null
        let parsedAny = false
        const turnModels = new Map()
        let latestTurn = null
        for (const entry of feed.split(FEED_SEP)) {
          const separator = entry.indexOf('\u0001')
          const rawTurn = separator >= 0 ? entry.slice(0, separator) : ''
          const code = separator >= 0 ? entry.slice(separator + 1) : entry
          const turn = rawTurn === '' ? null : Number(rawTurn)
          if (turn !== null && Number.isFinite(turn)) {
            latestTurn = latestTurn === null ? turn : Math.max(latestTurn, turn)
          }
          if (code.charAt(0) === PARTIAL_MARK) {
            const rawPartial = parsePartialMood(code.slice(1))
            if (rawPartial) {
              const partialModel = normalize(rawPartial)
              if (partialModel && partialModel.kind === 'mood') {
                parsedAny = true
                latest = { ...partialModel, partial: true }
              }
            }
            continue
          }
          const block = parseCanvas(code)
          if (!block) continue
          parsedAny = true
          if (block.kind === 'define' || block.kind === 'signature') {
            for (const entryEmotion of block.emotions) SIGNATURE.set(entryEmotion.name, entryEmotion)
          } else {
            latest = block
            if (turn !== null && Number.isFinite(turn)) turnModels.set(turn, block)
          }
        }
        if (FORCE_PARTIAL) {
          const forcedPartial = normalize(parsePartialMood('{"kind":"mood","name":"生成中","intensity":0.7,"form":"cloud","palette":{"core":"#ffd9a0","tone":"#ff9f43"}'))
          if (forcedPartial && forcedPartial.kind === 'mood') {
            parsedAny = true
            latest = { ...forcedPartial, partial: true }
          }
        }
        const forcedSpec = testV3 && testV3.spec ? testV3.spec : FORCE_V3
        if (forcedSpec) {
          const forcedBase = normalize({ kind: 'mood', intensity: forcedSpec.intensity, palette: forcedSpec.palette, name: forcedSpec.name })
          if (forcedBase && forcedBase.kind === 'mood') {
            forcedBase.v3 = planV3Client(forcedSpec)
            parsedAny = true
            latest = forcedBase
          }
        }
        return { latest, parsedAny, turnModels, latestTurn }
      }, [feed, wire, wireConfig, testV3])
      const shown = React.useRef(null)
      if (timeline.latest) shown.current = timeline.latest

      const failed = feed != null && !timeline.parsedAny && shown.current == null
      const isEmpty = FORCE_EMPTY || (!shown.current && !failed)
      // Signature chips: prefer the host projection, fall back to the cached/local map.
      const signatureList = React.useMemo(() => {
        const projected = wire && Array.isArray(wire.emotions) ? wire.emotions : []
        if (projected.length > 0) return signatureChips(projected)
        return signatureChips(Array.from(SIGNATURE.values()))
      }, [wire])
      let baseModel = shown.current || (failed ? null : { ...MOOD_DEFAULT, intensity: CONFIG.defaultIntensity })
      // Replay mode: scrolled above the newest turn → show that turn's emotion,
      // falling back to the nearest earlier expressed turn.
      if (topTurn !== null && timeline.latestTurn !== null && topTurn < timeline.latestTurn) {
        for (let turn = topTurn; turn >= 0; turn -= 1) {
          const replayed = timeline.turnModels.get(turn)
          if (replayed) {
            baseModel = { ...replayed, transition: { style: 'soft', speed: 'fast' } }
            break
          }
        }
      }
      // Calibration bias is applied at render time so feedback takes effect immediately.
      const model = baseModel && baseModel.kind === 'mood'
        ? { ...baseModel, intensity: clamp(baseModel.intensity + CALIBRATION.intensityBias, 0.2, 1) }
        : baseModel
      // Test hook: force one renderer form so weather forms can be verified in the GUI.
      const renderedModel = FORCE_FORM && NEBULA_PATTERNS.indexOf(FORCE_FORM) >= 0 && model && model.kind === 'mood'
        ? { ...model, nebula: { ...model.nebula, pattern: FORCE_FORM } }
        : model
      // Streaming previews keep the default glide (fast transitions amplify the
      // field jumps a partial block still has while it is being written).
      const shownModel = renderedModel

      // The onboarding hint may only be consumed after it was actually rendered;
      // the waiting state must not mark it as seen.
      React.useEffect(() => {
        if (!onboarding || FORCE_ONBOARD) return undefined
        setOnboardingFading(false)
        const fadeTimer = setTimeout(() => {
          if (!onboardingShownRef.current) return
          setOnboardingFading(true)
        }, 4200)
        const hideTimer = setTimeout(() => {
          if (!onboardingShownRef.current) return
          setOnboarding(false)
          markOnboarded()
        }, 5000)
        return () => {
          clearTimeout(fadeTimer)
          clearTimeout(hideTimer)
        }
      }, [onboarding, timeline.latest, isEmpty])

      const isPartialNow = Boolean(shownModel && shownModel.kind === 'mood' && shownModel.partial)
      // Debounce the streaming hint: only ≥250ms streams show it, and an interrupted
      // stream (no new feed for 8s) must not leave the hint pinned forever.
      React.useEffect(() => {
        setPartialStale(false)
        if (!isPartialNow) {
          setStreamingVisible(false)
          return undefined
        }
        const showTimer = setTimeout(() => setStreamingVisible(true), 250)
        const staleTimer = setTimeout(() => setPartialStale(true), 8000)
        return () => {
          clearTimeout(showTimer)
          clearTimeout(staleTimer)
        }
      }, [isPartialNow, feed])

      React.useEffect(() => {
        recordHistory(baseModel)
      }, [shown.current])

      // Every distinct model bumps `revision`; the glide itself is driven by the
      // rAF engine and needs no scene remount.
      const signature = model ? JSON.stringify(model) : 'none'
      const lastSignature = React.useRef(null)
      const revision = React.useRef(0)
      if (lastSignature.current !== signature) {
        lastSignature.current = signature
        revision.current += 1
      }

      if (failed) {
        return h('div', {
          style: {
            height: '100%',
            overflow: 'auto',
            boxSizing: 'border-box',
            padding: '14px 14px 18px',
            background: BG,
          },
        }, h(ParseErrorState))
      }

      if (isEmpty) {
        // "Sleeping" version of the same glow: smaller, slower, dimmer — same body, lower life state.
        const waitingModel = {
          ...MOOD_DEFAULT,
          intensity: 0.2,
          orb: { ...MOOD_DEFAULT.orb, size: 0.3, pulse: 'breathe' },
          motion: { speed: 0.45, amplitude: 0.3, rhythm: 'breathing' },
        }
        return h('div', {
          'data-ai-dream-empty': '1',
          style: { height: '100%', position: 'relative', background: BG, overflow: 'hidden' },
        },
        h('div', {
          style: { position: 'absolute', inset: 0, opacity: 0.9 },
        }, h(MoodView, { model: waitingModel, revision: revision.current })),
        h(SignatureBadge, { chips: signatureList }),
        h('div', {
          'data-ai-dream-empty-ring': '1',
          'aria-hidden': true,
          style: {
            position: 'absolute',
            left: '50%',
            top: '42%',
            width: '30%',
            maxWidth: 240,
            aspectRatio: '1',
            transform: 'translate(-50%, -50%)',
            border: '0.5px dashed rgba(255,255,255,0.18)',
            borderRadius: '50%',
            animation: 'aiDreamEmptyPulse 6s ease-in-out infinite',
          },
        }),
        h('div', {
          role: 'status',
          'data-ai-dream-empty-copy': '1',
          style: {
            position: 'absolute',
            left: 0,
            right: 0,
            top: '62%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            color: '#aab4c4',
            textAlign: 'center',
            padding: '0 24px',
            pointerEvents: 'none',
          },
        },
        h('div', { style: { fontSize: 13, letterSpacing: '0.02em' } }, '还没有感受可以成形状'),
        h('div', { style: { fontSize: 11, color: '#78838f' } }, '发送消息后画布会亮起')))
      }

      if (model.kind === 'mood') {
        const adjust = delta => {
          const note = calibrationNoteFor(CALIBRATION.intensityBias, delta)
          CALIBRATION.intensityBias = Math.round(
            Math.min(0.4, Math.max(-0.4, CALIBRATION.intensityBias + delta)) * 100,
          ) / 100
          saveCalibration()
          setBump(value => value + 1)
          setCalibrationNote(note)
          if (calibrationNoteTimer.current) clearTimeout(calibrationNoteTimer.current)
          calibrationNoteTimer.current = setTimeout(() => setCalibrationNote(null), CALIBRATION_NOTE_MS)
        }
        const controls = CONFIG.calibrationEnabled === false ? [] : [
          ['不像', -0.15, '把光的色彩调冷一点（只影响画面，不改回复）'],
          ['再强一点', 0.08, '提高画布强度（只影响画面，不改回复）'],
          ['再淡一点', -0.08, '降低画布强度（只影响画面，不改回复）'],
        ].map(([label, delta, description]) => h('button', {
          key: label,
          type: 'button',
          title: description,
          'aria-label': description + '：' + label,
          onClick: () => adjust(delta),
          style: {
            border: '0.5px solid ' + BORDER,
            background: 'rgba(8,12,20,0.55)',
            color: LABEL,
            borderRadius: 6,
            minHeight: 24,
            padding: '3px 8px',
            fontSize: 11,
            font: 'inherit',
            cursor: 'pointer',
          },
        }, label))
        controls.push(h(CalibrationSync, { key: 'sync', bias: CALIBRATION.intensityBias }))
        const replaying = topTurn !== null && timeline.latestTurn !== null && topTurn < timeline.latestTurn
        const showingReplayHint = replaying && !returning
        const backToLatest = () => {
          try {
            const scroll = document.querySelector('[data-conversation-scroll]')
            if (!scroll) return
            setReturning(true)
            setAtBottom(true)
            // History lazy-loads while we scroll; keep pinning until the bottom holds.
            let attempts = 0
            let stableSince = 0
            const pin = () => {
              attempts += 1
              setAtBottom(true)
              scroll.scrollTop = scroll.scrollHeight
              const atEnd = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2
              const now = Date.now()
              if (atEnd) {
                if (!stableSince) stableSince = now
                if (now - stableSince >= 1500 || attempts >= 400) {
                  setTimeout(() => setReturning(false), 700)
                  return
                }
              } else {
                stableSince = 0
              }
              setTimeout(pin, 60)
            }
            pin()
          } catch {
            setReturning(false)
          }
        }
        backToLatestRef.current = backToLatest
        const jumpToTurn = turn => {
          try {
            const reduced = typeof window !== 'undefined' && window.matchMedia
              && window.matchMedia('(prefers-reduced-motion: reduce)').matches
            const behavior = reduced ? 'auto' : 'smooth'
            // Lazy-loaded history keeps shifting the anchor; hold the target near the
            // viewport centre until the transcript settles (bounded, ~2.4s).
            let attempts = 0
            const settle = () => {
              const sentinel = document.querySelector('[data-ai-dream-sentinel="' + String(turn) + '"]')
              attempts += 1
              if (sentinel && attempts < 20) {
                const rect = sentinel.getBoundingClientRect()
                const centre = (typeof window !== 'undefined' ? window.innerHeight : 800) / 2
                if (Math.abs(rect.top - centre) > 24 || attempts < 6) {
                  sentinel.scrollIntoView({ block: 'center', behavior: attempts === 1 ? behavior : 'auto' })
                }
                setTimeout(settle, 120)
              }
            }
            settle()
            setFlashTurn(turn)
            setTimeout(() => setFlashTurn(current => (current === turn ? null : current)), 900)
          } catch {
            // no transcript surface: nothing to scroll
          }
        }
        // Mini emotion timeline: recent expressed turns as colour dots; click to replay one.
        const dots = []
        if (CONFIG.replayEnabled !== false) {
          const turns = Array.from(timeline.turnModels.keys()).sort((a, b) => a - b).slice(-8)
          const focusTurn = dotFocusTurn !== null && turns.indexOf(dotFocusTurn) >= 0
            ? dotFocusTurn
            : turns[turns.length - 1]
          for (let index = 0; index < turns.length; index += 1) {
            const turn = turns[index]
            const dotModel = timeline.turnModels.get(turn)
            const core = dotModel && dotModel.colors && dotModel.colors.core ? dotModel.colors.core : '#9a7aa6'
            const label = '回看第 ' + String(turn) + ' 轮' + (dotModel && dotModel.name ? ' · ' + dotModel.name : '')
            const active = turn === topTurn || turn === flashTurn
            dots.push(h('button', {
              key: 'dot-' + turn,
              type: 'button',
              'data-ai-dream-dot': String(turn),
              title: label,
              'aria-label': label,
              'aria-current': turn === topTurn ? 'true' : undefined,
              tabIndex: turn === focusTurn ? 0 : -1,
              onFocus: () => setDotFocusTurn(turn),
              onClick: () => jumpToTurn(turn),
              onKeyDown: event => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(event.key) < 0) return
                event.preventDefault()
                const group = event.currentTarget.closest('[data-ai-dream-dots]')
                const all = group ? Array.from(group.querySelectorAll('[data-ai-dream-dot]')) : []
                const turnsList = all.map(node => Number(node.getAttribute('data-ai-dream-dot')))
                const direction = event.key === 'ArrowLeft' ? 'previous'
                  : event.key === 'ArrowRight' ? 'next'
                    : event.key === 'Home' ? 'home' : 'end'
                const targetTurn = nextDotTurn(turnsList, Number(event.currentTarget.getAttribute('data-ai-dream-dot')), direction)
                const targetNode = all.find(node => Number(node.getAttribute('data-ai-dream-dot')) === targetTurn)
                if (targetNode) {
                  if (typeof targetNode.focus === 'function') targetNode.focus()
                  setDotFocusTurn(targetTurn)
                }
              },
              style: {
                width: 24,
                height: 24,
                padding: 0,
                border: '0',
                borderRadius: '50%',
                background: 'transparent',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                outline: active ? '1px solid rgba(255,255,255,0.5)' : 'none',
              },
            }, h('span', {
              style: {
                width: 11,
                height: 11,
                borderRadius: '50%',
                background: core,
                opacity: active ? 0.95 : 0.7,
              },
            })))
          }
        }
        // One bottom stack so hint, dots and calibration controls can never overlap.
        const bottomRows = []
        // The hint row reserves its height in both modes so switching does not shift the dots.
        let hintContent = null
        if (showingReplayHint) {
          hintContent = h('button', {
            type: 'button',
            'data-ai-dream-hint': '1',
            onClick: backToLatest,
            style: {
              border: '0.5px solid rgba(255,255,255,0.28)',
              background: 'rgba(4,6,12,0.92)',
              color: '#e9f0ff',
              fontWeight: 500,
              borderRadius: 999,
              padding: '3px 10px',
              minHeight: 24,
              fontSize: 11,
              font: 'inherit',
              cursor: 'pointer',
              'aria-keyshortcuts': 'Escape',
            },
          }, '回看 · 第 ' + String(topTurn) + ' 轮 · 回到最新')
        } else if (calibrationNote) {
          hintContent = h('div', {
            'data-ai-dream-calibration-note': '1',
            style: {
              maxWidth: '96%',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(4,6,12,0.78)',
              border: '0.5px solid rgba(255,255,255,0.16)',
              color: '#dfe7f2',
              fontSize: 10.5,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              pointerEvents: 'none',
            },
          }, calibrationNote)
        } else if (streamingVisible && !partialStale) {
          hintContent = h('div', {
            'data-ai-dream-streaming': '1',
            role: 'status',
            'aria-live': 'polite',
            style: {
              maxWidth: '96%',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(4,6,12,0.78)',
              border: '0.5px solid rgba(255,255,255,0.16)',
              color: '#c8d2e0',
              fontSize: 10.5,
              lineHeight: 1.3,
              transition: 'opacity 0.18s ease',
              pointerEvents: 'none',
            },
          }, '画布生成中…（预览）')
        } else if (onboarding && dots.length > 0) {
          onboardingShownRef.current = true
          hintContent = h('div', {
            'data-ai-dream-onboarding': '1',
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              maxWidth: '96%',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(4,6,12,0.78)',
              border: '0.5px solid rgba(255,255,255,0.16)',
              color: '#dfe7f2',
              fontSize: 10.5,
              lineHeight: 1.3,
              opacity: onboardingFading ? 0 : 1,
              transition: 'opacity 0.7s ease',
              pointerEvents: 'auto',
            },
          },
          h('span', { style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, '圆点＝最近几轮情绪，点它回看；按钮只调光，不改回复'),
          h('button', {
            type: 'button',
            'data-ai-dream-dismiss': '1',
            onClick: dismissOnboarding,
            style: {
              border: '0.5px solid rgba(255,255,255,0.25)',
              background: 'transparent',
              color: '#e9f0ff',
              borderRadius: 999,
              padding: '1px 7px',
              fontSize: 10.5,
              font: 'inherit',
              cursor: 'pointer',
            },
          }, '知道了'))
        }
        bottomRows.push(h('div', {
          key: 'replay-hint',
          style: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: 24,
            pointerEvents: hintContent ? 'auto' : 'none',
          },
        }, hintContent))
        if (dots.length) {
          bottomRows.push(h('div', {
            key: 'dots',
            'data-ai-dream-dots': '1',
            role: 'toolbar',
            'aria-orientation': 'horizontal',
            'aria-label': '最近几轮情绪，点击回看',
            style: { display: 'flex', gap: 2, justifyContent: 'center', alignItems: 'center', pointerEvents: 'auto' },
          }, dots))
        }
        if (controls.length) {
          bottomRows.push(h('div', {
            key: 'controls',
            style: { display: 'flex', gap: 6, justifyContent: 'center', pointerEvents: 'auto' },
          }, controls))
        }
        return h('div', {
          'data-ai-dream-canvas': '1',
          'data-ai-dream-onboarding-state': onboarding ? '1' : '0',
          'data-ai-dream-force-onboard': FORCE_ONBOARD ? '1' : '0',
          'data-ai-dream-calib': calibrationNote || '0',
          'data-ai-dream-form': renderedModel && renderedModel.nebula ? renderedModel.nebula.pattern : '',
          'data-ai-dream-partial': renderedModel && renderedModel.partial ? '1' : '0',
          'data-ai-dream-tier': shownModel && shownModel.v3 ? shownModel.v3.tier : 'L1',
          'data-ai-dream-test-v3': testV3 ? '1' : '0',
          style: { height: '100%', background: BG, position: 'relative' },
        },
          shownModel && shownModel.v3
            ? h(V3Scene, { plan: shownModel.v3, transition: shownModel.transition })
            : h(MoodView, { model: shownModel, revision: revision.current + bump }),
          h(SignatureBadge, { chips: signatureList }),
          h('div', {
            role: 'status',
            'aria-live': 'polite',
            style: {
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
              whiteSpace: 'nowrap',
            },
          }, showingReplayHint ? '回看 · 第 ' + String(topTurn) + ' 轮' : ''),
          bottomRows.length
            ? h('div', {
              'data-ai-dream-stack': '1',
              style: {
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 7,
                pointerEvents: 'none',
              },
            }, bottomRows)
            : null)
      }

      return h('div', {
        style: {
          height: '100%',
          overflow: 'auto',
          boxSizing: 'border-box',
          padding: '14px 14px 18px',
          background: BG,
          color: LABEL,
        },
      },
        model.title
          ? h('div', {
            style: {
              fontSize: 12,
              fontWeight: 600,
              color: LABEL_2,
              marginBottom: 12,
              letterSpacing: '0.02em',
            },
          }, model.title)
          : null,
        model.kind === 'diagram' ? h(DiagramView, { model }) : null,
        model.kind === 'cards' ? h(CardsView, { model }) : null,
      )
    }

    /** Fence layer: replace the raw canvas JSON with a compact, clickable pill. */
    function CanvasFence(props) {
      const parsed = React.useMemo(() => parseCanvas(props.code), [props.code])
      const [note, setNote] = React.useState(null)
      const ok = parsed !== null
      const failed = !props.streaming && !ok
      const kind = parsed ? parsed.kind : null
      const count = parsed && Array.isArray(parsed.emotions) ? parsed.emotions.length : 0
      const status = failed
        ? '画布数据无法解析，原文保留'
        : props.streaming
          ? '画布生成中…'
          : kind === 'define'
            ? '已定义 ' + count + ' 个情绪'
            : kind === 'signature'
              ? '情绪签名已同步'
              : '已更新到 ' + NAME
      const onClick = failed ? undefined : () => {
        const opened = openCanvas()
        setNote(opened ? '已在右侧打开' : '打开失败，请从右侧栏起始页进入')
        setTimeout(() => setNote(null), 2400)
      }

      const children = [
        h('span', { key: 'glyph', style: { color: failed ? WARN : ACCENT, fontWeight: 700, fontSize: 13 } }, failed ? '⚠' : '▦'),
        h('span', { key: 'status' }, status),
      ]
      if (note) children.push(h('span', { key: 'note', style: { color: CAPTION } }, '· ' + note))
      else if (!failed) children.push(h('span', { key: 'hint', style: { color: CAPTION } }, '· 点这里打开'))

      return h('div', null,
        h(onClick ? 'button' : 'div', {
          type: onClick ? 'button' : undefined,
          onClick,
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            margin: '6px 0',
            padding: '7px 10px',
            border: '0.5px solid ' + (failed ? WARN : BORDER),
            borderRadius: 8,
            background: LAYER_BG,
            fontSize: 12,
            color: LABEL_2,
            textAlign: 'left',
            cursor: onClick ? 'pointer' : 'default',
            font: 'inherit',
          },
        }, children),
        failed ? props.children : null,
      )
    }

    // ------------------------------------------------------------ registration

    return {
      inject: ['slots', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        openCanvas = () => {
          try {
            ctx.sidebarRight.openTab(KIND)
            return true
          } catch {
            // no mounted Session surface yet: the guide page remains the entry
            return false
          }
        }

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: PKG,
          kind: KIND,
          title: () => NAME,
          keepMounted: true,
          guide: [{
            id: 'canvas',
            order: 50,
            title: () => 'AI Dream',
            description: () => '让每个 AI 的感受有形状',
          }],
        }), 'ai-canvas tab type')

        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
          { name: 'sidebar.right.pane.tab', key: PKG },
          CanvasBody,
        ))

        ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register(
          { name: 'conversation.chat.markdown.fence', id: PKG, key: 'canvas' },
          CanvasFence,
        ))

        const safeRegister = (name, options, component) => {
          ctx.slots.inject(name, () => {
            try {
              return ctx.slots.register(options, component)
            } catch {
              return () => {}
            }
          })
        }
        safeRegister('conversation.chat.turnTail', { name: 'conversation.chat.turnTail', id: PKG, order: 120 }, TurnSentinel)
      },
    }
  },
})
