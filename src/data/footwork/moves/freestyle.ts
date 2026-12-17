import type { FootKey, MoveSpec } from '@/utils/footworkBuilder'

/**
 * Triangle spin: a rotation on the spot made of small alternating steps whose footprints are
 * the three corners of a small triangle under the hips. The hips stand still (a `hold` in the
 * path, so the path frame is fixed to the ice) and turn 60° anticlockwise per step; the foot
 * that stays down pivots on the ball of the foot, the other one steps to the empty corner.
 * Six steps make one turn and the footprints cycle through the triangle twice.
 */
function triangleSpinMove(): MoveSpec {
  const T0 = 0.16
  const T1 = 0.84
  const STEPS = 12
  const STEP_DEG = -60
  const R = 12
  const period = (T1 - T0) / STEPS
  const round = (v: number): number => Math.round(v * 100) / 100
  const corner = (deg: number): { a: number; n: number } => ({
    a: round(R * Math.cos((deg * Math.PI) / 180)),
    n: round(R * Math.sin((deg * Math.PI) / 180)),
  })
  /** Hip yaw (= yaw of a planted foot) at time t of the stepping part. */
  const hip = (t: number): number => round((STEP_DEG * (t - T0)) / period)
  const yawEnd = STEP_DEG * STEPS

  // Corner (angle in degrees around the hips, 0 = ahead, 90 = right) under each foot per step.
  const corners = { left: [-60], right: [60] }
  let empty = 180
  for (let k = 0; k < STEPS; k += 1) {
    const side = k % 2 === 0 ? 'left' : 'right'
    const from = corners[side][corners[side].length - 1]!
    corners[side].push(empty)
    corners[side === 'left' ? 'right' : 'left'].push(corners[side === 'left' ? 'right' : 'left'].slice(-1)[0]!)
    empty = from
  }

  const feet = (side: 'left' | 'right'): FootKey[] => {
    const n0 = side === 'left' ? -12 : 12
    const start = corner(corners[side][0]!)
    const keys: FootKey[] = [
      { t: 0, frame: 'path', a: 0, n: n0, yaw: 0, lift: 0, contact: 'blade', edge: 'F' },
      { t: T0 - 0.04, a: 0, n: n0, yaw: 0 },
      { t: T0, a: start.a, n: start.n, yaw: 0 },
    ]
    for (let k = 0; k < STEPS; k += 1) {
      const ts = T0 + k * period
      const here = corner(corners[side][k]!)
      const next = corner(corners[side][k + 1]!)
      const moving = (k % 2 === 0) === (side === 'left')
      if (!moving) {
        keys.push({ t: round4(ts + period * 0.5), a: here.a, n: here.n, yaw: hip(ts + period * 0.5) })
        continue
      }
      const up = ts + period * 0.12
      const mid = ts + period * 0.45
      const down = ts + period * 0.8
      keys.push(
        { t: round4(up), a: here.a, n: here.n, yaw: hip(up), lift: 0, contact: 'air' },
        { t: round4(mid), a: round((here.a + next.a) / 2), n: round((here.n + next.n) / 2), yaw: hip(mid), lift: 7 },
        { t: round4(down), a: next.a, n: next.n, yaw: hip(down), lift: 0, contact: 'blade', edge: 'F' },
      )
    }
    const end = corner(corners[side][STEPS]!)
    keys.push(
      { t: T1, a: end.a, n: end.n, yaw: yawEnd },
      { t: T1 + 0.05, a: 0, n: n0, yaw: yawEnd },
      { t: T1 + 0.09, edge: 'auto' },
      { t: 1, a: 0, n: n0, yaw: yawEnd },
    )
    return keys
  }

  const body: MoveSpec['body'] = [{ t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 }]
  for (let k = 0; k <= STEPS; k += 1) {
    const t = T0 + k * period
    body.push({ t: round4(t), hipYaw: hip(t), shoulderYaw: hip(t) - (k === 0 || k === STEPS ? 0 : 12), rise: -10 })
  }
  body.push({ t: 1, hipYaw: yawEnd, shoulderYaw: yawEnd, rise: -6 })

  return {
    trickId: 'triangle-spin',
    title: 'Triangle Spin (otáčení po krocích)',
    source: 'fsiks-tricktionary',
    notes:
      'Rotace na místě proti směru hodinových ručiček z malých střídavých kroků. Stopy kroků leží v rozích malého trojúhelníku pod boky: noha, která stojí, se jen otáčí na bříšku, druhá překročí do volného rohu. Každý krok pootočí tělo o 60°, takže tři kroky (levá, pravá, levá) dají půl otáčky a stopy jednou obejdou celý trojúhelník; animace ukazuje dvě otáčky.',
    durationSec: 7,
    path: [
      { kind: 'line', len: 110, time: T0 },
      { kind: 'hold', time: T1 - T0 },
      { kind: 'line', len: 110, time: 1 - T1 },
    ],
    body,
    left: feet('left'),
    right: feet('right'),
    phases: [
      { label: 'Nájezd', startT: 0, endT: T0, cue: 'Pomalu vpřed po dvou a zastav se nad bříšky, ruce u těla, kolena pružná.' },
      {
        label: 'První otáčka',
        startT: T0,
        endT: round4(T0 + 6 * period),
        cue: 'Levá krok dozadu do volného rohu, pak pravá, pak zase levá — stojná noha se jen otočí na bříšku. Tři kroky = půl otáčky.',
      },
      {
        label: 'Druhá otáčka',
        startT: round4(T0 + 6 * period),
        endT: T1,
        cue: 'Drž rytmus a kroky těsně pod těžištěm, odlehčuj paty, ať se rotace nikam neposouvá.',
      },
      { label: 'Výjezd', startT: T1, endT: 1, cue: 'Postav obě nohy vedle sebe, rozhlédni se a vyjeď vpřed.' },
    ],
  }
}

const round4 = (v: number): number => Math.round(v * 10000) / 10000

/** Freestyle / FSIKS tricks. */
const R2D = 180 / Math.PI

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}

/** Smoothstep 0 → 1 over [0, 1]. */
function smooth01(v: number): number {
  const u = clamp01(v)
  return u * u * (3 - 2 * u)
}

/**
 * Grapevine — the classic two-foot "single grape-vine" (Vandervell & Cox, A System of
 * Figure-skating, 1880, fig. 107), skated the way the FSIKS Tricktionary shows it: the skater
 * travels along a line while both skates weave around it and the body keeps turning forward and
 * backward (skaters call it "little drunks").
 *
 * Each skate glides FORWARD through one weave and BACKWARD through the next. Between the two it
 * turns about 90° on the spot: clockwise on the heel at the bottom cusp of its tracing,
 * anticlockwise on the toes at the top cusp. The left skate runs through the same pattern a
 * short way behind the right one, so the skates keep passing each other — behind the other one
 * while skating forward, in front of it while skating backward. Both skates are often on the
 * same side of the line, so the hips sway with them (`sway`) and the weight shifts from skate
 * to skate.
 *
 * Geometry is authored in centimetres along the line of travel; `u` is the distance a skate has
 * travelled since its last heel pivot.
 */
function grapevineMove(): MoveSpec {
  /** Quarter of a cycle: the forward (or backward) glide spans two of these. */
  const H = 160
  const CYCLE = 4 * H
  /** The left skate follows the right one by this distance. */
  const LAG = 64
  /** Lateral half-swing of one skate about the line, so that the skates open to ±25 cm. */
  const AMP = 25 / Math.sin((Math.PI * LAG) / (2 * H))
  /** Half-length of the window in which a skate turns on the spot. */
  const PIVOT = 24
  /** Inside this distance from a pivot centre the blade visibly scrubs (drawn as a skid). */
  const SKID = 21
  /** The tip of each cusp is rounded over this distance (a pivot is not instantaneous). */
  const ROUND = 36
  const ROUND_EPS = 0.35
  /** Half-length of the window in which the body turns 180° with the skates. */
  const TURN = 110
  const SPEED = 230
  const CYCLES = 2
  const WEAVE = CYCLES * CYCLE
  /** The weave starts (and, looping, ends) where the body begins a turn, so the loop is seamless. */
  const START_P = 0.5 - TURN / CYCLE
  const K = Math.PI / H

  const mod = (v: number, m: number): number => ((v % m) + m) % m
  const round = (v: number): number => Math.round(v * 100) / 100
  /** Distance since the skate's heel pivot, in [0, CYCLE). */
  const phase = (u: number): number => mod(u, CYCLE)
  /** The same measured from the nearest heel pivot, in [−2H, 2H): heel pivots at 0, toe pivots at ±2H. */
  const centred = (u: number): number => mod(u + 2 * H, CYCLE) - 2 * H

  /**
   * Lateral offset of a skate from the line of travel: one full sine wave per glide, with its
   * sign flipped at every cusp so the tracing turns back instead of crossing the line.
   */
  const lateral = (u: number): number => {
    const v = phase(u)
    const s = Math.sin(K * v)
    const raw = (v < 2 * H ? -1 : 1) * AMP * s
    const toCusp = Math.min(v, Math.abs(v - 2 * H), CYCLE - v)
    if (toCusp >= ROUND) return raw
    const tip = Math.sign(raw) * AMP * (Math.hypot(s, ROUND_EPS) - ROUND_EPS)
    return raw + (tip - raw) * (1 - smooth01(toCusp / ROUND))
  }

  /** Blade heading: tangent to the tracing, toe leading forward, heel leading backward. */
  const heading = (u: number): number => {
    const slope = lateral(u + 0.5) - lateral(u - 0.5)
    const c = centred(u)
    const backward =
      smooth01((c + 2 * H + PIVOT) / (2 * PIVOT)) -
      smooth01((c + PIVOT) / (2 * PIVOT)) +
      smooth01((c - (2 * H - PIVOT)) / (2 * PIVOT))
    return Math.atan(slope) * R2D - 180 * backward
  }

  /** Distance to the nearest pivot centre. */
  const toPivot = (u: number): number => {
    const c = centred(u)
    return Math.min(Math.abs(c), Math.abs(c + 2 * H), Math.abs(c - 2 * H))
  }
  /** 1 in the middle of a pivot, fading to 0 `PIVOT` cm away from it. */
  const pivot = (u: number): number => {
    const d = toPivot(u)
    return d < PIVOT ? Math.cos((Math.PI * d) / (2 * PIVOT)) ** 2 : 0
  }

  /** Fore-aft offset of the left skate relative to the right one at cycle phase `p`. */
  const foreAft = (p: number): number => {
    const q = mod(p, 1)
    return -40 + 72 * (smooth01((q - 0.06) / 0.14) - smooth01((q - 0.57) / 0.14))
  }

  /** 0 while the body faces along the line, 1 while it faces back. */
  const bodyBackward = (c: number): number =>
    smooth01((c + 2 * H + TURN) / (2 * TURN)) - smooth01((c + TURN) / (2 * TURN)) + smooth01((c - (2 * H - TURN)) / (2 * TURN))

  const left: FootKey[] = []
  const right: FootKey[] = []
  const body: MoveSpec['body'] = []
  const sway: NonNullable<MoveSpec['sway']> = []

  for (let dist = 0; dist <= WEAVE; dist += 5) {
    const uR = START_P * CYCLE + dist
    const uL = uR - LAG
    const t = dist / WEAVE
    const pivotR = pivot(uR)
    const pivotL = pivot(uL)
    // The skate that is not turning carries the weight.
    const weightR = 0.5 + 0.35 * (pivotL - pivotR)
    const lateralR = lateral(uR)
    const lateralL = lateral(uL)
    const hips = weightR * lateralR + (1 - weightR) * lateralL
    const offset = foreAft(uR / CYCLE)
    const c = centred(uR)
    body.push({
      t,
      hipYaw: round(-180 * bodyBackward(c)),
      shoulderYaw: round(-180 * bodyBackward(c + 40)),
      rise: round(-10 - 6 * clamp01(Math.abs(lateralR - lateralL) / 50)),
    })
    sway.push({ t, n: round(hips) })
    const key = (side: 'left' | 'right', u: number, lateral: number, ahead: number, weight: number): FootKey => {
      // Around a pivot the blade is flat: it scrubs sideways while it turns on the heel or toes.
      const toTurn = toPivot(u)
      // Halfway through each glide the tracing changes from an outside to an inside arc; the
      // single flat sample of the inflection point would only make the label flicker.
      const v = phase(u)
      const inflection = Math.min(Math.abs(v - H), Math.abs(v - 3 * H)) < 6
      return {
        t,
        frame: 'path',
        a: round(ahead),
        n: round(lateral - hips),
        yaw: round(heading(u)),
        contact: toTurn < SKID ? 'skid' : 'blade',
        edge: toTurn < PIVOT ? 'F' : inflection ? (side === 'right' ? 'I' : 'O') : 'auto',
        weight: round(weight),
      }
    }
    left.push(key('left', uL, lateralL, offset / 2, 1 - weightR))
    right.push(key('right', uR, lateralR, -offset / 2, weightR))
  }

  /** Normalized time of cycle phase `p`. */
  const timeOfP = (p: number): number => Math.round(((p - START_P) * CYCLE * 10000) / WEAVE) / 10000
  const turn = TURN / CYCLE
  const phases: MoveSpec['phases'] = []
  for (let k = 0; k < CYCLES; k += 1) {
    const from = k + 0.5
    phases.push({
      label: 'Otočka na špičkách – do jízdy vzad',
      startT: timeOfP(from - turn),
      endT: timeOfP(from + turn),
      cue: 'Špičky k sobě, paty od sebe. Pravá brusle se otočí na špičkách první, levá hned po ní; boky i ramena se otočí o 180° a jedeš vzad.',
    })
    phases.push({
      label: 'Jízda vzad – nohy se kříží a rozevírají',
      startT: timeOfP(from + turn),
      endT: timeOfP(from + 0.5 - turn),
      cue: 'Obě brusle kloužou vzad. Pravá projde před levou, pak se nohy rozevřou do širokého „A“ (špičky k sobě) a zase se přiblíží.',
    })
    phases.push({
      label: 'Otočka na patách – do jízdy vpřed',
      startT: timeOfP(from + 0.5 - turn),
      endT: timeOfP(from + 0.5 + turn),
      cue: 'Paty k sobě, špičky od sebe. Pravá brusle se otočí na patách po směru hodinových ručiček, levá hned poté; tělo se vrátí do jízdy vpřed.',
    })
    phases.push({
      label: 'Jízda vpřed – nohy se kříží a rozevírají',
      startT: timeOfP(from + 0.5 + turn),
      endT: timeOfP(from + 1 - turn),
      cue: 'Pravá brusle projde za levou a nohy se rozevřou do širokého „V“. Váhu přenášej z brusle na brusli, kolena drž pružná.',
    })
  }

  return {
    trickId: 'grapevine',
    title: 'Grapevine (proplétání s otáčením)',
    source: 'fsiks-tricktionary',
    notes:
      'Dvoubruslový grapevine podle původního nákresu „The Single Grape-vine“ (Vandervell & Cox, 1880): každá brusle jede jedno vlnění vpřed a další vzad, mezi nimi se otočí na místě asi o 90° (na patách dole, na špičkách nahoře). Levá brusle je o kus za pravou, takže se brusle střídavě předbíhají – vpřed za sebou, vzad před sebou. Boky se s nohama přesouvají ze strany na stranu a celé tělo se stále otáčí z jízdy vpřed do vzad a zpět.',
    durationSec: round(WEAVE / SPEED),
    path: [{ kind: 'line', len: WEAVE, time: 1 }],
    body,
    left,
    right,
    phases,
    sway,
  }
}

const GRAPEVINE = grapevineMove()

export const FREESTYLE_MOVES: MoveSpec[] = [
  {
    trickId: 'hockey-stop',
    title: 'Hokejové zastavení (doleva)',
    source: 'original',
    notes:
      'Rychlé natočení boků o 90°, obě brusle smýkají napříč: přední pravá na vnitřní, zadní levá na vnější hraně — obě se opírají proti směru jízdy.',
    durationSec: 3.4,
    path: [
      { kind: 'line', len: 320, time: 0.42 },
      { kind: 'line', len: 110, time: 0.36 },
      { kind: 'hold', time: 0.22 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.38, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.42, hipYaw: -10, shoulderYaw: -5, rise: 4 },
      { t: 0.5, hipYaw: -90, shoulderYaw: -30, rise: -18 },
      { t: 0.78, hipYaw: -90, shoulderYaw: -35, rise: -22 },
      { t: 1, hipYaw: -90, shoulderYaw: -40, rise: -12 },
    ],
    left: [
      { t: 0, n: -14, yaw: 0, contact: 'blade', edge: 'F' },
      // The skid starts the moment the blades begin to turn across the travel.
      { t: 0.42, n: -14, a: 0, yaw: 0, contact: 'skid', edge: 'O' },
      { t: 0.5, n: 2, a: -18, yaw: -90 },
      { t: 0.78, n: 4, a: -16, yaw: -90 },
      { t: 0.8, contact: 'blade', edge: 'F' },
      { t: 1, n: 4, a: -16, yaw: -90 },
    ],
    right: [
      { t: 0, n: 14, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.42, n: 14, a: 0, yaw: 0, contact: 'skid', edge: 'I' },
      { t: 0.5, n: 6, a: 22, yaw: -90 },
      { t: 0.78, n: 6, a: 20, yaw: -90 },
      { t: 0.8, contact: 'blade', edge: 'F' },
      { t: 1, n: 6, a: 20, yaw: -90 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.38, cue: 'Jeď rovně po dvou nohách na šířku boků, kolena mírně pokrčená.' },
      { label: 'Odlehčení a natočení', startT: 0.38, endT: 0.5, cue: 'Krátce se nadlehči a švihem otoč boky i brusle o 90° doleva, ramena zůstávají ve směru jízdy.' },
      { label: 'Smyk', startT: 0.5, endT: 0.78, cue: 'Hluboko do kolen, váha na zadní části nožů, přední pravá vnitřní a zadní levá vnější hrana škrábou led.' },
      { label: 'Zastavení', startT: 0.78, endT: 1, cue: 'Zůstaň nízko a vyvážený nad oběma bruslemi, nepadej dopředu.' },
    ],
  },

  {
    trickId: 'spread-eagle',
    title: 'Roznožka na vnějších hranách (spread eagle)',
    source: 'original',
    notes:
      'Vnější roznožka: paty proti sobě, levá brusle jede vpřed (LVven), pravá vzad (PZven) po stejném oblouku doleva. Hrudník míří ven z kruhu, tělo se lehce zaklání do středu.',
    durationSec: 5.6,
    path: [
      { kind: 'line', len: 150, time: 0.2 },
      { kind: 'arc', radius: 380, turn: -100, time: 0.6 },
      { kind: 'line', len: 130, time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.16, hipYaw: 0, shoulderYaw: 5, rise: -10 },
      { t: 0.27, hipYaw: 86, shoulderYaw: 82, rise: -14 },
      { t: 0.32, hipYaw: 90, shoulderYaw: 88, rise: -16 },
      { t: 0.78, hipYaw: 90, shoulderYaw: 88, rise: -16 },
      { t: 0.9, hipYaw: 10, shoulderYaw: 10, rise: -6 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -4 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.17, a: 0, n: -12, yaw: 0 },
      { t: 0.29, a: 24, n: -1, yaw: 0 },
      { t: 0.79, a: 24, n: -1, yaw: 0 },
      { t: 0.92, a: 0, n: -12, yaw: 0 },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.17, a: 0, n: 12, yaw: 0, lift: 0, contact: 'air' },
      { t: 0.19, a: -2, n: 16, yaw: 30, lift: 8 },
      { t: 0.25, a: -18, n: 6, yaw: 165, lift: 8 },
      { t: 0.28, a: -24, n: 1, yaw: 180, lift: 0, contact: 'blade' },
      // Lift first, then turn the foot back forward in the air.
      { t: 0.79, a: -24, n: 1, yaw: 180, lift: 0, contact: 'air' },
      { t: 0.81, a: -18, n: 8, yaw: 150, lift: 8 },
      { t: 0.88, a: -2, n: 14, yaw: 30, lift: 8 },
      { t: 0.91, a: 0, n: 12, yaw: 0, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.17, cue: 'Jeď vpřed po dvou nohách a začni zatáčet doleva.' },
      { label: 'Otevření kyčlí', startT: 0.17, endT: 0.29, cue: 'Zvedni pravou nohu, vytoč ji špičkou ven a polož ji patou k levé patě — pravá teď jede vzad.' },
      { label: 'Skluz v roznožce', startT: 0.29, endT: 0.79, cue: 'Obě brusle na vnějších hranách ve stejném oblouku, váha mezi nohama, hrudník ven a záda do kruhu.' },
      { label: 'Zavření a výjezd', startT: 0.79, endT: 1, cue: 'Přenes váhu na levou, zvedni pravou, otoč ji zpět vpřed a vyjeď po dvou.' },
    ],
  },

  {
    trickId: 'crazylegs',
    title: 'Crazylegs (střídavé křížení nohou)',
    source: 'original',
    notes:
      'Obě brusle zůstávají na ledě a kreslí vlnovky: nohy se střídavě překříží (jednou je vpředu pravá, podruhé levá) a zase rozpletou. Hrana se v každém oblouku mění z vnější na vnitřní.',
    durationSec: 5.2,
    path: [{ kind: 'line', len: 560, time: 1 }],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 0.25, hipYaw: -12, shoulderYaw: -4, rise: -14 },
      { t: 0.45, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 0.65, hipYaw: 12, shoulderYaw: 4, rise: -14 },
      { t: 0.85, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -8 },
    ],
    // Cycle A (0.05–0.45): right crosses in front, left behind. Cycle B (0.45–0.85): left in front.
    right: [
      { t: 0, a: 0, n: 16, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.05, a: 0, n: 16, yaw: 0, edge: 'I' },
      { t: 0.15, a: 10, n: 2, yaw: -24, edge: 'O' },
      { t: 0.25, a: 14, n: -12, yaw: 0 },
      { t: 0.35, a: 6, n: 2, yaw: 24, edge: 'I' },
      { t: 0.45, a: 0, n: 16, yaw: 0 },
      { t: 0.55, a: -10, n: 2, yaw: -24, edge: 'O' },
      { t: 0.65, a: -14, n: -10, yaw: 0 },
      { t: 0.75, a: -6, n: 2, yaw: 24, edge: 'I' },
      { t: 0.85, a: 0, n: 16, yaw: 0, edge: 'F' },
      { t: 1, a: 0, n: 16, yaw: 0 },
    ],
    left: [
      { t: 0, a: 0, n: -16, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.05, a: 0, n: -16, yaw: 0, edge: 'I' },
      { t: 0.15, a: -10, n: -2, yaw: 24, edge: 'O' },
      { t: 0.25, a: -14, n: 10, yaw: 0 },
      { t: 0.35, a: -6, n: -2, yaw: -24, edge: 'I' },
      { t: 0.45, a: 0, n: -16, yaw: 0 },
      { t: 0.55, a: 10, n: -2, yaw: 24, edge: 'O' },
      { t: 0.65, a: 14, n: 12, yaw: 0 },
      { t: 0.75, a: 6, n: -2, yaw: -24, edge: 'I' },
      { t: 0.85, a: 0, n: -16, yaw: 0, edge: 'F' },
      { t: 1, a: 0, n: -16, yaw: 0 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.05, cue: 'Jeď vpřed po dvou nohách, kolena pružná.' },
      { label: 'Překřížení pravou vpředu', startT: 0.05, endT: 0.25, cue: 'Obě špičky stoč k sobě: pravá brusle jede obloukem před levou, levá za ní — nohy se zkříží.' },
      { label: 'Rozpletení', startT: 0.25, endT: 0.45, cue: 'Špičky vytoč ven a nech obě brusle odjet obloukem zpět od sebe, boky se zhoupnou.' },
      { label: 'Překřížení levou vpředu', startT: 0.45, endT: 0.65, cue: 'Teď jede vpředu levá a pravá prochází za ní — rytmus střídá stranu.' },
      { label: 'Rozpletení a opakování', startT: 0.65, endT: 1, cue: 'Znovu od sebe do šířky boků; brusle po celou dobu nezvedej z ledu.' },
    ],
  },

  {
    trickId: 'freestyle-180-jump',
    title: '180° skok z jízdy vpřed do jízdy vzad',
    source: 'fsiks-tricktionary',
    notes: 'Odraz z obou nohou, ve vzduchu půl otáčky proti směru hodinových ručiček, doskok na obě nohy do jízdy vzad.',
    durationSec: 4.2,
    path: [
      { kind: 'line', len: 300, time: 0.42 },
      { kind: 'line', len: 90, time: 0.13 },
      { kind: 'line', len: 240, time: 0.45 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.3, hipYaw: 0, shoulderYaw: 12, rise: -8 },
      { t: 0.4, hipYaw: 0, shoulderYaw: 10, rise: -24 },
      { t: 0.43, hipYaw: -15, shoulderYaw: -30, rise: 2 },
      { t: 0.49, hipYaw: -100, shoulderYaw: -115, rise: 26 },
      { t: 0.55, hipYaw: -180, shoulderYaw: -180, rise: 0 },
      { t: 0.62, hipYaw: -180, shoulderYaw: -180, rise: -24 },
      { t: 1, hipYaw: -180, shoulderYaw: -180, rise: -8 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.42, a: 0, n: -12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.43, frame: 'body', a: 0, n: -11, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.49, lift: 24 },
      { t: 0.545, lift: 4 },
      { t: 0.55, frame: 'path', a: 0, n: 12, yaw: -180, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: -180 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.42, a: 0, n: 12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.43, frame: 'body', a: 0, n: 11, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.49, lift: 24 },
      { t: 0.545, lift: 4 },
      { t: 0.55, frame: 'path', a: 0, n: -12, yaw: -180, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -12, yaw: -180 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.3, cue: 'Jeď vpřed po dvou nohách, ruce před tělem, pohled vpřed.' },
      { label: 'Příprava a odraz', startT: 0.3, endT: 0.43, cue: 'Pokrč kolena, váha na bříška a odraz se z obou nohou zároveň vzhůru.' },
      { label: 'Půlotáčka', startT: 0.43, endT: 0.55, cue: 'Hlava a ramena vedou rotaci jen o 180°, tělo drž rovně v ose.' },
      { label: 'Doskok vzad', startT: 0.55, endT: 1, cue: 'Dopadni na obě nohy přes bříška do pokrčených kolen a jeď plynule vzad.' },
    ],
  },

  {
    trickId: 'freestyle-360-jump',
    title: '360° skok na rovno',
    source: 'original',
    notes: 'Odraz z obou nohou, ve vzduchu celá otáčka proti směru hodinových ručiček, doskok na obě nohy zpět do jízdy vpřed.',
    durationSec: 4.4,
    path: [
      { kind: 'line', len: 300, time: 0.4 },
      { kind: 'line', len: 120, time: 0.18 },
      { kind: 'line', len: 260, time: 0.42 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.28, hipYaw: 0, shoulderYaw: 20, rise: -8 },
      { t: 0.38, hipYaw: 4, shoulderYaw: 25, rise: -26 },
      { t: 0.41, hipYaw: -20, shoulderYaw: -35, rise: 4 },
      { t: 0.49, hipYaw: -180, shoulderYaw: -200, rise: 34 },
      { t: 0.58, hipYaw: -360, shoulderYaw: -360, rise: 0 },
      { t: 0.65, hipYaw: -360, shoulderYaw: -360, rise: -24 },
      { t: 1, hipYaw: -360, shoulderYaw: -360, rise: -6 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.4, a: 0, n: -12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.41, frame: 'body', a: 0, n: -10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.49, lift: 32 },
      { t: 0.575, lift: 4 },
      { t: 0.58, frame: 'path', a: 0, n: -12, yaw: -360, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -12, yaw: -360 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.4, a: 0, n: 12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.41, frame: 'body', a: 0, n: 10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.49, lift: 32 },
      { t: 0.575, lift: 4 },
      { t: 0.58, frame: 'path', a: 0, n: 12, yaw: -360, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: -360 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.28, cue: 'Jeď vpřed po dvou nohách, kolena pružná.' },
      { label: 'Předtočení a odraz', startT: 0.28, endT: 0.41, cue: 'Ramena se natočí proti rotaci, pokrč kolena a odraz se z obou bříšek zároveň.' },
      { label: 'Otáčka ve vzduchu', startT: 0.41, endT: 0.58, cue: 'Sbal paže k tělu, nohy u sebe, otoč celou otáčku kolem svislé osy.' },
      { label: 'Doskok vpřed', startT: 0.58, endT: 1, cue: 'Dopadni na obě nohy do pokrčených kolen a vyjeď rovně vpřed.' },
    ],
  },

  {
    trickId: 'freestyle-540-jump',
    title: '540° skok (1,5 otáčky)',
    source: 'fsiks-tricktionary',
    notes: 'Silný odraz z obou nohou z jízdy vpřed, ve vzduchu jeden a půl otáčky proti směru hodinových ručiček, doskok na obě nohy do jízdy vzad.',
    durationSec: 4.6,
    path: [
      { kind: 'line', len: 320, time: 0.38 },
      { kind: 'line', len: 140, time: 0.22 },
      { kind: 'line', len: 250, time: 0.4 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.26, hipYaw: 0, shoulderYaw: 25, rise: -8 },
      { t: 0.36, hipYaw: 6, shoulderYaw: 30, rise: -30 },
      { t: 0.39, hipYaw: -30, shoulderYaw: -50, rise: 6 },
      { t: 0.49, hipYaw: -290, shoulderYaw: -310, rise: 44 },
      { t: 0.6, hipYaw: -540, shoulderYaw: -540, rise: 0 },
      { t: 0.67, hipYaw: -540, shoulderYaw: -540, rise: -26 },
      { t: 1, hipYaw: -540, shoulderYaw: -540, rise: -8 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.38, a: 0, n: -12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.39, frame: 'body', a: 0, n: -9, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.43, lift: 28 },
      { t: 0.49, lift: 46 },
      { t: 0.595, lift: 4 },
      { t: 0.6, frame: 'path', a: 0, n: 12, yaw: -540, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: -540 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.38, a: 0, n: 12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.39, frame: 'body', a: 0, n: 9, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.43, lift: 28 },
      { t: 0.49, lift: 46 },
      { t: 0.595, lift: 4 },
      { t: 0.6, frame: 'path', a: 0, n: -12, yaw: -540, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -12, yaw: -540 },
    ],
    phases: [
      { label: 'Rychlý rozjezd', startT: 0, endT: 0.26, cue: 'Jeď vpřed v dobré rychlosti, těžiště níž v pokrčených kolenou.' },
      { label: 'Předtočení a odraz', startT: 0.26, endT: 0.39, cue: 'Předtoč ramena, hluboko do kolen a vystřel z obou nohou kolmo vzhůru.' },
      { label: '1,5 otáčky ve vzduchu', startT: 0.39, endT: 0.6, cue: 'Nahoře pevně sbal lokty a dlaně k hrudníku, nohy pod sebou, osa svislá.' },
      { label: 'Doskok vzad', startT: 0.6, endT: 1, cue: 'Před dopadem pootevři paže, dopadni na obě nohy a vyjeď plynule vzad.' },
    ],
  },

  {
    trickId: '450-stop',
    title: '450° skok do hokejového zastavení',
    source: 'fsiks-tricktionary',
    notes:
      'Skok z obou nohou s rotací 360° + 90° proti směru hodinových ručiček; doskok bokem ke směru jízdy přímo do hokejového smyku (přední pravá vnitřní, zadní levá vnější hrana).',
    durationSec: 4.6,
    path: [
      { kind: 'line', len: 330, time: 0.36 },
      { kind: 'line', len: 130, time: 0.2 },
      { kind: 'line', len: 100, time: 0.24 },
      { kind: 'hold', time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.24, hipYaw: 0, shoulderYaw: 25, rise: -8 },
      { t: 0.34, hipYaw: 4, shoulderYaw: 30, rise: -28 },
      { t: 0.37, hipYaw: -30, shoulderYaw: -50, rise: 4 },
      { t: 0.46, hipYaw: -250, shoulderYaw: -270, rise: 36 },
      { t: 0.56, hipYaw: -450, shoulderYaw: -430, rise: 0 },
      { t: 0.62, hipYaw: -450, shoulderYaw: -420, rise: -24 },
      { t: 0.8, hipYaw: -450, shoulderYaw: -415, rise: -26 },
      { t: 1, hipYaw: -450, shoulderYaw: -410, rise: -12 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.36, a: 0, n: -12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.37, frame: 'body', a: 0, n: -11, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.46, lift: 32 },
      { t: 0.555, lift: 4 },
      // Lands still in the body frame (hips stay at -450° from here on), so the blade does not
      // whip around the hips as it would with a frame switch at the end of a 450° rotation.
      { t: 0.56, a: -3, n: -16, yaw: 0, lift: 0, contact: 'skid', edge: 'O' },
      { t: 0.8, a: -4, n: -16 },
      { t: 0.82, contact: 'blade', edge: 'F' },
      { t: 1, a: -4, n: -16, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.36, a: 0, n: 12, yaw: 0, contact: 'air', lift: 4 },
      { t: 0.37, frame: 'body', a: 0, n: 11, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.46, lift: 32 },
      { t: 0.555, lift: 4 },
      { t: 0.56, a: -6, n: 18, yaw: 0, lift: 0, contact: 'skid', edge: 'I' },
      { t: 0.8, a: -6, n: 18 },
      { t: 0.82, contact: 'blade', edge: 'F' },
      { t: 1, a: -6, n: 18, yaw: 0 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.24, cue: 'Kontrolovaná rychlost vpřed, ramena připravená k rotaci.' },
      { label: 'Odraz', startT: 0.24, endT: 0.37, cue: 'Předtoč ramena, pokrč kolena a odraz se z obou nohou.' },
      { label: 'Otáčka + čtvrtotáčka', startT: 0.37, endT: 0.56, cue: 'Sbal paže, protoč celou otáčku a dotoč boky o další čtvrtinu bokem ke směru jízdy.' },
      { label: 'Doskok do smyku', startT: 0.56, endT: 0.8, cue: 'Dopadni měkce do hlubokého pokrčení a hned opři obě hrany do hokejové brzdy.' },
      { label: 'Zastavení', startT: 0.8, endT: 1, cue: 'Zpevni střed těla, dívej se přes přední rameno a zůstaň stát.' },
    ],
  },

  {
    trickId: 'x-stop',
    title: 'X-Stop (brzda se zkříženýma nohama)',
    source: 'fsiks-tricktionary',
    notes:
      'Levá noha se předsadí křížem před pravou a postaví se špičkou šikmo napříč; obě brusle škrábou led na vnitřních hranách a tvoří zkřížené X (jako pluh se zkříženýma nohama).',
    durationSec: 3.6,
    path: [
      { kind: 'line', len: 320, time: 0.42 },
      { kind: 'line', len: 120, time: 0.38 },
      { kind: 'hold', time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.36, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 0.46, hipYaw: 15, shoulderYaw: 5, rise: -20 },
      { t: 0.8, hipYaw: 18, shoulderYaw: 5, rise: -24 },
      { t: 1, hipYaw: 15, shoulderYaw: 5, rise: -12 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.36, a: 0, n: -12, yaw: 0 },
      { t: 0.38, a: 6, n: -12, yaw: 10, lift: 6, contact: 'air' },
      { t: 0.44, a: 24, n: 10, yaw: 60, lift: 4 },
      { t: 0.46, a: 26, n: 14, yaw: 75, lift: 0, contact: 'skid', edge: 'I' },
      { t: 0.8, a: 24, n: 14, yaw: 75 },
      { t: 0.82, contact: 'blade', edge: 'F' },
      { t: 1, a: 24, n: 14, yaw: 75 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F', weight: 0.5 },
      { t: 0.36, a: 0, n: 12, yaw: 0, edge: 'I', weight: 0.5 },
      { t: 0.4, a: -4, n: 8, yaw: -10, weight: 1 },
      { t: 0.46, a: -10, n: 4, yaw: -40, contact: 'skid', edge: 'I', weight: 0.7 },
      { t: 0.8, a: -10, n: 4, yaw: -42, weight: 0.5 },
      { t: 0.82, contact: 'blade', edge: 'F' },
      { t: 1, a: -10, n: 4, yaw: -42, weight: 0.5 },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.36, cue: 'Jeď vpřed po dvou nohách, váhu postupně přenášej na pravou.' },
      { label: 'Překřížení', startT: 0.36, endT: 0.46, cue: 'Levou nohu předsaď křížem před pravou a polož ji špičkou šikmo napříč směru jízdy.' },
      { label: 'Smyk do X', startT: 0.46, endT: 0.8, cue: 'Obě kolena pružně pokrčená, levá vnitřní hrana plynule škrábe led, pravá vede směr.' },
      { label: 'Zastavení', startT: 0.8, endT: 1, cue: 'Trup vzpřímeně nad pravou nohou, pak nohy rozpleť do základního postoje.' },
    ],
  },

  {
    trickId: 'hydroblade',
    title: 'Hydroblade (LZdov)',
    source: 'original',
    notes:
      'Hluboký skluz na levé vnitřní hraně vzad v utahujícím se oblouku, boky těsně nad ledem a trup sklopený do kruhu. Pravá volná noha je natažená a překřížená za stojnou nohou nízko nad ledem. Výjezd na pravou vnější vzad.',
    durationSec: 6,
    path: [
      { kind: 'arc', radius: 420, turn: -50, time: 0.22 },
      { kind: 'arc', radius: 220, turn: -120, time: 0.56 },
      { kind: 'arc', radius: 320, turn: -50, time: 0.22 },
    ],
    body: [
      { t: 0, hipYaw: 180, shoulderYaw: 180, rise: -8 },
      { t: 0.2, hipYaw: 180, shoulderYaw: 190, rise: -14 },
      { t: 0.34, hipYaw: 180, shoulderYaw: 215, rise: -58 },
      { t: 0.72, hipYaw: 180, shoulderYaw: 220, rise: -62 },
      { t: 0.84, hipYaw: 180, shoulderYaw: 195, rise: -16 },
      { t: 1, hipYaw: 180, shoulderYaw: 185, rise: -6 },
    ],
    left: [
      { t: 0, a: 0, n: 12, yaw: 180, contact: 'blade' },
      { t: 0.22, a: 0, n: 14, yaw: 180, edge: 'I' },
      { t: 0.34, a: 0, n: 30, yaw: 180 },
      { t: 0.72, a: 0, n: 30, yaw: 180 },
      { t: 0.84, a: 0, n: 12, yaw: 180, contact: 'air', lift: 4 },
      { t: 0.86, frame: 'body', a: -6, n: -14, yaw: 0, lift: 8 },
      { t: 1, a: -40, n: -8, lift: 20 },
    ],
    right: [
      { t: 0, a: 0, n: -12, yaw: 180, contact: 'blade' },
      { t: 0.2, a: 0, n: -12, yaw: 180, contact: 'air', lift: 4 },
      { t: 0.22, frame: 'body', a: 0, n: 12, yaw: 0, lift: 6 },
      // Crossed behind the standing leg (legitimate side swap of the free foot).
      { t: 0.28, a: -26, n: -8, yaw: -25, lift: 8 },
      { t: 0.34, a: -18, n: -30, yaw: -40, lift: 4 },
      { t: 0.72, a: -20, n: -36, yaw: -45, lift: 3 },
      { t: 0.77, a: -24, n: -10, yaw: -25, lift: 8 },
      { t: 0.8, a: -6, n: 8, yaw: -10, lift: 8 },
      { t: 0.82, frame: 'path', a: 0, n: -12, yaw: 180, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -12, yaw: 180 },
    ],
    phases: [
      { label: 'Nájezd vzad', startT: 0, endT: 0.22, cue: 'Jeď vzad po dvou nohách obloukem doleva, váhu přenášej na levou.' },
      { label: 'Spouštění', startT: 0.22, endT: 0.34, cue: 'Levé koleno hluboko, pravou nohu natáhni a překřiž za stojnou nohu, trup sklop do kruhu.' },
      { label: 'Hydroblade', startT: 0.34, endT: 0.72, cue: 'Boky těsně nad ledem, levá vnitřní hrana vzad drží utahující se oblouk, ruka může hladit led.' },
      { label: 'Zvednutí', startT: 0.72, endT: 0.84, cue: 'Zatlač ze stojné nohy, zvedni trup a pravou nohu vrať pod tělo na led.' },
      { label: 'Výjezd', startT: 0.84, endT: 1, cue: 'Přenes váhu na pravou vnější hranu vzad a levou nohu nech volně natažanou.' },
    ],
  },

  {
    trickId: 'knee-slide-spinout',
    title: 'Skluz po koleni s výjezdem přes otočku',
    source: 'fsiks-tricktionary',
    notes:
      'Z jízdy vpřed se boky stočí o 90° doleva jako u hokejové brzdy. Pravá noha se vysune ve směru jízdy a smýká po vnitřní hraně, levé koleno (holeň s chráničem) klesne na led za tělem — v animaci je to světlý smyk levé „nohy“. Po skluzu se bruslař zvedne do postoje hokejové brzdy a na obou bruslích se smykem dotočí zpět do jízdy vpřed (tři čtvrtě otáčky doleva).',
    durationSec: 5.6,
    path: [
      { kind: 'line', len: 300, time: 0.24 },
      { kind: 'arc', radius: 260, turn: -60, time: 0.34 },
      { kind: 'spin', turns: -1, radius: 10, time: 0.24 },
      { kind: 'line', len: 180, time: 0.18 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.2, hipYaw: 0, shoulderYaw: 0, rise: -12 },
      { t: 0.3, hipYaw: -80, shoulderYaw: -55, rise: -48 },
      { t: 0.56, hipYaw: -85, shoulderYaw: -60, rise: -52 },
      { t: 0.62, hipYaw: -85, shoulderYaw: -95, rise: -22 },
      { t: 0.78, hipYaw: 0, shoulderYaw: -5, rise: -14 },
      { t: 0.9, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -6 },
    ],
    // Left: lifted as the hips turn, then knee (shin) on the ice behind the body; placed back
    // as the rear foot of a hockey-stop stance; both blades pivot round into forward skating.
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.21, a: 0, n: -12, yaw: 0, lift: 0, contact: 'air' },
      { t: 0.25, a: -8, n: 10, yaw: 50, lift: 12 },
      { t: 0.3, a: -12, n: 34, yaw: 90, lift: 0, contact: 'skid', edge: 'F' },
      { t: 0.56, a: -12, n: 34, yaw: 90, contact: 'air' },
      { t: 0.585, a: -16, n: 16, yaw: 0, lift: 14 },
      { t: 0.61, a: -16, n: 0, yaw: -90, lift: 0, contact: 'skid', edge: 'O' },
      { t: 0.62, a: -16, n: 0, yaw: -90 },
      { t: 0.71, a: -10, n: -10, yaw: -45, edge: 'F' },
      { t: 0.8, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.86, edge: 'auto' },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    // Right: skids out ahead in the direction of travel (inside edge, braking like the front
    // foot of a hockey stop), is drawn back under the body and pivots round with the left.
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.2, a: 0, n: 12, yaw: 0, contact: 'skid', edge: 'I' },
      { t: 0.3, a: 38, n: 4, yaw: -70 },
      { t: 0.56, a: 36, n: 4, yaw: -72 },
      { t: 0.62, a: 16, n: 0, yaw: -90 },
      { t: 0.71, a: 10, n: 10, yaw: -45, edge: 'F' },
      { t: 0.8, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.86, edge: 'auto' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.2, cue: 'Jeď vpřed po dvou nohách, kolena pokrčená.' },
      { label: 'Natočení a pokles', startT: 0.2, endT: 0.3, cue: 'Stoč boky doleva jako do hokejové brzdy, pravou nohu vystrč ve směru jízdy a levé koleno s chráničem spusť na led.' },
      { label: 'Skluz po koleni', startT: 0.3, endT: 0.56, cue: 'Váha nad kolenem, pravá noha natažená na vnitřní hraně brzdí a drží oblouk.' },
      { label: 'Zvednutí', startT: 0.56, endT: 0.62, cue: 'Zatlač z pravé nohy, zvedni koleno a postav levou brusli pod tělo — stojíš jako v hokejové brzdě.' },
      { label: 'Otočka a výjezd', startT: 0.62, endT: 1, cue: 'Ramena vedou doleva, obě brusle se na bříškách dotočí smykem do jízdy vpřed a plynule vyjeď.' },
    ],
  },

  {
    trickId: 'bootslide',
    title: 'Bootslide (skluz po botě)',
    source: 'fsiks-tricktionary',
    notes:
      'Pro hokejové brusle: levá přední noha jede obloukem po vnější hraně a nese většinu váhy; pravá zadní noha je položená na vnitřní bok skeletu a klouže po botě (v animaci světlý smyk).',
    durationSec: 5.2,
    path: [
      { kind: 'line', len: 170, time: 0.22 },
      { kind: 'arc', radius: 360, turn: -75, time: 0.56 },
      { kind: 'line', len: 150, time: 0.22 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.2, hipYaw: 0, shoulderYaw: -5, rise: -12 },
      { t: 0.3, hipYaw: 20, shoulderYaw: -10, rise: -44 },
      { t: 0.74, hipYaw: 22, shoulderYaw: -12, rise: -46 },
      { t: 0.84, hipYaw: 0, shoulderYaw: 0, rise: -10 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -6 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', weight: 0.5 },
      { t: 0.2, a: 0, n: -12, yaw: 0, weight: 0.5 },
      { t: 0.3, a: 22, n: -8, yaw: 0, weight: 0.7 },
      { t: 0.76, a: 22, n: -8, yaw: 0, weight: 0.7 },
      { t: 0.84, a: 0, n: -12, yaw: 0, weight: 0.5 },
      { t: 1, a: 0, n: -12, yaw: 0, weight: 0.5 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.2, a: 0, n: 12, yaw: 0 },
      { t: 0.24, a: -14, n: 12, yaw: 10, lift: 6, contact: 'air' },
      { t: 0.3, a: -44, n: 10, yaw: 25, lift: 0, contact: 'skid', edge: 'I' },
      { t: 0.74, a: -44, n: 10, yaw: 25 },
      { t: 0.76, a: -38, n: 12, yaw: 15, lift: 4, contact: 'air' },
      { t: 0.84, a: 0, n: 12, yaw: 0, lift: 0, contact: 'blade', edge: 'auto' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.2, cue: 'Naber kontrolovanou rychlost a hluboko pokrč kolena.' },
      { label: 'Položení boty', startT: 0.2, endT: 0.3, cue: 'Pravou nohu vysuň dozadu a nakloň ji až na bok skeletu, nůž se nesmí zaříznout.' },
      { label: 'Skluz po botě', startT: 0.3, endT: 0.74, cue: 'Levá noha vpředu vede oblouk na vnější hraně a nese asi 70 % váhy, pravá bota klouže.' },
      { label: 'Návrat na nůž', startT: 0.74, endT: 1, cue: 'Zvedni pravou nohu zpět na nůž pod tělo a vyjeď po dvou.' },
    ],
  },

  {
    trickId: 'cantilever',
    title: 'Cantilever (záklon ve vnitřní roznožce)',
    source: 'fsiks-tricktionary',
    notes:
      'Vnitřní roznožka: levá brusle jede vpřed (LVdov), pravá vzad (PZdov) po oblouku doprava, hrudník míří do středu. Kolena se tlačí vpřed nad špičky a trup se zaklání téměř rovnoběžně s ledem.',
    durationSec: 6,
    path: [
      { kind: 'line', len: 150, time: 0.2 },
      { kind: 'arc', radius: 400, turn: 95, time: 0.6 },
      { kind: 'line', len: 140, time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.16, hipYaw: 0, shoulderYaw: 5, rise: -10 },
      { t: 0.27, hipYaw: 86, shoulderYaw: 84, rise: -24 },
      { t: 0.4, hipYaw: 90, shoulderYaw: 90, rise: -52 },
      { t: 0.68, hipYaw: 90, shoulderYaw: 90, rise: -56 },
      { t: 0.8, hipYaw: 88, shoulderYaw: 86, rise: -18 },
      { t: 0.92, hipYaw: 10, shoulderYaw: 10, rise: -6 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -4 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.17, a: 0, n: -12, yaw: 0 },
      { t: 0.29, a: 30, n: 0, yaw: 0 },
      { t: 0.4, a: 36, n: 0, yaw: 0 },
      { t: 0.68, a: 36, n: 0, yaw: 0 },
      { t: 0.8, a: 30, n: 0, yaw: 0 },
      { t: 0.93, a: 0, n: -12, yaw: 0 },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.17, a: 0, n: 12, yaw: 0, lift: 0, contact: 'air' },
      { t: 0.19, a: -2, n: 16, yaw: 30, lift: 8 },
      { t: 0.25, a: -22, n: 6, yaw: 165, lift: 8 },
      { t: 0.28, a: -30, n: 0, yaw: 180, lift: 0, contact: 'blade' },
      { t: 0.4, a: -36, n: 0, yaw: 180 },
      { t: 0.68, a: -36, n: 0, yaw: 180 },
      { t: 0.8, a: -30, n: 0, yaw: 180, lift: 0, contact: 'air' },
      { t: 0.82, a: -22, n: 8, yaw: 150, lift: 8 },
      { t: 0.89, a: -2, n: 14, yaw: 30, lift: 8 },
      { t: 0.92, a: 0, n: 12, yaw: 0, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.17, cue: 'Jeď vpřed čistou rychlostí a začni zatáčet doprava.' },
      { label: 'Vnitřní roznožka', startT: 0.17, endT: 0.29, cue: 'Pravou nohu vytoč patou k levé a polož ji vzad; obě brusle na vnitřních hranách, hrudník do kruhu.' },
      { label: 'Záklon', startT: 0.29, endT: 0.4, cue: 'Kolena tlač vpřed nad špičky a postupně spouštěj záda dozadu, střed těla zpevněný.' },
      { label: 'Cantilever', startT: 0.4, endT: 0.68, cue: 'Trup téměř rovnoběžně s ledem, ruce rozpažené, obě vnitřní hrany drží oblouk.' },
      { label: 'Zvednutí a výjezd', startT: 0.68, endT: 1, cue: 'Zatlač boky vpřed, zvedni trup nad brusle, vrať pravou nohu vpřed a vyjeď.' },
    ],
  },

  GRAPEVINE,

  {
    trickId: 'compass-spin',
    title: 'Compass (kružítko kolem pravé špičky)',
    source: 'fsiks-tricktionary',
    notes:
      'Pravá noha je zapíchnutá špičkou ve středu jako hrot kružítka a jen se otáčí na místě; levá brusle jede kolem ní vpřed po vnitřní hraně (LVdov) ve směru hodinových ručiček. Boky jsou natočené ke středu.',
    durationSec: 5.4,
    path: [
      { kind: 'line', len: 110, time: 0.16 },
      { kind: 'spin', turns: 1.25, radius: 10, time: 0.68 },
      { kind: 'line', len: 110, time: 0.16 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.14, hipYaw: 10, shoulderYaw: 15, rise: -14 },
      { t: 0.22, hipYaw: 40, shoulderYaw: 50, rise: -26 },
      { t: 0.8, hipYaw: 40, shoulderYaw: 50, rise: -26 },
      { t: 0.9, hipYaw: 5, shoulderYaw: 5, rise: -8 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -6 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.14, a: 0, n: -14, yaw: 0, edge: 'I' },
      // The circling leg spirals out to a wide compass and narrows again only slowly, so the
      // blade always glides along its own tracing.
      { t: 0.36, a: 0, n: -42, yaw: 0 },
      { t: 0.74, a: 0, n: -42, yaw: 0 },
      { t: 0.88, a: 0, n: -22, yaw: 0, edge: 'F' },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.12, a: 0, n: 12, yaw: 0 },
      { t: 0.14, a: 0, n: 10, yaw: 40, lift: 6, contact: 'air' },
      { t: 0.16, a: 0, n: 10, yaw: 90, lift: 0, contact: 'pick', pin: true },
      { t: 0.84, a: 0, n: 10, yaw: 90, lift: 4, contact: 'air' },
      { t: 0.9, a: 0, n: 12, yaw: 0, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Nájezd', startT: 0, endT: 0.14, cue: 'Jeď vpřed po dvou, pokrč kolena a připrav pravou nohu.' },
      { label: 'Zapíchnutí středu', startT: 0.14, endT: 0.22, cue: 'Zaboř pravou špičku do ledu pod tělem — to je hrot kružítka, pata míří k levé brusli.' },
      { label: 'Kroužení', startT: 0.22, endT: 0.84, cue: 'Levou nohu natáhni do strany a veď ji v pevném kruhu po vnitřní hraně vpřed; váha nad středovou nohou, boky ke středu.' },
      { label: 'Výjezd', startT: 0.84, endT: 1, cue: 'Vytáhni špičku z ledu, postav obě nohy a vyjeď vpřed.' },
    ],
  },

  {
    trickId: 'infinity-8',
    title: 'Infinity 8 (osmička po dvou nohách)',
    source: 'fsiks-tricktionary',
    notes:
      'Osmička ze dvou dotýkajících se kruhů po dvou nohách. V levé smyčce jede levá na vnější a pravá na vnitřní hraně, ve středu se přes plochu hrany přehodí a v pravé smyčce je to naopak.',
    durationSec: 8,
    path: [
      { kind: 'arc', radius: 170, turn: -360, time: 0.5 },
      { kind: 'arc', radius: 170, turn: 360, time: 0.5 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.12, hipYaw: -8, shoulderYaw: -25, rise: -16 },
      { t: 0.38, hipYaw: -8, shoulderYaw: -25, rise: -16 },
      { t: 0.5, hipYaw: 0, shoulderYaw: 0, rise: -2 },
      { t: 0.62, hipYaw: 8, shoulderYaw: 25, rise: -16 },
      { t: 0.88, hipYaw: 8, shoulderYaw: 25, rise: -16 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -4 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.25, a: -4, n: -14, yaw: 0 },
      { t: 0.5, a: 0, n: -12, yaw: 0 },
      { t: 0.75, a: 4, n: -12, yaw: 0 },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.25, a: 4, n: 12, yaw: 0 },
      { t: 0.5, a: 0, n: 12, yaw: 0 },
      { t: 0.75, a: -4, n: 14, yaw: 0 },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Levá smyčka', startT: 0, endT: 0.44, cue: 'Nakloň se doleva: levá brusle na vnější, pravá na vnitřní hraně, v oblouku pokrč kolena.' },
      { label: 'Přehození hran', startT: 0.44, endT: 0.56, cue: 'Ve středu osmičky se zvedni, srovnej trup nad bruslemi a přejdi přes plochu nožů.' },
      { label: 'Pravá smyčka', startT: 0.56, endT: 0.94, cue: 'Nakloň se doprava: pravá na vnější, levá na vnitřní hraně, znovu hluboko do kolen.' },
      { label: 'Návrat do středu', startT: 0.94, endT: 1, cue: 'Zvedni se a navaž další osmičku ve stejném rytmu.' },
    ],
  },

  triangleSpinMove(),

  {
    trickId: 'pendulum-footwork',
    title: 'Pendulum (kyvadlo z nohy na nohu)',
    source: 'fsiks-tricktionary',
    notes:
      'Váha se jako kyvadlo přelévá z nohy na nohu: stojná noha jede krátký oblouk po vnější hraně, volná noha se vyhoupne obloučkem do strany a vrací se na led. Dráha boků tvoří mírnou vlnovku.',
    durationSec: 6,
    path: [
      { kind: 'line', len: 70, time: 0.08 },
      { kind: 'arc', radius: 320, turn: -14, time: 0.16 },
      { kind: 'arc', radius: 320, turn: 28, time: 0.18 },
      { kind: 'arc', radius: 320, turn: -28, time: 0.18 },
      { kind: 'arc', radius: 320, turn: 28, time: 0.18 },
      { kind: 'arc', radius: 320, turn: -14, time: 0.14 },
      { kind: 'line', len: 70, time: 0.08 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.16, hipYaw: -10, shoulderYaw: -4, rise: -2 },
      { t: 0.24, hipYaw: 0, shoulderYaw: 0, rise: -16 },
      { t: 0.33, hipYaw: 10, shoulderYaw: 4, rise: -2 },
      { t: 0.42, hipYaw: 0, shoulderYaw: 0, rise: -16 },
      { t: 0.51, hipYaw: -10, shoulderYaw: -4, rise: -2 },
      { t: 0.6, hipYaw: 0, shoulderYaw: 0, rise: -16 },
      { t: 0.69, hipYaw: 10, shoulderYaw: 4, rise: -2 },
      { t: 0.78, hipYaw: 0, shoulderYaw: 0, rise: -16 },
      { t: 0.86, hipYaw: -8, shoulderYaw: -4, rise: -4 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -6 },
    ],
    // Left stands on lobes 1, 3, 5 (left arcs); right on lobes 2, 4 (right arcs).
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.08, a: 0, n: -6, yaw: 0 },
      { t: 0.23, a: 0, n: -6, yaw: 0 },
      { t: 0.241, contact: 'air', lift: 0 },
      { t: 0.25, frame: 'body', a: 0, n: -14, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.33, a: 12, n: -50, yaw: -20, lift: 30 },
      { t: 0.41, a: 0, n: -12, yaw: 0, lift: 4 },
      { t: 0.42, frame: 'path', a: 0, n: -6, yaw: 0, lift: 0, contact: 'blade' },
      { t: 0.59, a: 0, n: -6, yaw: 0 },
      { t: 0.601, contact: 'air', lift: 0 },
      { t: 0.61, frame: 'body', a: 0, n: -14, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.69, a: 12, n: -50, yaw: -20, lift: 30 },
      { t: 0.77, a: 0, n: -12, yaw: 0, lift: 4 },
      { t: 0.78, frame: 'path', a: 0, n: -6, yaw: 0, lift: 0, contact: 'blade' },
      { t: 0.92, a: 0, n: -8, yaw: 0 },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.07, a: 0, n: 12, yaw: 0 },
      { t: 0.075, contact: 'air', lift: 0 },
      { t: 0.09, frame: 'body', a: 0, n: 14, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.16, a: 12, n: 50, yaw: 20, lift: 30 },
      { t: 0.23, a: 0, n: 12, yaw: 0, lift: 4 },
      { t: 0.24, frame: 'path', a: 0, n: 6, yaw: 0, lift: 0, contact: 'blade' },
      { t: 0.41, a: 0, n: 6, yaw: 0 },
      { t: 0.421, contact: 'air', lift: 0 },
      { t: 0.43, frame: 'body', a: 0, n: 14, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.51, a: 12, n: 50, yaw: 20, lift: 30 },
      { t: 0.59, a: 0, n: 12, yaw: 0, lift: 4 },
      { t: 0.6, frame: 'path', a: 0, n: 6, yaw: 0, lift: 0, contact: 'blade' },
      { t: 0.77, a: 0, n: 6, yaw: 0 },
      { t: 0.781, contact: 'air', lift: 0 },
      { t: 0.79, frame: 'body', a: 0, n: 14, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.86, a: 12, n: 46, yaw: 20, lift: 26 },
      { t: 0.92, a: 0, n: 12, yaw: 0, lift: 4 },
      { t: 0.93, frame: 'path', a: 0, n: 12, yaw: 0, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Rozjezd', startT: 0, endT: 0.08, cue: 'Jeď vpřed po dvou nohách, kolena pokrčená.' },
      { label: 'Kyv na levé', startT: 0.08, endT: 0.24, cue: 'Přenes váhu na levou vnější hranu a pravou nohu vyhoupni obloučkem do strany.' },
      { label: 'Kyv na pravé', startT: 0.24, endT: 0.42, cue: 'Pravou polož na led, přelij na ni váhu a vyhoupni levou — jako kyvadlo.' },
      { label: 'Opakování', startT: 0.42, endT: 0.92, cue: 'Každý skluz drž aspoň vteřinu, pohyb vychází z pánve, ramena zůstávají klidná.' },
      { label: 'Výjezd', startT: 0.92, endT: 1, cue: 'Polož obě nohy vedle sebe a jeď dál po dvou.' },
    ],
  },

  {
    trickId: 'butterfly-kick-ice',
    title: 'Butterfly kick (B-kick)',
    source: 'fsiks-tricktionary',
    notes:
      'Nájezd obloukem doleva, hluboký předklon (U-dip), pravá noha švihne vysoko za tělo, odraz z levé, tělo letí téměř vodorovně a otočí se o celou otáčku proti směru hodinových ručiček; doskok nejdřív na pravou, pak se přidá levá.',
    durationSec: 5,
    path: [
      { kind: 'arc', radius: 300, turn: -70, time: 0.36 },
      { kind: 'line', len: 150, time: 0.2 },
      { kind: 'arc', radius: 360, turn: -40, time: 0.44 },
    ],
    body: [
      { t: 0, hipYaw: -5, shoulderYaw: -15, rise: -8 },
      { t: 0.24, hipYaw: 20, shoulderYaw: 35, rise: -46 },
      { t: 0.33, hipYaw: -20, shoulderYaw: -45, rise: -16 },
      { t: 0.36, hipYaw: -60, shoulderYaw: -90, rise: 6 },
      { t: 0.45, hipYaw: -200, shoulderYaw: -220, rise: 34 },
      { t: 0.56, hipYaw: -360, shoulderYaw: -360, rise: -6 },
      { t: 0.64, hipYaw: -360, shoulderYaw: -360, rise: -34 },
      { t: 1, hipYaw: -360, shoulderYaw: -360, rise: -6 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade' },
      { t: 0.2, a: 0, n: -10, yaw: 0 },
      { t: 0.35, a: 0, n: -8, yaw: -10 },
      { t: 0.355, contact: 'air', lift: 4 },
      { t: 0.365, frame: 'body', a: 0, n: -10, yaw: 0, lift: 10 },
      { t: 0.43, a: -50, n: -16, lift: 60 },
      { t: 0.5, a: -40, n: -14, lift: 60 },
      { t: 0.6, a: -24, n: -12, lift: 28 },
      { t: 0.67, a: -4, n: -12, lift: 6 },
      { t: 0.68, frame: 'path', a: 0, n: -12, yaw: -360, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -12, yaw: -360 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade' },
      { t: 0.17, a: 0, n: 12, yaw: 0 },
      { t: 0.175, contact: 'air', lift: 4 },
      { t: 0.19, frame: 'body', a: -10, n: 14, yaw: 0, lift: 8 },
      { t: 0.3, a: -40, n: 14, lift: 30 },
      { t: 0.37, a: -64, n: 16, lift: 85 },
      { t: 0.46, a: -24, n: 14, lift: 50 },
      { t: 0.55, a: 0, n: 12, lift: 6 },
      { t: 0.56, frame: 'path', a: 0, n: 12, yaw: -360, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: 12, yaw: -360 },
    ],
    phases: [
      { label: 'Nájezd obloukem', startT: 0, endT: 0.17, cue: 'Jeď obloukem doleva, váhu přenášej na levou nohu.' },
      { label: 'U-dip a švih', startT: 0.17, endT: 0.36, cue: 'Hluboko se předkloň hrudníkem ke koleni, pak prudce zvedni hruď a vyšvihni pravou patu ke stropu.' },
      { label: 'Let naplocho', startT: 0.36, endT: 0.56, cue: 'Odraz z levé a zvedni ji za pravou — tělo letí téměř vodorovně a nohy se nůžkovitě prostřídají.' },
      { label: 'Doskok na pravou', startT: 0.56, endT: 0.68, cue: 'Dopadni nejdřív na pravou do hlubokého pokrčení kolene, levou přilož vzápětí.' },
      { label: 'Výjezd', startT: 0.68, endT: 1, cue: 'Zůstaň nízko a vyjeď po dvou plynule obloukem.' },
    ],
  },
]
