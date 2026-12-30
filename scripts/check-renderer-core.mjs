// Portable renderer core checks (no dependencies).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  BUILTIN_PALETTES,
  EMPTY_STATE,
  FORMS,
  PARTIAL_MARK,
  PATTERN_BLUR,
  SIGNATURE_VIEW_LIMIT,
  TIMELINE_LAYOUT,
  TRANSITION_STYLES,
  applyRelationsV3,
  buildTimelineDots,
  clamp,
  cut,
  easingAt,
  expressionTier,
  extractPartialCanvas,
  formLabel,
  hashUnit,
  hexColor,
  hexToRgb,
  inReplayMode,
  isEmptyState,
  mixHex,
  nextDotTurn,
  normalizeMood,
  parsePartialMood,
  pick,
  planExpressionV3,
  resolveCapabilities,
  resolveColors,
  directionTransformV3,
  layerStyleV3,
  sampleKeyframesV3,
  sampleMotionV3,
  sceneClock,
  sceneSeconds,
  sentinelSelector,
  signatureChips,
  targetFrom,
  tauFor,
  timelineRowRects,
  variationOffset,
} from '../renderer/core.mjs'

// A change of speed moves the whole composition without rephasing it.
// Time units are milliseconds at the view boundary and seconds in the sampler.
{
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + ' != ' + y)
  const slow = sceneClock(0.5, 5000)
  const fast = sceneClock(1.5, 9000, slow, 1000)
  near(sceneSeconds(slow, 9000), 2)
  near(sceneSeconds(fast, 9000), sceneSeconds(slow, 9000))
  near(sceneSeconds(fast, 9500), 2.375)
  near(sceneSeconds(fast, 10000), 3)
  near(sceneSeconds(fast, 11000), 4.5)
  assert.equal(sceneClock(1.5, 9310, fast), fast)
  const interrupted = sceneClock(0.2, 9500, fast, 500)
  near(interrupted.from, 1)
  near(sceneSeconds(interrupted, 9500), 2.375)
  near(sceneSeconds(interrupted, 10000), 2.675)
  near(sceneSeconds(interrupted, 11000), 2.875)
  const snap = sceneClock(2, 9500, fast, 0)
  near(sceneSeconds(snap, 9500), 2.375)
  near(sceneSeconds(snap, 10500), 4.375)
  const tempo = (motion, speed) => planExpressionV3({
    kind: 'mood', motion: { speed }, layers: [{ primitive: 'ring', motion }],
  }).tempo
  assert.equal(tempo({ drift: {} }, 6), 2)
  assert.equal(tempo({ drift: {} }, -3), 0.2)
  assert.equal(tempo({ drift: {} }, undefined), 1)
  assert.equal(tempo({ flicker: { rate: 3 } }, 2), 1)
  assert.equal(tempo({ flicker: { rate: 2 } }, 2), 1.5)
  assert.equal(tempo({ breath: { rate: 2 } }, 2), 1.5)
  near(tempo({ uneven: { rate: 4, clusters: 5 } }, 2) * (4 + 5 * 0.23), 3)
}

// --- primitives ---------------------------------------------------------------
assert.deepEqual(hexToRgb('#0b0a12'), [11, 10, 18])
assert.deepEqual(hexToRgb('#fff'), [255, 255, 255])
assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080')
assert.equal(mixHex('#000000', '#ffffff', 0), '#000000')
assert.equal(hexColor('#ABCDEF'), '#abcdef')
assert.equal(hexColor('not-a-colour'), null)
assert.equal(hexColor(' #abc '), '#abc')
assert.equal(clamp(5, 1, 3, 2), 3)
assert.equal(clamp(-5, 1, 3, 2), 1)
assert.equal(clamp('x', 1, 3, 2), 2)
assert.equal(clamp(Number.NaN, 1, 3, 2), 2)
assert.equal(pick('ring', FORMS, 'cloud'), 'ring')
assert.equal(pick('unknown', FORMS, 'cloud'), 'cloud')
assert.equal(cut('  被看穿  ', 40), '被看穿')
assert.equal(cut('x'.repeat(50), 40).length, 40)
assert.equal(cut(undefined, 10), '')

// --- palette resolution -------------------------------------------------------
{
  const custom = resolveColors({
    palette: { base: '#101010', core: '#202020', tone: '#303030', spectrum: ['#404040', '#505050'] },
  }, 'warm')
  assert.equal(custom.base, '#101010')
  assert.equal(custom.core, '#202020')
  assert.equal(custom.tint, '#303030')
  assert.equal(custom.spectrum[0], '#404040')
  assert.equal(custom.spectrum[1], '#505050')
  assert.equal(custom.spectrum.length, 4, 'spectrum always fills to four entries')

  const partial = resolveColors({ palette: { core: '#abcdef' } }, 'cool')
  assert.equal(partial.core, '#abcdef')
  assert.equal(partial.base, BUILTIN_PALETTES.neutral.base, 'cool is not built-in, neutral is the fallback')
  assert.ok(partial.spectrum.length >= 2)

  const fallback = resolveColors({}, 'neutral')
  assert.deepEqual(fallback, {
    base: BUILTIN_PALETTES.neutral.base,
    tint: BUILTIN_PALETTES.neutral.tint,
    spectrum: BUILTIN_PALETTES.neutral.spectrum,
    core: BUILTIN_PALETTES.neutral.core,
  })
  assert.deepEqual(resolveColors({}, 'no-such-mood'), fallback)
}

// --- mood normalization -------------------------------------------------------
{
  const model = normalizeMood({
    kind: 'mood',
    name: '长'.repeat(60),
    intensity: 7,
    palette: { core: '#e8d9ff' },
    motion: { speed: 99, amplitude: -1, rhythm: 'wild' },
    form: 'streak',
    transition: { style: 'burst', speed: 'fast' },
  })
  assert.equal(model.kind, 'mood')
  assert.equal(model.name.length, 40)
  assert.equal(model.intensity, 1)
  assert.equal(model.motion.speed, 2)
  assert.equal(model.motion.amplitude, 0.1)
  assert.equal(model.motion.rhythm, 'breathing')
  assert.equal(model.nebula.pattern, 'streak')
  assert.equal(model.colors.core, '#e8d9ff')
  assert.equal(model.transition.style, 'burst')

  const builtin = normalizeMood({ name: 'calm' })
  assert.equal(builtin.mood, 'calm')
  assert.equal(builtin.colors.core, BUILTIN_PALETTES.calm.core)

  const junk = normalizeMood({ form: 'weather:rain', transition: { style: 'x', speed: 'y' }, orb: { tone: 'nope' } })
  assert.equal(junk.nebula.pattern, 'spiral')
  assert.equal(junk.transition.style, 'soft')
  assert.equal(junk.transition.speed, 'medium')
  assert.equal(junk.orb.tone, 'neutral')
}

// --- interpolation shaping ----------------------------------------------------
assert.equal(tauFor('medium', 'snap'), 0)
assert.ok(tauFor('slow', 'soft') > tauFor('medium', 'soft'))
assert.ok(tauFor('medium', 'soft') > tauFor('fast', 'soft'))
assert.ok(tauFor('medium', 'dissolve') > tauFor('medium', 'soft'))
assert.ok(tauFor('medium', 'burst') < tauFor('medium', 'soft'))

// --- render target ------------------------------------------------------------
{
  const target = targetFrom(normalizeMood({ intensity: 0.5, form: 'ring', orb: { size: 0.5, pulse: 'steady', tone: 'warm' } }))
  assert.equal(target.pattern, 'ring')
  assert.equal(target.blur, 30)
  assert.equal(target.c0.length, 3)
  assert.equal(target.c5.length, 3)
  assert.ok(target.w > 44 && target.w < 100)
  assert.ok(target.op > 0.6 && target.op < 1)
  assert.ok(target.pulseSpeed > 0)

  const flicker = targetFrom(normalizeMood({ orb: { pulse: 'flicker', tone: 'bright' } }))
  assert.ok(flicker.pulseSpeed > target.pulseSpeed && flicker.pulseSpeed <= 3)
  assert.ok(targetFrom(normalizeMood({ orb: { pulse: 'flicker' }, motion: { speed: 2 } })).pulseSpeed <= 3)
  assert.deepEqual(flicker.c1, [255, 255, 255])

  const custom = targetFrom({ colors: resolveColors({ palette: { base: '#101010', core: '#202020', tone: '#303030', spectrum: ['#404040', '#505050'] } }, 'neutral') })
  assert.deepEqual(custom.c0, [32, 32, 32])
  assert.deepEqual(custom.c5, [16, 16, 16])
}

// --- scroll replay (mini timeline) -------------------------------------------
assert.equal(sentinelSelector(42), '[data-ai-dream-sentinel="42"]')
assert.equal(sentinelSelector(0), '[data-ai-dream-sentinel="0"]')
assert.equal(inReplayMode(5, 10), true)
assert.equal(inReplayMode(10, 10), false)
assert.equal(inReplayMode(11, 10), false)
assert.equal(inReplayMode(5, 10, false), false, 'replayEnabled:false disables replay')
assert.equal(inReplayMode(null, 10), false)
assert.equal(inReplayMode(5, null), false)

{
  const models = new Map([
    [3, { colors: { core: '#111111' } }],
    [5, { colors: { core: '#222222' } }],
    [4, {}],
    [2, { colors: {} }],
  ])
  const dots = buildTimelineDots(models)
  assert.deepEqual(dots.map(dot => dot.turn), [2, 3, 4, 5], 'dots ascend by turn')
  assert.equal(dots[0].core, '#9a7aa6', 'missing colour falls back')
  assert.equal(dots[1].core, '#111111')
  assert.equal(dots[2].core, '#9a7aa6')
  const many = new Map(Array.from({ length: 12 }, (_, index) => [index + 1, { colors: { core: '#123456' } }]))
  const limited = buildTimelineDots(many)
  assert.equal(limited.length, 8, 'at most eight dots')
  assert.deepEqual(limited.map(dot => dot.turn), [5, 6, 7, 8, 9, 10, 11, 12], 'newest eight turns')
  assert.deepEqual(buildTimelineDots(models, { limit: 2 }).map(dot => dot.turn), [4, 5])
  assert.deepEqual(buildTimelineDots(null), [])
  assert.deepEqual(buildTimelineDots(new Map()), [])
}

// --- empty / waiting state ----------------------------------------------------
assert.equal(EMPTY_STATE.title, '等待 AI 的第一次表达')
assert.equal(EMPTY_STATE.hint, 'AI 会随对话自行决定何时亮起画布')
assert.equal(EMPTY_STATE.intensity, 0.2, 'waiting glow is dimmer than a normal expression')
assert.equal(isEmptyState(false), true)
assert.equal(isEmptyState(true), false)
assert.equal(isEmptyState(undefined), true)

// --- weather forms (v2.1 additive) -------------------------------------------
assert.deepEqual(FORMS, ['cloud', 'ring', 'streak', 'spiral', 'rain', 'fog'])
assert.equal(PATTERN_BLUR.rain, 26)
assert.equal(PATTERN_BLUR.fog, 72)
assert.equal(PATTERN_BLUR.fog > PATTERN_BLUR.cloud * 1.5, true, 'fog is much softer than cloud')
assert.equal(formLabel('rain'), '雨')
assert.equal(formLabel('fog'), '雾')
assert.equal(formLabel('spiral'), '旋')
assert.equal(formLabel('snow'), null)
assert.equal(formLabel(undefined), null)
{
  const rain = normalizeMood({ form: 'rain' })
  assert.equal(rain.nebula.pattern, 'rain')
  const fog = normalizeMood({ form: 'fog' })
  assert.equal(fog.nebula.pattern, 'fog')
  assert.equal(normalizeMood({ form: 'snow' }).nebula.pattern, 'spiral', 'unknown forms still fall back')
  assert.equal(targetFrom(rain).blur, 26)
  assert.equal(targetFrom(fog).blur, 72)
}

// --- streaming (partial) mood parsing ----------------------------------------
assert.equal(extractPartialCanvas('no fence here'), null)
assert.equal(extractPartialCanvas('```canvas\n{"kind":"mood"}\n```'), null, 'closed fences are not partial')
assert.equal(extractPartialCanvas('x\n```canvas\n{"kind":"mood",'), '{"kind":"mood",', 'open fence body is partial')
assert.equal(extractPartialCanvas('```canvas\n{"a":1}\n```\nafter'), null)

{
  const partial = parsePartialMood('{"kind":"mood","name":"被看穿","intensity":0.8,"form":"streak","palette":{"base":"#0B0A12","core":"#E8D9FF","tone":"#9A7AA6"')
  assert.equal(partial.name, '被看穿')
  assert.equal(partial.intensity, 0.8)
  assert.equal(partial.form, 'streak')
  assert.deepEqual(partial.palette, { base: '#0b0a12', core: '#e8d9ff', tone: '#9a7aa6' })
  assert.equal(parsePartialMood('{"kind":"mood","name":"半句'), null)
  assert.equal(parsePartialMood('{"kind":"mood","intensity":0.5').intensity, 0.5)
  assert.equal(parsePartialMood('{"kind":"mood","form":"weather"').form, undefined, 'unknown forms are ignored')
  assert.equal(parsePartialMood('{"kind":"mood","palette":{"core":"#abc"}').palette.core, '#abc')
  assert.equal(parsePartialMood(''), null)
  assert.equal(parsePartialMood('{"kind":"mood"'), null, 'kind alone is not enough to preview')
}

// --- keyboard dot navigation --------------------------------------------------
assert.equal(nextDotTurn([], 5, 'next'), null)
assert.equal(nextDotTurn([10, 11, 12], 10, 'next'), 11)
assert.equal(nextDotTurn([10, 11, 12], 12, 'next'), 12, 'stays on the last dot')
assert.equal(nextDotTurn([10, 11, 12], 10, 'previous'), 10, 'stays on the first dot')
assert.equal(nextDotTurn([10, 11, 12], 11, 'previous'), 10)
assert.equal(nextDotTurn([10, 11, 12], 12, 'home'), 10)
assert.equal(nextDotTurn([10, 11, 12], 10, 'end'), 12)
assert.equal(nextDotTurn([10, 11, 12], 99, 'next'), 10, 'unknown turns start at the first dot')

// --- v3 animation sampling ----------------------------------------------------
{
  assert.equal(hashUnit(1, 2), hashUnit(1, 2), 'hash is deterministic')
  assert.ok(hashUnit(1, 2) >= 0 && hashUnit(1, 2) <= 1)
  assert.equal(Math.abs(variationOffset(5, 0, 0)), 0, 'no variation means no offset')
  const varied = [-1, 0, 1, 2, 3].map(index => variationOffset(9, 1, index))
  assert.ok(varied.every(value => value >= -1 && value <= 1))
  assert.ok(varied.some(value => value !== varied[0]), 'per-layer offsets differ')

  assert.equal(easingAt('linear', 0.5), 0.5)
  assert.equal(easingAt('ease-in', 0.5), 0.25)
  assert.equal(easingAt('ease-out', 0.5), 0.75)
  assert.equal(easingAt('ease-in-out', 0.5), 0.5)
  assert.equal(easingAt('steps(4)', 0.4), 0.25)
  assert.equal(easingAt('bogus', 0.3), 0.3)

  const kf = [
    { at: 0, values: { scale: 1, opacity: 0.5 } },
    { at: 1, values: { scale: 2, opacity: 1 }, easing: 'ease-out' },
  ]
  assert.deepEqual(sampleKeyframesV3(kf, 0), { scale: 1, opacity: 0.5 })
  assert.deepEqual(sampleKeyframesV3(kf, 1), { scale: 2, opacity: 1 })
  assert.deepEqual(sampleKeyframesV3(kf, 0.5), { scale: 1.75, opacity: 0.875 })
  assert.deepEqual(sampleKeyframesV3([], 0.5), {})
  assert.deepEqual(sampleKeyframesV3([{ at: 0, values: { x: 1 } }], 0.5), {})

  const motion = { breath: { rate: 0.5, depth: 0.1 }, drift: { x: 0.1, y: 0.05, speed: 0.5 }, rotate: { speed: 1 }, wobble: { amplitude: 0.2, frequency: 0.5 } }
  const first = sampleMotionV3(motion, 1.3)
  assert.deepEqual(sampleMotionV3(motion, 1.3), first, 'sampling is deterministic')
  assert.deepEqual(sampleMotionV3(motion, 1.3, { reducedMotion: true }), { dx: 0, dy: 0, scale: 1, rotate: 0, opacity: 1 })
  assert.ok(first.opacity >= 0 && first.opacity <= 1)
  assert.ok(first.scale > 0 && first.scale <= 3)
  assert.ok(Math.abs(first.dx) <= 80)
  assert.equal(sampleMotionV3({ hold: { holdSeconds: 3 } }, 1).scale, 1, 'hold freezes motion')
  for (const speed of [1, -1]) {
    const at = t => sampleMotionV3({ rotate: { speed } }, t).rotate
    assert.ok(Math.abs(at(30)) <= 720, 'rotation is bounded')
    assert.equal(at(31) - at(30), speed * 60, 'rotation continues after more than two full turns')
    assert.equal(at(13) % 360, at(1) % 360, 'wrapping preserves the angle')
  }
  const flicker = sampleMotionV3({ flicker: { rate: 50, depth: 5 } }, 0.2)
  assert.ok(flicker.opacity >= 0)

  const layers = [
    { motion: { wobble: { amplitude: 0.2, frequency: 0.5 } } },
    { motion: { wobble: { amplitude: 0.2, frequency: 0.5 } }, relations: [{ type: 'follow', target: 0, strength: 1 }] },
    { motion: {}, relations: [{ type: 'converge', target: 0, strength: 1 }] },
  ]
  const rel = applyRelationsV3(layers, 0.7)
  assert.equal(rel.length, 3)
  assert.ok(Math.abs(rel[1].dx) >= Math.abs(rel[0].dx), 'follow adds the target offset')
  assert.ok(rel[0].dx !== undefined)
  const holdLayout = applyRelationsV3([{ motion: { hold: { holdSeconds: 5 } } }], 1, { reducedMotion: true })
  assert.equal(holdLayout[0].dx, 0)
}

// Live DSH examples use both the compact and expanded direction notation.
{
  const artist = { base: '#081121', core: '#ffe1b6', tone: '#bc9999', spectrum: ['#00aabb', '#775566'] }
  const paint = (spec, seed = 7) => {
    const plan = planExpressionV3({ kind: 'mood', layers: [spec], palette: artist })
    return layerStyleV3(plan.layers[0], plan.palette, seed, 0)
  }
  for (const [name, primitive] of [['streak', 'band'], ['rain', 'lines'], ['fog', 'haze'], ['cloud', 'blob']]) {
    const plan = planExpressionV3({ kind: 'mood', layers: [{ primitive: name }] })
    assert.equal(plan.layers[0].primitive, primitive)
  }
  assert.equal(planExpressionV3({ layers: [{ primitive: 'streak', fallback: 'ring' }] }).layers[0].primitive, 'ring')
  const band = { primitive: 'band', direction: 'lean', angle: -18, offset: [-0.25, 0.1] }
  const compact = { ...band, angle: undefined, direction: { lean: -18 } }
  assert.match(paint(band).maskImage, /ellipse closest-side/)
  assert.match(paint({ ...band, mask: { type: 'linear', angle: 33 } }).maskImage, /linear-gradient\(33deg/)
  assert.deepEqual(paint(band), paint(compact))
  assert.deepEqual(paint(band), paint({ ...band, direction: { type: 'lean', angle: -6 } }))
  assert.match(paint(compact).transform, /translate\(-25\.00%, 10\.00%\)/)
  const layers = [{ direction: { contract: 35 } }, { direction: { reach: -780 } },
    { direction: { lean: 80, contract: 5 } }, { direction: { lean: 'bad' } }]
  const plan = planExpressionV3({ kind: 'mood', layers })
  assert.deepEqual(plan.layers.map(layer => layer.direction), ['contract', 'reach', null, null])
  assert.equal(plan.layers[1].angle, -180)
  assert.match(paint({ primitive: 'haze', paletteSlot: 'spectrum0' }).background, /#00aabb/)
  assert.match(paint({ primitive: 'haze' }).background, /#bc9999/)
  for (const primitive of ['ring', 'band', 'lines']) {
    assert.notEqual(paint({ primitive, thickness: 0.02 }).background, paint({ primitive, thickness: 0.24 }).background)
  }
  const dots = { primitive: 'particles', count: 5, size: 0.6, gloss: 0.2 }
  assert.deepEqual(paint(dots), paint(dots))
  assert.notEqual(paint(dots, 1).background, paint(dots, 2).background)
  assert.ok(paint(dots).background.length > paint({ ...dots, count: 1 }).background.length)
  assert.doesNotMatch(JSON.stringify(paint(dots)), /NaN|undefined|Infinity/)
  const macro = planExpressionV3({
    kind: 'mood', macros: { wave: { ...band, thickness: 0.45, motion: { drift: { x: 0.17 } } } },
    layers: [{ primitive: 'macro', name: 'wave', size: 0.8 }],
  }).layers[0]
  assert.equal(macro.size, 0.8)
  assert.equal(macro.angle, -18)
  assert.equal(macro.thickness, 0.45)
  assert.equal(macro.motion.drift.x, 0.17)
}

// --- v3 direction primitives ---------------------------------------------------
{
  assert.deepEqual(directionTransformV3(null), { dx: 0, dy: 0, scale: 1, rotate: 0 })
  assert.deepEqual(directionTransformV3({ direction: 'unknown', angle: 40 }), { dx: 0, dy: 0, scale: 1, rotate: 0 })
  const lean = directionTransformV3({ direction: 'lean', angle: 0 })
  assert.ok(Math.abs(lean.dx - 3) < 1e-9 && Math.abs(lean.dy) < 1e-9 && lean.rotate === 0)
  const reach = directionTransformV3({ direction: 'reach', angle: 90 })
  assert.ok(Math.abs(reach.dx) < 1e-9 && Math.abs(reach.dy - 6) < 1e-9 && reach.scale === 1.06)
  const contract = directionTransformV3({ direction: 'contract', angle: 0 })
  assert.ok(contract.dx < 0 && contract.scale === 0.92)
  for (const sample of [lean, reach, contract]) {
    assert.ok(Math.abs(sample.dx) <= 10 && Math.abs(sample.dy) <= 10)
    assert.ok(sample.scale >= 0.5 && sample.scale <= 2)
    assert.ok(Math.abs(sample.rotate) <= 30)
  }
  const gestural = planExpressionV3({
    kind: 'mood',
    intensity: 0.7,
    afterglow: { hold: 1.5, decay: 8 },
    layers: [
      { primitive: 'blob', direction: 'reach', gloss: 0.4 },
      { primitive: 'band', direction: 'lean', angle: 30 },
      { primitive: 'ring', direction: 'contract' },
    ],
  })
  assert.equal(gestural.afterglow.hold, 1.5)
  assert.deepEqual(gestural.layers.map(layer => layer.direction), ['reach', 'lean', 'contract'])
  assert.equal(gestural.layers[0].gloss, 0.4)
  const unknownDirection = planExpressionV3({ kind: 'mood', layers: [{ primitive: 'blob', direction: 'shiver' }] })
  assert.equal(unknownDirection.layers[0].direction, null)
  assert.ok(unknownDirection.degradations.some(item => item.reason === 'unknown-direction'))
}

// --- protocol v3 planner (open vocabulary, safe degradation) -----------------
{
  const fixtures = ['minimal', 'lyrical', 'geometric', 'symbolic', 'wild']
  const loaded = {}
  for (const name of fixtures) {
    const file = new URL(`../examples/v3/${name}.json`, import.meta.url)
    loaded[name] = JSON.parse(fs.readFileSync(file, 'utf8'))
  }
  assert.equal(expressionTier(loaded.minimal), 'L0')
  assert.equal(expressionTier(loaded.lyrical), 'L2')
  assert.equal(expressionTier(loaded.symbolic), 'L3')
  assert.equal(expressionTier(loaded.wild), 'L3')

  const minimal = planExpressionV3(loaded.minimal)
  assert.equal(minimal.tier, 'L0')
  assert.equal(minimal.layers.length, 0)
  assert.equal(minimal.degradations.length, 0)

  const lyrical = planExpressionV3(loaded.lyrical)
  assert.equal(lyrical.tier, 'L2')
  assert.equal(lyrical.layers.length, 3)
  assert.ok(lyrical.variation > 0)
  assert.equal(lyrical.layers[1].relations[0].type, 'echo')
  assert.ok(lyrical.afterglow && lyrical.afterglow.hold > 0)

  const geometric = planExpressionV3(loaded.geometric)
  assert.equal(geometric.layers.length, 3)
  assert.ok(geometric.layers[0].motion.rotate.speed > 0)

  const symbolic = planExpressionV3(loaded.symbolic)
  assert.equal(symbolic.tier, 'L3')
  assert.equal(symbolic.layers[0].primitive, 'ring', 'known macro resolves to its primitive')
  assert.ok(symbolic.degradations.some(item => item.reason === 'macro-missing'), 'unknown-rune degrades')
  assert.equal(symbolic.layers[1].primitive, 'spiral', 'unknown macro uses its fallback')

  const wild = planExpressionV3(loaded.wild)
  assert.equal(wild.tier, 'L3')
  assert.equal(wild.layers[0].primitive, 'blob', 'unknown primitive falls back to blob')
  assert.ok(wild.degradations.some(item => item.reason === 'unknown-primitive'))
  assert.ok(wild.keyframes && wild.keyframes.length === 3)
  assert.equal(wild.layers.length, 8)
  assert.ok(wild.layers[0].motion.flicker.rate <= 3, 'flicker is capped for photosensitivity')

  // planner never throws on junk and always yields a visible fallback
  for (const junk of [null, undefined, 'text', 42, [], {}, { kind: 'cards' }, { palette: 'nope', layers: 'nope' }]) {
    const planned = planExpressionV3(junk)
    assert.equal(planned.tier, 'L0')
    assert.ok(planned.palette && planned.palette.core, 'fallback palette is always present')
  }

  // malformed nested data is clamped, not fatal
  const harsh = planExpressionV3({
    kind: 'mood',
    intensity: 5,
    variation: 9,
    seed: -3,
    layers: Array.from({ length: 12 }, (_, index) => ({
      primitive: index === 0 ? 'particles' : 'blob',
      count: 99,
      size: -4,
      opacity: 7,
      motion: { flicker: { rate: 9, depth: 9 }, bogusMotion: {} },
      relations: [{ type: 'follow', target: 99 }, { type: 'bogus', target: 0 }],
    })),
  })
  assert.equal(harsh.tier, 'L2')
  assert.equal(harsh.layers.length, 8, 'layer budget is enforced')
  assert.equal(harsh.intensity, 1)
  assert.equal(harsh.variation, 1)
  assert.equal(harsh.seed, 0)
  assert.ok(harsh.degradations.some(item => item.reason === 'layer-limit'))
  assert.ok(harsh.layers.every(layer => layer.opacity <= 1 && layer.size >= 0))
  assert.ok(harsh.layers.every(layer => layer.motion.flicker.rate <= 3))
  assert.ok(harsh.degradations.some(item => item.reason === 'unknown-motion'))
  assert.ok(harsh.degradations.some(item => item.reason === 'unknown-relation'))
  assert.ok(harsh.degradations.some(item => item.reason === 'relation-target'))

  // capabilities negotiation: a weak renderer still gets something visible
  const weak = resolveCapabilities({ primitives: ['blob'], motions: ['breath'], relations: [], features: [] })
  const weakPlan = planExpressionV3(loaded.symbolic, weak)
  assert.ok(weakPlan.layers.length > 0)
  assert.ok(weakPlan.layers.every(layer => layer.primitive === 'blob'))
  assert.equal(weakPlan.tier, 'L2')
  const noVariation = planExpressionV3(loaded.lyrical, resolveCapabilities({ features: ['macros'] }))
  assert.equal(noVariation.variation, 0)
  assert.ok(noVariation.degradations.some(item => item.reason === 'variation-unsupported'))
  assert.equal(noVariation.afterglow, null)

  // keyframes must contain at least two usable frames
  const single = planExpressionV3({ kind: 'mood', keyframes: [{ at: 0, values: { scale: 1 } }] })
  assert.equal(single.keyframes, null)
  assert.ok(single.degradations.some(item => item.reason === 'keyframes-insufficient'))
}

// --- signature viewer chips ---------------------------------------------------
{
  const entries = [
    { name: '专注', palette: { core: '#e8d9ff' } },
    { name: '专注', palette: { core: '#111111' } },
    { name: '  ', palette: {} },
    { name: '调试紧', palette: { core: 'not-a-colour' } },
    { name: '被看穿' },
    null,
  ]
  const chips = signatureChips(entries)
  assert.deepEqual(chips.map(chip => chip.name), ['专注', '调试紧', '被看穿'])
  assert.equal(chips[0].core, '#e8d9ff')
  assert.equal(chips[1].core, '#9a7aa6', 'invalid colours fall back to the default')
  assert.equal(chips[0].form, undefined, 'no form label without a form')
  const withForms = signatureChips([{ name: '雾里', form: 'fog' }, { name: '雨停', form: 'rain' }])
  assert.equal(withForms[0].form, '雾')
  assert.equal(withForms[1].form, '雨')
  assert.equal(signatureChips('nope').length, 0)
  assert.equal(signatureChips(entries, 1).length, 1)
  const many = Array.from({ length: 20 }, (_, index) => ({ name: 'e' + index }))
  assert.equal(signatureChips(many).length, SIGNATURE_VIEW_LIMIT)
}

// --- bottom stack layout invariants (overlap / hit-target bug class) ---------
{
  assert.equal(TIMELINE_LAYOUT.dotHitSize >= 24, true, 'dot hit target must be at least 24px')
  assert.equal(TIMELINE_LAYOUT.dotVisualSize < TIMELINE_LAYOUT.dotHitSize, true)
  assert.equal(TIMELINE_LAYOUT.nearBottomThreshold, 48, 'near-bottom threshold matches the client')

  const rows = timelineRowRects({ dotCount: 8 })
  assert.deepEqual(rows.map(row => row.id), ['dots', 'hint'])
  assert.equal(rows[0].bottom, TIMELINE_LAYOUT.bottomOffset)
  for (let index = 1; index < rows.length; index += 1) {
    assert.ok(rows[index].bottom >= rows[index - 1].top, 'stack rows must not overlap')
  }
  const dots = rows.find(row => row.id === 'dots')
  assert.equal(dots.height, TIMELINE_LAYOUT.dotHitSize, 'dots row is the hit-target height')

  const noDots = timelineRowRects({ dotCount: 0 })
  assert.equal(noDots.some(row => row.id === 'dots'), false, 'no dots row without expressed turns')
  const compact = timelineRowRects({ dotCount: 3, hintHeight: 0 })
  assert.equal(compact.some(row => row.id === 'hint'), false)
}

// --- client.js parity (the zero-build copy must not silently drift) ----------
{
  const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(client.includes('.slice(-8)'), 'client applies the same dot limit')
  assert.ok(client.includes("'#9a7aa6'"), 'client applies the same fallback colour')
  assert.ok(client.includes("'data-ai-dream-sentinel'"), 'client marks transcript turns')
  assert.ok(client.includes("block: 'center'"), 'client anchors jumps the same way')
  assert.ok(client.includes('prefers-reduced-motion'), 'client honours reduced motion')
  assert.ok(client.includes('width: 24'), 'client keeps the 24px dot hit area')
  assert.ok(client.includes('height: 24'), 'client keeps the reserved hint height')
  assert.equal(TIMELINE_LAYOUT.hintReservedHeight, 24, 'hint row keeps a 24px target height')
  assert.ok(client.includes('gap: 2'), 'client keeps the compact dot gap')
  assert.ok(client.includes('scrollHeight - 48'), 'client keeps the near-bottom threshold')
  assert.ok(client.includes('ai-dream:onboarded:v1'), 'client keeps the onboarding flag key')
  assert.ok(client.includes('data-ai-dream-onboarding'), 'client keeps the onboarding hook')
  assert.ok(client.includes("role: 'toolbar'"), 'client groups the dots as a toolbar')
  assert.ok(client.includes('aria-orientation'), 'client exposes the toolbar orientation')
  assert.ok(client.includes('aria-keyshortcuts'), 'client advertises the Esc shortcut')
  assert.ok(client.includes("aria-live"), 'client announces replay state')
  assert.ok(client.includes('tabIndex'), 'client uses roving tabindex for the dots')
  assert.ok(client.includes('最近几轮情绪，点击回看'), 'client keeps the dots group label')
  assert.ok(client.includes('width: 11'), 'client keeps the 11px visual dot')
  assert.ok(client.includes('等待 AI 的第一次表达'), 'client keeps the empty-state title')
  assert.ok(client.includes('AI 会随对话自行决定何时亮起画布'), 'client keeps the empty-state hint')
  assert.ok(client.includes('data-ai-dream-empty'), 'client keeps the empty-state hook')
  assert.ok(client.includes('data-ai-dream-signature-btn'), 'client keeps the signature pill hook')
  assert.ok(client.includes('data-ai-dream-signature-panel'), 'client keeps the signature panel hook')
  assert.ok(client.includes('情绪词表'), 'client keeps the user-facing signature wording')
  assert.ok(client.includes('PARTIAL_MARK'), 'client keeps the streaming marker')
  assert.ok(client.includes('extractPartialCanvas'), 'client keeps the partial fence extractor')
  assert.ok(client.includes('parsePartialMood'), 'client keeps the partial mood parser')
  assert.ok(client.includes('nextDotTurn'), 'client keeps the dot keyboard navigation')
  assert.ok(client.includes('data-ai-dream-hint'), 'client keeps the replay hint hook for Esc')
  assert.ok(client.includes('rain: 26'), 'client keeps the rain blur value')
  assert.ok(client.includes('fog: 72'), 'client keeps the fog blur value')
  assert.ok(client.includes('color-mix'), 'client keeps the softened weather gradients')
  assert.ok(client.includes('FORM_LABELS'), 'client keeps the Chinese form labels')
  assert.ok(client.includes('data-ai-dream-streaming'), 'client keeps the streaming indicator hook')
  assert.ok(client.includes('data-ai-dream-partial'), 'client exposes the partial flag')
  assert.doesNotMatch(client, /calibration|intensityBias|__AI_DREAM_|data-ai-dream-(sync|calib)|不像|再强一点|再淡一点|同步给 AI/i)
  assert.ok(client.includes('planExpressionV3(parsed)'), 'client keeps the v3 client planner')
  assert.ok(client.includes('data-ai-dream-v3'), 'client keeps the v3 scene hook')
  assert.ok(client.includes('V3Scene'), 'client renders v3 layers')
  assert.ok(client.includes('sampleMotionV3') && client.includes('applyRelationsV3(layers, t,'), 'client keeps the v3 animation samplers')
  assert.ok(client.includes('data-ai-dream-v3-animated'), 'client flags animated v3 scenes')
  assert.ok(client.includes('data-ai-dream-v3-fading'), 'client cross-fades between v3 plans')
  assert.ok(client.includes('v3LayerNode'), 'client keeps the v3 layer renderer helper')
  assert.ok(client.includes('directionTransformV3(layer)'), 'client applies the direction primitives')
  assert.ok(client.includes('data-ai-dream-v3-gloss'), 'client renders the gloss highlight')
  assert.ok(client.includes('data-ai-dream-v3-afterglow'), 'client honours afterglow')
  assert.ok(client.includes('data-ai-dream-form'), 'client exposes the rendered form')
}

console.log('renderer core checks OK')
