import type { FootKey, MoveSpec } from '@/utils/footworkBuilder'

/**
 * Learn-to-skate basics. Geometry follows the coach-verified rigs of the Field Guide to
 * Figure Skating (figureskating.guide, CC BY-SA 4.0) where one exists (swizzles, snowplough,
 * T-stop, one-foot glide, crossovers, two-foot turn, inside mohawk), re-authored for this
 * builder.
 *
 * Conventions: path frame `n` < 0 = toward the left of travel; a forward left-foot blade sits
 * at n < 0, a backward left-foot blade at n > 0 (the skater faces against the travel).
 */

const D2R = Math.PI / 180

/**
 * Repeats one cycle of foot keys (`t` in 0..1 of the cycle) `count` times across [t0, t1].
 * The first key of the cycle must carry every discrete field (`contact`, `edge`, `frame`);
 * it is repeated at `t1` to close the loop.
 */
function repeatKeys(cycle: readonly FootKey[], count: number, t0 = 0, t1 = 1): FootKey[] {
  const span = (t1 - t0) / count
  const out: FootKey[] = []
  for (let i = 0; i < count; i += 1) {
    for (const k of cycle) {
      if (k.t >= 1) continue
      out.push({ ...k, t: t0 + (i + k.t) * span })
    }
  }
  out.push({ ...cycle[0]!, t: t1 })
  return out
}

/**
 * Swizzle (lemon) feet: each blade runs its own circular inside-edge arc (radius `R`,
 * half-angle `A`), the two arcs mirrored about the line of travel. At the lemon's points the
 * feet are together and the blades pivot where they stand (toes or heels coming round) while
 * the hips carry on at a steady pace. Positions are converted to the hip's path frame.
 */
function swizzleFeet(direction: 'forward' | 'backward', count: number): {
  left: FootKey[]
  right: FootKey[]
  length: number
} {
  const A = 30 * D2R
  const R = 90
  const GAP = 10
  const ARC = 8
  const PIVOT = 1
  const STEPS = 16
  const chord = 2 * R * Math.sin(A)
  // At the point the feet keep gliding straight on while the blades turn on their flats.
  const pivotRun = (chord / ARC) * PIVOT
  const unit = ARC + PIVOT
  const units = count * unit
  const speed = (chord + pivotRun) / unit
  const back = direction === 'backward'

  /** The forward left blade: x along travel, y to the right of it, th its heading (deg). */
  const footAt = (u: number): { x: number; y: number; th: number; pivot: boolean } => {
    const j = Math.min(count - 1, Math.floor(u / unit))
    const r = u - j * unit
    const x0 = j * (chord + pivotRun)
    if (r >= ARC) {
      const v = Math.min(1, (r - ARC) / PIVOT)
      const s = v * v * (3 - 2 * v)
      return { x: x0 + chord + pivotRun * v, y: -GAP, th: (A - 2 * A * s) / D2R, pivot: true }
    }
    const th = -A + (2 * A * r) / ARC
    return {
      x: x0 + R * (Math.sin(th) - Math.sin(-A)),
      y: -GAP - R * (Math.cos(th) - Math.cos(A)),
      th: th / D2R,
      pivot: false,
    }
  }

  const left: FootKey[] = []
  const right: FootKey[] = []
  const samples: number[] = []
  for (let j = 0; j < count; j += 1) {
    for (let i = 0; i < STEPS; i += 1) samples.push(j * unit + (ARC * i) / STEPS)
    samples.push(j * unit + ARC, j * unit + ARC + PIVOT / 3, j * unit + ARC + (2 * PIVOT) / 3)
  }
  samples.push(units)
  for (const u of samples) {
    const f = footAt(u)
    const t = u / units
    const a = Math.round((f.x - (speed * u + chord / 2 - speed * (ARC / 2))) * 10) / 10
    const n = Math.round(f.y * 10) / 10
    const th = Math.round(f.th * 10) / 10
    // The points of the lemon (feet together, blades turning) are on the flat; the arcs'
    // inside edges are derived from the tracing.
    const r = u - Math.min(count - 1, Math.floor(u / unit)) * unit
    const edge = f.pivot || u >= units || r < ARC / STEPS || r >= (ARC * (STEPS - 1)) / STEPS ? 'F' : 'auto'
    // Backwards, the left blade runs the forward right blade's lemon, heel first.
    const l: FootKey = back ? { t, a, n: -n, yaw: 180 - th, edge } : { t, a, n, yaw: th, edge }
    const rr: FootKey = back ? { t, a, n, yaw: 180 + th, edge } : { t, a, n: -n, yaw: -th, edge }
    if (u === 0) {
      Object.assign(l, { frame: 'path', contact: 'blade' })
      Object.assign(rr, { frame: 'path', contact: 'blade' })
    }
    left.push(l)
    right.push(rr)
  }
  return { left, right, length: count * (chord + pivotRun) }
}

const FWD_SWIZZLE = swizzleFeet('forward', 4)
const BACK_SWIZZLE = swizzleFeet('backward', 4)

/** Knee pumping of a swizzle: deepest at the widest point of each lemon. */
function swizzleBody(count: number, hipYaw: number, shoulderYaw: number): MoveSpec['body'] {
  const keys: MoveSpec['body'] = [{ t: 0, hipYaw, shoulderYaw, rise: -5 }]
  for (let j = 0; j < count; j += 1) {
    keys.push({ t: (j + 0.45) / count, rise: -14 }, { t: (j + 0.92) / count, rise: -5 })
  }
  keys.push({ t: 1, hipYaw, shoulderYaw, rise: -5 })
  return keys
}

/* Forward crossovers, anticlockwise: L on LFO inside, R pushes on RFI, crosses in front and
   lands inside on RFI; L under-pushes on LFO and comes back round to the inside. */
const FWD_X_RIGHT: FootKey[] = [
  { t: 0, frame: 'path', a: 0, n: 10, yaw: 0, lift: 0, contact: 'blade', edge: 'auto' },
  // The push: the blade presses out on its inside edge (forced: a pushing blade skids sideways).
  { t: 0.04, a: -1, n: 12, yaw: 4, edge: 'I' },
  { t: 0.18, a: -10, n: 28, yaw: 22 },
  { t: 0.27, a: -16, n: 28, yaw: 18, lift: 6, contact: 'air' },
  { t: 0.38, a: 8, n: -4, yaw: -4, lift: 12 },
  { t: 0.45, a: 6, n: -16.5, yaw: -2, lift: 4 },
  { t: 0.5, a: 5, n: -14, lift: 0, contact: 'blade', edge: 'auto' },
  { t: 0.64, a: 3, n: -7, yaw: 0 },
  { t: 0.8, a: 1, n: 1 },
  { t: 0.92, a: 0, n: 6 },
]
const FWD_X_LEFT: FootKey[] = [
  { t: 0, frame: 'path', a: 0, n: -4, yaw: 0, lift: 0, contact: 'blade', edge: 'auto' },
  { t: 0.3, a: -1, n: -3 },
  // The under-push: pressing out under the body on the outside edge (forced, as above).
  { t: 0.55, a: -2, n: -2, edge: 'O' },
  { t: 0.7, a: -8, n: 12, yaw: -4 },
  { t: 0.78, a: -12, n: 22 },
  { t: 0.8, a: -13, n: 22, lift: 6, contact: 'air', edge: 'auto' },
  { t: 0.87, a: -24, n: 8, yaw: 0, lift: 10 },
  { t: 0.92, a: -6, n: -7, lift: 3 },
  { t: 0.96, a: -2, n: -5.5, lift: 0, contact: 'blade' },
]

/* Backward crossovers, clockwise (figureskating.guide lboCrossover): L on LBO inside (+n is the
   centre side and the skater's left), R pushes out on RBI, crosses in front of the skater (−a)
   and lands inside on RBI; L under-pushes on LBO and comes back round behind (+a). */
const BACK_X_RIGHT: FootKey[] = [
  { t: 0, frame: 'path', a: 0, n: -10, yaw: 180, lift: 0, contact: 'blade', edge: 'I' },
  { t: 0.04, a: -1, n: -12, yaw: 176, edge: 'I' },
  { t: 0.18, a: -10, n: -28, yaw: 158 },
  { t: 0.27, a: -14, n: -28, yaw: 164, lift: 6, contact: 'air' },
  { t: 0.38, a: -12, n: 4, yaw: 182, lift: 12 },
  { t: 0.45, a: -8, n: 16.5, yaw: 181, lift: 4 },
  { t: 0.5, a: -6, n: 14, lift: 0, contact: 'blade', edge: 'auto' },
  { t: 0.64, a: -3, n: 7, yaw: 180 },
  { t: 0.8, a: -1, n: -1 },
  { t: 0.92, a: 0, n: -6, edge: 'I' },
]
const BACK_X_LEFT: FootKey[] = [
  { t: 0, frame: 'path', a: 0, n: 4, yaw: 180, lift: 0, contact: 'blade', edge: 'auto' },
  { t: 0.3, a: 1, n: 3 },
  { t: 0.55, a: 2, n: 2, edge: 'O' },
  { t: 0.7, a: 6, n: -12, yaw: 184 },
  { t: 0.78, a: 10, n: -22 },
  { t: 0.8, a: 12, n: -22, lift: 6, contact: 'air', edge: 'auto' },
  { t: 0.87, a: 26, n: -8, yaw: 180, lift: 10 },
  { t: 0.92, a: 6, n: 7, lift: 3 },
  { t: 0.96, a: 2, n: 5.5, lift: 0, contact: 'blade' },
]

export const BASICS_MOVES: MoveSpec[] = [
  {
    trickId: 'basic-stance-fall',
    title: 'Základní postoj, pád na bok a vstávání',
    source: 'original',
    notes:
      'Pohled shora na místě: podřep, kontrolovaný pád na levý bok a stehno (kolena i brusle sjedou doprava, boky se natočí za nimi), přetočení dopředu na kolena, pravá noha mezi ruce a vstávání. Ležící boty jsou kresleny jako smyk (bota na ledě).',
    durationSec: 7,
    orient: 'none',
    path: [
      { kind: 'hold', time: 0.78 },
      { kind: 'line', len: 18, time: 0.12 },
      { kind: 'hold', time: 0.1 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.14, rise: -12 },
      { t: 0.28, hipYaw: 0, shoulderYaw: 0, rise: -42 },
      // Sitting down onto the left hip: knees and skates go off to the right, the pelvis follows them.
      { t: 0.37, hipYaw: 25, shoulderYaw: 10, rise: -64 },
      { t: 0.45, hipYaw: 50, shoulderYaw: 30, rise: -80 },
      { t: 0.53, hipYaw: 50, shoulderYaw: 30, rise: -80 },
      // Rolling forward onto both knees.
      { t: 0.64, hipYaw: 0, shoulderYaw: 0, rise: -56 },
      { t: 0.78, rise: -54 },
      { t: 0.88, rise: -24 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -4 },
    ],
    left: [
      { t: 0, frame: 'path', a: 0, n: -16, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.3, a: 0, n: -16, yaw: 0 },
      // The skates slide out to the right as the skater sits down; then the boots lie on the ice.
      { t: 0.32, contact: 'skid', edge: 'F' },
      { t: 0.45, a: 30, n: 16, yaw: 45 },
      { t: 0.53, a: 30, n: 16, yaw: 45 },
      { t: 0.545, lift: 4, contact: 'air', edge: 'auto' },
      // Legs swing round the left side and under the body onto the knees (body frame: stays left).
      { t: 0.565, frame: 'body', a: 32, n: -9, yaw: 0, lift: 6 },
      { t: 0.6, a: 4, n: -26, yaw: 0, lift: 10 },
      { t: 0.64, a: -36, n: -11, yaw: 0, lift: 6 },
      { t: 0.8, a: -36, n: -11, lift: 6 },
      { t: 0.86, frame: 'path', a: -8, n: -16, yaw: 0, lift: 6 },
      { t: 0.9, a: 0, n: -16, lift: 0, contact: 'blade', edge: 'F' },
      { t: 1, a: 0, n: -16, yaw: 0 },
    ],
    right: [
      { t: 0, frame: 'path', a: 0, n: 16, yaw: 0, contact: 'blade', edge: 'F' },
      { t: 0.3, a: 0, n: 16, yaw: 0 },
      { t: 0.32, contact: 'skid', edge: 'F' },
      { t: 0.45, a: 14, n: 42, yaw: 40 },
      { t: 0.53, a: 14, n: 42, yaw: 40 },
      { t: 0.545, lift: 4, contact: 'air', edge: 'auto' },
      { t: 0.565, frame: 'body', a: 38, n: 20, yaw: 0, lift: 6 },
      { t: 0.6, a: 6, n: 28, yaw: 0, lift: 10 },
      { t: 0.64, a: -36, n: 11, yaw: 0, lift: 6 },
      { t: 0.66, a: -36, n: 11, lift: 6 },
      // Right foot steps forward between the hands.
      { t: 0.69, a: -14, n: 14, lift: 16 },
      { t: 0.71, frame: 'path', a: 12, n: 15, yaw: 0, lift: 5 },
      { t: 0.73, a: 18, n: 16, lift: 0, contact: 'blade', edge: 'F' },
      { t: 0.78, a: 18, n: 16, pin: true },
      { t: 0.9, a: 0, n: 16 },
      { t: 1, a: 0, n: 16, yaw: 0 },
    ],
    phases: [
      { label: 'Základní postoj', startT: 0, endT: 0.14, cue: 'Nohy na šířku ramen, kolena pokrčená nad špičkami, ruce před tělem ve výšce pasu.' },
      { label: 'Podřep a pád na bok', startT: 0.14, endT: 0.53, cue: 'Když ztrácíš rovnováhu, dřepni si nízko a sedni si na bok a stehno, brada u hrudi — nikdy dozadu.' },
      { label: 'Na kolena', startT: 0.53, endT: 0.66, cue: 'Přetoč se dopředu na obě kolena a ruce, brusle zůstanou za tebou.' },
      { label: 'Noha mezi ruce', startT: 0.66, endT: 0.8, cue: 'Postav pravou brusli celým nožem na led mezi ruce a obě ruce opři o koleno.' },
      { label: 'Vstávání', startT: 0.8, endT: 1, cue: 'Přisuň levou brusli vedle pravé a pomalu se narovnej do základního postoje.' },
    ],
  },
  {
    trickId: 'marching-gliding',
    title: 'Chůze na ledě a skluz po dvou nohách',
    source: 'figureskating-guide',
    notes: 'Čtyři krátké kroky na plochých nožích (stojná brusle pod každým krokem trochu sklouzne), pak obě brusle vedle sebe a klidný skluz rovně.',
    durationSec: 6,
    path: [
      { kind: 'hold', time: 0.04 },
      { kind: 'line', len: 110, time: 0.52 },
      { kind: 'line', len: 170, time: 0.44 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.1, rise: -4 },
      { t: 0.16, rise: -8 },
      { t: 0.22, rise: -4 },
      { t: 0.28, rise: -8 },
      { t: 0.34, rise: -4 },
      { t: 0.4, rise: -8 },
      { t: 0.46, rise: -4 },
      { t: 0.52, rise: -8 },
      { t: 0.6, rise: -12 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -10 },
    ],
    left: [
      { t: 0, a: 0, n: -9, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.04, a: 0 },
      { t: 0.155, a: -10 },
      { t: 0.16, a: -10.5, lift: 4, contact: 'air' },
      { t: 0.22, a: 0, lift: 14 },
      { t: 0.26, a: 9, lift: 4 },
      { t: 0.275, a: 10, lift: 0, contact: 'blade' },
      { t: 0.395, a: -10 },
      { t: 0.4, a: -10.5, lift: 4, contact: 'air' },
      { t: 0.46, a: 0, lift: 14 },
      { t: 0.5, a: 9, lift: 4 },
      { t: 0.515, a: 10, lift: 0, contact: 'blade' },
      { t: 0.62, a: 1, n: -9 },
      { t: 1, a: 0, n: -9, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 9, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.04, a: -1, lift: 4, contact: 'air' },
      { t: 0.1, a: 3, lift: 14 },
      { t: 0.14, a: 9, lift: 4 },
      { t: 0.155, a: 10, lift: 0, contact: 'blade' },
      { t: 0.275, a: -10 },
      { t: 0.28, a: -11, lift: 4, contact: 'air' },
      { t: 0.34, a: 0, lift: 14 },
      { t: 0.38, a: 9, lift: 4 },
      { t: 0.395, a: 10, lift: 0, contact: 'blade' },
      { t: 0.515, a: -10 },
      { t: 0.52, a: -11, lift: 4, contact: 'air' },
      { t: 0.555, a: -3, lift: 8 },
      { t: 0.575, a: 2, lift: 0, contact: 'blade' },
      { t: 0.62, a: 1, n: 9 },
      { t: 1, a: 0, n: 9, yaw: 0 },
    ],
    phases: [
      { label: 'Krátké kroky vpřed', startT: 0, endT: 0.52, cue: 'Zvedej brusli krátce přímo pod koleno a pokládej ji kousek před sebe, kolena nevytáčej do stran.' },
      { label: 'Přisunutí nohou', startT: 0.52, endT: 0.62, cue: 'Po čtvrtém kroku přisuň druhou brusli vedle stojné a rozlož váhu na oba nože.' },
      { label: 'Skluz po dvou nohách', startT: 0.62, endT: 1, cue: 'Brusle rovnoběžně na šířku boků, klidný podřep, trup vzpřímený a pohled daleko před sebe.' },
    ],
  },
  {
    trickId: 'forward-swizzles',
    title: 'Citronky vpřed (LVdov + PVdov)',
    source: 'figureskating-guide',
    notes:
      'Obě brusle stále na ledě: z pat u sebe se tlačí od sebe po vnitřních hranách a v nejširším místě se špičky stáčí k sobě. Každá brusle kreslí polovinu citronu.',
    durationSec: 4.8,
    path: [{ kind: 'line', len: FWD_SWIZZLE.length, time: 1 }],
    body: swizzleBody(4, 0, 0),
    left: FWD_SWIZZLE.left,
    right: FWD_SWIZZLE.right,
    phases: [
      { label: 'Tlak od sebe', startT: 0, endT: 0.11, cue: 'Z pat u sebe a špiček ven zatlač oběma vnitřními hranami a nech brusle rozjet do stran.' },
      { label: 'Stažení k sobě', startT: 0.11, endT: 0.21, cue: 'V nejširším místě (méně než šířka ramen) stoč špičky k sobě a přitáhni nohy zpět.' },
      { label: 'Špičky znovu ven', startT: 0.21, endT: 0.26, cue: 'Když se brusle téměř dotknou, otoč špičky ven a paty k sobě — nohy stále na ledě.' },
      { label: 'Další citronky', startT: 0.26, endT: 1, cue: 'Navazuj citronek za citronkem, kolena se při tlaku pokrčí a při stažení narovnají.' },
    ],
  },
  {
    trickId: 'snowplow-stop',
    title: 'Brzdění pluhem',
    source: 'figureskating-guide',
    notes: 'Paty se vytlačí od sebe, špičky k sobě; obě brusle smýkají napříč na vnitřních hranách, dokud se nezastaví.',
    durationSec: 3.6,
    path: [
      { kind: 'line', len: 220, time: 0.36 },
      { kind: 'line', len: 120, time: 0.44 },
      { kind: 'hold', time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      // Knees bend first, then the heels push out (curriculum tip).
      { t: 0.3, rise: -14 },
      { t: 0.44, rise: -20 },
      { t: 0.8, rise: -22 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -14 },
    ],
    left: [
      { t: 0, a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.32, a: 0, n: -12, yaw: 0 },
      { t: 0.36, contact: 'skid', edge: 'I' },
      { t: 0.44, a: 4, n: -21, yaw: 35 },
      { t: 0.8, a: 4, n: -24, yaw: 38 },
      { t: 0.82, contact: 'blade', edge: 'I' },
      { t: 1, a: 4, n: -24, yaw: 38 },
    ],
    right: [
      { t: 0, a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.32, a: 0, n: 12, yaw: 0 },
      { t: 0.36, contact: 'skid', edge: 'I' },
      { t: 0.44, a: 4, n: 21, yaw: -35 },
      { t: 0.8, a: 4, n: 24, yaw: -38 },
      { t: 0.82, contact: 'blade', edge: 'I' },
      { t: 1, a: 4, n: 24, yaw: -38 },
    ],
    phases: [
      { label: 'Skluz po dvou', startT: 0, endT: 0.32, cue: 'Jeď rovně na obou nožích na šířku boků a pokrč kolena.' },
      { label: 'Paty od sebe', startT: 0.32, endT: 0.44, cue: 'Vytlač paty do stran a špičky stoč k sobě do písmene A.' },
      { label: 'Seškrabování', startT: 0.44, endT: 0.8, cue: 'Tlač kolena dolů a dovnitř, obě vnitřní hrany souměrně škrábou led.' },
      { label: 'Zastavení', startT: 0.8, endT: 1, cue: 'Zůstaň v podřepu s váhou nad středem nožů, nepadej dopředu.' },
    ],
  },
  {
    trickId: 'backward-swizzles',
    title: 'Citronky vzad (LZdov + PZdov)',
    source: 'figureskating-guide',
    notes:
      'Jízda vzad: ze špiček u sebe se paty tlačí od sebe po vnitřních hranách, v nejširším místě se paty stáčí zpět k sobě.',
    durationSec: 5.2,
    path: [{ kind: 'line', len: BACK_SWIZZLE.length, time: 1 }],
    body: swizzleBody(4, 180, 168),
    left: BACK_SWIZZLE.left,
    right: BACK_SWIZZLE.right,
    phases: [
      { label: 'Paty od sebe', startT: 0, endT: 0.11, cue: 'Ze špiček u sebe zatlač vnitřními hranami a nech paty rozjet do stran, váha nad bříšky nožů.' },
      { label: 'Paty k sobě', startT: 0.11, endT: 0.21, cue: 'V nejširším místě stoč paty zpět k sobě a přitáhni nohy pod tělo.' },
      { label: 'Špičky k sobě', startT: 0.21, endT: 0.27, cue: 'U sebe otoč paty ven a špičky k sobě — obě brusle zůstávají na ledě.' },
      { label: 'Plynulý rytmus', startT: 0.27, endT: 1, cue: 'Pokračuj v rytmu, kolena stále pokrčená, váha ne na patách, pohled přes rameno.' },
    ],
  },
  {
    trickId: 'one-foot-glide',
    title: 'Skluz po jedné noze vpřed (pravá)',
    source: 'figureskating-guide',
    notes: 'Odraz levou vnitřní hranou, celá váha nad pravou brusli, volná noha u kotníku stojné nohy, skluz rovně na ploše nože.',
    durationSec: 5,
    path: [
      { kind: 'line', len: 100, time: 0.2 },
      { kind: 'line', len: 330, time: 0.6 },
      { kind: 'line', len: 80, time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 0.2, rise: -14 },
      { t: 0.34, rise: -4 },
      { t: 0.82, rise: -4 },
      { t: 1, hipYaw: 0, shoulderYaw: 0, rise: -8 },
    ],
    left: [
      { t: 0, a: 0, n: -14, yaw: 0, contact: 'blade', edge: 'auto' },
      // The push: the left blade turns out and presses sideways-back on its inside edge.
      { t: 0.12, a: 0, n: -14, yaw: 0, edge: 'I' },
      { t: 0.25, a: -14, n: -30, yaw: -22 },
      // Lift at full extension, then the free foot comes in through the air to the ankle.
      { t: 0.265, a: -15, n: -30, yaw: -20, lift: 5, contact: 'air', edge: 'auto' },
      { t: 0.31, a: -12, n: -20, yaw: -8, lift: 12 },
      { t: 0.38, a: -2, n: -6, yaw: 0, lift: 14 },
      { t: 0.82, a: -2, n: -6, lift: 14 },
      { t: 0.9, a: 0, n: -14, lift: 3 },
      { t: 0.92, lift: 0, contact: 'blade' },
      { t: 1, a: 0, n: -14, yaw: 0 },
    ],
    right: [
      { t: 0, a: 0, n: 6, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 1, a: 0, n: 6, yaw: 0 },
    ],
    phases: [
      { label: 'Skluz po dvou', startT: 0, endT: 0.12, cue: 'Rozjeď se na obou nožích, kolena pokrčená.' },
      { label: 'Odraz levou', startT: 0.12, endT: 0.27, cue: 'Levá brusle se odrazí vnitřní hranou do strany, váha přejde nad pravou.' },
      { label: 'Skluz na pravé', startT: 0.27, endT: 0.84, cue: 'Boky a ramena nad pravou bruslí, volná noha u kotníku špičkou dolů, jeď rovně.' },
      { label: 'Návrat na obě', startT: 0.84, endT: 1, cue: 'Tiše polož levou brusli vedle pravé a rozlož váhu na oba nože.' },
    ],
  },
  {
    trickId: 't-stop',
    title: 'T-brzda (PVven + levá napříč)',
    source: 'figureskating-guide',
    notes: 'Pravá brusle jede po vnější hraně vpřed, levá se položí kolmo za její patu a smýká po vnější hraně, dokud se nezastaví.',
    durationSec: 4,
    path: [
      { kind: 'line', len: 100, time: 0.2 },
      { kind: 'arc', radius: 400, turn: 16, time: 0.26 },
      { kind: 'arc', radius: 400, turn: 14, time: 0.34 },
      { kind: 'hold', time: 0.2 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.2, hipYaw: 0, shoulderYaw: 0, rise: -4 },
      { t: 0.4, hipYaw: -15, shoulderYaw: -5, rise: -8 },
      { t: 0.5, hipYaw: -30, shoulderYaw: -10, rise: -16 },
      { t: 1, hipYaw: -32, shoulderYaw: -10, rise: -14 },
    ],
    left: [
      { t: 0, a: 0, n: -14, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.22, a: 0, n: -14, yaw: 0 },
      { t: 0.25, a: -6, n: -12, lift: 6, contact: 'air' },
      { t: 0.34, a: -14, n: -6, yaw: -20, lift: 8 },
      { t: 0.44, a: -21, n: 2, yaw: -85, lift: 4 },
      { t: 0.47, a: -21, n: 4, yaw: -90, lift: 0, contact: 'skid', edge: 'O' },
      { t: 1, a: -20, n: 4, yaw: -90 },
    ],
    right: [
      { t: 0, a: 0, n: 5, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.3, a: 0, n: 5 },
      { t: 0.5, a: 8, n: 4 },
      { t: 1, a: 8, n: 4, yaw: 0 },
    ],
    phases: [
      { label: 'Skluz po dvou', startT: 0, endT: 0.22, cue: 'Jeď rovně na obou nožích, kolena pokrčená.' },
      { label: 'Váha na pravou', startT: 0.22, endT: 0.34, cue: 'Přenes váhu na pravou brusli (vnější hrana vpřed), levou zvedni.' },
      { label: 'Levá za patu', startT: 0.34, endT: 0.47, cue: 'Otoč levou nohu kolmo a polož ji za patu pravé, střed nože za patou.' },
      { label: 'Brzdění smykem', startT: 0.47, endT: 0.8, cue: 'Levá smýká po vnější hraně; přidávej na ni váhu postupně, boky otevřené.' },
      { label: 'Zastavení', startT: 0.8, endT: 1, cue: 'Zůstaň v podřepu, ramena ve směru jízdy, váha mezi oběma bruslemi.' },
    ],
  },
  {
    trickId: 'forward-edges',
    title: 'Hrany vpřed: oblouky LVven ↔ PVven',
    source: 'figureskating-guide',
    notes:
      'Půlkruhové oblouky střídavě na levé a pravé vnější hraně vpřed (consecutive edges). Na konci oblouku se volná noha přisune a překročí na novou hranu. Vnitřní hrany se cvičí stejně, oblouky se jen stáčí opačně.',
    durationSec: 8,
    startHeading: 45,
    path: [
      { kind: 'arc', radius: 260, turn: -90, time: 0.25 },
      { kind: 'arc', radius: 260, turn: 90, time: 0.25 },
      { kind: 'arc', radius: 260, turn: -90, time: 0.25 },
      { kind: 'arc', radius: 260, turn: 90, time: 0.25 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: -8, rise: -10 },
      { t: 0.08, hipYaw: -4, shoulderYaw: -14, rise: -4 },
      { t: 0.2, hipYaw: -2, shoulderYaw: -6, rise: -4 },
      { t: 0.25, hipYaw: 0, shoulderYaw: 8, rise: -10 },
      { t: 0.33, hipYaw: 4, shoulderYaw: 14, rise: -4 },
      { t: 0.45, hipYaw: 2, shoulderYaw: 6, rise: -4 },
      { t: 0.5, hipYaw: 0, shoulderYaw: -8, rise: -10 },
      { t: 0.58, hipYaw: -4, shoulderYaw: -14, rise: -4 },
      { t: 0.7, hipYaw: -2, shoulderYaw: -6, rise: -4 },
      { t: 0.75, hipYaw: 0, shoulderYaw: 8, rise: -10 },
      { t: 0.83, hipYaw: 4, shoulderYaw: 14, rise: -4 },
      { t: 0.95, hipYaw: 2, shoulderYaw: 6, rise: -4 },
      { t: 1, hipYaw: 0, shoulderYaw: -8, rise: -10 },
    ],
    left: [
      { t: 0, frame: 'path', a: 0, n: -6, yaw: 0, contact: 'blade' },
      { t: 0.2425, a: 0, n: -6 },
      { t: 0.265, a: -4, n: -12 },
      { t: 0.275, frame: 'body', a: -10, n: -10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.325, a: -32, n: -6, lift: 14 },
      { t: 0.465, a: -6, n: -10, lift: 6 },
      { t: 0.4925, frame: 'path', a: 2, n: -10, yaw: 0, lift: 0, contact: 'blade', edge: 'O' },
      { t: 0.52, a: 0, n: -6, edge: 'auto' },
      { t: 0.7425, a: 0, n: -6 },
      { t: 0.765, a: -4, n: -12 },
      { t: 0.775, frame: 'body', a: -10, n: -10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.825, a: -32, n: -6, lift: 14 },
      { t: 0.965, a: -6, n: -10, lift: 6 },
      { t: 0.9925, frame: 'path', a: 2, n: -10, yaw: 0, lift: 0, contact: 'blade', edge: 'O' },
      { t: 1, a: 0, n: -6 },
    ],
    right: [
      { t: 0, frame: 'path', a: 0, n: 6, yaw: 0, contact: 'blade' },
      { t: 0.015, a: -4, n: 12 },
      { t: 0.025, frame: 'body', a: -10, n: 10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.075, a: -32, n: 6, lift: 14 },
      { t: 0.215, a: -6, n: 10, lift: 6 },
      { t: 0.2425, frame: 'path', a: 2, n: 10, yaw: 0, lift: 0, contact: 'blade', edge: 'O' },
      { t: 0.27, a: 0, n: 6, edge: 'auto' },
      { t: 0.4925, a: 0, n: 6 },
      { t: 0.515, a: -4, n: 12 },
      { t: 0.525, frame: 'body', a: -10, n: 10, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.575, a: -32, n: 6, lift: 14 },
      { t: 0.715, a: -6, n: 10, lift: 6 },
      { t: 0.7425, frame: 'path', a: 2, n: 10, yaw: 0, lift: 0, contact: 'blade', edge: 'O' },
      { t: 0.77, a: 0, n: 6, edge: 'auto' },
      { t: 1, a: 0, n: 6 },
    ],
    phases: [
      { label: 'Oblouk LVven', startT: 0, endT: 0.21, cue: 'Levá vnější hrana vpřed: nakloň celé tělo od kotníku do kruhu, volná noha natažená vzadu.' },
      { label: 'Přisunutí pravé', startT: 0.21, endT: 0.28, cue: 'Přisuň pravou nohu k levé, polož ji na led a odraz se levou vnitřní hranou.' },
      { label: 'Oblouk PVven', startT: 0.28, endT: 0.46, cue: 'Pravá vnější hrana vpřed: náklon do nového kruhu, ramena klidná nad bruslí.' },
      { label: 'Přisunutí levé', startT: 0.46, endT: 0.53, cue: 'Přisuň levou nohu k pravé, překroč na ni a pravou se odraz.' },
      { label: 'Oblouk LVven', startT: 0.53, endT: 0.71, cue: 'Drž hranu po celé délce půlkruhu, koleno pokrčené nad špičkou.' },
      { label: 'Přisunutí pravé', startT: 0.71, endT: 0.78, cue: 'Volná noha jde těsně kolem stojné, nový oblouk začíná kolmo na osu.' },
      { label: 'Oblouk PVven', startT: 0.78, endT: 1, cue: 'Náklon celým tělem, ne jen v pase; ramena a boky nad bruslí.' },
    ],
  },
  {
    trickId: 'forward-crossovers',
    title: 'Překládání vpřed (proti směru hodinových ručiček)',
    source: 'figureskating-guide',
    notes: 'Levá noha jede uvnitř kruhu na vnější hraně (LVven), pravá se odráží vnitřní hranou, překládá se před levou a dopadá na PVdov; levá dotlačí pod tělem a vrací se dovnitř.',
    durationSec: 5,
    path: [{ kind: 'arc', radius: 450, turn: -160, time: 1 }],
    body: [
      { t: 0, hipYaw: -10, shoulderYaw: -28, rise: -10 },
      { t: 0.1, rise: -14 },
      { t: 0.25, rise: -8 },
      { t: 0.38, rise: -14 },
      { t: 0.5, rise: -10 },
      { t: 0.6, rise: -14 },
      { t: 0.75, rise: -8 },
      { t: 0.88, rise: -14 },
      { t: 1, hipYaw: -10, shoulderYaw: -28, rise: -10 },
    ],
    left: repeatKeys(FWD_X_LEFT, 2),
    right: repeatKeys(FWD_X_RIGHT, 2),
    phases: [
      { label: 'Odraz pravou', startT: 0, endT: 0.13, cue: 'Pravá se odráží vnitřní hranou ven z kruhu, levá jede po vnější hraně.' },
      { label: 'Přeložení', startT: 0.13, endT: 0.25, cue: 'Přenes pravou nohu těsně před levou a polož ji dovnitř kruhu.' },
      { label: 'Dotlačení levou', startT: 0.25, endT: 0.4, cue: 'Levá pod tělem dotlačí vnější hranou ven z kruhu.' },
      { label: 'Návrat levé', startT: 0.4, endT: 0.5, cue: 'Zvedni levou a vrať ji dovnitř vedle pravé.' },
      { label: 'Opakování', startT: 0.5, endT: 1, cue: 'Ramena natočená do kruhu, rytmus odraz – přeložit – dotlačit.' },
    ],
  },
  {
    trickId: 'backward-crossovers',
    title: 'Překládání vzad (po směru hodinových ručiček)',
    source: 'figureskating-guide',
    notes:
      'Levá noha jede uvnitř kruhu na vnější hraně vzad (LZven), pravá se odráží vnitřní hranou, kříží se před levou a dopadá na PZdov; levá dotlačí pod tělem a vrací se dovnitř za pravou.',
    durationSec: 5.4,
    path: [{ kind: 'arc', radius: 450, turn: 160, time: 1 }],
    body: [
      { t: 0, hipYaw: 190, shoulderYaw: 205, rise: -10 },
      { t: 0.1, rise: -14 },
      { t: 0.25, rise: -8 },
      { t: 0.38, rise: -14 },
      { t: 0.5, rise: -10 },
      { t: 0.6, rise: -14 },
      { t: 0.75, rise: -8 },
      { t: 0.88, rise: -14 },
      { t: 1, hipYaw: 190, shoulderYaw: 205, rise: -10 },
    ],
    left: repeatKeys(BACK_X_LEFT, 2),
    right: repeatKeys(BACK_X_RIGHT, 2),
    phases: [
      { label: 'Odraz pravou', startT: 0, endT: 0.13, cue: 'Pravá se odráží vnitřní hranou ven z kruhu, pohled přes levé rameno do směru jízdy.' },
      { label: 'Překřížení vpředu', startT: 0.13, endT: 0.25, cue: 'Přenes pravou nohu před levou a polož ji dovnitř kruhu na vnitřní hranu vzad.' },
      { label: 'Dotlačení levou', startT: 0.25, endT: 0.4, cue: 'Levá pod tělem dotlačí vnější hranou ven z kruhu.' },
      { label: 'Návrat levé', startT: 0.4, endT: 0.5, cue: 'Zvedni levou a za pravou ji vrať dovnitř kruhu.' },
      { label: 'Opakování', startT: 0.5, endT: 1, cue: 'Ramena klidná a srovnaná s kruhem, kolena stále pokrčená.' },
    ],
  },
  {
    trickId: 'two-foot-turn',
    title: 'Obrat ze dvou nohou vpřed → vzad (doleva)',
    source: 'figureskating-guide',
    notes: 'Ramena vedou, boky i obě brusle se otočí o 180° proti směru hodinových ručiček; během obratu obě brusle smýkají (levá na vnější, pravá na vnitřní hraně).',
    durationSec: 3.6,
    path: [
      { kind: 'line', len: 140, time: 0.3 },
      { kind: 'line', len: 120, time: 0.4 },
      { kind: 'line', len: 120, time: 0.3 },
    ],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -8 },
      { t: 0.24, hipYaw: 0, shoulderYaw: -25, rise: -14 },
      { t: 0.3, hipYaw: 0, shoulderYaw: -40, rise: -8 },
      { t: 0.5, hipYaw: -90, shoulderYaw: -125, rise: 2 },
      { t: 0.66, hipYaw: -175, shoulderYaw: -180, rise: -6 },
      { t: 0.72, hipYaw: -180, shoulderYaw: -180, rise: -12 },
      { t: 1, hipYaw: -180, shoulderYaw: -180, rise: -8 },
    ],
    left: [
      { t: 0, frame: 'body', a: 0, n: -12, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.3, contact: 'skid', edge: 'O' },
      { t: 0.7, contact: 'blade', edge: 'auto' },
      { t: 1, a: 0, n: -12, yaw: 0 },
    ],
    right: [
      { t: 0, frame: 'body', a: 0, n: 12, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.3, contact: 'skid', edge: 'I' },
      { t: 0.7, contact: 'blade', edge: 'auto' },
      { t: 1, a: 0, n: 12, yaw: 0 },
    ],
    phases: [
      { label: 'Nájezd vpřed', startT: 0, endT: 0.24, cue: 'Jeď rovně na obou nožích v podřepu, váha nad bříšky bruslí.' },
      { label: 'Ramena vedou', startT: 0.24, endT: 0.32, cue: 'Natoč ramena doleva, boky ještě drž ve směru jízdy.' },
      { label: 'Otočení o 180°', startT: 0.32, endT: 0.68, cue: 'Nadlehči se a otoč boky i obě brusle současně, nože smýkají po ledě.' },
      { label: 'Skluz vzad', startT: 0.68, endT: 1, cue: 'Znovu pokrč kolena a pokračuj rovně vzad po obou nožích.' },
    ],
  },
  {
    trickId: 'mohawk-turn',
    title: 'Vnitřní mohawk (LVdov → PZdov)',
    source: 'figureskating-guide',
    notes:
      'Po směru hodinových ručiček: jízda na levé vnitřní hraně vpřed, otevření kyčlí, pravá brusle se položí patou k levému podbřišku nože a jede vzad po vnitřní hraně na stejném kruhu.',
    durationSec: 5,
    path: [{ kind: 'arc', radius: 260, turn: 140, time: 1 }],
    body: [
      { t: 0, hipYaw: 0, shoulderYaw: 0, rise: -6 },
      { t: 0.3, hipYaw: 0, shoulderYaw: 15, rise: -8 },
      { t: 0.46, hipYaw: 70, shoulderYaw: 75, rise: -12 },
      { t: 0.52, hipYaw: 90, shoulderYaw: 100, rise: -14 },
      { t: 0.64, hipYaw: 176, shoulderYaw: 168, rise: -10 },
      { t: 1, hipYaw: 180, shoulderYaw: 172, rise: -6 },
    ],
    left: [
      { t: 0, frame: 'path', a: 0, n: -5, yaw: 0, contact: 'blade', edge: 'auto' },
      { t: 0.3, a: 0, n: -4 },
      { t: 0.5, a: 3, n: -1 },
      { t: 0.58, a: 3, n: -1 },
      { t: 0.6, frame: 'body', a: 2, n: -2, yaw: 0, lift: 6, contact: 'air' },
      { t: 0.75, a: 20, n: -8, lift: 12 },
      { t: 1, a: 22, n: -8, lift: 12 },
    ],
    right: [
      { t: 0, frame: 'body', a: -8, n: 9, yaw: 8, lift: 8, contact: 'air', edge: 'auto' },
      { t: 0.3, a: -6, n: 9, lift: 8 },
      { t: 0.44, a: -4, n: 10, yaw: 100, lift: 6 },
      { t: 0.5, frame: 'path', a: -14, n: 7, yaw: 172, lift: 2 },
      { t: 0.52, lift: 0, contact: 'blade' },
      { t: 0.7, a: 0, n: -3, yaw: 180 },
      { t: 1, a: 0, n: -3, yaw: 180 },
    ],
    phases: [
      { label: 'Nájezd LVdov', startT: 0, endT: 0.3, cue: 'Jeď vpřed po levé vnitřní hraně, pravá noha volně u kotníku.' },
      { label: 'Otevření kyčlí', startT: 0.3, endT: 0.5, cue: 'Otevři boky doprava a otoč pravou nohu patou k podbřišku levé brusle.' },
      { label: 'Položení pravé', startT: 0.5, endT: 0.6, cue: 'Polož pravou brusli vzad na vnitřní hranu a teprve pak přenes váhu.' },
      { label: 'Výjezd PZdov', startT: 0.6, endT: 1, cue: 'Zvedni levou nohu před sebe a jeď vzad po pravé vnitřní hraně na stejném kruhu.' },
    ],
  },
]
