/** Side of the skater's foot. */
export type FootSide = 'left' | 'right'

/** Blade contact edge or airborne state for 2D footwork traces. */
export type BladeEdge = 'inside' | 'outside' | 'flat' | 'toepick' | 'air'

/** Travel direction of the skate relative to the skater's body. */
export type SkateDirection = 'forward' | 'backward' | 'pivot'

/** Single keyframe describing one skate's pose and contact state on the ice. */
export interface FootKeyframe {
  /** Normalized progress along the animation (0..1). */
  t: number
  /** Horizontal coordinate inside the SVG viewBox. */
  x: number
  /** Vertical coordinate inside the SVG viewBox. */
  y: number
  /** Blade heading angle in degrees (0 = right/+X, 90 = down/+Y). */
  angleDeg: number
  edge: BladeEdge
  direction: SkateDirection
  /** True while blade touches the ice (solid trace); false when lifted/airborne (dashed). */
  onIce: boolean
  /** Relative body weight on this skate (0..1). */
  weight: number
}

/** Named instructional phase within a 2D footwork animation. */
export interface FootworkPhase {
  label: string
  startT: number
  endT: number
  cue: string
}

/** Complete 2D top-down footwork animation sequence for a curriculum trick. */
export interface FootworkAnimation {
  trickId: string
  title: string
  source: 'figureskating-guide' | 'fsiks-tricktionary' | 'original'
  viewBox: { width: number; height: number }
  durationSec: number
  loop: boolean
  leftFoot: FootKeyframe[]
  rightFoot: FootKeyframe[]
  phases: FootworkPhase[]
  notes?: string
}
