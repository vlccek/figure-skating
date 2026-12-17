import type { BodyKey, FootKey, MoveSpec } from '@/utils/footworkBuilder'

/**
 * Figure-skating elements. Geometry (lobe radii, timing of the rise, the turn and the
 * check, take-off and landing edges) follows the coach-verified rigs of the Field Guide
 * to Figure Skating (figureskating.guide, CC BY-SA 4.0), re-authored for this builder.
 *
 * Conventions: path frame `n` < 0 = toward the skater's left of travel. A one-foot
 * skating blade sits almost under the hip (|n| ≈ 4) on its own side of the body: a
 * forward left edge at n ≈ −4, a backward left edge at n ≈ +4, a backward right edge at
 * n ≈ −4. Two-foot stances use n ≈ ±12. All jumps and spins rotate anticlockwise.
 */

interface CuspOptions {
  /** Time of the apex. */
  t: number
  /** Half-width of the turn window (normalised time). */
  w: number
  /** Lateral offset of the blade before, at and after the apex. */
  nIn: number
  nApex: number
  nOut: number
  /** Toe yaw before and after the turn (path frame). */
  yawIn: number
  yawOut: number
  /** Edge held into the apex and out of it. */
  edgeIn: 'O' | 'I'
  edgeOut: 'O' | 'I'
}

/**
 * Foot keys that carve the cusp of a one-foot turn (three, bracket, rocker, counter)
 * centred at `t`. The blade is carried out to `nApex` and back on a pointed, not
 * rounded, profile while the toe turns from `yawIn` to `yawOut`; the edge is pinned on
 * either side of the apex (the cusp's own sharp curvature would otherwise flash the
 * opposite label) and handed back to the derivation at `t + 1.6·w`.
 */
function cusp(o: CuspOptions): FootKey[] {
  const yaw = (f: number): number => o.yawIn + (o.yawOut - o.yawIn) * f
  const into = (f: number): number => o.nIn + (o.nApex - o.nIn) * f
  const outOf = (f: number): number => o.nOut + (o.nApex - o.nOut) * f
  return [
    { t: o.t - o.w, n: o.nIn, yaw: o.yawIn, edge: o.edgeIn },
    { t: o.t - 0.5 * o.w, n: into(0.18), yaw: yaw(0.1) },
    { t: o.t - 0.15 * o.w, n: into(0.75), yaw: yaw(0.36) },
    { t: o.t, n: o.nApex, yaw: yaw(0.56), edge: o.edgeOut },
    { t: o.t + 0.15 * o.w, n: outOf(0.75), yaw: yaw(0.68) },
    { t: o.t + 0.5 * o.w, n: outOf(0.18), yaw: yaw(0.9) },
    { t: o.t + o.w, n: o.nOut, yaw: o.yawOut },
    { t: o.t + 1.6 * o.w, edge: 'auto' },
  ]
}

/**
 * Body keys of a single-rotation jump's flight and RBO landing (anticlockwise),
 * starting from the take-off key at `t0` and touching down at `t1`. The hips count
 * the rotation without wrapping and stay at −540 after the landing.
 */
function singleJumpBody(t0: number, t1: number): BodyKey[] {
  const at = (f: number): number => t0 + (t1 - t0) * f
  return [
    { t: at(0.2), hipYaw: -250, shoulderYaw: -290, rise: 24 },
    { t: at(0.5), hipYaw: -390, shoulderYaw: -396, rise: 38 },
    { t: at(0.8), hipYaw: -500, shoulderYaw: -492, rise: 20 },
    { t: t1, hipYaw: -540, shoulderYaw: -522, rise: 2 },
    { t: t1 + 0.05, hipYaw: -540, shoulderYaw: -514, rise: -18 },
    { t: t1 + 0.16, hipYaw: -540, shoulderYaw: -510, rise: -10 },
    { t: 1, hipYaw: -540, shoulderYaw: -516, rise: -2 },
  ]
}

/** Right foot landing a jump on RBO at `t1` (anticlockwise, hips at −540). */
function rboLanding(t1: number): FootKey[] {
  return [
    { t: t1 - 0.015, a: 0, n: 5, lift: 14 },
    { t: t1, frame: 'path', a: 0, n: -4, yaw: -540, lift: 0, contact: 'blade', edge: 'O' },
    { t: t1 + 0.06, edge: 'auto' },
    { t: 1, n: -4, yaw: -540 },
  ]
}

/** Left free leg after an RBO landing: drawn back, extended behind the body. */
function freeLegAfterLanding(t1: number): FootKey[] {
  return [
    { t: t1 - 0.015, a: -14, n: -8, lift: 28 },
    { t: t1 + 0.04, a: -38, n: -10, lift: 22 },
    { t: 1, a: -45, n: -10, lift: 24 },
  ]
}

/**
 * Free leg carried through a one-foot turn whose cusp is at `t` (hips turning over
 * `t ± w`). `s` is +1 for a right free leg, −1 for a left one. The free foot is held
 * just behind the skating heel, over the tracing (2 cm toward the skating side of the hip
 * centre), and drawn in close before the turn. Because it sits on the tracing rather than
 * beside it, it pivots with the hips and the skating foot as one piece and stays on the
 * line of the tracing — behind the skating foot going in, ahead of it (behind the body)
 * coming out — instead of jumping from one side of the skating foot to the other.
 */
function freeLegThroughTurn(s: 1 | -1, t: number, w: number, from = 0): FootKey[] {
  return [
    { t: from, frame: 'body', a: -40, n: 0, yaw: 0, lift: 16, contact: 'air' },
    { t: t - 7 * w, a: -28, n: -2 * s, lift: 14 },
    { t: t - w, a: -19, n: -2 * s, lift: 18 },
    { t: t + w, a: -19, n: -2 * s, lift: 18 },
    { t: t + 6 * w, a: -30, n: -1 * s, lift: 18 },
  ]
}

const threeTurn: MoveSpec = {
  trickId: 'three-turn',
  title: 'Trojkový obrat (LVven → LZdov)',
  source: 'figureskating-guide',
  notes: 'Levá vnější vpřed → obrat o 180° na jedné noze po směru oblouku → levá vnitřní vzad. Hrot stopy míří do středu kruhu.',
  durationSec: 4.4,
  path: [{ kind: 'arc', radius: 300, turn: -150, time: 1 }],
  body: [
    { t: 0, hipYaw: 0, shoulderYaw: -10, rise: 0 },
    { t: 0.3, hipYaw: 0, shoulderYaw: -32, rise: -12 },
    { t: 0.465, hipYaw: -2, shoulderYaw: -40, rise: -2 },
    { t: 0.535, hipYaw: -178, shoulderYaw: -150, rise: -6 },
    { t: 0.75, hipYaw: -178, shoulderYaw: -160, rise: -10 },
    { t: 1, hipYaw: -180, shoulderYaw: -165, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.501, w: 0.035, nIn: -4, nApex: -14, nOut: 4, yawIn: 0, yawOut: -180, edgeIn: 'O', edgeOut: 'I' }),
    { t: 1, n: 4, yaw: -180 },
  ],
  right: [...freeLegThroughTurn(1, 0.5, 0.035), { t: 1, a: -40, n: 2, lift: 20 }],
  phases: [
    { label: 'Nájezd po vnější hraně', startT: 0, endT: 0.3, cue: 'Jeď čistým obloukem na levé vnější hraně vpřed, volná noha za tělem.' },
    { label: 'Natočení ramen', startT: 0.3, endT: 0.465, cue: 'Pokrč koleno a natoč ramena do kruhu, volný bok drž vzadu.' },
    { label: 'Obrat o 180°', startT: 0.465, endT: 0.535, cue: 'Zvedni se a otoč nůž na přední části o 180° po směru oblouku — hrot stopy míří do středu kruhu.' },
    { label: 'Výjezd vzad', startT: 0.535, endT: 1, cue: 'Zkontroluj ramena proti rotaci, pokrč koleno a vyjeď na levé vnitřní hraně vzad.' },
  ],
}

const waltzJump: MoveSpec = {
  trickId: 'waltz-jump',
  title: 'Kadet (LVven → ½ otáčky → PZven)',
  source: 'figureskating-guide',
  notes: 'Odraz z levé vnější hrany vpřed, půl otáčky proti směru hodinových ručiček, doskok na pravou vnější hranu vzad.',
  durationSec: 5.6,
  path: [
    { kind: 'arc', radius: 230, turn: -95, time: 0.32 },
    { kind: 'line', len: 110, time: 0.12 },
    { kind: 'arc', radius: 260, turn: -55, time: 0.2 },
    { kind: 'arc', radius: 300, turn: -60, time: 0.36 },
  ],
  body: [
    { t: 0, hipYaw: 8, shoulderYaw: 24, rise: 0 },
    { t: 0.14, hipYaw: 6, shoulderYaw: 20, rise: -16 },
    { t: 0.25, hipYaw: 2, shoulderYaw: 10, rise: -10 },
    { t: 0.3, hipYaw: -8, shoulderYaw: -2, rise: 4 },
    { t: 0.32, hipYaw: -26, shoulderYaw: -18, rise: 12 },
    { t: 0.36, hipYaw: -70, shoulderYaw: -56, rise: 34 },
    { t: 0.39, hipYaw: -110, shoulderYaw: -98, rise: 38 },
    { t: 0.42, hipYaw: -158, shoulderYaw: -142, rise: 20 },
    { t: 0.44, hipYaw: -180, shoulderYaw: -162, rise: 2 },
    { t: 0.55, hipYaw: -180, shoulderYaw: -152, rise: -18 },
    { t: 0.7, hipYaw: -180, shoulderYaw: -150, rise: -10 },
    { t: 1, hipYaw: -180, shoulderYaw: -158, rise: -2 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    { t: 0.2, edge: 'O' },
    { t: 0.3, n: -4, yaw: 0 },
    { t: 0.32, frame: 'body', a: 0, n: -6, yaw: 0, lift: 10, contact: 'air' },
    { t: 0.345, a: -2, n: -7, lift: 32 },
    { t: 0.375, a: -4, n: -8, lift: 42 },
    { t: 0.4, a: -10, n: -9, lift: 38 },
    { t: 0.42, a: -20, n: -10, lift: 30 },
    { t: 0.48, a: -40, n: -10, lift: 24 },
    { t: 1, a: -48, n: -10, lift: 26 },
  ],
  right: [
    { t: 0, frame: 'body', a: -46, n: 8, yaw: 0, lift: 26, contact: 'air' },
    { t: 0.14, a: -50, n: 8, lift: 16 },
    { t: 0.25, a: 0, n: 10, lift: 8 },
    { t: 0.3, a: 42, n: 8, lift: 55 },
    { t: 0.32, a: 40, n: 6, lift: 62 },
    { t: 0.36, a: 22, n: 6, lift: 60 },
    { t: 0.39, a: 4, n: 6, lift: 46 },
    { t: 0.425, a: 0, n: 5, lift: 16 },
    { t: 0.44, frame: 'path', a: 0, n: -4, yaw: -180, lift: 0, contact: 'blade', edge: 'O' },
    { t: 0.5, edge: 'auto' },
    { t: 1, n: -4, yaw: -180 },
  ],
  phases: [
    { label: 'Nájezd', startT: 0, endT: 0.14, cue: 'Levá vnější hrana vpřed, ramena drží oblouk, volná noha za tělem.' },
    { label: 'Pokrčení a švih', startT: 0.14, endT: 0.3, cue: 'Pokrč koleno a protáhni volnou pravou nohu nízko dopředu.' },
    { label: 'Let – ½ otáčky', startT: 0.3, endT: 0.44, cue: 'Odraz z hrany (ne ze zoubku), nohy se ve vzduchu míjí, otočka o 180°.' },
    { label: 'Doskok', startT: 0.44, endT: 0.6, cue: 'Dopadni na špičku pravé brusle, převal se na pravou vnější vzad a pokrč koleno.' },
    { label: 'Výjezd', startT: 0.6, endT: 1, cue: 'Volná noha natažená vzadu, paže otevřené, drž hranu.' },
  ],
}

// Salchow and flip share the entry (LFO three turn onto a long LBI) and the landing.
const SALCHOW_PATH: MoveSpec['path'] = [
  { kind: 'arc', radius: 280, turn: -55, time: 0.2 },
  { kind: 'arc', radius: 280, turn: -8, time: 0.04 },
  { kind: 'arc', radius: 240, turn: -70, time: 0.2 },
  { kind: 'arc', radius: 190, turn: -50, time: 0.14 },
  { kind: 'line', len: 80, time: 0.08 },
  { kind: 'arc', radius: 260, turn: -50, time: 0.16 },
  { kind: 'arc', radius: 300, turn: -45, time: 0.18 },
]
const ENTRY_THREE_BODY: BodyKey[] = [
  { t: 0, hipYaw: 0, shoulderYaw: -10, rise: 0 },
  { t: 0.12, hipYaw: 0, shoulderYaw: -30, rise: -12 },
  { t: 0.198, hipYaw: -2, shoulderYaw: -38, rise: -2 },
  { t: 0.242, hipYaw: -178, shoulderYaw: -155, rise: -6 },
  { t: 0.32, hipYaw: -178, shoulderYaw: -160, rise: -6 },
]
const ENTRY_THREE_LEFT: FootKey[] = [
  { t: 0, n: -4, yaw: 0, contact: 'blade' },
  ...cusp({ t: 0.22, w: 0.022, nIn: -4, nApex: -14, nOut: 4, yawIn: 0, yawOut: -180, edgeIn: 'O', edgeOut: 'I' }),
  { t: 0.44, n: 4, yaw: -180 },
  { t: 0.5, edge: 'I' },
  { t: 0.56, n: 4, yaw: -180 },
  { t: 0.58, frame: 'body', a: 0, n: -4, yaw: 0, lift: 6, contact: 'air' },
  { t: 0.62, a: 0, n: -6, lift: 40 },
  ...freeLegAfterLanding(0.66),
]
const ENTRY_THREE_FREE: FootKey[] = [...freeLegThroughTurn(1, 0.22, 0.022), { t: 0.36, a: -42, n: 10, lift: 18 }]

const salchowJump: MoveSpec = {
  trickId: 'salchow-jump',
  title: 'Salchow (LVven trojka → LZdov → 1 otáčka → PZven)',
  source: 'figureskating-guide',
  notes: 'Trojkou z levé vnější vpřed na levou vnitřní vzad, volná noha široce kolem, odraz z hrany bez zoubku, jedna otáčka, doskok na pravou vnější vzad.',
  durationSec: 7,
  path: SALCHOW_PATH,
  body: [
    ...ENTRY_THREE_BODY,
    { t: 0.44, hipYaw: -180, shoulderYaw: -166, rise: -10 },
    { t: 0.47, hipYaw: -180, shoulderYaw: -168, rise: -18 },
    { t: 0.515, hipYaw: -186, shoulderYaw: -200, rise: -16 },
    { t: 0.555, hipYaw: -196, shoulderYaw: -236, rise: -8 },
    { t: 0.58, hipYaw: -202, shoulderYaw: -256, rise: 4 },
    ...singleJumpBody(0.58, 0.66),
  ],
  left: ENTRY_THREE_LEFT,
  right: [
    ...ENTRY_THREE_FREE,
    { t: 0.47, a: -52, n: 14, lift: 12 },
    { t: 0.515, a: -8, n: 44, lift: 14 },
    { t: 0.555, a: 32, n: 18, lift: 30 },
    { t: 0.58, a: 30, n: 12, lift: 45 },
    { t: 0.6, a: 10, n: 8, lift: 50 },
    { t: 0.62, a: 2, n: 6, lift: 48 },
    ...rboLanding(0.66),
  ],
  phases: [
    { label: 'Nájezd a trojka', startT: 0, endT: 0.25, cue: 'Levá vnější vpřed, ramena do kruhu, trojkou přejdi na levou vnitřní hranu vzad.' },
    { label: 'Hrana vzad', startT: 0.25, endT: 0.47, cue: 'Zkontroluj ramena, volnou nohu drž vzadu a nech levou vnitřní hranu kreslit klidný oblouk.' },
    { label: 'Švih volné nohy', startT: 0.47, endT: 0.58, cue: 'Hluboko v koleni veď pravou nohu širokým obloukem kolem a dopředu, pravé rameno zůstává vpředu.' },
    { label: 'Odraz a otáčka', startT: 0.58, endT: 0.66, cue: 'Propni levou nohu z hrany bez zoubku, sbal paže a protoč celou otáčku.' },
    { label: 'Doskok a výjezd', startT: 0.66, endT: 1, cue: 'Dopadni na špičku pravé brusle do pokrčeného kolene a vyjeď na pravé vnější vzad, levá noha natažená vzadu.' },
  ],
}

const toeLoopJump: MoveSpec = {
  trickId: 'toe-loop-jump',
  title: 'Toeloop (PVdov trojka → PZven + levý zoubek → 1 otáčka → PZven)',
  source: 'figureskating-guide',
  notes: 'Trojkou z pravé vnitřní vpřed na pravou vnější vzad, levý zoubek zapíchnutý daleko za tělem, přeskok přes zoubek, jedna otáčka, doskok na pravou vnější vzad.',
  durationSec: 7,
  path: [
    { kind: 'arc', radius: 280, turn: -55, time: 0.2 },
    { kind: 'arc', radius: 280, turn: -8, time: 0.04 },
    { kind: 'arc', radius: 250, turn: -80, time: 0.24 },
    { kind: 'arc', radius: 200, turn: -35, time: 0.1 },
    { kind: 'line', len: 80, time: 0.08 },
    { kind: 'arc', radius: 260, turn: -50, time: 0.16 },
    { kind: 'arc', radius: 300, turn: -45, time: 0.18 },
  ],
  body: [
    ...ENTRY_THREE_BODY,
    { t: 0.43, hipYaw: -176, shoulderYaw: -162, rise: -6 },
    { t: 0.49, hipYaw: -176, shoulderYaw: -168, rise: -16 },
    { t: 0.525, hipYaw: -178, shoulderYaw: -184, rise: -15 },
    { t: 0.54, hipYaw: -180, shoulderYaw: -196, rise: -14 },
    { t: 0.58, hipYaw: -198, shoulderYaw: -250, rise: 4 },
    ...singleJumpBody(0.58, 0.66),
  ],
  left: [
    ...freeLegThroughTurn(-1, 0.22, 0.022),
    { t: 0.33, a: -38, n: -8, lift: 20 },
    { t: 0.43, a: -42, n: -8, lift: 20 },
    { t: 0.49, a: -54, n: -10, lift: 14 },
    { t: 0.525, a: -54, n: -2, yaw: -10, lift: 3 },
    { t: 0.54, a: -54, n: -2, yaw: -25, lift: 0, contact: 'pick', pin: true },
    { t: 0.58, a: -6, n: -6, yaw: 0, lift: 20, contact: 'air' },
    { t: 0.62, a: -2, n: -6, lift: 46 },
    ...freeLegAfterLanding(0.66),
  ],
  right: [
    { t: 0, n: 4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.22, w: 0.022, nIn: 4, nApex: -8, nOut: -4, yawIn: 0, yawOut: -180, edgeIn: 'I', edgeOut: 'O' }),
    { t: 0.48, n: -4, yaw: -180 },
    { t: 0.5, edge: 'O' },
    { t: 0.56, n: -4, yaw: -180 },
    { t: 0.58, frame: 'body', a: 0, n: 4, yaw: 0, lift: 6, contact: 'air' },
    { t: 0.62, a: 2, n: 6, lift: 48 },
    ...rboLanding(0.66),
  ],
  phases: [
    { label: 'Nájezd a trojka', startT: 0, endT: 0.25, cue: 'Pravá vnitřní vpřed, trojkou se obrať na pravou vnější hranu vzad.' },
    { label: 'Hrana vzad', startT: 0.25, endT: 0.49, cue: 'Drž pravou vnější hranu vzad, levá noha natažená vzadu, ramena zkontrolovaná.' },
    { label: 'Zapíchnutí zoubku', startT: 0.49, endT: 0.58, cue: 'Pokrč pravé koleno a zapíchni levý zoubek daleko za sebe — boky přejedou nad zoubek.' },
    { label: 'Přeskok a otáčka', startT: 0.58, endT: 0.66, cue: 'Přeskoč přes levý zoubek, sbal paže a protoč celou otáčku.' },
    { label: 'Doskok a výjezd', startT: 0.66, endT: 1, cue: 'Dopadni na pravou vnější hranu vzad do pokrčeného kolene, levá noha jde dozadu.' },
  ],
}

const loopJump: MoveSpec = {
  trickId: 'loop-jump',
  title: 'Rittberger (PZven → 1 otáčka → PZven)',
  source: 'figureskating-guide',
  notes: 'Nájezd na pravé vnější vzad s levou nohou zkříženou vpředu, odraz z hrany bez zoubku, jedna otáčka, doskok na tutéž pravou vnější vzad.',
  durationSec: 5.6,
  path: [
    { kind: 'arc', radius: 250, turn: -80, time: 0.3 },
    { kind: 'arc', radius: 190, turn: -45, time: 0.16 },
    { kind: 'line', len: 90, time: 0.09 },
    { kind: 'arc', radius: 260, turn: -50, time: 0.2 },
    { kind: 'arc', radius: 300, turn: -45, time: 0.25 },
  ],
  body: [
    { t: 0, hipYaw: -178, shoulderYaw: -166, rise: -4 },
    { t: 0.18, hipYaw: -178, shoulderYaw: -170, rise: -6 },
    { t: 0.32, hipYaw: -176, shoulderYaw: -168, rise: -18 },
    { t: 0.43, hipYaw: -192, shoulderYaw: -222, rise: -6 },
    { t: 0.46, hipYaw: -202, shoulderYaw: -256, rise: 4 },
    ...singleJumpBody(0.46, 0.55),
  ],
  left: [
    { t: 0, frame: 'body', a: 30, n: 2, yaw: 0, lift: 18, contact: 'air' },
    { t: 0.18, a: 28, n: 4, lift: 18 },
    { t: 0.32, a: 30, n: 6, lift: 16 },
    { t: 0.43, a: 26, n: 2, lift: 30 },
    { t: 0.46, a: 18, n: -2, lift: 44 },
    { t: 0.5, a: 0, n: -6, lift: 48 },
    ...freeLegAfterLanding(0.55),
  ],
  right: [
    { t: 0, n: -4, yaw: -180, contact: 'blade' },
    { t: 0.38, edge: 'O' },
    { t: 0.44, n: -4, yaw: -180 },
    { t: 0.46, frame: 'body', a: 0, n: 4, yaw: 0, lift: 6, contact: 'air' },
    { t: 0.5, a: 2, n: 6, lift: 48 },
    ...rboLanding(0.55),
  ],
  phases: [
    { label: 'Nájezd vzad', startT: 0, endT: 0.18, cue: 'Jeď na pravé vnější hraně vzad, levá noha zkřížená vpředu, ramena zkontrolovaná.' },
    { label: 'Pokrčení', startT: 0.18, endT: 0.43, cue: 'Hluboko pokrč pravé koleno, zkřížení drž pevné a sedni do hrany.' },
    { label: 'Odraz z hrany', startT: 0.43, endT: 0.47, cue: 'Odraz se z pravé vnější hrany bez zoubku, ramena začínají otáčku.' },
    { label: 'Otáčka', startT: 0.47, endT: 0.55, cue: 'Sbal paže, nohy u sebe, protoč celou otáčku.' },
    { label: 'Doskok a výjezd', startT: 0.55, endT: 1, cue: 'Dopadni na tutéž pravou vnější hranu vzad a rozbal paže, levá noha dozadu.' },
  ],
}

const flipJump: MoveSpec = {
  trickId: 'flip-jump',
  title: 'Flip (LVven trojka → LZdov + pravý zoubek → 1 otáčka → PZven)',
  source: 'figureskating-guide',
  notes: 'Trojkou na levou vnitřní vzad, pravý zoubek zapíchnutý za levou patou, odraz, jedna otáčka, doskok na pravou vnější vzad.',
  durationSec: 7,
  path: SALCHOW_PATH,
  body: [
    ...ENTRY_THREE_BODY,
    { t: 0.44, hipYaw: -180, shoulderYaw: -166, rise: -10 },
    { t: 0.49, hipYaw: -180, shoulderYaw: -170, rise: -16 },
    { t: 0.525, hipYaw: -178, shoulderYaw: -184, rise: -15 },
    { t: 0.54, hipYaw: -180, shoulderYaw: -196, rise: -14 },
    { t: 0.58, hipYaw: -198, shoulderYaw: -250, rise: 4 },
    ...singleJumpBody(0.58, 0.66),
  ],
  left: ENTRY_THREE_LEFT,
  right: [
    ...ENTRY_THREE_FREE,
    { t: 0.49, a: -50, n: 10, lift: 14 },
    { t: 0.525, a: -50, n: 10, yaw: 10, lift: 3 },
    { t: 0.54, a: -50, n: 10, yaw: 25, lift: 0, contact: 'pick', pin: true },
    { t: 0.58, a: 6, n: 6, yaw: 0, lift: 20, contact: 'air' },
    { t: 0.62, a: 2, n: 6, lift: 48 },
    ...rboLanding(0.66),
  ],
  phases: [
    { label: 'Nájezd a trojka', startT: 0, endT: 0.25, cue: 'Levá vnější vpřed, trojkou se obrať na levou vnitřní hranu vzad.' },
    { label: 'Hrana vzad', startT: 0.25, endT: 0.49, cue: 'Drž levou vnitřní hranu vzad, pravou nohu natáhni rovně za sebe.' },
    { label: 'Zapíchnutí zoubku', startT: 0.49, endT: 0.58, cue: 'Pokrč levé koleno a zapíchni pravý zoubek za levou patu, ne křížem za ni.' },
    { label: 'Odraz a otáčka', startT: 0.58, endT: 0.66, cue: 'Propni odraz přes pravý zoubek, sbal paže a protoč celou otáčku.' },
    { label: 'Doskok a výjezd', startT: 0.66, endT: 1, cue: 'Dopadni na pravou vnější hranu vzad do pokrčeného kolene a kontrolovaně vyjeď.' },
  ],
}

const lutzJump: MoveSpec = {
  trickId: 'lutz-jump',
  title: 'Lutz (LZven + pravý zoubek → 1 otáčka proti oblouku → PZven)',
  source: 'original',
  notes: 'Dlouhý mělký oblouk na levé vnější vzad (po směru hodinových ručiček), ramena drží proti oblouku, pravý zoubek zapíchnutý daleko za tělem na prodloužení stopy, odraz a jedna otáčka proti směru nájezdu, doskok na pravou vnější vzad.',
  durationSec: 6.4,
  path: [
    { kind: 'arc', radius: 420, turn: 34, time: 0.36 },
    { kind: 'arc', radius: 320, turn: 22, time: 0.22 },
    { kind: 'line', len: 80, time: 0.08 },
    { kind: 'arc', radius: 260, turn: -50, time: 0.16 },
    { kind: 'arc', radius: 300, turn: -45, time: 0.18 },
  ],
  body: [
    // Backward; the shoulders are held clockwise of the hips (against the jump's rotation).
    { t: 0, hipYaw: -180, shoulderYaw: -164, rise: -4 },
    { t: 0.3, hipYaw: -180, shoulderYaw: -150, rise: -8 },
    { t: 0.49, hipYaw: -180, shoulderYaw: -152, rise: -16 },
    { t: 0.525, hipYaw: -180, shoulderYaw: -172, rise: -15 },
    { t: 0.54, hipYaw: -182, shoulderYaw: -192, rise: -14 },
    { t: 0.58, hipYaw: -198, shoulderYaw: -250, rise: 4 },
    ...singleJumpBody(0.58, 0.66),
  ],
  left: [
    { t: 0, n: 4, yaw: -180, contact: 'blade', edge: 'O' },
    { t: 0.56, n: 4, yaw: -180 },
    { t: 0.58, frame: 'body', a: 0, n: -4, yaw: 0, lift: 6, contact: 'air' },
    { t: 0.62, a: 0, n: -6, lift: 40 },
    ...freeLegAfterLanding(0.66),
  ],
  right: [
    { t: 0, frame: 'body', a: -40, n: 10, yaw: 0, lift: 16, contact: 'air' },
    { t: 0.36, a: -44, n: 10, lift: 18 },
    { t: 0.49, a: -56, n: 8, lift: 14 },
    { t: 0.525, a: -58, n: 6, yaw: 8, lift: 3 },
    { t: 0.54, a: -58, n: 6, yaw: 20, lift: 0, contact: 'pick', pin: true },
    { t: 0.58, a: 6, n: 6, yaw: 0, lift: 20, contact: 'air' },
    { t: 0.62, a: 2, n: 6, lift: 48 },
    ...rboLanding(0.66),
  ],
  phases: [
    { label: 'Nájezd vzad', startT: 0, endT: 0.3, cue: 'Dlouhý mělký oblouk na levé vnější hraně vzad, pravá noha natažená vzadu.' },
    { label: 'Hrana a ramena', startT: 0.3, endT: 0.49, cue: 'Levé rameno vzadu, pravá paže vpředu — ramena drž proti oblouku a hranu nepřetoč na vnitřní.' },
    { label: 'Zapíchnutí zoubku', startT: 0.49, endT: 0.58, cue: 'Pokrč levé koleno a zapíchni pravý zoubek daleko za sebe na prodloužení stopy.' },
    { label: 'Odraz a otáčka', startT: 0.58, endT: 0.66, cue: 'Přes zoubek nahoru a otoč se proti oblouku nájezdu, paže sbal k tělu.' },
    { label: 'Doskok a výjezd', startT: 0.66, endT: 1, cue: 'Dopadni na pravou vnější hranu vzad do pokrčeného kolene, levá noha jde dozadu.' },
  ],
}

const axelJump: MoveSpec = {
  trickId: 'axel-jump',
  title: 'Axel (LVven → 1½ otáčky → PZven)',
  source: 'figureskating-guide',
  notes: 'Jediný skok s odrazem vpřed: z levé vnější vpřed, jedna a půl otáčky proti směru hodinových ručiček, doskok na pravou vnější vzad.',
  durationSec: 5.8,
  path: [
    { kind: 'arc', radius: 230, turn: -95, time: 0.3 },
    { kind: 'line', len: 120, time: 0.15 },
    { kind: 'arc', radius: 260, turn: -55, time: 0.2 },
    { kind: 'arc', radius: 300, turn: -55, time: 0.35 },
  ],
  body: [
    { t: 0, hipYaw: 8, shoulderYaw: 24, rise: 0 },
    { t: 0.14, hipYaw: 6, shoulderYaw: 20, rise: -16 },
    { t: 0.25, hipYaw: 2, shoulderYaw: 10, rise: -10 },
    { t: 0.29, hipYaw: -8, shoulderYaw: -2, rise: 2 },
    { t: 0.31, hipYaw: -26, shoulderYaw: -18, rise: 18 },
    { t: 0.34, hipYaw: -150, shoulderYaw: -150, rise: 34 },
    { t: 0.375, hipYaw: -330, shoulderYaw: -330, rise: 42 },
    { t: 0.41, hipYaw: -470, shoulderYaw: -466, rise: 30 },
    { t: 0.43, hipYaw: -518, shoulderYaw: -502, rise: 14 },
    { t: 0.45, hipYaw: -540, shoulderYaw: -522, rise: 2 },
    { t: 0.52, hipYaw: -540, shoulderYaw: -514, rise: -18 },
    { t: 0.65, hipYaw: -540, shoulderYaw: -510, rise: -10 },
    { t: 1, hipYaw: -540, shoulderYaw: -516, rise: -2 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    { t: 0.2, edge: 'O' },
    { t: 0.28, n: -4, yaw: 0 },
    { t: 0.3, frame: 'body', a: 0, n: -6, yaw: 0, lift: 8, contact: 'air' },
    { t: 0.34, a: -4, n: -6, lift: 40 },
    { t: 0.375, a: 0, n: -5, lift: 52 },
    { t: 0.41, a: 2, n: -6, lift: 44 },
    ...freeLegAfterLanding(0.45),
  ],
  right: [
    { t: 0, frame: 'body', a: -46, n: 8, yaw: 0, lift: 26, contact: 'air' },
    { t: 0.14, a: -50, n: 8, lift: 16 },
    { t: 0.25, a: 0, n: 10, lift: 8 },
    { t: 0.29, a: 42, n: 8, lift: 55 },
    { t: 0.31, a: 38, n: 6, lift: 62 },
    { t: 0.34, a: 4, n: 5, lift: 58 },
    { t: 0.375, a: -2, n: 5, lift: 56 },
    { t: 0.41, a: -2, n: 4, lift: 40 },
    ...rboLanding(0.45),
  ],
  phases: [
    { label: 'Nájezd', startT: 0, endT: 0.14, cue: 'Levá vnější hrana vpřed, pravá noha natažená za tělem, ramena drží oblouk.' },
    { label: 'Pokrčení a švih', startT: 0.14, endT: 0.29, cue: 'Pokrč levé koleno a vyšvihni pravé koleno vpřed a vzhůru.' },
    { label: 'Odraz vpřed', startT: 0.29, endT: 0.33, cue: 'Odraz z vnější hrany přes celý nůž, boky jdou nahoru a dopředu.' },
    { label: '1½ otáčky', startT: 0.33, endT: 0.45, cue: 'Rychle sbal paže a nohy do osy nad pravou nohou a dotoč 540°.' },
    { label: 'Doskok a výjezd', startT: 0.45, endT: 1, cue: 'Dopadni na pravou vnější hranu vzad do hlubokého kolene a vyjeď obloukem.' },
  ],
}

const bunnyHop: MoveSpec = {
  trickId: 'bunny-hop',
  title: 'Zaječí skok',
  source: 'figureskating-guide',
  notes: 'Skluz vpřed na levé noze, odraz přes levý zoubek, krátký let vpřed, doskok na zoubek pravé brusle a přešlápnutí zpět na levou do skluzu.',
  durationSec: 4.4,
  path: [{ kind: 'line', len: 330, time: 1 }],
  body: [
    { t: 0, hipYaw: 0, shoulderYaw: 0, rise: 0 },
    { t: 0.26, rise: -10 },
    { t: 0.35, rise: -8 },
    { t: 0.37, rise: -6 },
    { t: 0.4, rise: 2 },
    { t: 0.455, rise: 16 },
    { t: 0.49, rise: 6 },
    { t: 0.51, rise: -6 },
    { t: 0.55, rise: -12 },
    { t: 0.6, rise: -10 },
    { t: 0.68, rise: -4 },
    { t: 0.84, rise: 0 },
    { t: 1, rise: 0 },
  ],
  left: [
    { t: 0, a: 0, n: -5, yaw: 0, contact: 'blade' },
    { t: 0.26, a: 6 },
    { t: 0.35, a: 10 },
    { t: 0.37, a: 10, contact: 'pick', pin: true },
    { t: 0.4, a: -20, lift: 10, contact: 'air' },
    { t: 0.45, a: -28, lift: 24 },
    { t: 0.49, a: -30, lift: 20 },
    { t: 0.52, a: -24, lift: 16 },
    { t: 0.56, a: 10, lift: 8 },
    { t: 0.59, a: 14, lift: 0, contact: 'blade' },
    { t: 0.68, a: 6 },
    { t: 0.84, a: 0 },
    { t: 1, a: 0 },
  ],
  right: [
    { t: 0, a: -34, n: 9, yaw: 0, lift: 18, contact: 'air' },
    { t: 0.26, a: -38, lift: 14 },
    { t: 0.35, a: 8, lift: 10 },
    { t: 0.37, a: 22, lift: 22 },
    { t: 0.4, a: 36, lift: 34 },
    { t: 0.45, a: 30, lift: 28 },
    { t: 0.49, a: 18, lift: 8 },
    { t: 0.51, a: 8, lift: 0, contact: 'pick', pin: true },
    { t: 0.62, a: -24, lift: 8, contact: 'air' },
    { t: 0.7, a: -32, lift: 14 },
    { t: 0.84, a: -34, lift: 18 },
    { t: 1, a: -34, lift: 18 },
  ],
  phases: [
    { label: 'Skluz na levé', startT: 0, endT: 0.26, cue: 'Jeď rovně vpřed na levé noze, pravá volně za tělem.' },
    { label: 'Pokrčení a švih', startT: 0.26, endT: 0.37, cue: 'Pokrč levé koleno a vyšvihni pravou nohu nízko dopředu.' },
    { label: 'Odraz ze zoubku', startT: 0.37, endT: 0.4, cue: 'Převal se na levý zoubek a odraz se vpřed.' },
    { label: 'Let', startT: 0.4, endT: 0.51, cue: 'Pravá noha natažená vpředu, levá vzadu — krátký skok dopředu, ne nahoru.' },
    { label: 'Doskok na zoubek', startT: 0.51, endT: 0.59, cue: 'Dopadni na pravý zoubek do pokrčeného kolene, levá noha jde dopředu.' },
    { label: 'Přešlápnutí a skluz', startT: 0.59, endT: 1, cue: 'Přenes váhu na levou brusli a pokračuj ve skluzu vpřed.' },
  ],
}

const twoFootSpin: MoveSpec = {
  trickId: 'two-foot-spin',
  title: 'Pirueta na dvou nohách',
  source: 'figureskating-guide',
  notes: 'Couvání po dvou nohách po zužujícím se oblouku proti směru hodinových ručiček, vystředění a otáčení na místě na obou bruslích, výjezd vzad.',
  durationSec: 6,
  path: [
    { kind: 'arc', radius: 110, turn: -180, time: 0.16 },
    { kind: 'arc', radius: 42, turn: -250, time: 0.14 },
    { kind: 'spin', turns: -4, radius: 4, time: 0.46 },
    { kind: 'arc', radius: 80, turn: -150, time: 0.24 },
  ],
  body: [
    { t: 0, hipYaw: -180, shoulderYaw: -166, rise: -4 },
    { t: 0.3, hipYaw: -180, shoulderYaw: -175, rise: -2 },
    { t: 0.4, hipYaw: -180, shoulderYaw: -180, rise: 0 },
    { t: 0.76, hipYaw: -180, shoulderYaw: -180, rise: 0 },
    { t: 0.86, hipYaw: -180, shoulderYaw: -172, rise: -6 },
    { t: 1, hipYaw: -180, shoulderYaw: -168, rise: -4 },
  ],
  left: [
    { t: 0, frame: 'body', a: 0, n: -12, yaw: 0, contact: 'blade' },
    { t: 0.3, a: 0, n: -11 },
    { t: 0.76, a: 0, n: -11 },
    { t: 0.88, a: 0, n: -10 },
    { t: 1, a: 0, n: -8 },
  ],
  right: [
    { t: 0, frame: 'body', a: 0, n: 12, yaw: 0, contact: 'blade' },
    { t: 0.3, a: 0, n: 11 },
    { t: 0.76, a: 0, n: 11, edge: 'O' },
    { t: 0.88, a: 0, n: 12, edge: 'auto' },
    { t: 0.92, a: 16, n: 14, lift: 10, contact: 'air' },
    { t: 1, a: 22, n: 14, lift: 14 },
  ],
  phases: [
    { label: 'Nájezd vzad', startT: 0, endT: 0.16, cue: 'Couvej po dvou nohách na šířku boků po oblouku doleva, paže otevřené.' },
    { label: 'Zužování oblouku', startT: 0.16, endT: 0.3, cue: 'Oblouk se stáčí do malého kruhu, paže začínají sbírat rotaci.' },
    { label: 'Otáčení na místě', startT: 0.3, endT: 0.76, cue: 'Váha na bříškách obou bruslí, levá jede vzad, pravá vpřed — boky se točí na místě.' },
    { label: 'Výjezd', startT: 0.76, endT: 1, cue: 'Otevři paže, nech boky znovu jet a zvedni pravou nohu do skluzu vzad.' },
  ],
}

/** One-foot and sit spin share the LFO three-turn entry and the curling-in path. */
function spinPath(spinTurns: number, spinTime: number): MoveSpec['path'] {
  const rest = 1 - spinTime
  const k = rest / 0.6
  return [
    { kind: 'arc', radius: 260, turn: -70, time: 0.16 * k },
    { kind: 'arc', radius: 260, turn: -14, time: 0.035 * k },
    { kind: 'arc', radius: 110, turn: -160, time: 0.175 * k },
    { kind: 'arc', radius: 42, turn: -230, time: 0.1 * k },
    { kind: 'spin', turns: spinTurns, radius: 12, time: spinTime },
    { kind: 'arc', radius: 120, turn: -80, time: 0.13 * k },
  ]
}

const oneFootSpin: MoveSpec = {
  trickId: 'one-foot-spin',
  title: 'Přední pirueta na jedné noze (stojka, levá noha)',
  source: 'figureskating-guide',
  notes: 'Nájezd LVven, trojka, zužující se oblouk na LZdov, vystředění, otáčení na místě a výjezd na PZven.',
  durationSec: 5.2,
  // 0.16, 0.195, 0.37, 0.47 | spin to 0.87 | exit
  path: spinPath(-4, 0.4),
  body: [
    { t: 0, hipYaw: 0, shoulderYaw: -15, rise: 0 },
    { t: 0.12, hipYaw: 0, shoulderYaw: -38, rise: -12 },
    { t: 0.1475, hipYaw: -2, shoulderYaw: -45, rise: -2 },
    { t: 0.2075, hipYaw: -178, shoulderYaw: -155, rise: -10 },
    { t: 0.4, hipYaw: -180, shoulderYaw: -175, rise: -8 },
    { t: 0.5, hipYaw: -180, shoulderYaw: -180, rise: 0 },
    { t: 0.87, hipYaw: -180, shoulderYaw: -180, rise: 2 },
    { t: 0.92, hipYaw: -180, shoulderYaw: -165, rise: -8 },
    { t: 1, hipYaw: -180, shoulderYaw: -160, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.1775, w: 0.03, nIn: -4, nApex: -14, nOut: 4, yawIn: 0, yawOut: -180, edgeIn: 'O', edgeOut: 'I' }),
    { t: 0.37, n: 4, yaw: -180 },
    { t: 0.47, n: -4, yaw: -180 },
    { t: 0.87, n: -4, yaw: -180 },
    { t: 0.885, frame: 'body', a: -4, n: -10, yaw: 0, lift: 8, contact: 'air' },
    { t: 1, a: -40, n: -10, lift: 22 },
  ],
  right: [
    ...freeLegThroughTurn(1, 0.1775, 0.03).slice(0, 4),
    { t: 0.3, a: 30, n: 24, lift: 18 },
    { t: 0.47, a: 26, n: 22, lift: 22 },
    { t: 0.58, a: 10, n: 8, lift: 16 },
    { t: 0.85, a: 10, n: 8, lift: 16 },
    { t: 0.865, a: 2, n: 12, lift: 8 },
    { t: 0.875, frame: 'path', a: -2, n: -12, yaw: -180, lift: 0, contact: 'blade', edge: 'O' },
    { t: 0.93, edge: 'auto' },
    { t: 1, a: 0, n: -4, yaw: -180 },
  ],
  phases: [
    { label: 'Nájezd a trojka', startT: 0, endT: 0.22, cue: 'Levá vnější vpřed, ramena do kruhu, trojkou přejdi na levou vnitřní vzad.' },
    { label: 'Zužující se oblouk', startT: 0.22, endT: 0.47, cue: 'Oblouk se stáčí do malého kruhu, volná noha je široko vpředu a táhne rotaci.' },
    { label: 'Vystředění', startT: 0.47, endT: 0.58, cue: 'Boky se přestanou posouvat — točíš se na přední části nože, na místě.' },
    { label: 'Otáčení', startT: 0.58, endT: 0.87, cue: 'Volnou nohu přitáhni ke kotníku stojné nohy, paže k tělu: pirueta zrychlí.' },
    { label: 'Výjezd', startT: 0.87, endT: 1, cue: 'Otevři paže, přešlápni na pravou nohu a vyjeď vzad po vnější hraně.' },
  ],
}

const sitSpin: MoveSpec = {
  trickId: 'sit-spin',
  title: 'Přední pirueta v sedu (levá noha)',
  source: 'figureskating-guide',
  notes: 'Vstup jako u stojky (LVven, trojka, LZdov), ve vystředění hluboký sed se stehnem rovnoběžně s ledem a volnou nohou nataženou vpřed, zvednutí a výjezd na PZven.',
  durationSec: 6.4,
  // x | exit
  path: spinPath(-5, 0.45),
  body: [
    { t: 0, hipYaw: 0, shoulderYaw: -15, rise: 0 },
    { t: 0.11, hipYaw: 0, shoulderYaw: -38, rise: -12 },
    { t: 0.139, hipYaw: -2, shoulderYaw: -45, rise: -2 },
    { t: 0.187, hipYaw: -178, shoulderYaw: -155, rise: -8 },
    { t: 0.339, hipYaw: -180, shoulderYaw: -172, rise: -12 },
    { t: 0.431, hipYaw: -180, shoulderYaw: -176, rise: -22 },
    { t: 0.5, hipYaw: -180, shoulderYaw: -180, rise: -45 },
    { t: 0.78, hipYaw: -180, shoulderYaw: -180, rise: -46 },
    { t: 0.84, hipYaw: -180, shoulderYaw: -180, rise: -14 },
    { t: 0.881, hipYaw: -180, shoulderYaw: -170, rise: -4 },
    { t: 0.92, hipYaw: -180, shoulderYaw: -162, rise: -10 },
    { t: 1, hipYaw: -180, shoulderYaw: -160, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.163, w: 0.024, nIn: -4, nApex: -14, nOut: 4, yawIn: 0, yawOut: -180, edgeIn: 'O', edgeOut: 'I' }),
    { t: 0.339, n: 4, yaw: -180 },
    { t: 0.431, n: -4, yaw: -180 },
    { t: 0.881, n: -4, yaw: -180 },
    { t: 0.895, frame: 'body', a: -4, n: -10, yaw: 0, lift: 8, contact: 'air' },
    { t: 1, a: -40, n: -10, lift: 22 },
  ],
  right: [
    ...freeLegThroughTurn(1, 0.163, 0.024).slice(0, 4),
    { t: 0.28, a: 30, n: 24, lift: 18 },
    { t: 0.431, a: 32, n: 16, lift: 14 },
    { t: 0.5, a: 50, n: 8, lift: 10 },
    { t: 0.78, a: 50, n: 8, lift: 10 },
    { t: 0.84, a: 8, n: 8, lift: 30 },
    { t: 0.872, a: 2, n: 12, lift: 8 },
    { t: 0.881, frame: 'path', a: -2, n: -12, yaw: -180, lift: 0, contact: 'blade', edge: 'O' },
    { t: 0.94, edge: 'auto' },
    { t: 1, a: 0, n: -4, yaw: -180 },
  ],
  phases: [
    { label: 'Nájezd a trojka', startT: 0, endT: 0.2, cue: 'Levá vnější vpřed, trojkou přejdi na levou vnitřní hranu vzad.' },
    { label: 'Zužující se oblouk', startT: 0.2, endT: 0.431, cue: 'Oblouk se stáčí do malého kruhu, volná noha široko vpředu, začni klesat v koleni.' },
    { label: 'Sed', startT: 0.431, endT: 0.5, cue: 'Klesni v levém koleni, až je stehno rovnoběžně s ledem; trup vzpřímený.' },
    { label: 'Otáčení v sedu', startT: 0.5, endT: 0.78, cue: 'Volná noha natažená vpřed, váha nad bříškem levé brusle, točíš se na místě.' },
    { label: 'Zvednutí a výjezd', startT: 0.78, endT: 1, cue: 'Zvedni se z kolena do osy, otevři paže a přešlápni na pravou vnější vzad.' },
  ],
}

const TURN_FREE_LEG: FootKey[] = [...freeLegThroughTurn(1, 0.5, 0.035), { t: 1, a: -40, n: 2, lift: 20 }]

const bracketTurn: MoveSpec = {
  trickId: 'bracket-turn',
  title: 'Závorka (LVven → LZdov)',
  source: 'figureskating-guide',
  notes: 'Obrat o 180° na jedné noze PROTI směru oblouku: levá vnější vpřed → levá vnitřní vzad ve stejném kruhu. Hrot stopy míří ven z kruhu.',
  durationSec: 4.4,
  path: [
    { kind: 'arc', radius: 300, turn: -70, time: 0.46 },
    { kind: 'arc', radius: 300, turn: -10, time: 0.08 },
    { kind: 'arc', radius: 300, turn: -70, time: 0.46 },
  ],
  body: [
    { t: 0, hipYaw: 4, shoulderYaw: -10, rise: 0 },
    { t: 0.3, hipYaw: 3, shoulderYaw: -32, rise: -12 },
    { t: 0.465, hipYaw: 2, shoulderYaw: -40, rise: -2 },
    { t: 0.535, hipYaw: 178, shoulderYaw: 150, rise: -6 },
    { t: 0.75, hipYaw: 176, shoulderYaw: 160, rise: -10 },
    { t: 1, hipYaw: 178, shoulderYaw: 164, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.501, w: 0.035, nIn: -4, nApex: 8, nOut: 4, yawIn: 0, yawOut: 180, edgeIn: 'O', edgeOut: 'I' }),
    { t: 1, n: 4, yaw: 180 },
  ],
  right: TURN_FREE_LEG,
  phases: [
    { label: 'Nájezd v kontrarotaci', startT: 0, endT: 0.3, cue: 'Jeď na levé vnější hraně vpřed, ramena natočená do kruhu, boky drží oblouk.' },
    { label: 'Příprava', startT: 0.3, endT: 0.465, cue: 'Pokrč koleno, ramena pevně v kruhu, váhu přenes pod bříško nože.' },
    { label: 'Obrat ven z kruhu', startT: 0.465, endT: 0.535, cue: 'Otoč brusli o 180° proti oblouku — hrot stopy míří ven z kruhu.' },
    { label: 'Výjezd vzad', startT: 0.535, endT: 1, cue: 'Okamžitě zablokuj ramena a vyjeď na levé vnitřní hraně vzad ve stejném kruhu.' },
  ],
}

const ROCKER_PATH: MoveSpec['path'] = [
  { kind: 'arc', radius: 300, turn: -75, time: 0.47 },
  { kind: 'arc', radius: 300, turn: -5, time: 0.03 },
  { kind: 'arc', radius: 300, turn: 5, time: 0.03 },
  { kind: 'arc', radius: 300, turn: 75, time: 0.47 },
]

const rockerTurn: MoveSpec = {
  trickId: 'rocker-turn',
  title: 'Rocker (LVven → LZven)',
  source: 'figureskating-guide',
  notes: 'Obrat o 180° po směru prvního oblouku jako trojka, ale beze změny hrany: levá vnější vpřed → levá vnější vzad do nového opačného kruhu (tvar S). Hrot stopy míří do prvního kruhu.',
  durationSec: 4.4,
  path: ROCKER_PATH,
  body: [
    { t: 0, hipYaw: 0, shoulderYaw: -10, rise: 0 },
    { t: 0.3, hipYaw: 0, shoulderYaw: -32, rise: -12 },
    { t: 0.465, hipYaw: -2, shoulderYaw: -40, rise: -2 },
    { t: 0.535, hipYaw: -178, shoulderYaw: -150, rise: -6 },
    { t: 0.75, hipYaw: -178, shoulderYaw: -160, rise: -10 },
    { t: 1, hipYaw: -180, shoulderYaw: -165, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.501, w: 0.035, nIn: -4, nApex: -14, nOut: 4, yawIn: 0, yawOut: -180, edgeIn: 'O', edgeOut: 'O' }),
    { t: 1, n: 4, yaw: -180 },
  ],
  right: TURN_FREE_LEG,
  phases: [
    { label: 'Nájezd po vnější hraně', startT: 0, endT: 0.3, cue: 'Klidný oblouk na levé vnější hraně vpřed, ramena připravená k rotaci do kruhu.' },
    { label: 'Natočení ramen', startT: 0.3, endT: 0.465, cue: 'Pokrč koleno a natoč ramena do prvního kruhu jako u trojky.' },
    { label: 'Obrat do kruhu', startT: 0.465, endT: 0.535, cue: 'Otoč nůž o 180° do prvního kruhu, hranu nech vnější a těžiště přenes do nového oblouku.' },
    { label: 'Výjezd do nového kruhu', startT: 0.535, endT: 1, cue: 'Vyjeď na levé vnější hraně vzad opačným obloukem, ramena zamčená.' },
  ],
}

const counterTurn: MoveSpec = {
  trickId: 'counter-turn',
  title: 'Counter (LVven → LZven)',
  source: 'figureskating-guide',
  notes: 'Obrat o 180° proti směru prvního oblouku jako závorka, beze změny hrany: levá vnější vpřed → levá vnější vzad do nového opačného kruhu. Hrot stopy míří ven z prvního kruhu.',
  durationSec: 4.4,
  path: ROCKER_PATH,
  body: [
    { t: 0, hipYaw: 4, shoulderYaw: -10, rise: 0 },
    { t: 0.3, hipYaw: 3, shoulderYaw: -32, rise: -12 },
    { t: 0.465, hipYaw: 2, shoulderYaw: -40, rise: -2 },
    { t: 0.535, hipYaw: 178, shoulderYaw: 150, rise: -6 },
    { t: 0.75, hipYaw: 176, shoulderYaw: 160, rise: -10 },
    { t: 1, hipYaw: 178, shoulderYaw: 164, rise: -4 },
  ],
  left: [
    { t: 0, n: -4, yaw: 0, contact: 'blade' },
    ...cusp({ t: 0.501, w: 0.035, nIn: -4, nApex: 8, nOut: 4, yawIn: 0, yawOut: 180, edgeIn: 'O', edgeOut: 'O' }),
    { t: 1, n: 4, yaw: 180 },
  ],
  right: TURN_FREE_LEG,
  phases: [
    { label: 'Nájezd v kontrarotaci', startT: 0, endT: 0.3, cue: 'Levá vnější vpřed, horní polovina těla předtočená do kruhu jako u závorky.' },
    { label: 'Příprava', startT: 0.3, endT: 0.465, cue: 'Pokrč koleno a přenes váhu ke špičce nože, prvním obloukem nezkracuj.' },
    { label: 'Obrat ven z kruhu', startT: 0.465, endT: 0.535, cue: 'Vytoč chodidlo o 180° ven z prvního kruhu a zároveň přejdi do druhého oblouku.' },
    { label: 'Výjezd do nového kruhu', startT: 0.535, endT: 1, cue: 'Zůstaň na levé vnější hraně vzad, pevně zablokuj ramena i paže a vyjeď dlouhým obloukem.' },
  ],
}

export const FIGURE_MOVES: MoveSpec[] = [
  twoFootSpin,
  bunnyHop,
  threeTurn,
  oneFootSpin,
  waltzJump,
  salchowJump,
  toeLoopJump,
  loopJump,
  flipJump,
  lutzJump,
  axelJump,
  sitSpin,
  bracketTurn,
  rockerTurn,
  counterTurn,
]
