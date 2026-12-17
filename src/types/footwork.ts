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
  /** Optional height of the blade above the ice in centimetres (0 = on the ice). */
  lift?: number
  /** Optional: the blade is skidding sideways across its line (stops, two-foot turn). */
  skid?: boolean
}

/**
 * Optional top-down pose of the skater's body (hip centre and facing directions),
 * sampled on the same normalized timeline as the foot keyframes.
 */
export interface BodyKeyframe {
  /** Normalized progress along the animation (0..1). */
  t: number
  /** Hip centre in viewBox coordinates. */
  x: number
  y: number
  /** Facing direction of the hips in degrees (same convention as `FootKeyframe.angleDeg`, unwrapped). */
  hipDeg: number
  /** Facing direction of the shoulders in degrees (unwrapped). */
  shoulderDeg: number
  /** Optional hip height above the ice in centimetres (jump height / knee bend cue). */
  hipHeight?: number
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
  /** Optional body (hips/shoulders) track for drawing the skater's orientation. */
  body?: BodyKeyframe[]
  /**
   * Optional real-world scale: centimetres per viewBox unit. When present the viewer
   * shows a metric scale bar and can follow the skater with a zoomed camera.
   */
  unitCm?: number
}
