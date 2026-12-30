/**
 * Client half of the AI canvas bundle (zero-build lazy-CJS factory).
 *
 * Registers:
 *  - a right-sidebar tab type `ai-canvas` plus its body,
 *  - the guide card that opens that tab,
 *  - a Markdown fence layer for the `canvas` language that replaces the raw
 *    JSON with a compact, clickable pill in the conversation.
 *
 * Only assistant canvas blocks supply expressions. Viewing a signature or
 * navigating history does not change the expression or write to the session.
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

    /** Appearance defaults for the waiting state and partial mood fields. */
    const MOOD_DEFAULT = {
      kind: 'mood',
      mood: 'neutral',
      intensity: 0.35,
      transition: { style: 'soft', speed: 'medium' },
      nebula: { pattern: 'spiral', density: 0.55, activity: 0.45 },
      orb: { size: 0.5, pulse: 'breathe', tone: 'neutral' },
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
      return text.length > max ? text.slice(0, max) : text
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

    // BEGIN shared voice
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
          rhythm: pick(motion.rhythm, ['steady', 'breathing', 'uneven'], 'breathing'),
        },
        form: pick(raw.form, ['cloud', 'ring', 'streak', 'spiral', 'rain', 'fog'], 'cloud'),
      }
    }

    /** Per-field overrides keep a named colour family intact in a short reply. */
    function signedFields(raw, entry, allowInlinePalette) {
      if (!entry) return allowInlinePalette ? raw : { ...raw, palette: null }
      const palette = { ...entry.palette }
      if (allowInlinePalette && raw.palette) {
        for (const key of ['base', 'core', 'tone']) {
          if (hexColor(raw.palette[key])) palette[key] = raw.palette[key]
        }
        if (Array.isArray(raw.palette.spectrum) && raw.palette.spectrum.some(hexColor)) palette.spectrum = raw.palette.spectrum
      }
      const motion = { ...entry.motion }
      if (raw.motion) {
        for (const key of ['speed', 'amplitude']) {
          if (Number.isFinite(raw.motion[key])) motion[key] = raw.motion[key]
        }
        if (['steady', 'breathing', 'uneven'].includes(raw.motion.rhythm)) motion.rhythm = raw.motion.rhythm
      }
      return { ...raw, palette, motion, form: raw.form || entry.form }
    }

    /** The long-lived part of a model's visual language. No conversation text. */
    const VOICE_MOTIFS = ['ribbons', 'orbits', 'constellation', 'petals']

    function normalizeStyle(input) {
      if (!input || !VOICE_MOTIFS.includes(input.motif)) return null
      const name = cut(input.name, 24).replace(/[\u0000-\u001f\u007f]/g, '').trim()
      return {
        name: name || input.motif,
        motif: input.motif,
        accent: hexColor(input.accent) || '#d6daff',
        angle: clamp(input.angle, -180, 180, 0),
        density: Math.round(clamp(input.density, 3, 12, 6)),
        period: clamp(input.period, 5, 24, 12),
        carry: clamp(input.carry, 0, 0.5, 0.2),
      }
    }

    /** The original signature, adopted words and local sketches have independent
     * budgets. A local definition shadows a word only within this conversation. */
    const VOICE_WORD_LIMIT = 24

    // Numeric channels that the renderer actually samples from a learned layer.
    const VOICE_MOTION_FIELDS = Object.freeze({
      breath: ['rate', 'depth'], drift: ['x', 'y', 'speed'], rotate: ['speed'],
      wobble: ['frequency', 'amplitude'], flicker: ['rate', 'depth'],
      uneven: ['rate', 'clusters'], hold: ['holdSeconds'],
    })

    function visibleVocabulary(terms) {
      const base = []
      const lasting = []
      const local = []
      for (const entry of terms.values()) {
        if (entry.initial) base.push(entry)
        else if (entry.edition) lasting.push(entry)
        else local.push(entry)
      }
      return { base: base.slice(0, 12), lasting: lasting.slice(-VOICE_WORD_LIMIT), local: local.slice(-12) }
    }

    /** Changes are attached to a particular turn. Import before resolving a
     * mood, acknowledge its adoption after painting it. Replaying a transcript
     * never consults the current disk file. */
    function wordTimeline(terms, changes = [], changed) {
      let cursor = 0
      return (turn, after = false) => {
        while (cursor < changes.length) {
          const event = changes[cursor]
          if (event.turn > turn || (event.turn === turn && event.after && !after)) break
          cursor++
          for (const name of event.drop || []) {
            if (terms.get(name)?.edition) terms.delete(name)
          }
          for (const word of event.put || []) {
            const current = terms.get(word.name)
            if (current?.initial || (current && !current.edition && !event.after)) continue
            terms.delete(word.name)
            terms.set(word.name, word)
          }
          changed?.(event.turn)
        }
      }
    }

    /** A bounded per-conversation set of the model's own finished, named scenes. */
    function rememberMood(book, model, terms) {
      if (!model.name || model.partial || model.kind !== 'mood') return
      book.delete(model.name)
      book.set(model.name, model)
      if (book.size > 8) book.delete(book.keys().next().value)
      // Only a deliberate choice by the assistant can turn a moment into a
      // reusable word. Keep resolved values, never another link into history.
      if (!model.remembered || !terms) return
      const { base, core, tint, spectrum } = model.colors
      terms.delete(model.name)
      terms.set(model.name, {
        name: model.name, form: model.nebula.pattern, motion: model.motion,
        palette: { base, core, tone: tint, spectrum },
        template: { orb: model.orb, trace: model.trace, v3: model.v3 },
      })
    }

    // A remembered design may outlive the last eight moments. If a model
    // requests just that old name, it can still speak the word it coined.
    function withLearnedName(raw, terms, book) {
      const name = cut(raw?.recall, 40)
      if (!name || cut(raw.name, 40) || book?.has(name) || !terms?.get(name)?.template) return raw
      return { ...raw, name, remember: false }
    }

    function inheritOrb(model, raw, previous) {
      if (!raw.orb) return previous
      return {
        size: Number.isFinite(raw.orb.size) ? model.orb.size : previous.size,
        pulse: ['steady', 'breathe', 'flicker'].includes(raw.orb.pulse) ? model.orb.pulse : previous.pulse,
        tone: ['warm', 'cool', 'neutral', 'bright'].includes(raw.orb.tone) ? model.orb.tone : previous.tone,
      }
    }

    function recallMood(model, raw, reference, allowInlinePalette) {
      const { base, core, tint, spectrum } = reference.colors
      const source = signedFields(raw, {
        palette: { base, core, tone: tint, spectrum }, motion: reference.motion,
        form: reference.nebula.pattern,
      }, allowInlinePalette)
      const result = {
        ...model,
        name: model.name || reference.name,
        colors: resolveColors(source, reference.mood),
        motion: source.motion,
        intensity: Number.isFinite(raw.intensity) ? model.intensity : reference.intensity,
        orb: inheritOrb(model, raw, reference.orb),
        nebula: raw.form || raw.nebula ? model.nebula : reference.nebula,
        recalled: reference.name,
      }
      if (!model.v3 && reference.v3 && raw.keepLayers !== false) {
        result.v3 = reference.v3
        result.keptLayers = true
      }
      return result
    }

    // Small changes to an existing composition, in drawing order. A bad index
    // must not partly revise a word. Layer type, order, masks, curves, relations
    // and every unmentioned channel stay as the author last drew them.
    function editInheritedLayers(plan, edits) {
      if (!plan?.layers || !Array.isArray(edits) || !edits.length || edits.length > V3_LIMITS.layers) return null
      const layers = plan.layers.slice()
      for (const edit of edits) {
        const i = edit?.index
        if (!Number.isInteger(i) || !layers[i]) return null
        const layer = layers[i]
        const patch = {}
        for (const key of ['size', 'height', 'thickness', 'softness', 'opacity', 'angle', 'rotation', 'gloss', 'grain']) {
          if (Number.isFinite(edit[key])) patch[key] = edit[key]
        }
        if (edit.direction === null || V3_KNOWN_DIRECTIONS.includes(edit.direction)) patch.direction = edit.direction
        if (Array.isArray(edit.offset) && edit.offset.length === 2 && edit.offset.every(Number.isFinite)) patch.offset = edit.offset
        if (typeof edit.paletteSlot === 'string' && /^(core|tone|spectrum[0-3])$/.test(edit.paletteSlot)) patch.paletteSlot = edit.paletteSlot
        for (const [channel, keys] of Object.entries(VOICE_MOTION_FIELDS)) {
          const value = edit.motion?.[channel]
          if (value === undefined) continue
          patch.motion ||= { ...layer.motion }
          if (value === null) {
            delete patch.motion[channel]
            continue
          }
          const changes = keys.filter(key => Number.isFinite(value[key]))
          if (!changes.length) return null
          patch.motion[channel] = { ...patch.motion[channel] }
          for (const field of changes) patch.motion[channel][field] = value[field]
        }
        if (!Object.keys(patch).length) return null
        const next = normalizeLayerV3({ ...layer, ...patch }, i, null, {}, layers.length).layer
        layers[i] = { ...layer }
        for (const key of Object.keys(patch)) layers[i][key] = next[key]
      }
      return { ...plan, layers }
    }

    /**
     * Resolve a new expression against the last committed mood of the same author.
     * "carry" is the fraction of the *previous* colours and tempo to keep. A mood
     * is a value, never a pointer to the whole preceding history.
     */
    function evolveMood(model, raw, previous, style, book, allowInlinePalette = true, terms) {
      const reference = book?.get(cut(raw.recall, 40))
      if (reference) model = recallMood(model, raw, reference, allowInlinePalette)
      const template = !reference ? terms?.get(model.name)?.template : null
      // Revisiting a word solely to refine its meaning must not accidentally
      // bake the previous scene's colours into its next permanent edition.
      const editing = raw.remember === 'voice' && template
      const fallback = reference || editing ? 0 : style?.carry ?? 0
      const carry = previous ? clamp(raw.carry, 0, 1, fallback) : 0
      const trace = style ? clamp(raw.trace, 0, 1, reference?.trace ?? template?.trace ?? 0.65) : 0
      const current = { ...model, carry, trace }
      if ((raw.remember === true || raw.remember === 'voice') && cut(raw.name, 40)) current.remembered = true
      if (template?.orb) current.orb = inheritOrb(model, raw, template.orb)
      const inherit = !reference && raw.keepLayers === true && !model.v3 && previous?.v3
      const holdSpeed = inherit && !Number.isFinite(raw.motion?.speed) && !terms?.get(model.name)?.motion
      if (carry > 0) {
        const blend = (a, b) => carry === 1 ? b : mixHex(a, b, carry)
        const a = model.colors
        const b = previous.colors
        current.colors = {
          base: blend(a.base, b.base),
          tint: blend(a.tint, b.tint),
          core: blend(a.core, b.core),
          spectrum: a.spectrum.map((color, i) => blend(color, b.spectrum[i] || b.core)),
        }
        current.motion = { ...model.motion }
        for (const key of ['speed', 'amplitude']) {
          current.motion[key] += (previous.motion[key] - current.motion[key]) * carry
        }
      }
      if (holdSpeed) current.motion = { ...current.motion, speed: previous.motion.speed }
      if (style) current.voice = style
      const source = current.v3 || inherit || (raw.keepLayers !== false && template?.v3)
      let composition = source
      if (raw.layerEdits !== undefined && !raw.layers?.length) {
        const edited = editInheritedLayers(source, raw.layerEdits)
        if (edited) composition = edited
        else delete current.remembered
      }
      if (composition) {
        const { base, core, tint, spectrum } = current.colors
        current.v3 = {
          ...composition,
          palette: { base, core, tone: tint, spectrum },
          intensity: current.intensity,
          tempo: layerTempoV3(composition.layers, current.motion.speed),
        }
        if (inherit) current.keptLayers = true
        if (source === template?.v3) current.fromTemplate = true
      }
      return current
    }

    /** Rates are in cycles per second. An explicit orb pulse takes precedence. */
    function pulseTarget(motion, orb, intensity) {
      const rhythm = orb.pulse === 'steady' ? 'steady'
        : orb.pulse === 'flicker' ? 'flicker' : motion.rhythm || 'breathing'
      const [rate, depth] = rhythm === 'steady' ? [0.095, 0.012]
        : rhythm === 'uneven' ? [0.28, 0.075]
          : rhythm === 'flicker' ? [1.4, 0.045] : [0.18, 0.055]
      return {
        rhythm,
        pulseSpeed: Math.min(3, rate * motion.speed),
        pulseAmp: depth * (0.5 + motion.amplitude) * (0.65 + intensity * 0.55),
      }
    }

    /** Smooth periodic envelopes. The uneven beat has a second, weaker shoulder. */
    function pulseWave(phase, rhythm) {
      if (rhythm === 'uneven') return Math.sin(phase + 0.45 * Math.sin(phase * 0.5)) * 0.68
        + Math.sin(phase * 2 - 0.8) * 0.22 + Math.sin(phase * 0.5) * 0.1
      if (rhythm === 'breathing') return Math.sin(phase + 0.27 * Math.sin(phase - 0.9))
      return Math.sin(phase)
    }

    /** At the default intensity the original layer opacities are unchanged. */
    function layerOpacity(opacity, intensity) {
      return clamp(opacity * (1 + (clamp(intensity, 0.2, 1, 0.6) - 0.6) * 0.85), 0, 1, 0)
    }
    // END shared voice

    // Every mounted sidebar reads the configuration of its own session.
    function clientConfig(raw) {
      const source = raw && typeof raw === 'object' ? raw : {}
      return {
        signatureEnabled: source.signatureEnabled !== false,
        holdSeconds: clamp(source.holdSeconds, 1, 60, 6),
        decaySeconds: clamp(source.decaySeconds, 0.5, 30, 3),
        defaultIntensity: clamp(source.defaultIntensity, 0.2, 1, 0.6),
        allowInlinePalette: source.allowInlinePalette !== false,
        replayEnabled: source.replayEnabled !== false,
      }
    }

    // Only the first-run hint is remembered by the browser.
    const ONBOARD_KEY = 'ai-dream:onboarded:v1'

    // Empty-state ring animation, injected once; reduced motion is handled in CSS.
    if (typeof document !== 'undefined' && !document.getElementById('ai-dream-style')) {
      const style = document.createElement('style')
      style.id = 'ai-dream-style'
      style.textContent = '@keyframes aiDreamEmptyPulse{0%,100%{opacity:.3}50%{opacity:.65}}'
        + '@keyframes aiDreamOrbit{to{transform:rotate(360deg)}}'
        + '@keyframes aiDreamSway{0%,100%{transform:translateY(-8px)}50%{transform:translateY(10px)}}'
        + '@keyframes aiDreamPetal{0%,100%{transform:scale(.94) rotate(-4deg)}50%{transform:scale(1.04) rotate(5deg)}}'
        + '@keyframes aiDreamTwinkle{0%,100%{opacity:.42}48%{opacity:1}}'
        + '@keyframes aiDreamBreathe{0%,100%{transform:scale(.96)}48%{transform:scale(1.035)}}'
        + '@keyframes aiDreamHesitate{0%,100%{transform:scale(.94)}28%{transform:scale(1.04)}47%{transform:scale(.97)}66%{transform:scale(1.01)}}'
        + 'button[data-ai-dream-signature-btn],button[data-ai-dream-signature-close]{position:relative}'
        + 'button[data-ai-dream-signature-btn]::before,button[data-ai-dream-signature-close]::before'
        + '{content:"";position:absolute;inset:-8px}'
        + 'button[data-ai-dream-signature-btn]:hover,button[data-ai-dream-signature-close]:hover'
        + '{border-color:rgba(230,240,255,.46) !important;color:white !important}'
        + 'button[data-ai-dream-signature-btn]:focus-visible,button[data-ai-dream-signature-close]:focus-visible'
        + '{outline:1px solid rgba(255,255,255,0.6) !important; outline-offset:2px}'
        + 'button[data-ai-dream-dot]:focus-visible'
        + '{outline:2px solid rgba(255,255,255,0.95) !important; outline-offset:2px; box-shadow:0 0 0 3px rgba(0,0,0,0.65) !important}'
        + '@media (prefers-reduced-motion: reduce){[data-ai-dream-empty-ring]{animation:none !important}}'
      document.head.appendChild(style)
    }

    function readOnboarded() {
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

    function normalize(raw, signature, config = clientConfig()) {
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
        const entry = signature && signature.get(name)
        const merged = signedFields(raw, entry, config.allowInlinePalette)
        const moodKey = typeof merged.mood === 'string' && Object.prototype.hasOwnProperty.call(MOODS, merged.mood)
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
          intensity: clamp(merged.intensity, 0.2, 1, config.defaultIntensity),
          motion: {
            speed: clamp(motion.speed, 0.2, 2, 1),
            amplitude: clamp(motion.amplitude, 0.1, 1, 0.5),
            rhythm: pick(motion.rhythm, ['steady', 'breathing', 'uneven'], 'breathing'),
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

    function parseCanvas(code, signature, config, previous, style, book) {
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
      if (signature && parsed?.kind === 'mood') parsed = withLearnedName(parsed, signature, book)
      const model = normalize(parsed, signature, config)
      if (model && model.kind === 'mood' && Array.isArray(parsed.layers) && parsed.layers.length) {
        const plan = planExpressionV3(parsed)
        if (plan.layers.length) model.v3 = plan
      }
      return model?.kind === 'mood' && signature ? evolveMood(model, parsed, previous, style, book, config.allowInlinePalette, signature) : model
    }

    // The canonical planner and sampler live in renderer/core.mjs.
    // BEGIN shared layers
    // ---------------------------------------------------------------- protocol v3
    // Open-vocabulary expressions: anything can be named, nothing may crash. The
    // planner clamps values, resolves unknown vocabulary through a fallback chain,
    // enforces the safety envelope and records every degradation.

    const V3_LIMITS = Object.freeze({
      layers: 8,
      layerCount: 6,
      particles: 800,
      animatedElements: 1200,
      blurPx: 96,
      durationMs: 60000,
      flickerHz: 3,
    })

    const V3_KNOWN_PRIMITIVES = Object.freeze(['blob', 'ring', 'band', 'spiral', 'lines', 'haze', 'particles', 'macro'])
    const V3_KNOWN_MOTIONS = Object.freeze(['breath', 'drift', 'rotate', 'wobble', 'flicker', 'uneven', 'hold', 'afterglow', 'follow', 'converge', 'split', 'echo'])
    const V3_KNOWN_RELATIONS = Object.freeze(['follow', 'converge', 'split', 'echo'])
    /** Direction primitives are visual biases, not emotion categories (open vocabulary degrades). */
    const V3_KNOWN_DIRECTIONS = Object.freeze(['lean', 'reach', 'contract'])
    const V3_KNOWN_MOTION_FIELDS = Object.freeze(['speed', 'amplitude', 'rhythm'])

    const V3_DEFAULT_CAPABILITIES = Object.freeze({
      protocol: 3,
      primitives: V3_KNOWN_PRIMITIVES,
      motions: V3_KNOWN_MOTIONS,
      relations: V3_KNOWN_RELATIONS,
      features: Object.freeze(['variation', 'macros', 'keyframes', 'relationships', 'afterglow']),
      limits: V3_LIMITS,
    })

    const V3_FAMILY_HINTS = ['ring', 'spiral', 'blob', 'haze', 'particles', 'lines', 'band']
    const clamp01 = value => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null)
    const clampRange = (value, min, max, fallback) => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
      return Math.min(max, Math.max(min, value))
    }

    /** Merge declared capabilities over the defaults (unknown lists fall back). */
    function resolveCapabilities(declared) {
      const source = declared && typeof declared === 'object' ? declared : {}
      const limits = Object.assign({}, V3_LIMITS, source.limits && typeof source.limits === 'object' ? source.limits : {})
      return {
        protocol: Number.isFinite(source.protocol) ? source.protocol : 3,
        primitives: Array.isArray(source.primitives) ? source.primitives : V3_KNOWN_PRIMITIVES,
        motions: Array.isArray(source.motions) ? source.motions : V3_KNOWN_MOTIONS,
        relations: Array.isArray(source.relations) ? source.relations : V3_KNOWN_RELATIONS,
        features: Array.isArray(source.features) ? source.features : V3_DEFAULT_CAPABILITIES.features,
        limits,
      }
    }

    function guessFamily(name) {
      const text = String(name || '').toLowerCase()
      // Models sometimes reuse the names of the six basic forms inside layers.
      if (text === 'streak') return 'band'
      if (text === 'fog') return 'haze'
      if (text === 'rain') return 'lines'
      for (const hint of V3_FAMILY_HINTS) {
        if (text.includes(hint)) return hint
      }
      return 'blob'
    }

    /** Resolve one primitive through fallback → name similarity → blob. */
    function resolvePrimitive(layer, capabilities, macros, depth = 0) {
      const caps = resolveCapabilities(capabilities)
      const raw = layer && typeof layer.primitive === 'string' ? layer.primitive.trim() : ''
      const notes = []
      const known = primitive => caps.primitives.indexOf(primitive) >= 0
      if (known(raw)) {
        if (raw !== 'macro') return { primitive: raw, notes }
        const name = layer && typeof layer.name === 'string' ? layer.name : ''
        const macro = macros && Object.hasOwn(macros, name) ? macros[name] : null
        if (macro && depth < 2) {
          const inner = resolvePrimitive(macro, caps, macros, depth + 1)
          return { primitive: inner.primitive, notes: inner.notes.concat(inner.primitive !== 'macro' ? [] : [{ reason: 'macro-depth', name }]), macro: macro }
        }
        notes.push({ reason: macro ? 'macro-depth' : 'macro-missing', name })
        const fallback = layer && typeof layer.fallback === 'string' ? layer.fallback : ''
        const resolved = known(fallback) && fallback !== 'macro' ? fallback : guessFamily(name)
        return { primitive: resolved, notes }
      }
      notes.push({ reason: 'unknown-primitive', name: raw })
      const fallback = layer && typeof layer.fallback === 'string' ? layer.fallback : ''
      if (known(fallback) && fallback !== 'macro') {
        notes.push({ reason: 'fallback', from: raw, to: fallback })
        return { primitive: fallback, notes }
      }
      const guessed = guessFamily(raw || (layer && layer.name))
      notes.push({ reason: 'similarity', from: raw, to: guessed })
      return { primitive: guessed, notes }
    }

    function normalizeMotionValue(primitive, value) {
      if (!value || typeof value !== 'object') return {}
      const out = {}
      if (primitive === 'flicker') {
        out.rate = clampRange(value.rate, 0.5, V3_LIMITS.flickerHz, 1.6)
        out.depth = clampRange(value.depth, 0, 0.4, 0.1)
        return out
      }
      if (primitive === 'hold') {
        out.holdSeconds = clampRange(value.holdSeconds, 0.5, 20, 2)
        return out
      }
      if (primitive === 'afterglow') {
        out.hold = clampRange(value.hold, 0, 10, 0)
        out.decay = clampRange(value.decay, 0.5, 20, 6)
        return out
      }
      if (primitive === 'uneven') {
        out.rate = clampRange(value.rate, 0.1, 4, 0.8)
        out.clusters = clampRange(value.clusters, 2, 5, 3)
        return out
      }
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === 'number' && Number.isFinite(child)) out[key] = Math.min(4, Math.max(-4, child))
        else if (child && typeof child === 'object') {
          const nested = {}
          for (const [nestedKey, nestedValue] of Object.entries(child)) {
            if (typeof nestedValue === 'number' && Number.isFinite(nestedValue)) nested[nestedKey] = Math.min(4, Math.max(-4, nestedValue))
          }
          out[key] = nested
        }
      }
      return out
    }

    /** Normalize a motion block: known keys kept and clamped, unknown keys dropped. */
    function normalizeMotionV3(motion, capabilities) {
      const caps = resolveCapabilities(capabilities)
      const notes = []
      const out = {}
      if (!motion || typeof motion !== 'object') return { motion: out, notes }
      for (const [key, value] of Object.entries(motion)) {
        if (V3_KNOWN_MOTION_FIELDS.indexOf(key) >= 0) {
          if (key === 'speed') out.speed = clampRange(value, 0.2, 2, 1)
          else if (key === 'amplitude') out.amplitude = clampRange(value, 0.1, 1, 0.5)
          else if (key === 'rhythm' && typeof value === 'string') out.rhythm = value.slice(0, 24)
          continue
        }
        if (V3_KNOWN_MOTIONS.indexOf(key) < 0 || caps.motions.indexOf(key) < 0) {
          notes.push({ reason: 'unknown-motion', name: key })
          continue
        }
        out[key] = normalizeMotionValue(key, value)
      }
      return { motion: out, notes }
    }

    /** Normalize keyframes: clamp time, sort, drop unusable frames, require >= 2. */
    function normalizeKeyframesV3(keyframes) {
      const notes = []
      if (!Array.isArray(keyframes)) return { keyframes: null, notes }
      const frames = []
      for (const frame of keyframes.slice(0, 12)) {
        if (!frame || typeof frame !== 'object') continue
        const at = clamp01(frame.at)
        if (at === null) continue
        const values = {}
        if (frame.values && typeof frame.values === 'object') {
          for (const [key, value] of Object.entries(frame.values)) {
            if (typeof value === 'number' && Number.isFinite(value)) values[key] = Math.min(10, Math.max(-10, value))
          }
        }
        const easing = typeof frame.easing === 'string' ? frame.easing.slice(0, 32) : null
        frames.push(easing ? { at, values, easing } : { at, values })
      }
      frames.sort((a, b) => a.at - b.at)
      if (frames.length < 2) notes.push({ reason: 'keyframes-insufficient' })
      return { keyframes: frames.length >= 2 ? frames : null, notes }
    }

    /** Normalize one layer (resolved primitive, clamped parameters, relations). */
    function normalizeLayerV3(layer, index, capabilities, macros, layerTotal) {
      const caps = resolveCapabilities(capabilities)
      const notes = []
      const input = layer && typeof layer === 'object' ? layer : {}
      const resolved = resolvePrimitive(input, caps, macros)
      const source = resolved.macro ? { ...resolved.macro, ...input } : input
      notes.push.apply(notes, resolved.notes.map(note => Object.assign({ layer: index }, note)))
      const out = {
        primitive: resolved.primitive,
        paletteSlot: typeof source.paletteSlot === 'string' ? source.paletteSlot : null,
        count: Math.round(clampRange(source.count, 1, V3_LIMITS.layerCount, 1)),
        size: clampRange(source.size, 0, 1, 0.5),
        height: clampRange(source.height, 0, 1, 0.5),
        thickness: clampRange(source.thickness, 0, 1, 0.08),
        softness: clampRange(source.softness, 0, 1, 0.5),
        opacity: clampRange(source.opacity, 0, 1, 0.7),
        angle: clampRange(source.angle, -180, 180, resolved.primitive === 'lines' ? 100 : 0),
        rotation: clampRange(source.rotation, -180, 180, 0),
        offset: [0, 0],
        relations: [],
        blend: typeof source.blend === 'string' ? source.blend : 'normal',
        grain: clampRange(source.grain, 0, 1, 0),
        gloss: clampRange(source.gloss, 0, 1, 0),
        direction: null,
        fromMacro: Boolean(resolved.macro),
      }
      // DSH models also express the compact directional form { lean: -18 }.
      // Prefer a separate explicit angle, ignore ambiguous combinations.
      const request = source.direction
      const nested = request && typeof request === 'object' && !Array.isArray(request) ? request : null
      const candidates = nested ? V3_KNOWN_DIRECTIONS.filter(key => Number.isFinite(nested[key])) : []
      const direction = typeof request === 'string' ? request
        : typeof nested?.type === 'string' ? nested.type : candidates.length === 1 ? candidates[0] : null
      if (V3_KNOWN_DIRECTIONS.includes(direction)) {
        out.direction = direction
        if (!Number.isFinite(source.angle)) out.angle = clampRange(nested?.angle ?? nested?.[direction], -180, 180, 0)
      } else if (request) {
        notes.push({ layer: index, reason: 'unknown-direction', name: direction?.slice(0, 40) || 'invalid' })
      }
      if (Array.isArray(source.offset) && source.offset.length === 2) {
        out.offset = [clampRange(source.offset[0], -1, 1, 0), clampRange(source.offset[1], -1, 1, 0)]
      }
      if (source.transform && typeof source.transform === 'object') {
        const transform = {}
        if (Number.isFinite(source.transform.scale)) transform.scale = clampRange(source.transform.scale, 0.05, 4, 1)
        if (Number.isFinite(source.transform.rotate)) transform.rotate = clampRange(source.transform.rotate, -180, 180, 0)
        if (Number.isFinite(source.transform.skew)) transform.skew = clampRange(source.transform.skew, -45, 45, 0)
        if (Array.isArray(source.transform.translate) && source.transform.translate.length === 2) {
          transform.translate = [
            clampRange(source.transform.translate[0], -1, 1, 0),
            clampRange(source.transform.translate[1], -1, 1, 0),
          ]
        }
        out.transform = transform
      }
      if (source.mask && typeof source.mask === 'object') {
        out.mask = {
          type: typeof source.mask.type === 'string' ? source.mask.type.slice(0, 24) : 'radial',
          softness: clampRange(source.mask.softness, 0, 1, 0.5),
          angle: clampRange(source.mask.angle, -180, 180, 0),
        }
      }
      const motion = normalizeMotionV3(source.motion, caps)
      out.motion = motion.motion
      notes.push.apply(notes, motion.notes.map(note => Object.assign({ layer: index }, note)))
      const keyframes = normalizeKeyframesV3(source.keyframes)
      out.keyframes = keyframes.keyframes
      notes.push.apply(notes, keyframes.notes.map(note => Object.assign({ layer: index }, note)))
      if (Array.isArray(source.relations)) {
        for (const relation of source.relations.slice(0, 3)) {
          if (!relation || typeof relation !== 'object') continue
          if (V3_KNOWN_RELATIONS.indexOf(relation.type) < 0 || caps.relations.indexOf(relation.type) < 0) {
            notes.push({ layer: index, reason: 'unknown-relation', name: relation.type })
            continue
          }
          const target = Number.isFinite(relation.target) ? Math.round(relation.target) : -1
          if (target < 0 || target >= layerTotal) {
            notes.push({ layer: index, reason: 'relation-target', target })
            continue
          }
          out.relations.push({
            type: relation.type,
            target,
            delay: clampRange(relation.delay, 0, 2, 0),
            strength: clampRange(relation.strength, 0, 1, 0.5),
          })
        }
      }
      return { layer: out, notes }
    }

    /** Detect the highest tier the expression meaningfully uses. */
    function expressionTier(expression) {
      const source = expression && typeof expression === 'object' ? expression : {}
      if (Array.isArray(source.macros) || (source.macros && typeof source.macros === 'object')) {
        if (Array.isArray(source.layers) && source.layers.some(layer => layer && layer.primitive === 'macro')) return 'L3'
      }
      if (Array.isArray(source.keyframes) && source.keyframes.length >= 2) return 'L3'
      if (Array.isArray(source.layers) && source.layers.length > 0) return 'L2'
      if (typeof source.form === 'string' || (source.motion && typeof source.motion === 'object')) return 'L1'
      return 'L0'
    }

    /** Minimum guaranteed expression: a visible L0 glow. */
    function degradeToL0(expression) {
      const source = expression && typeof expression === 'object' ? expression : {}
      const palette = source.palette && typeof source.palette === 'object' ? source.palette : {}
      const hex = value => (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim().toLowerCase() : null)
      return {
        tier: 'L0',
        name: typeof source.name === 'string' ? source.name.slice(0, 40) : '',
        intensity: clampRange(source.intensity, 0.2, 1, 0.6),
        palette: { base: hex(palette.base) || '#05070c', core: hex(palette.core) || '#cfe0ff' },
        form: 'cloud',
        motion: {},
        layers: [],
        macros: {},
        seed: 0,
        variation: 0,
        afterglow: null,
        keyframes: null,
      }
    }

    /**
     * Plan one v3 expression against renderer capabilities. Never throws: malformed
     * input degrades to L0, over-budget input is clamped, unknown vocabulary is
     * resolved and recorded. Returns normalized data plus degradation notes.
     */
    function planExpressionV3(expression, capabilities) {
      const caps = resolveCapabilities(capabilities)
      const degradations = []
      try {
        if (!expression || typeof expression !== 'object' || Array.isArray(expression)) {
          return Object.assign(degradeToL0(null), { tierRequested: 'L0', degradations: [{ reason: 'not-an-object' }] })
        }
        const tierRequested = expressionTier(expression)
        const planned = {
          tier: tierRequested,
          name: typeof expression.name === 'string' ? expression.name.slice(0, 40) : '',
          intensity: clampRange(expression.intensity, 0.2, 1, 0.6),
          palette: (() => {
            const source = expression.palette && typeof expression.palette === 'object' ? expression.palette : {}
            const hex = value => (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim().toLowerCase() : null)
            const spectrum = Array.isArray(source.spectrum) ? source.spectrum.map(hex).filter(Boolean).slice(0, 4) : []
            return {
              base: hex(source.base) || '#05070c',
              core: hex(source.core) || '#cfe0ff',
              tone: hex(source.tone) || null,
              spectrum,
            }
          })(),
          form: typeof expression.form === 'string' ? expression.form.slice(0, 40) : 'cloud',
          transition: {
            style: expression.transition && typeof expression.transition === 'object'
              && ['soft', 'ripple', 'burst', 'dissolve', 'snap'].indexOf(expression.transition.style) >= 0
              ? expression.transition.style
              : 'soft',
            speed: expression.transition && typeof expression.transition === 'object'
              && ['slow', 'medium', 'fast'].indexOf(expression.transition.speed) >= 0
              ? expression.transition.speed
              : 'medium',
          },
          seed: Number.isFinite(expression.seed) ? Math.max(0, Math.round(expression.seed)) : 0,
          variation: clampRange(expression.variation, 0, 1, 0),
          afterglow: expression.afterglow && typeof expression.afterglow === 'object'
            ? {
              hold: clampRange(expression.afterglow.hold, 0, 10, 0),
              decay: clampRange(expression.afterglow.decay, 0.5, 20, 6),
            }
            : null,
          keyframes: null,
          layers: [],
          macros: {},
        }
        if (!caps.features.includes('variation') && planned.variation > 0) {
          degradations.push({ reason: 'variation-unsupported' })
          planned.variation = 0
        }
        if (planned.afterglow && !caps.features.includes('afterglow')) {
          degradations.push({ reason: 'afterglow-unsupported' })
          planned.afterglow = null
        }
        if (caps.features.includes('macros') && expression.macros && typeof expression.macros === 'object' && !Array.isArray(expression.macros)) {
          for (const [name, macro] of Object.entries(expression.macros).slice(0, 12)) {
            if (!macro || typeof macro !== 'object') continue
            if (typeof name !== 'string' || name.length === 0 || name.length > 40) continue
            const normalized = normalizeLayerV3(macro, 0, caps, {}, 1)
            Object.defineProperty(planned.macros, name, { value: normalized.layer, enumerable: true })
          }
        }
        if (Array.isArray(expression.keyframes) && caps.features.includes('keyframes')) {
          const keyframes = normalizeKeyframesV3(expression.keyframes)
          planned.keyframes = keyframes.keyframes
          degradations.push.apply(degradations, keyframes.notes)
        } else if (Array.isArray(expression.keyframes)) {
          degradations.push({ reason: 'keyframes-unsupported' })
        }
        if (Array.isArray(expression.layers) && expression.layers.length > 0) {
          const sorted = expression.layers.slice(0, 12).map((layer, index) => ({ layer, index }))
          sorted.sort((a, b) => {
            const pa = a.layer && Number.isFinite(a.layer.priority) ? a.layer.priority : 5
            const pb = b.layer && Number.isFinite(b.layer.priority) ? b.layer.priority : 5
            return pa === pb ? a.index - b.index : pa - pb
          })
          let kept = sorted
          if (kept.length > caps.limits.layers) {
            degradations.push({ reason: 'layer-limit', from: kept.length, to: caps.limits.layers })
            kept = kept.slice(0, caps.limits.layers)
          }
          let macroUsed = false
          for (const entry of kept) {
            const normalized = normalizeLayerV3(entry.layer, planned.layers.length, caps, planned.macros, kept.length)
            if (normalized.layer.fromMacro) macroUsed = true
            planned.layers.push(normalized.layer)
            degradations.push.apply(degradations, normalized.notes)
          }
          let particles = 0
          for (const layer of planned.layers) {
            if (layer.primitive === 'particles') particles += layer.count
          }
          if (particles > caps.limits.particles) {
            degradations.push({ reason: 'particle-limit', from: particles, to: caps.limits.particles })
            const scale = caps.limits.particles / particles
            for (const layer of planned.layers) {
              if (layer.primitive === 'particles') layer.count = Math.max(1, Math.floor(layer.count * scale))
            }
          }
          const animated = planned.layers.reduce((sum, layer) => sum + (layer.motion && Object.keys(layer.motion).length > 0 ? layer.count : 0), 0)
          if (animated > caps.limits.animatedElements) {
            degradations.push({ reason: 'animated-limit', from: animated, to: caps.limits.animatedElements })
          }
          if (planned.layers.length === 0) {
            return Object.assign(degradeToL0(expression), { tierRequested, degradations })
          }
          planned.tempo = layerTempoV3(planned.layers, expression.motion?.speed)
          planned.tier = planTierFromData(expression, planned, macroUsed)
        } else if (tierRequested === 'L3') {
          planned.tier = 'L3'
        }
        return Object.assign(planned, { tierRequested, degradations })
      } catch (error) {
        return Object.assign(degradeToL0(expression), {
          tierRequested: 'L0',
          degradations: [{ reason: 'planner-exception', message: String(error && error.message || error) }],
        })
      }
    }

    /** Scale a whole composition together, including its delayed relations.
     * Cap the fastest oscillator after applying the multiplier. The phase of
     * uneven has a variable derivative, so include its maximum extra speed. */
    function layerTempoV3(layers, speed) {
      let fastest = 0
      for (const layer of layers) {
        const m = layer.motion || {}
        if (m.flicker) fastest = Math.max(fastest, clampRange(m.flicker.rate, 0.5, V3_LIMITS.flickerHz, 1.6))
        if (m.breath) fastest = Math.max(fastest, clampRange(m.breath.rate, 0.05, 2, 0.3))
        if (m.wobble) fastest = Math.max(fastest, clampRange(m.wobble.frequency, 0.1, 2, 0.4))
        if (m.uneven) fastest = Math.max(fastest,
          clampRange(m.uneven.rate, 0.1, 4, 0.8) + 0.23 * clampRange(m.uneven.clusters, 2, 5, 3))
      }
      const tempo = clampRange(speed, 0.2, 2, 1)
      return fastest ? Math.min(tempo, V3_LIMITS.flickerHz / fastest) : tempo
    }

    // Wall time is in milliseconds. Integrate a linear speed change exactly
    // so the phase is independent of frame rate, even on a second retiming.
    function sceneRate(clock, now) {
      const p = clock.ramp ? Math.min(1, Math.max(0, now - clock.at) / clock.ramp) : 1
      return clock.from + (clock.to - clock.from) * p
    }

    function sceneSeconds(clock, now) {
      const dt = Math.max(0, now - clock.at)
      const ramp = Math.min(dt, clock.ramp)
      return clock.elapsed + (ramp * (clock.from + sceneRate(clock, now)) * 0.5 + (dt - ramp) * clock.to) / 1000
    }

    function sceneClock(tempo, now, prior = null, ramp = 900) {
      const to = clampRange(tempo, 0.2, 2, 1)
      if (prior && prior.to === to && ramp > 0) return prior
      return {
        at: now, elapsed: prior ? sceneSeconds(prior, now) : 0,
        from: prior ? sceneRate(prior, now) : to, to, ramp: prior ? Math.max(0, ramp) : 0,
      }
    }

    function planTierFromData(expression, planned, macroUsed) {
      if (macroUsed || (planned.keyframes && planned.keyframes.length >= 2)) return 'L3'
      return 'L2'
    }

    // ---------------------------------------------------------------- v3 animation
    // Pure sampling functions: given a normalized v3 plan and a time offset they
    // return bounded transform/opacity values. The client mirrors these functions;
    // everything here is deterministic and unit-tested.

    function hashUnit(seed, index) {
      let x = (Math.imul(Math.round(seed || 0) | 0, 374761393) + Math.imul(Math.round(index || 0) | 0, 668265263)) | 0
      x = Math.imul(x ^ (x >>> 13), 1274126177)
      x = (x ^ (x >>> 16)) >>> 0
      return x / 4294967295
    }

    /** Deterministic per-layer sampling offset in -1..1 (0 when variation is 0). */
    function variationOffset(seed, variation, index) {
      const amount = clampRange(variation, 0, 1, 0)
      return (hashUnit(seed, index) * 2 - 1) * amount
    }

    /** Easing lookup used by keyframes (unknown names fall back to linear). */
    function easingAt(name, progress) {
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

    /** Sample keyframes at 0..1 progress; returns numeric values (empty when unusable). */
    function sampleKeyframesV3(keyframes, progress) {
      if (!Array.isArray(keyframes) || keyframes.length < 2) return {}
      const frames = keyframes.filter(frame => frame && Number.isFinite(frame.at)).slice(0, 12)
      if (frames.length < 2) return {}
      const t = clampRange(progress, 0, 1, 0)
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
      const local = span <= 0 ? 0 : easingAt(to.easing, (t - from.at) / span)
      const out = {}
      const keys = new Set(Object.keys(from.values || {}).concat(Object.keys(to.values || {})))
      for (const key of keys) {
        const a = from.values && Number.isFinite(from.values[key]) ? from.values[key] : null
        const b = to.values && Number.isFinite(to.values[key]) ? to.values[key] : null
        if (a === null && b === null) continue
        if (a === null) out[key] = b
        else if (b === null) out[key] = a
        else out[key] = a + (b - a) * local
      }
      return out
    }

    /**
     * Visual bias of the expressive direction primitives (lean / reach / contract).
     * Pure, bounded, deterministic: `dx`/`dy` are percentages, `rotate` degrees and
     * `scale` a multiplier. Unknown or missing directions are the identity.
     */
    function directionTransformV3(layer) {
      const source = layer && typeof layer === 'object' ? layer : {}
      const angle = clampRange(source.angle, -180, 180, 0)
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
      out.dx = Math.max(-10, Math.min(10, out.dx))
      out.dy = Math.max(-10, Math.min(10, out.dy))
      out.scale = Math.max(0.5, Math.min(2, out.scale))
      out.rotate = Math.max(-30, Math.min(30, out.rotate))
      return out
    }

    /**
     * Sample one motion block at tSeconds. Returns bounded transform/opacity deltas:
     * { dx, dy } in percent, `scale`/`rotate` multipliers/degrees and `opacity` 0..1.
     */
    function sampleMotionV3(motion, tSeconds, options = {}) {
      const source = motion && typeof motion === 'object' ? motion : {}
      const t = Math.max(0, Number.isFinite(tSeconds) ? tSeconds : 0)
      const reduced = options.reducedMotion === true
      const base = { dx: 0, dy: 0, scale: 1, rotate: 0, opacity: 1 }
      if (reduced) return base
      const hold = source.hold && typeof source.hold === 'object' ? clampRange(source.hold.holdSeconds, 0.5, 20, 2) : 0
      if (hold > 0 && t < hold) return base
      const tau = 2 * Math.PI
      let scale = 1
      let rotate = 0
      let dx = 0
      let dy = 0
      let opacity = 1
      if (source.breath && typeof source.breath === 'object') {
        const rate = clampRange(source.breath.rate, 0.05, 2, 0.3)
        const depth = clampRange(source.breath.depth, 0, 0.3, 0.06)
        scale *= 1 + depth * Math.sin(tau * rate * t)
        opacity *= 1 - depth * 0.35 * (0.5 + 0.5 * Math.sin(tau * rate * t + Math.PI))
      }
      if (source.drift && typeof source.drift === 'object') {
        const x = clampRange(source.drift.x, -0.3, 0.3, 0.05)
        const y = clampRange(source.drift.y, -0.3, 0.3, 0)
        const speed = clampRange(source.drift.speed, 0, 2, 0.4)
        dx += x * 100 * Math.sin(tau * (0.05 + 0.05 * speed) * t)
        dy += y * 100 * Math.sin(tau * (0.04 + 0.04 * speed) * t + 0.7)
      }
      if (source.rotate && typeof source.rotate === 'object') {
        rotate += clampRange(source.rotate.speed, -1, 1, 0.1) * 60 * t
      }
      if (source.wobble && typeof source.wobble === 'object') {
        const amplitude = clampRange(source.wobble.amplitude, 0, 0.3, 0.08)
        const frequency = clampRange(source.wobble.frequency, 0.1, 2, 0.4)
        scale *= 1 + amplitude * Math.sin(tau * frequency * t)
        dx += amplitude * 12 * Math.cos(tau * frequency * t)
      }
      if (source.flicker && typeof source.flicker === 'object') {
        const rate = clampRange(source.flicker.rate, 0.5, V3_LIMITS.flickerHz, 1.6)
        const depth = clampRange(source.flicker.depth, 0, 0.4, 0.1)
        opacity *= 1 - depth * (0.5 + 0.5 * Math.sin(tau * rate * t))
      }
      if (source.uneven && typeof source.uneven === 'object') {
        const rate = clampRange(source.uneven.rate, 0.1, 4, 0.8)
        const clusters = clampRange(source.uneven.clusters, 2, 5, 3)
        const envelope = Math.sin(tau * rate * t + Math.sin(tau * 0.23 * t) * clusters)
        opacity *= 1 - 0.12 * (0.5 + 0.5 * envelope)
        scale *= 1 + 0.03 * envelope
      }
      return {
        dx: Math.max(-80, Math.min(80, dx)),
        dy: Math.max(-80, Math.min(80, dy)),
        scale: Math.max(0.2, Math.min(3, scale)),
        rotate: rotate % 720,
        opacity: Math.max(0, Math.min(1, opacity)),
      }
    }

    /**
     * Apply layer relations (follow/converge/split/echo) on top of their own motion.
     * Deterministic; missing targets are ignored (degradation already recorded).
     */
    function applyRelationsV3(layers, tSeconds, options = {}) {
      const list = Array.isArray(layers) ? layers : []
      const own = list.map((layer, index) => sampleMotionV3(layer && layer.motion, tSeconds, options))
      const result = own.map(item => Object.assign({}, item))
      list.forEach((layer, index) => {
        if (!layer || !Array.isArray(layer.relations)) return
        layer.relations.forEach(relation => {
          if (!relation || !Number.isFinite(relation.target) || relation.target < 0 || relation.target >= list.length) return
          if (relation.target === index) return
          const target = own[relation.target]
          const strength = clampRange(relation.strength, 0, 1, 0.5)
          const delay = clampRange(relation.delay, 0, 2, 0)
          const delayed = delay > 0 ? sampleMotionV3(list[relation.target].motion, Math.max(0, tSeconds - delay), options) : target
          const output = result[index]
          if (relation.type === 'follow') {
            output.dx += delayed.dx * strength
            output.dy += delayed.dy * strength
          } else if (relation.type === 'converge') {
            output.dx -= delayed.dx * strength * 0.5
            output.dy -= delayed.dy * strength * 0.5
            output.scale *= 1 - strength * 0.05
          } else if (relation.type === 'split') {
            output.dx -= delayed.dx * strength
            output.dy -= delayed.dy * strength
          } else if (relation.type === 'echo') {
            output.dx += delayed.dx * strength * 0.6
            output.dy += delayed.dy * strength * 0.6
            output.opacity *= 0.65 + 0.35 * strength
          } else {
            return
          }
          output.dx = Math.max(-80, Math.min(80, output.dx))
          output.dy = Math.max(-80, Math.min(80, output.dy))
          output.scale = Math.max(0.2, Math.min(3, output.scale))
          output.opacity = Math.max(0, Math.min(1, output.opacity))
        })
      })
      return result
    }

    /** Resolve the model's colour slot before choosing the paint for a primitive. */
    function layerBackgroundV3(layer, palette, seed = 0, index = 0) {
      const slot = layer.paletteSlot
      const spectrum = palette.spectrum || []
      const tone = palette.tone || palette.core
      const core = slot === 'tone' || (!slot && layer.primitive === 'haze') ? tone
        : /^spectrum[0-3]$/.test(slot) ? spectrum[Number(slot.at(-1))] || tone : palette.core
      const angle = Math.round(layer.angle)
      const size = layer.size
      const thickness = layer.thickness
      if (layer.primitive === 'ring') {
        const radius = Math.round(11 + size * 68)
        const half = Math.min(19, 1 + thickness * 61)
        return 'radial-gradient(circle closest-side, transparent ' + Math.max(0, radius - half).toFixed(2)
          + '%, ' + core + ' ' + radius + '%, transparent ' + (radius + half).toFixed(2) + '%)'
      }
      if (layer.primitive === 'band') {
        const half = Math.min(48, 2 + 18 * size + 35 * thickness)
        return 'linear-gradient(' + angle + 'deg, transparent ' + (50 - half).toFixed(2)
          + '%, ' + core + ' 50%, transparent ' + (50 + half).toFixed(2) + '%)'
      }
      if (layer.primitive === 'spiral') {
        return 'conic-gradient(from ' + angle + 'deg, transparent 0%, ' + (spectrum[1] || tone)
          + ' 18%, transparent 36%, ' + core + ' 62%, transparent 100%)'
      }
      if (layer.primitive === 'lines') {
        const spacing = Math.round(10 + size * 18 + 12 / layer.count)
        const half = Math.min(spacing * 0.42, 0.8 + thickness * 9)
        const mid = spacing / 2
        return 'repeating-linear-gradient(' + angle + 'deg, transparent 0 ' + (mid - half).toFixed(2)
          + 'px, ' + core + ' ' + mid + 'px, transparent ' + (mid + half).toFixed(2) + 'px ' + spacing + 'px)'
      }
      if (layer.primitive === 'haze') {
        return 'radial-gradient(ellipse ' + Math.round(18 + 32 * size) + '% ' + Math.round(22 + 28 * layer.height)
          + '% at 50% 50%, ' + core + ' 0%, transparent 100%)'
      }
      if (layer.primitive === 'particles') {
        // A single composited layer, generated once. No random work during animation.
        const points = []
        const random = i => hashUnit(seed, index * 200 + i + 7)
        const count = 7 + 5 * layer.count
        for (let i = 0; i < count; i++) {
          const a = random(4 * i) * 2 * Math.PI
          const radius = Math.sqrt(random(4 * i + 1)) * (24 + size * 22)
          const x = (50 + radius * Math.cos(a)).toFixed(2)
          const y = (50 + radius * Math.sin(a)).toFixed(2)
          const r = 0.65 + (1 + size * 1.5) * random(4 * i + 2) ** 2
          const color = !slot && random(4 * i + 3) < 0.25 ? tone : core
          const at = 'radial-gradient(circle at ' + x + '% ' + y + '%, '
          points.push(at + color + ' 0 ' + r.toFixed(2) + 'px, transparent ' + (r + 1.3).toFixed(2) + 'px)')
          if (i % 4 === 0) {
            points.push(at + 'color-mix(in srgb, ' + color + ' 32%, transparent) 0, transparent ' + (r * (4 + 4 * layer.gloss)).toFixed(2) + 'px)')
          }
        }
        return points.join(', ')
      }
      const extent = Math.round(22 + size * 76)
      return 'radial-gradient(circle closest-side, ' + core + ' 0%, ' + tone + ' '
        + Math.round(extent * 0.45) + '%, transparent ' + extent + '%)'
    }

    /** Static layer properties shared by DSH and the portable renderer. */
    function layerStyleV3(layer, palette, seed, index) {
      const bias = directionTransformV3(layer)
      const t = layer.transform || {}
      const translate = t.translate || [0, 0]
      const x = (layer.offset[0] + translate[0]) * 100
      const y = (layer.offset[1] + translate[1]) * 100
      const transform = 'translate(' + x.toFixed(2) + '%, ' + y.toFixed(2) + '%)'
        + ' scale(' + (t.scale ?? 1) + ') rotate(' + (t.rotate ?? layer.rotation) + 'deg)'
        + (t.skew ? ' skew(' + t.skew + 'deg)' : '')
        + (layer.direction ? ' translate3d(' + bias.dx.toFixed(2) + '%, ' + bias.dy.toFixed(2) + '%, 0)'
          + ' scale(' + bias.scale.toFixed(3) + ') rotate(' + bias.rotate.toFixed(2) + 'deg)' : '')
      const particles = layer.primitive === 'particles'
      const blur = particles ? layer.softness * 1.35
        : layer.primitive === 'lines' ? 0.2 + layer.softness * 3.2
          : 0.5 + layer.softness * 10
      const paint = layerBackgroundV3(layer, palette, seed, index)
      const gloss = layer.gloss > 0.05 && !particles
        ? 'radial-gradient(ellipse 28% 24% at 34% 31%, rgba(255,255,255,' + (0.1 + layer.gloss * 0.32).toFixed(2) + ') 0%, transparent 100%), '
        : ''
      const style = {
        position: 'absolute', inset: 0, transform, transformOrigin: '50% 50%',
        background: gloss + paint, filter: 'blur(' + blur.toFixed(2) + 'px)',
        mixBlendMode: layer.blend || 'normal', pointerEvents: 'none',
      }
      if (layer.mask) {
        const stop = Math.round(60 * (1 - layer.mask.softness))
        const start = layer.mask.type === 'linear' ? 'linear-gradient(' + Math.round(layer.mask.angle) + 'deg'
          : 'radial-gradient(circle closest-side'
        style.maskImage = start + ', black 0%, black ' + stop + '%, transparent 100%)'
      } else if (['band', 'lines', 'spiral'].includes(layer.primitive)) {
        // When a full-bleed gradient drifts, its unpainted edge would otherwise
        // cross the frame as a moving rectangle. Keep the middle undimmed.
        const stop = Math.round(78 - layer.softness * 40)
        style.maskImage = 'radial-gradient(ellipse closest-side, black ' + stop + '%, transparent 100%)'
      }
      if (style.maskImage) style.WebkitMaskImage = style.maskImage
      return style
    }

    // END shared layers

    function v3LayerNode(layer, index, plan, refs, bases, groupKey) {
      const style = layerStyleV3(layer, plan.palette, plan.seed, index)
      style.opacity = layerOpacity(layer.opacity, plan.intensity)
      if (bases) bases.current[index] = style.transform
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

    function useReducedMotion() {
      const media = React.useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)'), [])
      const [reduced, setReduced] = React.useState(() => Boolean(media?.matches))
      React.useEffect(() => {
        if (!media?.addEventListener) return undefined
        const changed = () => setReduced(media.matches)
        media.addEventListener('change', changed)
        return () => media.removeEventListener('change', changed)
      }, [media])
      return reduced
    }

    /** Keep the actual outgoing DOM mounted while the next scene appears.
     * A simple glow already glides between targets. Compositions also keep
     * their animation clock when the assistant explicitly reuses the layers. */
    function useMoodStage(model, revision, config, replaying) {
      const reduced = useReducedMotion()
      const mood = model?.kind === 'mood' ? model : null
      const scene = (id, clock) => ({ model: mood, revision, id, clock })
      const now = () => typeof performance === 'undefined' ? 0 : performance.now()
      const [view, setView] = React.useState(() => ({
        current: scene(revision, sceneClock(mood?.v3?.tempo, now())), previous: null, replaying,
      }))
      let frame = view
      if (view.current.revision !== revision || view.replaying !== replaying) {
        const prior = view.current
        const instant = reduced || replaying || view.replaying || mood?.transition.style === 'snap'
        const cross = mood && prior.model && (mood.v3 || prior.model.v3)
        const keepClock = !replaying && !view.replaying && mood?.keptLayers && !mood.recalled && prior.model?.v3
          && prior.model.compositionTurn === mood.compositionTurn
        const ramp = instant || !mood ? 0 : Math.min(1600, tauFor(mood.transition.speed, mood.transition.style))
        const clock = sceneClock(mood?.v3?.tempo, now(), keepClock ? prior.clock : null, ramp)
        // Continuing a composition means both palettes share the same phase,
        // even when the AI changes tempo during the crossfade.
        const previous = cross && !instant ? (keepClock ? { ...prior, clock } : prior) : null
        frame = {
          current: scene(cross ? revision : prior.id, clock),
          previous, replaying,
        }
        // A guarded same-component state adjustment avoids a frame in which a
        // newly received composition would replace the outgoing one outright.
        setView(frame)
      }
      const { current, previous } = frame
      const trail = previous?.model?.v3?.afterglow
      const duration = previous ? Math.max(220, Math.min(1600, tauFor(mood.transition.speed, mood.transition.style))) : 0
      const hold = (trail?.hold || 0) * 1000
      const fade = trail ? Math.min(2400, duration * (1 + trail.decay / 10)) : duration
      React.useEffect(() => {
        if (!previous) return undefined
        const timer = setTimeout(() => {
          setView(state => state.previous === previous ? { ...state, previous: null } : state)
        }, reduced ? 0 : hold + fade + 100)
        return () => clearTimeout(timer)
      }, [previous, hold, fade, reduced])
      if (!mood) return null
      const renderScene = (item, leaving) => {
        const expression = item.model
        return h('div', {
          key: item.id,
          'data-ai-dream-scene': leaving ? 'previous' : 'current',
          'aria-hidden': true,
          style: {
            position: 'absolute', inset: 0, overflow: 'hidden', isolation: 'isolate', pointerEvents: 'none',
            opacity: leaving ? 0 : 1,
            transition: leaving ? 'opacity ' + fade + 'ms cubic-bezier(0.22,0.61,0.36,1) ' + hold + 'ms' : 'none',
          },
        }, h('div', {
          style: {
            position: 'absolute', inset: 0,
            // Leave a translucent trace during hold instead of hiding the new work.
            opacity: leaving && hold ? 0.28 : 1,
            transition: leaving && hold ? 'opacity ' + Math.min(hold, duration) + 'ms ease' : 'none',
          },
        }, expression.v3
          ? h(V3Scene, { plan: expression.v3, clock: item.clock, leaving, fading: !!previous && !reduced })
          : h(MoodView, { model: expression, revision: item.revision, config })))
      }
      return [renderScene(current, false), previous && !reduced ? renderScene(previous, true) : null]
    }

    /** One animated plan. It keeps animating when its DOM becomes an afterglow. */
    function V3Scene({ plan, clock, leaving, fading }) {
      const reduced = useReducedMotion()
      const refs = React.useRef([])
      const bases = React.useRef([])
      const layers = plan.layers
      const animated = layers.some(layer => Object.keys(layer.motion).length || layer.keyframes || layer.relations.length)
        || Boolean(plan.keyframes)
      React.useEffect(() => {
        const paint = t => {
          const samples = applyRelationsV3(layers, t, { reducedMotion: reduced })
          const progress = (t % 6) / 6
          const sceneKeys = sampleKeyframesV3(plan.keyframes, progress)
          layers.forEach((layer, i) => {
            const node = refs.current[i]
            if (!node) return
            const sample = samples[i]
            const offset = variationOffset(plan.seed, plan.variation, i)
            const keys = sampleKeyframesV3(layer.keyframes, progress)
            const scale = sample.scale * (keys.scale ?? 1) * (sceneKeys.scale ?? 1)
            const dx = sample.dx + offset * 6
            const dy = sample.dy + offset * 4
            node.style.transform = (bases.current[i] || '')
              + ' translate3d(' + dx.toFixed(2) + '%, ' + dy.toFixed(2) + '%, 0)'
              + ' scale(' + scale.toFixed(3) + ') rotate(' + sample.rotate.toFixed(2) + 'deg)'
            const opacity = layer.opacity * sample.opacity * (keys.opacity ?? 1) * (sceneKeys.opacity ?? 1)
            node.style.opacity = String(layerOpacity(opacity, plan.intensity))
          })
        }
        paint(reduced ? 0 : sceneSeconds(clock, performance.now()))
        if (reduced || !animated || typeof requestAnimationFrame !== 'function') return undefined
        let frame
        const loop = now => {
          if (!document.hidden) paint(sceneSeconds(clock, now))
          frame = requestAnimationFrame(loop)
        }
        frame = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(frame)
      }, [animated, plan, reduced, clock])
      return h('div', {
        'data-ai-dream-v3': '1',
        'data-ai-dream-v3-layers': String(layers.length),
        'data-ai-dream-v3-tempo': String(plan.tempo),
        'data-ai-dream-v3-animated': animated && !reduced ? '1' : '0',
        'data-ai-dream-v3-fading': fading ? '1' : '0',
        'data-ai-dream-v3-afterglow': plan.afterglow ? '1' : '0',
        style: { position: 'absolute', inset: 0, background: plan.palette.base, overflow: 'hidden' },
      },
      h('div', {
        'data-ai-dream-v3-group': leaving ? 'previous' : 'current',
        style: { position: 'absolute', inset: 0 },
      }, layers.map((layer, i) => v3LayerNode(layer, i, plan, refs, bases, 'layer'))),
      layers.some(layer => layer.grain > 0.05)
        ? h('div', {
          'aria-hidden': true,
          style: { position: 'absolute', inset: 0, opacity: 0.16, backgroundImage: GRAIN, pointerEvents: 'none' },
        })
        : null)
    }

    // ------------------------------------------------------------- extraction

    // A fence only counts when it opens at the start of a line (Markdown rule):
    // inline mentions like "emit a ```canvas block" must not match.
    const FENCE = /^ {0,3}```canvas[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*\r?$/gm

    const USER_FENCE = /^ {0,3}```(?:canvas|json)?[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*\r?$/gm

    function canvasFences(text, fence = FENCE) {
      const found = []
      if (typeof text !== 'string' || !text.includes('```')) return found
      const pattern = new RegExp(fence.source, 'gm')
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
      const match = /^ {0,3}```canvas[ \t]*\r?\n([\s\S]*)$/m.exec(text)
      if (!match) return null
      const body = match[1]
      if (/^ {0,3}```/m.test(body)) return null
      return body.slice(0, 20000)
    }

    function parsePartialMood(code) {
      if (typeof code !== 'string' || code.trim().length === 0) return null
      const kind = /"kind"\s*:\s*"([^"]+)"/.exec(code)
      if (kind && kind[1] !== 'mood') return null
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

    // A model can quote the user's example in its own reply. Compare what the
    // renderer would see, so reformatting JSON or reordering keys does not turn
    // a quotation into an instruction. No user payload enters the feed.
    function userExamples(data) {
      const text = Array.isArray(data.content)
        ? data.content.filter(block => block?.type === 'text').map(block => block.text).join('\n')
        : blocksText(data.blocks)
      if (!text.includes('"kind"')) return []
      const examples = canvasFences(text, USER_FENCE)
      return (examples.length ? examples : [text]).map(code => parseCanvas(code)).filter(Boolean).map(model => JSON.stringify(model))
    }

    // Both the chat pills and sidebar select from the same immutable DSH
    // snapshot. Walk it once, even when many historical pills are mounted.
    const canvasSnapshots = new WeakMap()
    function selectCanvas(snapshot) {
      if (!snapshot) return { feed: null, quoted: new Set() }
      const cached = canvasSnapshots.get(snapshot)
      if (cached) return cached
      const codes = []
      const quoted = new Set()
      const examples = new Set()
      let inputTurn = null

      function collect(kind, data, turn) {
        if (!data) return
        if (kind === 'user' || kind === 'steering') {
          if (kind === 'user' || turn !== inputTurn) examples.clear()
          inputTurn = turn
          for (const example of userExamples(data)) examples.add(example)
          return
        }
        if (kind !== 'assistant-step' && kind !== 'assistant') return
        if (data.interrupted || data.finalNode?.interrupted) return
        const text = blocksText(data.blocks)
        const compare = examples.size > 0 && (inputTurn == null || turn == null || turn === inputTurn)
        for (const code of canvasFences(text)) {
          if (compare && examples.has(JSON.stringify(parseCanvas(code)))) {
            quoted.add(code.trim())
            continue
          }
          codes.push((Number.isSafeInteger(turn) ? turn : '') + '\u0001' + code)
        }
        // Wait for the complete object on a turn with a pasted example. A
        // partial echo must never flash on the canvas before it is classified.
        if (!compare && data.status === 'running') {
          const fragment = extractPartialCanvas(text)
          if (fragment) codes.push(PARTIAL_MARK + fragment)
        }
      }

      let modern = false
      let streaming = false
      if (snapshot.nodes && Array.isArray(snapshot.order)) {
        for (const key of snapshot.order) {
          const node = snapshot.nodes.get(key)
          if (!node?.data || !['user', 'steering', 'assistant-step'].includes(node.kind)) continue
          if (node.kind === 'assistant-step') {
            modern = true
            if (node.data.status === 'running') streaming = true
          }
          collect(node.kind, node.data, node.data.turn ?? node.location?.turn?.turn)
        }
      }
      // DSH publishes a compatibility copy of the same assistant turns. Never
      // recover a suppressed quote by falling through to the older snapshot.
      if (!modern && Array.isArray(snapshot.legacy?.nodes)) {
        for (const node of snapshot.legacy.nodes) {
          if (node) collect(node.kind, node, node.turn)
        }
      }
      const partial = snapshot.legacy?.partial
      if (!streaming && partial && (!partial.kind || partial.kind === 'assistant')) {
        collect('assistant', { ...partial, status: 'running' }, partial.turn)
      }
      const result = { feed: codes.length ? codes.join(FEED_SEP) : null, quoted }
      canvasSnapshots.set(snapshot, result)
      return result
    }

    function canvasFeed(snapshot) {
      return selectCanvas(snapshot).feed
    }

    /** A transcript may contain several models. The wire stores route changes,
     * not one full signature per turn. Old single-signature projections still work. */
    function voiceForTurn(wire, turn) {
      if (!wire?.profiles) return ''
      if (turn == null || turn > wire.lastTurn) return wire.active
      const changes = wire.changes || []
      let first = 0
      let end = changes.length
      while (first < end) {
        const middle = (first + end) >> 1
        if (changes[middle].turn <= turn) first = middle + 1
        else end = middle
      }
      return first ? changes[first - 1].key : wire.active
    }

    /** One fold per loaded transcript, one independent palette and mood per author. */
    function foldTimeline(feed, wire, config) {
      const voices = new Map()
      function voiceAt(turn) {
        const key = voiceForTurn(wire, turn)
        if (!voices.has(key)) {
          const profile = !config.signatureEnabled ? null : wire?.profiles ? wire.profiles[key] : wire
          const terms = new Map()
          if (Array.isArray(profile?.emotions)) {
            for (const item of profile.emotions) {
              const emotion = normalizeEmotionEntry(item)
              if (emotion) terms.set(emotion.name, { ...emotion, initial: true })
            }
          }
          const words = [{ turn: 0, ...visibleVocabulary(terms) }]
          const changes = config.signatureEnabled ? wire?.vocabulary?.[key] : undefined
          const advance = wordTimeline(terms, changes, turn => words.push({ turn, ...visibleVocabulary(terms) }))
          voices.set(key, {
            terms, book: new Map(), previous: null, style: normalizeStyle(profile?.style),
            words, advance,
            styleFrom: profile?.styleFrom || 0,
          })
        }
        return voices.get(key)
      }
      let latest = null
      let parsedAny = false
      const turnModels = new Map()
      let latestTurn = null
      for (const entry of feed ? feed.split(FEED_SEP) : []) {
        if (entry.startsWith(PARTIAL_MARK)) {
          parsedAny = true
          const fragment = parsePartialMood(entry.slice(1))
          if (fragment) {
            const voice = voiceAt(null)
            voice.advance(Infinity, true)
            // Keep a composed scene alive while its successor is incomplete.
            // Previews are never the previous mood for a later expression.
            latest = latest?.v3 ? { ...latest, partial: true }
              : { ...evolveMood(normalize(fragment, voice.terms, config), fragment, voice.previous, voice.style), partial: true }
          }
          continue
        }
        const separator = entry.indexOf('\u0001')
        const turn = separator > 0 ? Number(entry.slice(0, separator)) : null
        const voice = voiceAt(turn)
        voice.advance(turn ?? Infinity)
        const style = turn != null && turn < voice.styleFrom ? null : voice.style
        const block = parseCanvas(entry.slice(separator + 1), voice.terms, config, voice.previous, style, voice.book)
        if (!block) continue
        parsedAny = true
        const definition = block.kind === 'define' || block.kind === 'signature'
        if (definition) {
          for (const emotion of block.emotions) {
            voice.terms.delete(emotion.name)
            voice.terms.set(emotion.name, emotion)
          }
        } else {
          if (block.kind === 'mood') {
            // Every fold reparses the JSON. A turn is stable across folds, an
            // object reference isn't. Recalled compositions start afresh.
            if (block.v3) {
              block.compositionTurn = block.keptLayers && !block.recalled ? voice.previous?.compositionTurn : turn
            }
            voice.previous = block
            rememberMood(voice.book, block, voice.terms)
          }
          latest = block
          if (Number.isSafeInteger(turn)) {
            latestTurn = turn
            turnModels.set(turn, block)
          }
        }
        if (definition || block.remembered) {
          voice.words.push({ turn: turn ?? 0, ...visibleVocabulary(voice.terms) })
        }
      }
      return { latest, parsedAny, turnModels, latestTurn, voiceAt }
    }

    // ------------------------------------------------------- timeline replay

    // DSH keeps other sessions mounted. Bind each sidebar to its own turn markers
    // rather than querying the first transcript on the page.
    const sessions = new Map()

    function sessionMarkers(id) {
      if (!sessions.has(id)) sessions.set(id, { nodes: new Map(), listeners: new Set() })
      return sessions.get(id)
    }

    function releaseMarkers(id, markers) {
      if (!markers.nodes.size && !markers.listeners.size) sessions.delete(id)
    }

    function TurnSentinel({ sessionId, turn: location }) {
      const ref = React.useRef(null)
      const turn = typeof location === 'number' ? location : location && location.turn
      React.useEffect(() => {
        const node = ref.current
        if (!node || !Number.isSafeInteger(turn)) return undefined
        const markers = sessionMarkers(sessionId)
        markers.nodes.set(turn, node)
        for (const notify of markers.listeners) notify(node, true)
        return () => {
          if (markers.nodes.get(turn) === node) markers.nodes.delete(turn)
          for (const notify of markers.listeners) notify(node, false)
          releaseMarkers(sessionId, markers)
        }
      }, [sessionId, turn])
      return h('div', {
        ref,
        'aria-hidden': true,
        'data-ai-dream-sentinel': String(turn),
        style: { height: 1, width: '100%', opacity: 0, pointerEvents: 'none' },
      })
    }

    function useReplay(sessionId, enabled, latestTurn) {
      const [turn, setTurn] = React.useState(null)
      const navigation = React.useRef(null)
      const panel = React.useRef(null)

      React.useEffect(() => {
        setTurn(null)
        if (!enabled || latestTurn === null || typeof document === 'undefined') return undefined
        const markers = sessionMarkers(sessionId)
        const visible = new Set()
        let root = null
        let observer = null
        let resize = null
        let timer = 0
        let pinned = false

        const update = () => {
          if (pinned || !root || !root.clientHeight) return
          const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 48
          // Turn numbers are in document order. IntersectionObserver only reports
          // boundary crossings, so comparing old pixel coordinates is unreliable.
          let first = null
          if (!atEnd) {
            for (const node of visible) {
              const number = Number(node.dataset.aiDreamSentinel)
              if (first === null || number < first) first = number
            }
          }
          setTurn(first !== null && first < latestTurn ? first : null)
        }

        const followScroll = () => {
          if (!pinned) return
          clearTimeout(timer)
          pinned = false
          update()
        }

        const detach = () => {
          if (observer) observer.disconnect()
          if (resize) resize.disconnect()
          visible.clear()
          if (!root) return
          root.removeEventListener('scroll', update)
          for (const name of ['wheel', 'touchstart', 'pointerdown']) root.removeEventListener(name, followScroll)
        }

        const observe = (node, added) => {
          if (!added) {
            if (observer) observer.unobserve(node)
            visible.delete(node)
            update()
            return
          }
          const scroll = node.closest('[data-conversation-scroll]')
          if (!scroll) return
          if (root !== scroll) {
            detach()
            root = scroll
            root.addEventListener('scroll', update, { passive: true })
            for (const name of ['wheel', 'touchstart', 'pointerdown']) {
              root.addEventListener(name, followScroll, { passive: true })
            }
            if (typeof ResizeObserver !== 'undefined') {
              resize = new ResizeObserver(update)
              resize.observe(root)
            }
            if (typeof IntersectionObserver !== 'undefined') {
              observer = new IntersectionObserver(entries => {
                for (const entry of entries) {
                  if (entry.isIntersecting) visible.add(entry.target)
                  else visible.delete(entry.target)
                }
                update()
              }, { root, threshold: 0 })
            }
          }
          if (observer) observer.observe(node)
        }
        markers.listeners.add(observe)
        for (const node of markers.nodes.values()) observe(node, true)

        // A dot selects an exact turn, even if several turns fit on screen.
        // User scrolling releases the selection. Lazy history can change the
        // layout during a jump, so re-anchor only when the scroll height changes.
        const navigate = target => {
          if (!root) return
          clearTimeout(timer)
          const live = target === latestTurn
          pinned = true
          setTurn(live ? null : target)
          const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
          let height = -1
          let attempts = 0
          const settle = () => {
            if (height !== root.scrollHeight) {
              height = root.scrollHeight
              const marker = markers.nodes.get(target)
              if (live) root.scrollTop = height
              else if (marker) marker.scrollIntoView({ block: 'center', behavior: reduced || attempts ? 'auto' : 'smooth' })
            }
            if (++attempts < 20) timer = setTimeout(settle, 120)
            else if (live) followScroll()
          }
          settle()
        }
        navigation.current = navigate
        const onKey = event => {
          if (event.isComposing || event.defaultPrevented || !panel.current || !panel.current.getClientRects().length) return
          if (event.target.closest?.('input, textarea, select, [contenteditable="true"], [data-ai-dream-signature-panel]')) return
          if (event.key === 'Escape' && panel.current.querySelector('[data-ai-dream-hint]')) {
            event.preventDefault()
            navigate(latestTurn)
          } else if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)
            && !event.target.closest?.('button')) followScroll()
        }
        document.addEventListener('keydown', onKey)
        return () => {
          clearTimeout(timer)
          navigation.current = null
          document.removeEventListener('keydown', onKey)
          markers.listeners.delete(observe)
          detach()
          releaseMarkers(sessionId, markers)
        }
      }, [sessionId, enabled, latestTurn])

      const jumpToTurn = target => navigation.current?.(target)
      return { panel, topTurn: enabled ? turn : null, jumpToTurn, backToLatest: () => jumpToTurn(latestTurn) }
    }

    // ---------------------------------------------------------------- layout

    const NODE_W = 168
    const NODE_H = 58
    const GAP_X = 26
    const GAP_Y = 54

    function layoutDiagram(nodes, edges) {
      const ids = nodes.map(node => node.id)
      const outgoing = new Map(ids.map(id => [id, []]))
      for (const { from, to } of edges) outgoing.get(from).push(to)

      // Ignore only edges back to an ancestor when assigning ranks. The renderer
      // still draws every edge, including retries back to the initial step.
      const visiting = new Set()
      const visited = new Set()
      const order = []
      const forward = new Map(ids.map(id => [id, []]))
      const visit = id => {
        if (visited.has(id)) return
        visiting.add(id)
        for (const next of outgoing.get(id)) {
          if (visiting.has(next)) continue
          forward.get(id).push(next)
          visit(next)
        }
        visiting.delete(id)
        visited.add(id)
        order.push(id)
      }
      for (const id of ids) visit(id)

      const depth = new Map(ids.map(id => [id, 0]))
      for (const id of order.reverse()) {
        for (const next of forward.get(id)) {
          depth.set(next, Math.max(depth.get(next), depth.get(id) + 1))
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
      const back = edges.filter(edge => depth.get(edge.from) >= depth.get(edge.to)).length
      const skips = edges.filter(edge => depth.get(edge.to) > depth.get(edge.from) + 1).length
      const gutter = count => count ? 18 + count * 8 : 0
      const left = gutter(skips)
      const vertical = back ? 22 : 2
      const content = widest * NODE_W + (widest - 1) * GAP_X
      const width = left + content + gutter(back) + 4
      const positions = new Map()
      layers.forEach((layer, level) => {
        const rowWidth = layer.length * NODE_W + Math.max(0, layer.length - 1) * GAP_X
        const startX = 2 + left + (content - rowWidth) / 2
        layer.forEach((id, index) => {
          positions.set(id, { x: startX + index * (NODE_W + GAP_X), y: vertical + level * (NODE_H + GAP_Y) })
        })
      })
      const height = 2 * vertical + Math.max(1, layers.length) * NODE_H + Math.max(0, layers.length - 1) * GAP_Y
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
        ...pulseTarget(motion, orb, intensity),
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
    function MoodView({ model, revision, config }) {
      const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
      const reduced = useReducedMotion()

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
          const pulse = 1 + pulseWave(meta.phase, current.rhythm) * state.pulseAmp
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
        meta.lastChangeAt = typeof performance !== 'undefined' ? performance.now() : 0
        if (reduced || next.style === 'snap') {
          // No animation frame will finish a cross-fade in reduced-motion mode.
          stateRef.current = copyTarget(next)
          Object.assign(meta, {
            pattern: next.pattern, previousPattern: null, blend: 1,
            phase: 0, spiral: 0, flash: 0, rippleAt: -1,
          })
          if (layerARef.current) {
            layerARef.current.style.background = gradientFor(next.pattern, uid)
            layerARef.current.style.opacity = '1'
          }
          if (layerBRef.current) {
            layerBRef.current.style.background = 'none'
            layerBRef.current.style.opacity = '0'
          }
          if (rippleRef.current) rippleRef.current.style.opacity = '0'
          applyRef.current()
          return
        }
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
        meta.flash = next.style === 'burst' ? 1 : 0
        meta.rippleAt = next.style === 'ripple' ? meta.lastChangeAt : -1
        if (meta.rippleAt < 0 && rippleRef.current) rippleRef.current.style.opacity = '0'
      }, [revision, uid, reduced])

      React.useEffect(() => {
        if (reduced) return undefined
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
          const hold = config.holdSeconds * 1000
          const decay = idle > hold ? Math.min(1, (idle - hold) / (config.decaySeconds * 1000)) : 0
          const alive = 1 - decay * 0.45

          for (const name of ['w', 'px', 'h', 'blur', 'rot', 'pulseSpeed', 'pulseAmp']) {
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
          meta.phase += (dt / 1000) * state.pulseSpeed * Math.PI * 2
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
      }, [reduced, uid, config.holdSeconds, config.decaySeconds])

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

      let leftLane = 0
      let rightLane = 0
      const edgeEls = model.edges.map((edge, index) => {
        const from = positions.get(edge.from)
        const to = positions.get(edge.to)
        if (!from || !to) return null
        const x1 = from.x + NODE_W / 2
        const y1 = from.y + NODE_H
        const x2 = to.x + NODE_W / 2
        const y2 = to.y
        let path
        if (y2 - y1 === GAP_Y) {
          path = `M ${x1} ${y1} C ${x1} ${y1 + 28}, ${x2} ${y2 - 28}, ${x2} ${y2}`
        } else {
          // Route long edges outside intermediate nodes. Retries go up the
          // right gutter, forward shortcuts down the left.
          const back = y2 < y1
          const lane = back ? width - 6 - 8 * rightLane++ : 6 + 8 * leftLane++
          const side = back ? 1 : -1
          const start = x1 + side * 32
          const end = x2 + side * 32
          const enter = y1 + 14
          const exit = y2 - 14
          path = `M ${start} ${y1} V ${enter} H ${lane} V ${exit} H ${end} V ${y2}`
        }
        return h('path', {
          key: 'edge-' + index,
          d: path,
          fill: 'none',
          stroke: EDGE,
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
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
          'aria-label': model.title || '流程图',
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

    // BEGIN shared chips
    const SIGNATURE_VIEW_LIMIT = 12

    /**
     * Build the chips for the "emotion signature" viewer: name + core colour.
     * Accepts signature entries with or without palettes and always returns stable,
     * de-duplicated rows for the UI.
     */
    function signatureChips(entries, limit = SIGNATURE_VIEW_LIMIT) {
      if (!Array.isArray(entries)) return []
      const max = Number.isInteger(limit) && limit > 0 ? limit : SIGNATURE_VIEW_LIMIT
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
        if (entry.template) chip.learnedLayers = entry.template.v3?.layers.length || 0
        if (entry.edition) Object.assign(chip, { edition: entry.edition, sense: entry.sense, rhythm: entry.motion?.rhythm })
        chips.push(chip)
        if (chips.length >= max) break
      }
      return chips
    }
    // END shared chips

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

    // Fine linework, authored once by the AI. Geometry is deterministic. Only
    // local SVG primitives and our own keyframes are used, never model markup.
    function SignatureTrace({ model }) {
      const voice = model.voice
      const prefix = 'dream-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
      const reduced = useReducedMotion()
      const svgRef = React.useRef(null)
      const speed = model.motion.speed
      const rhythm = model.motion.rhythm
      React.useEffect(() => {
        if (reduced) return
        // Changing an animation's CSS duration reinterprets its entire
        // history. Adjust the playback rate instead to preserve position.
        for (const animation of svgRef.current?.getAnimations?.({ subtree: true }) || []) {
          if (animation.animationName?.startsWith('aiDream')) animation.updatePlaybackRate?.(speed)
        }
      }, [reduced, speed, rhythm, voice?.motif, voice?.density, voice?.period])
      if (!voice || model.trace <= 0) return null
      const { density, angle, motif, accent, period } = voice
      const { core, tint } = model.colors
      const span = period
      const uneven = model.motion.rhythm === 'uneven'
      const steady = model.motion.rhythm === 'steady'
      const motion = (name, duration, delay = 0) => reduced ? 'none'
        : name + ' ' + duration.toFixed(2) + 's ' + (name === 'aiDreamOrbit' ? 'linear' : 'ease-in-out')
          + ' ' + (-delay).toFixed(2) + 's infinite'
      const seed = [...voice.name].reduce((value, ch) => (value * 31 + ch.codePointAt(0)) >>> 0, 7)
      const sample = i => hashUnit(seed, i)
      const stroke = 'url(#' + prefix + '-line)'
      const glow = 'url(#' + prefix + '-glow)'
      const point = (key, x, y, r) => h('g', { key, transform: 'translate(' + x + ' ' + y + ')' },
        h('circle', { r: r * 6.5, fill: glow }),
        h('circle', { r, fill: core, opacity: 0.94 }))
      const strokes = []
      for (let i = 0; i < density; i++) {
        const f = i / (density - 1)
        const offset = f - 0.5
        const width = 0.55 + 0.7 * sample(i + 1)
        const opacity = 0.55 + 0.4 * sample(i + 20)
        const line = { stroke, fill: 'none', strokeWidth: width, opacity, strokeLinecap: 'round' }
        if (motif === 'orbits') {
          const x = 130 + 126 * f
          const y = x * (0.26 + f * 0.42)
          const tilt = offset * 65
          strokes.push(h('g', { key: i, transform: 'rotate(' + tilt + ')' },
            h('ellipse', { ...line, rx: x, ry: y, strokeDasharray: i % 3 === 0 ? '2 5' : undefined }),
            h('g', { transform: 'scale(1 ' + y / x + ')' },
              h('g', { transform: 'rotate(' + Math.round(360 * sample(i + 7)) + ')' },
                h('g', { style: { animation: motion('aiDreamOrbit', span * (1.6 + f), span * f) } },
                  h('g', { transform: 'translate(' + x + ' 0) scale(1 ' + x / y + ')' },
                    point('star', 0, 0, 1.6 + sample(i) * 1.2)))))))
        } else if (motif === 'ribbons') {
          const bend = offset * 155
          const sway = 40 * sample(i + 30)
          const path = 'M -320 ' + (110 + bend) + ' C -170 ' + (-210 + bend + sway) + ' -72 ' + (110 - bend)
            + ' 20 ' + bend * 0.4 + ' S 175 ' + (-125 - bend) + ' 320 ' + (-50 + bend)
          strokes.push(h('g', { key: i, style: { animation: motion('aiDreamSway', span * (0.9 + f * 0.3), span * f) } },
            h('path', { ...line, d: path }),
            h('path', { d: path, fill: 'none', stroke, opacity: 0.1, strokeWidth: 6 + sample(i) * 5 }),
            i % 3 === 0 ? point('bead', 20, bend * 0.4, 1.5) : null))
        } else if (motif === 'petals') {
          const r = 214 + 33 * sample(i)
          const w = Math.min(108, 385 / density)
          const path = 'M 0 8 C ' + -w + ' -74 ' + -w + ' ' + -r + ' 0 ' + -r
            + ' C ' + (1.4 * w) + ' ' + (-r + 14) + ' ' + w + ' -56 0 8 Z'
          strokes.push(h('g', { key: i, transform: 'rotate(' + (360 * i / density) + ')' },
            h('g', { style: { animation: motion('aiDreamPetal', span, span * f * 0.45) } },
              h('path', { ...line, d: path, fill: glow }),
              h('path', { ...line, d: path, transform: 'rotate(12) scale(.74)', opacity: 0.35 }),
              point('drop', 0, -r, 1.8))))
        } else {
          const stars = []
          const points = []
          for (let j = 0; j < 4; j++) {
            const t = i * 2.4 + j * 0.24
            const radius = 110 + 140 * sample(i + 60) + 42 * (sample(i * 4 + j) - 0.5)
            const x = radius * Math.cos(t)
            const y = radius * Math.sin(t)
            points.push(x.toFixed(1) + ',' + y.toFixed(1))
            stars.push(point(j, x, y, j ? 0.55 + sample(i * 5 + j) * 1.45 : 2.6))
          }
          strokes.push(h('g', { key: i, style: { animation: motion('aiDreamTwinkle', span * (0.55 + 0.45 * f), span * f) } },
            h('polyline', { ...line, points: points.join(' '), opacity: 0.36 }), stars))
        }
      }
      return h('svg', {
        ref: svgRef, 'data-ai-dream-trace': motif, 'aria-hidden': true, focusable: false,
        viewBox: '-320 -320 640 640', preserveAspectRatio: 'xMidYMid meet',
        style: {
          position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'hidden',
          pointerEvents: 'none', mixBlendMode: 'screen',
          opacity: model.trace * (0.62 + model.intensity * 0.38),
          transition: reduced ? 'none' : 'opacity 1.1s ease',
        },
      },
      h('defs', null,
        h('linearGradient', motif === 'ribbons'
          ? { id: prefix + '-line', gradientUnits: 'userSpaceOnUse', x1: -310, x2: 310, y1: 0, y2: 0 }
          : { id: prefix + '-line', x1: '0%', x2: '100%', y1: '0%', y2: '40%' },
          [[0, tint, 0], [0.22, accent, 0.85], [0.52, core, 0.9], [0.82, accent, 0.6], [1, tint, 0]]
            .map(([offset, stopColor, stopOpacity]) => h('stop', {
              key: offset, offset, stopColor, stopOpacity,
              style: { transition: reduced ? 'none' : 'stop-color 1.3s ease' },
            }))),
        h('radialGradient', { id: prefix + '-glow' },
          h('stop', { offset: 0, stopColor: core, stopOpacity: 0.46 }),
          h('stop', { offset: 0.35, stopColor: accent, stopOpacity: 0.18 }),
          h('stop', { offset: 1, stopColor: accent, stopOpacity: 0 }))),
      h('g', { transform: 'rotate(' + angle + ')' },
        h('g', { style: { transition: reduced ? 'none' : 'transform 1.35s ease',
          transform: 'scale(' + (0.76 + 0.34 * model.intensity) + ')' } },
          h('g', { style: { animation: steady ? 'none' : motion(uneven ? 'aiDreamHesitate' : 'aiDreamBreathe', span) } }, strokes))))
    }

    // The dictionary stays read-only. A word's own colour marks the scene
    // being viewed, including when the viewer goes back to an older edition.
    const wordInk = {
      panel: 'rgba(8,11,18,.97)', edge: 'rgba(219,231,255,.16)', rule: 'rgba(219,231,255,.1)',
      name: '#ecf2fc', body: '#c6d1df', detail: '#a3b2c5', current: 'rgba(204,222,255,.065)',
    }

    function wordRow(chip, current) {
      const rhythm = { steady: '平稳', breathing: '呼吸', uneven: '错拍' }[chip.rhythm]
      const form = chip.learnedLayers ? chip.learnedLayers + ' 层' : chip.form
      const edition = chip.edition === 1 ? '初版' : '第 ' + chip.edition + ' 版'
      const metadata = [form, rhythm].filter(Boolean).join(' · ')
      return h('div', {
        key: chip.name, 'data-ai-dream-signature-chip': chip.name,
        'data-ai-dream-edition': chip.edition, 'aria-current': current ? 'true' : undefined,
        style: {
          display: 'grid', gridTemplateColumns: '8px minmax(0, 1fr) auto',
          columnGap: 8, rowGap: 4, alignItems: 'center', lineHeight: 1.45,
          padding: current ? 8 : '0 8px', borderRadius: 6,
          background: current ? wordInk.current : 'transparent',
        },
      },
      h('span', { 'aria-hidden': true, style: {
        width: 8, height: 8, borderRadius: '50%', background: chip.core,
        outline: '1px solid ' + (current ? chip.core : wordInk.edge), outlineOffset: current ? 2 : 0,
      } }),
      h('span', { style: {
        color: wordInk.name, fontWeight: current ? 600 : 450, fontSize: current ? 14 : 13,
        overflowWrap: 'anywhere', minWidth: 0, textWrap: 'pretty',
      } }, chip.name, chip.edition ? h('span', {
        style: { marginLeft: 8, color: wordInk.detail, fontSize: 11, fontWeight: 400, whiteSpace: 'nowrap' },
      }, edition) : null),
      h('span', { style: { color: wordInk.detail, fontSize: 11, textAlign: 'right' } }, current ? '当前' : metadata),
      chip.sense ? h('span', { style: {
        gridColumn: '2 / -1', overflowWrap: 'anywhere', textWrap: 'pretty',
        color: wordInk.body, fontSize: 12, lineHeight: 1.5,
      } }, chip.sense) : null,
      current && metadata ? h('span', { style: {
        gridColumn: '2 / -1', fontSize: 11, color: wordInk.detail,
      } }, metadata) : null)
    }

    function SignatureBadge(props) {
      const chips = Array.isArray(props && props.chips) ? props.chips : []
      const voice = props.voice
      const [open, setOpen] = React.useState(false)
      const buttonRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const panelId = 'ai-dream-signature-' + React.useId()

      React.useEffect(() => {
        if (!open || typeof document === 'undefined') return undefined
        const onKey = event => {
          if (event.key === 'Escape') {
            setOpen(false)
            buttonRef.current?.focus()
          }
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
      const count = props.baseCount ?? chips.length
      const lastingEnd = count + (props.lastingCount || 0)
      const groups = [
        ['长期词', chips.slice(count, lastingEnd).reverse()],
        ['本次对话', chips.slice(lastingEnd).reverse()],
        ['签名词', chips.slice(0, count)],
      ].filter(([, list]) => list.length)
      const active = chip => chip.name === props.currentName
      groups.sort((a, b) => Number(b[1].some(active)) - Number(a[1].some(active)))
      const section = ([title, group]) => h('div', {
        key: title, 'data-ai-dream-word-group': title,
        style: { display: 'grid', gap: 8, padding: '12px 0 4px', borderTop: '1px solid ' + wordInk.rule },
      },
      h('div', { style: { color: wordInk.detail, fontSize: 11, lineHeight: 1.45 } }, title + ' · ' + group.length),
      group.sort((a, b) => Number(active(b)) - Number(active(a))).map(chip => wordRow(chip, active(chip))))
      return h('div', { style: {
        position: 'absolute', top: 10, right: 10, zIndex: 5, width: 'calc(100% - 20px)',
        display: 'flex', justifyContent: 'flex-end', pointerEvents: 'none',
      } },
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
            pointerEvents: 'auto',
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
              marginTop: 8,
              width: 'min(296px, 100%)', boxSizing: 'border-box', pointerEvents: 'auto',
              maxHeight: 'min(640px, max(140px, calc(100vh - 148px)))',
              display: 'flex', flexDirection: 'column', overflow: 'hidden',
              background: wordInk.panel, color: wordInk.body, fontVariantNumeric: 'tabular-nums',
              border: '1px solid ' + wordInk.edge,
              borderRadius: 12, padding: 12,
              outline: 'none',
            },
          },
          h('div', {
            style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
          },
          h('div', { style: { color: wordInk.name, fontSize: 14, fontWeight: 600 } }, '情绪词表'),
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
            style: { color: wordInk.detail, fontSize: 11, lineHeight: 1.5, marginBottom: 12 },
          }, voice ? h('div', {
            'data-ai-dream-voice-name': voice.name,
            style: { display: 'flex', gap: 8, alignItems: 'center' },
          },
          h('span', { 'aria-hidden': true, style: { width: 13, height: 2, borderRadius: 2, background: voice.accent } }),
          h('span', { style: { color: '#dde8f8', fontSize: 13, fontWeight: 500, overflowWrap: 'anywhere' } }, voice.name),
          h('span', { style: { marginLeft: 'auto', whiteSpace: 'nowrap' } },
            ({ ribbons: '流线', orbits: '轨道', petals: '花瓣', constellation: '星群' })[voice.motif] + ' · ' + voice.period + ' 秒')
          ) : 'AI 自己定义的情绪词表'),
          h('div', {
            tabIndex: 0, role: 'region', 'aria-label': '词条及释义',
            style: { display: 'grid', gap: 8, overflowY: 'auto', minHeight: 0, overscrollBehavior: 'contain', paddingRight: 4 },
          }, groups.map(section)))
          : null)
    }

    function CanvasBody(props) {
      const feed = props.useChat(canvasFeed)
      // Host-side emotion signature (v0.5) and runtime config (v0.6) projections.
      const wire = props.useProjection ? props.useProjection('emotionSignature') : undefined
      const wireConfig = props.useProjection ? props.useProjection('aiDreamConfig') : undefined
      const config = React.useMemo(() => clientConfig(wireConfig), [wireConfig])
      const timeline = React.useMemo(() => foldTimeline(feed, wire, config), [feed, wire, config])
      const { panel, topTurn, jumpToTurn, backToLatest } = useReplay(props.sessionId, config.replayEnabled, timeline.latestTurn)
      const [onboarding, setOnboarding] = React.useState(() => !readOnboarded())
      const [onboardingFading, setOnboardingFading] = React.useState(false)
      const [dotFocusTurn, setDotFocusTurn] = React.useState(null)
      const [streamingVisible, setStreamingVisible] = React.useState(false)
      const [partialStale, setPartialStale] = React.useState(false)
      // The onboarding hint is only "used up" once it has actually been rendered.
      const onboardingShownRef = React.useRef(false)
      const dismissOnboarding = () => {
        onboardingShownRef.current = true
        setOnboarding(false)
        markOnboarded()
      }

      const failed = feed != null && !timeline.parsedAny
      const replaying = topTurn !== null && timeline.latestTurn !== null && topTurn < timeline.latestTurn
      let shownTurn = timeline.latestTurn
      let model = timeline.latest
      if (replaying) {
        model = null
        for (const [turn, earlier] of timeline.turnModels) {
          if (turn <= topTurn) {
            shownTurn = turn
            model = { ...earlier, transition: { style: 'soft', speed: 'fast' } }
          }
        }
      }

      // A silent turn may follow a different model. Show the vocabulary of
      // the scene on screen, at the selected point in the transcript.
      const author = timeline.voiceAt(shownTurn)
      author.advance(Infinity, true)
      const words = replaying ? author.words.findLast(item => item.turn <= topTurn) : author.words.at(-1)
      const signatureList = signatureChips([...words.base, ...words.lasting, ...words.local], 2 * SIGNATURE_VIEW_LIMIT + VOICE_WORD_LIMIT)
      const badge = {
        chips: signatureList, baseCount: words.base.length, lastingCount: words.lasting.length,
        currentName: model?.kind === 'mood' && !model.partial ? model.name : null,
        voice: shownTurn != null && shownTurn < author.styleFrom ? null : author.style,
      }
      const isEmpty = !model && !failed

      // The onboarding hint may only be consumed after it was actually rendered;
      // the waiting state must not mark it as seen.
      React.useEffect(() => {
        if (!onboarding) return undefined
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

      const isPartialNow = Boolean(model && model.kind === 'mood' && model.partial)
      // Start the hint timer once per stream. Only the stale timer resets with
      // each chunk, otherwise continuous output could suppress the hint forever.
      React.useEffect(() => {
        if (!isPartialNow) {
          setStreamingVisible(false)
          return undefined
        }
        const timer = setTimeout(() => setStreamingVisible(true), 250)
        return () => clearTimeout(timer)
      }, [isPartialNow])

      React.useEffect(() => {
        setPartialStale(false)
        if (!isPartialNow) return undefined
        const timer = setTimeout(() => setPartialStale(true), 8000)
        return () => clearTimeout(timer)
      }, [isPartialNow, feed])

      // Every distinct model bumps `revision`; the glide itself is driven by the
      // rAF engine and needs no scene remount.
      const signature = model ? JSON.stringify({ ...model, partial: undefined }) : 'none'
      const lastSignature = React.useRef(null)
      const revision = React.useRef(0)
      if (lastSignature.current !== signature) {
        lastSignature.current = signature
        revision.current += 1
      }

      const stage = useMoodStage(model, revision.current, config, replaying)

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

      const replayHint = replaying ? h('button', {
        type: 'button',
        'data-ai-dream-hint': '1',
        onClick: backToLatest,
        'aria-keyshortcuts': 'Escape',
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
        },
      }, '回看 · 第 ' + String(topTurn) + ' 轮 · 回到最新') : null

      // Replaying an earlier silent turn must not invent a neutral mood.
      if (isEmpty) {
        // "Sleeping" version of the same glow: smaller, slower, dimmer — same body, lower life state.
        const waitingModel = {
          ...MOOD_DEFAULT,
          intensity: 0.2,
          orb: { ...MOOD_DEFAULT.orb, size: 0.3, pulse: 'breathe' },
          motion: { speed: 0.45, amplitude: 0.3, rhythm: 'breathing' },
        }
        return h('div', {
          ref: panel,
          'data-ai-dream-empty': '1',
          style: { height: '100%', position: 'relative', background: '#0a0e16', overflow: 'hidden' },
        },
        replaying ? null : h('div', {
          style: { position: 'absolute', inset: 0, opacity: 0.9 },
        }, h(MoodView, { model: waitingModel, revision: revision.current, config })),
        replaying ? null : h(SignatureBadge, badge),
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
            animation: replaying ? 'none' : 'aiDreamEmptyPulse 6s ease-in-out infinite',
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
        h('div', { style: { fontSize: 13, letterSpacing: '0.02em' } },
          replaying ? '当时 AI 还没有表达' : '等待 AI 的第一次表达'),
        replaying ? null : h('div', { style: { fontSize: 11, color: '#8795a9' } }, 'AI 会随对话自行决定何时亮起画布')),
        replayHint ? h('div', {
          style: { position: 'absolute', left: 0, right: 0, bottom: 18, textAlign: 'center' },
        }, replayHint) : null)
      }

      if (model.kind === 'mood') {
        // Mini emotion timeline: recent expressed turns as colour dots; click to replay one.
        const dots = []
        if (config.replayEnabled) {
          const turns = Array.from(timeline.turnModels.keys()).sort((a, b) => a - b).slice(-8)
          const focusTurn = dotFocusTurn !== null && turns.indexOf(dotFocusTurn) >= 0
            ? dotFocusTurn
            : turns[turns.length - 1]
          for (let index = 0; index < turns.length; index += 1) {
            const turn = turns[index]
            const dotModel = timeline.turnModels.get(turn)
            const core = dotModel && dotModel.colors && dotModel.colors.core ? dotModel.colors.core : '#9a7aa6'
            const label = '回看第 ' + String(turn) + ' 轮' + (dotModel && dotModel.name ? ' · ' + dotModel.name : '')
            const active = turn === topTurn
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
        const bottomRows = []
        // The hint row reserves its height in both modes so switching does not shift the dots.
        let hintContent = replayHint
        if (!replaying && isPartialNow && streamingVisible && !partialStale) {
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
        } else if (!replaying && onboarding && dots.length > 0) {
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
          h('span', { style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, '点击圆点，回看 AI 之前的表达'),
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
        return h('div', {
          ref: panel,
          'data-ai-dream-canvas': '1',
          'data-ai-dream-onboarding-state': onboarding ? '1' : '0',
          'data-ai-dream-form': model.nebula.pattern,
          'data-ai-dream-partial': model.partial ? '1' : '0',
          'data-ai-dream-tier': model.v3 ? model.v3.tier : 'L1',
          'data-ai-dream-voice': model.voice?.name,
          'data-ai-dream-carry': String(model.carry ?? 0),
          'data-ai-dream-core': model.colors?.core,
          'data-ai-dream-recalled': model.recalled,
          'data-ai-dream-remembered': model.remembered ? '1' : undefined,
          'data-ai-dream-template': model.fromTemplate ? '1' : undefined,
          'data-ai-dream-rhythm': model.motion?.rhythm,
          'data-ai-dream-kept': model.keptLayers ? '1' : '0',
          style: { height: '100%', background: BG, position: 'relative' },
        },
          stage,
          model.voice && model.trace > 0 ? h(SignatureTrace, { model }) : null,
          h(SignatureBadge, badge),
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
          }, replaying ? '回看 · 第 ' + String(topTurn) + ' 轮' : ''),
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
        ref: panel,
        'data-ai-dream-structure': model.kind,
        style: {
          height: '100%',
          overflow: 'auto',
          boxSizing: 'border-box',
          padding: '14px 14px 18px',
          background: BG,
          color: LABEL,
        },
      },
        replayHint ? h('div', { style: { position: 'sticky', top: 0, textAlign: 'center', zIndex: 1 } }, replayHint) : null,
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
      const quoted = props.useChat?.(snapshot => selectCanvas(snapshot).quoted.has(props.code?.trim()))
      // The Markdown slot has no turn id. Keep the source visible whenever
      // this same piece of code occurs as a quotation in the loaded chat.
      if (quoted) return props.children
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
