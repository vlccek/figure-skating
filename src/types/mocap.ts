/** Names of all 18 tracked skeleton joints in FS-Jump3D style mocap data. */
export type JointName =
  | 'pelvis'
  | 'spine'
  | 'neck'
  | 'head'
  | 'left_shoulder'
  | 'left_elbow'
  | 'left_wrist'
  | 'right_shoulder'
  | 'right_elbow'
  | 'right_wrist'
  | 'left_hip'
  | 'left_knee'
  | 'left_ankle'
  | 'left_toe'
  | 'right_hip'
  | 'right_knee'
  | 'right_ankle'
  | 'right_toe';

/** 3D position of one joint in one frame (meters, after normalization y-up). */
export interface JointCoordinate {
  x: number;
  y: number;
  z: number;
  /** Optional detector confidence in `[0, 1]`. */
  confidence?: number;
}

/** One motion-capture frame with positions of every joint. */
export interface MotionFrame {
  /** Zero-based frame index, sorted ascending across the clip. */
  frameIndex: number;
  /** Frame time in seconds (frameIndex / fps). */
  timestampSec: number;
  /** Position of every joint; all 18 `JointName` keys must be present. */
  joints: Record<JointName, JointCoordinate>;
}

/** Bone between two joints (parent, child); used to draw the skeleton wireframe. */
export type BoneConnection = readonly [JointName, JointName];

/** Key moments of the jump used for quick navigation and visual markers. */
export interface MocapKeyEvents {
  takeoffFrame?: number;
  apexFrame?: number;
  landingFrame?: number;
}

/**
 * A complete motion-capture clip for one trick.
 * `coordinateSystem` describes the raw data orientation; `y-up` is the Three.js
 * standard (`+Y` up, `-Z` toward the viewer). `z-up` clips are converted on load.
 */
export interface MocapClip {
  id: string;
  trickId: string;
  /** Origin of the data (real dataset export, coach-verified guide, generated biomechanics, or mock). */
  source: 'FS-Jump3D' | 'AthletePose3D' | 'figureskating-guide' | 'generated' | 'mock';
  /** Frames per second of `frames` (typically 60 or 120). */
  fps: number;
  /** Coordinate system of the raw data; normalization converts `z-up` to `y-up`. */
  coordinateSystem: 'y-up' | 'z-up';
  /** Bones to draw; falls back to the default full skeleton when omitted. */
  bones: BoneConnection[];
  /** Motion frames sorted by `frameIndex`. */
  frames: MotionFrame[];
  /** Optional jump key events. */
  keyEvents?: MocapKeyEvents;
}
