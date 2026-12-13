import type { FootKeyframe, FootworkAnimation } from '@/types';

const VIEW_BOX = { width: 400, height: 240 } as const;

const FIGURESKATING_GUIDE_ATTR =
  'Adapted from martyn-gg/figureskating (figureskating.guide, CC BY-SA 4.0 / MIT)';

/**
 * Computes a skate position offset from a spin center `(cx, cy)` using polar offset
 * relative to the skate heading `angleDeg` (`forwardOffset` along heading, `sideOffset` to right/+90°).
 */
function offsetFromHeading(
  cx: number,
  cy: number,
  angleDeg: number,
  forwardOffset: number,
  sideOffset: number,
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const x = cx + forwardOffset * cos - sideOffset * sin;
  const y = cy + forwardOffset * sin + sideOffset * cos;
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
}

function createSpinPose(
  t: number,
  cx: number,
  cy: number,
  angleDeg: number,
  leftRadius: number,
  rightForward: number,
  rightSide: number,
  leftOnIce: boolean,
  rightOnIce: boolean,
): { left: FootKeyframe; right: FootKeyframe } {
  const leftPos = offsetFromHeading(cx, cy, angleDeg, 0, -leftRadius);
  const rightPos = offsetFromHeading(cx, cy, angleDeg, rightForward, rightSide);
  const bothOnIce = leftOnIce && rightOnIce;

  return {
    left: {
      t,
      x: leftPos.x,
      y: leftPos.y,
      angleDeg,
      edge: leftOnIce ? 'flat' : 'air',
      direction: 'pivot',
      onIce: leftOnIce,
      weight: leftOnIce ? (bothOnIce ? 0.5 : 1) : 0,
    },
    right: {
      t,
      x: rightPos.x,
      y: rightPos.y,
      angleDeg,
      edge: rightOnIce ? 'flat' : 'air',
      direction: 'pivot',
      onIce: rightOnIce,
      weight: rightOnIce ? (bothOnIce ? 0.5 : 1) : 0,
    },
  };
}

const twoFootSpinPoses = [
  createSpinPose(0.42, 220, 120, -135, 9, 0, 9, true, true),
  createSpinPose(0.54, 220, 120, -255, 8, 0, 8, true, true),
  createSpinPose(0.66, 220, 120, -375, 8, 0, 8, true, true),
  createSpinPose(0.78, 220, 120, -495, 9, 0, 9, true, true),
];

const oneFootSpinPoses = [
  createSpinPose(0.36, 215, 120, -120, 2, -4, 11, true, false),
  createSpinPose(0.48, 215, 120, -240, 2, -2, 10, true, false),
  createSpinPose(0.6, 215, 120, -360, 2, -2, 10, true, false),
  createSpinPose(0.72, 215, 120, -480, 2, -2, 10, true, false),
  createSpinPose(0.82, 215, 120, -570, 3, -4, 12, true, false),
];

const sitSpinPoses = [
  createSpinPose(0.34, 210, 120, -120, 2, 22, 8, true, false),
  createSpinPose(0.46, 210, 120, -240, 2, 24, 6, true, false),
  createSpinPose(0.58, 210, 120, -360, 2, 24, 6, true, false),
  createSpinPose(0.7, 210, 120, -480, 2, 24, 6, true, false),
  createSpinPose(0.82, 210, 120, -570, 3, 20, 8, true, false),
];

/**
 * Top-down 2D footwork animations for all 11 `figure` curriculum tricks.
 * Geometry and edge progressions follow standard CCW figure skating conventions
 * adapted from figureskating.guide.
 */
export const FIGURE_FOOTWORK_ANIMATIONS: Record<string, FootworkAnimation> = {
  'two-foot-spin': {
    trickId: 'two-foot-spin',
    title: 'Pirueta na dvou nohách',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.5,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — two-foot upright spin (LFO entry spiral to centered two-foot pivot).`,
    leftFoot: [
      { t: 0, x: 55, y: 165, angleDeg: 0, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.16, x: 120, y: 155, angleDeg: -25, edge: 'outside', direction: 'forward', onIce: true, weight: 0.6 },
      { t: 0.3, x: 192, y: 130, angleDeg: -65, edge: 'inside', direction: 'forward', onIce: true, weight: 0.5 },
      ...twoFootSpinPoses.map((pose) => pose.left),
      { t: 0.88, x: 245, y: 120, angleDeg: -545, edge: 'inside', direction: 'backward', onIce: true, weight: 0.3 },
      { t: 1, x: 335, y: 100, angleDeg: -575, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 42, y: 175, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.16, x: 126, y: 170, angleDeg: -25, edge: 'inside', direction: 'forward', onIce: true, weight: 0.4 },
      { t: 0.3, x: 204, y: 142, angleDeg: -65, edge: 'inside', direction: 'forward', onIce: true, weight: 0.5 },
      ...twoFootSpinPoses.map((pose) => pose.right),
      { t: 0.88, x: 260, y: 118, angleDeg: -555, edge: 'outside', direction: 'backward', onIce: true, weight: 0.7 },
      { t: 1, x: 348, y: 95, angleDeg: -575, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd obloukem',
        startT: 0,
        endT: 0.3,
        cue: 'Najeď na levé vnější hraně vpřed a přidej pravou nohu do oblouku.',
      },
      {
        label: 'Zcentrování a rotace',
        startT: 0.3,
        endT: 0.82,
        cue: 'Přenášej váhu na bříška obou bruslí a stáhni paže k tělu.',
      },
      {
        label: 'Výjezd z piruety',
        startT: 0.82,
        endT: 1,
        cue: 'Rozbal paže a zklidni rotaci do plynulého výjezdu vzad.',
      },
    ],
  },

  'bunny-hop': {
    trickId: 'bunny-hop',
    title: 'Zaječí skok',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 3.4,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — bunny hop (forward glide, free-knee swing, flight, right toepick landing).`,
    leftFoot: [
      { t: 0, x: 45, y: 124, angleDeg: 0, edge: 'flat', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.24, x: 118, y: 124, angleDeg: 0, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.42, x: 170, y: 122, angleDeg: 0, edge: 'toepick', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.56, x: 205, y: 114, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.7, x: 242, y: 116, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.85, x: 294, y: 118, angleDeg: 4, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 1, x: 348, y: 122, angleDeg: 8, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 34, y: 134, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.24, x: 122, y: 134, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.42, x: 186, y: 130, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.56, x: 224, y: 124, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.7, x: 262, y: 124, angleDeg: 0, edge: 'toepick', direction: 'forward', onIce: true, weight: 0.9 },
      { t: 0.85, x: 312, y: 126, angleDeg: 4, edge: 'inside', direction: 'forward', onIce: true, weight: 1 },
      { t: 1, x: 365, y: 130, angleDeg: 8, edge: 'inside', direction: 'forward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Rozjezd a švih kolene',
        startT: 0,
        endT: 0.42,
        cue: 'Sklouzni se na levé noze, pokrč koleno a vyšvihni pravé koleno vpřed.',
      },
      {
        label: 'Letová fáze',
        startT: 0.42,
        endT: 0.7,
        cue: 'Odraz se přes levou špičku a přenes váhu ve vzduchu nad pravou nohu.',
      },
      {
        label: 'Dopad přes zoubek a výjezd',
        startT: 0.7,
        endT: 1,
        cue: 'Dopadni měkce přes pravý zoubek na hranu a plynule vyjeď vpřed.',
      },
    ],
  },

  'three-turn': {
    trickId: 'three-turn',
    title: 'Trojkový obrat',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 3.8,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — left forward outside three-turn (LFO -> 180 deg CCW cusp -> LBI).`,
    leftFoot: [
      { t: 0, x: 65, y: 95, angleDeg: 50, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.22, x: 132, y: 148, angleDeg: 15, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.44, x: 200, y: 138, angleDeg: -25, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.5, x: 200, y: 138, angleDeg: -95, edge: 'flat', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.58, x: 208, y: 142, angleDeg: -155, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.78, x: 268, y: 148, angleDeg: -180, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 335, y: 95, angleDeg: -230, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
    ],
    rightFoot: [
      { t: 0, x: 54, y: 84, angleDeg: 50, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.22, x: 120, y: 142, angleDeg: 15, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.44, x: 188, y: 134, angleDeg: -25, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.5, x: 192, y: 148, angleDeg: -95, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.58, x: 196, y: 150, angleDeg: -155, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.78, x: 254, y: 156, angleDeg: -180, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 322, y: 108, angleDeg: -230, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    phases: [
      {
        label: 'Nájezd po vnější hraně',
        startT: 0,
        endT: 0.44,
        cue: 'Najeď čistým obloukem na levé vnější hraně vpřed s volnou nohou za tělem.',
      },
      {
        label: 'Obrat o 180° ve špičce',
        startT: 0.44,
        endT: 0.58,
        cue: 'Zvedni těžiště na bříško nože, otoč boky o 180° a překlop hranu na vnitřní.',
      },
      {
        label: 'Výjezd na vnitřní hraně vzad',
        startT: 0.58,
        endT: 1,
        cue: 'Pokračuj klidným obloukem na levé vnitřní hraně vzad s volnou nohou vpřed.',
      },
    ],
  },

  'one-foot-spin': {
    trickId: 'one-foot-spin',
    title: 'Pirueta na jedné noze',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.8,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — one-foot upright scratch spin (LFO entry to left ball pivot, RBO exit).`,
    leftFoot: [
      { t: 0, x: 50, y: 165, angleDeg: 0, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.16, x: 120, y: 152, angleDeg: -25, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.28, x: 192, y: 128, angleDeg: -65, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      ...oneFootSpinPoses.map((pose) => pose.left),
      { t: 0.9, x: 270, y: 112, angleDeg: -585, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 345, y: 92, angleDeg: -605, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 38, y: 175, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.16, x: 112, y: 166, angleDeg: -25, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.28, x: 196, y: 142, angleDeg: -65, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      ...oneFootSpinPoses.map((pose) => pose.right),
      { t: 0.9, x: 282, y: 118, angleDeg: -585, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 356, y: 96, angleDeg: -605, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd a zaháknutí',
        startT: 0,
        endT: 0.34,
        cue: 'Najeď na levé vnější hraně vpřed a přenes pravou nohu před oblouk do středu.',
      },
      {
        label: 'Centrální rotace',
        startT: 0.34,
        endT: 0.84,
        cue: 'Přenášej váhu na bříško levé brusle, přitáhni pravou nohu ke kotníku a sbal paže.',
      },
      {
        label: 'Výjezd na pravé hraně',
        startT: 0.84,
        endT: 1,
        cue: 'Rozbal paže a vyjeď kontrolovaně na pravé vnější hraně vzad.',
      },
    ],
  },

  'waltz-jump': {
    trickId: 'waltz-jump',
    title: 'Kadet (Valčíkový skok)',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 3.6,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — waltz jump (LFO takeoff, 180 deg CCW flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 50, y: 155, angleDeg: 10, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.24, x: 120, y: 146, angleDeg: -15, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.4, x: 174, y: 128, angleDeg: -35, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.51, x: 212, y: 110, angleDeg: -125, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 248, y: 114, angleDeg: -195, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.72, x: 268, y: 120, angleDeg: -215, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.86, x: 302, y: 104, angleDeg: -232, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 342, y: 80, angleDeg: -248, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 36, y: 164, angleDeg: 10, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.24, x: 112, y: 158, angleDeg: -15, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.4, x: 190, y: 132, angleDeg: -35, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.51, x: 224, y: 120, angleDeg: -125, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 258, y: 124, angleDeg: -195, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.72, x: 282, y: 126, angleDeg: -215, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.86, x: 318, y: 108, angleDeg: -232, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 356, y: 84, angleDeg: -248, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd a švih nohy',
        startT: 0,
        endT: 0.4,
        cue: 'Najeď na levé vnější hraně vpřed, pokrč koleno a vyšvihni pravou nohu vpřed.',
      },
      {
        label: 'Půlotáčka ve vzduchu',
        startT: 0.4,
        endT: 0.72,
        cue: 'Odraz se z levé hrany a ve vzduchu se otoč o 180° nad pravou nohu.',
      },
      {
        label: 'Dopad na pravou hranu',
        startT: 0.72,
        endT: 1,
        cue: 'Dopadni na pravou vnější hranu vzad do pokrčeného kolene a vyjeď z oblouku.',
      },
    ],
  },

  'salchow-jump': {
    trickId: 'salchow-jump',
    title: 'Salchow',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.2,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — Salchow jump (LFO 3-turn to LBI edge takeoff, 360 deg CCW flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 45, y: 145, angleDeg: 25, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.16, x: 105, y: 158, angleDeg: -85, edge: 'flat', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.3, x: 158, y: 148, angleDeg: -175, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.42, x: 196, y: 136, angleDeg: -205, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.52, x: 224, y: 118, angleDeg: -315, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 254, y: 114, angleDeg: -435, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 280, y: 118, angleDeg: -545, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.78, x: 286, y: 116, angleDeg: -565, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 344, y: 84, angleDeg: -600, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 34, y: 138, angleDeg: 25, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.16, x: 96, y: 168, angleDeg: -85, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.3, x: 148, y: 162, angleDeg: -175, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.42, x: 204, y: 148, angleDeg: -205, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.52, x: 232, y: 124, angleDeg: -315, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 262, y: 120, angleDeg: -435, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 288, y: 122, angleDeg: -545, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.78, x: 300, y: 122, angleDeg: -565, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 360, y: 88, angleDeg: -600, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Trojkový nájezd',
        startT: 0,
        endT: 0.28,
        cue: 'Najeď na levé vnější hraně a proveď čistý trojkový obrat na levou vnitřní hranu vzad.',
      },
      {
        label: 'Došvih na levé hraně',
        startT: 0.28,
        endT: 0.44,
        cue: 'Klesni do levého kolene a veď pravou nohu obloukem kolem kotníku vpřed.',
      },
      {
        label: 'Jedna otáčka ve vzduchu',
        startT: 0.44,
        endT: 0.78,
        cue: 'Odraz se z levé vnitřní hrany, sbal paže a protoč 360° v ose těla.',
      },
      {
        label: 'Výjezd na pravé hraně',
        startT: 0.78,
        endT: 1,
        cue: 'Dopadni na pravou vnější hranu vzad a udrž klidný oblouk výjezdu.',
      },
    ],
  },

  'toe-loop-jump': {
    trickId: 'toe-loop-jump',
    title: 'Toeloop',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.0,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — toe loop jump (RBO glide, left toepick plant behind heel, 360 deg CCW flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 40, y: 132, angleDeg: -165, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.22, x: 112, y: 150, angleDeg: -185, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.38, x: 158, y: 144, angleDeg: -200, edge: 'toepick', direction: 'backward', onIce: true, weight: 0.45 },
      { t: 0.46, x: 194, y: 128, angleDeg: -225, edge: 'toepick', direction: 'pivot', onIce: true, weight: 0.85 },
      { t: 0.55, x: 222, y: 116, angleDeg: -335, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.65, x: 252, y: 114, angleDeg: -455, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.74, x: 278, y: 118, angleDeg: -565, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.8, x: 286, y: 116, angleDeg: -585, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 344, y: 84, angleDeg: -615, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 55, y: 138, angleDeg: -165, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.22, x: 125, y: 142, angleDeg: -185, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.38, x: 175, y: 134, angleDeg: -200, edge: 'outside', direction: 'backward', onIce: true, weight: 0.55 },
      { t: 0.46, x: 202, y: 124, angleDeg: -225, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.55, x: 230, y: 120, angleDeg: -335, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.65, x: 260, y: 118, angleDeg: -455, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.74, x: 286, y: 122, angleDeg: -565, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.8, x: 300, y: 122, angleDeg: -585, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 360, y: 88, angleDeg: -615, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd na pravé hraně',
        startT: 0,
        endT: 0.34,
        cue: 'Najeď obloukem na pravé vnější hraně vzad s levou nohou volně vpřed.',
      },
      {
        label: 'Zapíchnutí levého zoubku',
        startT: 0.34,
        endT: 0.48,
        cue: 'Natáhni levou nohu vzad a zapíchni zoubek přímo za pravou patu.',
      },
      {
        label: 'Rotace ve vzduchu',
        startT: 0.48,
        endT: 0.8,
        cue: 'Odraz se přes levý zoubek, sbal paže a protoč celou otáčku.',
      },
      {
        label: 'Dopad a výjezd',
        startT: 0.8,
        endT: 1,
        cue: 'Dopadni na pravou vnější hranu vzad a plynule vyjeď z oblouku.',
      },
    ],
  },

  'loop-jump': {
    trickId: 'loop-jump',
    title: 'Rittberger (Loop)',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.0,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — loop jump (RBO glide with left leg crossed in front, direct RBO edge takeoff, 360 deg CCW flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 42, y: 138, angleDeg: -165, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.22, x: 112, y: 142, angleDeg: -190, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.4, x: 170, y: 124, angleDeg: -225, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.51, x: 212, y: 114, angleDeg: -335, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 244, y: 112, angleDeg: -455, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 274, y: 118, angleDeg: -565, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.79, x: 284, y: 116, angleDeg: -585, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 344, y: 84, angleDeg: -615, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 55, y: 145, angleDeg: -165, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.22, x: 125, y: 148, angleDeg: -190, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.4, x: 180, y: 130, angleDeg: -225, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.51, x: 220, y: 118, angleDeg: -335, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.62, x: 252, y: 116, angleDeg: -455, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 282, y: 120, angleDeg: -565, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.79, x: 298, y: 122, angleDeg: -585, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 360, y: 88, angleDeg: -615, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd se zkříženou nohou',
        startT: 0,
        endT: 0.4,
        cue: 'Najeď na pravé vnější hraně vzad se zkříženou levou nohou vpředu a pokrč koleno.',
      },
      {
        label: 'Odraz z hrany a rotace',
        startT: 0.4,
        endT: 0.79,
        cue: 'Odraz se přímo z pravé hrany bez zoubku a protoč 360° se zkříženýma nohama.',
      },
      {
        label: 'Výjezd na pravé hraně',
        startT: 0.79,
        endT: 1,
        cue: 'Dopadni na tutéž pravou vnější hranu vzad a rozbal paže do výjezdu.',
      },
    ],
  },

  'flip-jump': {
    trickId: 'flip-jump',
    title: 'Flip',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.3,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — flip jump (LFO 3-turn to LBI glide, right toepick plant behind left heel, 360 deg CCW flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 45, y: 145, angleDeg: 25, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.16, x: 105, y: 156, angleDeg: -85, edge: 'flat', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.28, x: 150, y: 148, angleDeg: -175, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 0.39, x: 188, y: 134, angleDeg: -195, edge: 'inside', direction: 'backward', onIce: true, weight: 0.55 },
      { t: 0.46, x: 206, y: 122, angleDeg: -220, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.55, x: 228, y: 115, angleDeg: -330, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.65, x: 258, y: 114, angleDeg: -450, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.74, x: 284, y: 118, angleDeg: -560, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.8, x: 290, y: 116, angleDeg: -580, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 346, y: 86, angleDeg: -610, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 34, y: 138, angleDeg: 25, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.16, x: 96, y: 166, angleDeg: -85, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.28, x: 135, y: 152, angleDeg: -175, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.39, x: 168, y: 136, angleDeg: -195, edge: 'toepick', direction: 'backward', onIce: true, weight: 0.45 },
      { t: 0.46, x: 202, y: 128, angleDeg: -220, edge: 'toepick', direction: 'pivot', onIce: true, weight: 0.9 },
      { t: 0.55, x: 234, y: 120, angleDeg: -330, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.65, x: 264, y: 118, angleDeg: -450, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.74, x: 290, y: 122, angleDeg: -560, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.8, x: 305, y: 122, angleDeg: -580, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 362, y: 90, angleDeg: -610, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Trojkový nájezd',
        startT: 0,
        endT: 0.28,
        cue: 'Najeď vpřed a trojkou se obrať na levou vnitřní hranu vzad.',
      },
      {
        label: 'Zapíchnutí pravého zoubku',
        startT: 0.28,
        endT: 0.46,
        cue: 'Natáhni pravou nohu rovně za sebe a zapíchni zoubek za levou patu.',
      },
      {
        label: 'Jedna otáčka ve vzduchu',
        startT: 0.46,
        endT: 0.8,
        cue: 'Propni odraz přes pravý zoubek a protoč 360° v pevné ose.',
      },
      {
        label: 'Dopad na pravou hranu',
        startT: 0.8,
        endT: 1,
        cue: 'Dopadni na pravou vnější hranu vzad a kontrolovaně vyjeď.',
      },
    ],
  },

  'axel-jump': {
    trickId: 'axel-jump',
    title: 'Axel',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.4,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — Axel jump (LFO forward takeoff, 540 deg / 1.5 CCW rotations in flight, RBO landing).`,
    leftFoot: [
      { t: 0, x: 45, y: 155, angleDeg: 10, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.2, x: 115, y: 148, angleDeg: -12, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.36, x: 165, y: 130, angleDeg: -35, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.45, x: 198, y: 112, angleDeg: -155, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.54, x: 232, y: 106, angleDeg: -275, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.63, x: 262, y: 108, angleDeg: -405, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 290, y: 116, angleDeg: -535, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.79, x: 298, y: 118, angleDeg: -575, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 350, y: 86, angleDeg: -605, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 32, y: 164, angleDeg: 10, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.2, x: 108, y: 160, angleDeg: -12, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.36, x: 180, y: 134, angleDeg: -35, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.45, x: 208, y: 118, angleDeg: -155, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.54, x: 240, y: 112, angleDeg: -275, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.63, x: 270, y: 114, angleDeg: -405, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.72, x: 298, y: 120, angleDeg: -535, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 0.79, x: 312, y: 124, angleDeg: -575, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 365, y: 92, angleDeg: -605, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd vpřed',
        startT: 0,
        endT: 0.36,
        cue: 'Najeď na levé vnější hraně vpřed s pravou nohou nataženou za tělem.',
      },
      {
        label: 'Odraz a švih kolene',
        startT: 0.36,
        endT: 0.45,
        cue: 'Vyšvihni pravé koleno vpřed a vzhůru a energicky se odraz z levé hrany.',
      },
      {
        label: '1,5 otáčky ve vzduchu',
        startT: 0.45,
        endT: 0.79,
        cue: 'Sbal paže pevně k tělu a přenes váhu do osy pravé nohy pro 540° rotaci.',
      },
      {
        label: 'Výjezd na pravé hraně',
        startT: 0.79,
        endT: 1,
        cue: 'Dopadni na pravou vnější hranu vzad do hlubokého kolene a vyjeď obloukem.',
      },
    ],
  },

  'sit-spin': {
    trickId: 'sit-spin',
    title: 'Pirueta v sedu',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 5.0,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — sit spin (LFO entry to centered low left-foot pivot with right free leg extended forward, RBO exit).`,
    leftFoot: [
      { t: 0, x: 45, y: 165, angleDeg: 0, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.16, x: 118, y: 152, angleDeg: -25, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.28, x: 190, y: 128, angleDeg: -65, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      ...sitSpinPoses.map((pose) => pose.left),
      { t: 0.9, x: 268, y: 112, angleDeg: -585, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 346, y: 90, angleDeg: -605, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    rightFoot: [
      { t: 0, x: 34, y: 175, angleDeg: 0, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.16, x: 110, y: 166, angleDeg: -25, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.28, x: 198, y: 140, angleDeg: -65, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      ...sitSpinPoses.map((pose) => pose.right),
      { t: 0.9, x: 280, y: 118, angleDeg: -585, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 358, y: 95, angleDeg: -605, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    phases: [
      {
        label: 'Nájezd a zcentrování',
        startT: 0,
        endT: 0.32,
        cue: 'Najeď na levé vnější hraně vpřed a zcentruj rotaci na bříšku levého nože.',
      },
      {
        label: 'Nízká poloha v sedu',
        startT: 0.32,
        endT: 0.82,
        cue: 'Klesni do levého kolene a přednož pravou nohu rovně před sebe.',
      },
      {
        label: 'Zvednutí a výjezd',
        startT: 0.82,
        endT: 1,
        cue: 'Plynule se zvedni z dřepu a vyjeď na pravé vnější hraně vzad.',
      },
    ],
  },

  'bracket-turn': {
    trickId: 'bracket-turn',
    title: 'Závorka (Bracket)',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.4,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — left forward outside bracket (LFO to LBI: cusp points outside the circle, opposite rotation against the curve).`,
    leftFoot: [
      { t: 0, x: 40, y: 175, angleDeg: -24, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.25, x: 115, y: 132, angleDeg: -35, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.48, x: 200, y: 72, angleDeg: -95, edge: 'outside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.54, x: 212, y: 66, angleDeg: -150, edge: 'inside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.76, x: 290, y: 122, angleDeg: -144, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 362, y: 174, angleDeg: -156, edge: 'inside', direction: 'backward', onIce: true, weight: 1 },
    ],
    rightFoot: [
      { t: 0, x: 30, y: 186, angleDeg: -24, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.25, x: 102, y: 146, angleDeg: -35, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.5, x: 188, y: 102, angleDeg: -90, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.76, x: 278, y: 136, angleDeg: -144, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 350, y: 186, angleDeg: -156, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    phases: [
      {
        label: 'Nájezd v kontrarotaci',
        startT: 0,
        endT: 0.42,
        cue: 'Jeď na levé vnější hraně vpřed a předtoč ramena proti směru kruhu.',
      },
      {
        label: 'Obrat ven z kruhu',
        startT: 0.42,
        endT: 0.62,
        cue: 'Otoč brusli o 180° tak, aby špička závorky směřovala ven z oblouku, a změň hranu.',
      },
      {
        label: 'Výjezd na vnitřní hraně',
        startT: 0.62,
        endT: 1,
        cue: 'Zamkni ramena a vyjeď vzad na levé vnitřní hraně v původním kruhu.',
      },
    ],
  },

  'rocker-turn': {
    trickId: 'rocker-turn',
    title: 'Rocker (Kolébkový obrat)',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.5,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — left forward outside rocker (LFO to LBO: turns into the first circle, holds outside edge onto an opposite lobe).`,
    leftFoot: [
      { t: 0, x: 36, y: 170, angleDeg: -22, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.25, x: 112, y: 126, angleDeg: -34, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.48, x: 196, y: 108, angleDeg: 95, edge: 'outside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.56, x: 214, y: 114, angleDeg: 205, edge: 'outside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.78, x: 292, y: 138, angleDeg: 170, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 365, y: 90, angleDeg: 150, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    rightFoot: [
      { t: 0, x: 26, y: 180, angleDeg: -22, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.25, x: 100, y: 138, angleDeg: -34, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.5, x: 186, y: 124, angleDeg: 95, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.78, x: 282, y: 150, angleDeg: 170, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 355, y: 104, angleDeg: 150, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    phases: [
      {
        label: 'Nájezd do prvního kruhu',
        startT: 0,
        endT: 0.42,
        cue: 'Najeď na levé vnější hraně vpřed stejným nájezdem jako na trojku.',
      },
      {
        label: 'Obrat a přepnutí kruhu',
        startT: 0.42,
        endT: 0.64,
        cue: 'Otoč brusli do prvního kruhu, ale udrž vnější hranu a přenes těžiště do S-oblouku.',
      },
      {
        label: 'Výjezd na opačném kruhu',
        startT: 0.64,
        endT: 1,
        cue: 'Vyjeď na levé vnější hraně vzad do opačného oblouku s kontrolovanými rameny.',
      },
    ],
  },

  'counter-turn': {
    trickId: 'counter-turn',
    title: 'Counter (Protiobrat)',
    source: 'figureskating-guide',
    viewBox: VIEW_BOX,
    durationSec: 4.6,
    loop: true,
    notes: `${FIGURESKATING_GUIDE_ATTR} — left forward outside counter (LFO to LBO: turns against the first circle onto an opposite lobe without edge change).`,
    leftFoot: [
      { t: 0, x: 36, y: 172, angleDeg: -22, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.25, x: 112, y: 128, angleDeg: -36, edge: 'outside', direction: 'forward', onIce: true, weight: 1 },
      { t: 0.48, x: 196, y: 98, angleDeg: -95, edge: 'outside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.56, x: 214, y: 108, angleDeg: -165, edge: 'outside', direction: 'pivot', onIce: true, weight: 1 },
      { t: 0.78, x: 292, y: 136, angleDeg: -190, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
      { t: 1, x: 365, y: 88, angleDeg: -210, edge: 'outside', direction: 'backward', onIce: true, weight: 1 },
    ],
    rightFoot: [
      { t: 0, x: 26, y: 184, angleDeg: -22, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.25, x: 100, y: 140, angleDeg: -36, edge: 'air', direction: 'forward', onIce: false, weight: 0 },
      { t: 0.5, x: 186, y: 116, angleDeg: -95, edge: 'air', direction: 'pivot', onIce: false, weight: 0 },
      { t: 0.78, x: 282, y: 148, angleDeg: -190, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
      { t: 1, x: 355, y: 100, angleDeg: -210, edge: 'air', direction: 'backward', onIce: false, weight: 0 },
    ],
    phases: [
      {
        label: 'Kontrarotace v nájezdu',
        startT: 0,
        endT: 0.42,
        cue: 'Jeď na levé vnější hraně vpřed a předtoč ramena proti prvnímu kruhu.',
      },
      {
        label: 'Protiobrat do nového kruhu',
        startT: 0.42,
        endT: 0.64,
        cue: 'Otoč brusli ven z prvního kruhu a plynule přejdi na levou vnější hranu vzad v S-oblouku.',
      },
      {
        label: 'Pevný výjezd vzad',
        startT: 0.64,
        endT: 1,
        cue: 'Okamžitě zablokuj ramena (check) a vyjeď na čisté levé vnější hraně vzad.',
      },
    ],
  },
};
