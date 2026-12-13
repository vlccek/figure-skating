import { convertH36mToMocapClip, isH36mPayload } from './h36mAdapter';

import type {
  BoneConnection,
  JointCoordinate,
  JointName,
  MocapClip,
  MotionFrame,
} from '@/types';

/** All 18 joint names expected in every mocap frame. */
export const ALL_JOINT_NAMES: readonly JointName[] = [
  'pelvis',
  'spine',
  'neck',
  'head',
  'left_shoulder',
  'left_elbow',
  'left_wrist',
  'right_shoulder',
  'right_elbow',
  'right_wrist',
  'left_hip',
  'left_knee',
  'left_ankle',
  'left_toe',
  'right_hip',
  'right_knee',
  'right_ankle',
  'right_toe',
] as const;

/** Default full-body skeleton used when a clip does not provide its own bones. */
export const DEFAULT_SKELETON_BONES: readonly BoneConnection[] = [
  ['pelvis', 'spine'],
  ['spine', 'neck'],
  ['neck', 'head'],
  ['neck', 'left_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['neck', 'right_shoulder'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['pelvis', 'left_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['left_ankle', 'left_toe'],
  ['pelvis', 'right_hip'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
  ['right_ankle', 'right_toe'],
] as const;

/** Joints of the feet used to anchor the skater to the ice plane (y = 0). */
const FOOT_JOINTS: readonly JointName[] = [
  'left_ankle',
  'left_toe',
  'right_ankle',
  'right_toe',
] as const;

class MocapParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MocapParseError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseJointCoordinate(value: unknown, jointName: string): JointCoordinate {
  if (!isRecord(value)) {
    throw new MocapParseError(`Kloub „${jointName}“ nemá platnou souřadnici (objekt).`);
  }
  const x = asFiniteNumber(value['x']);
  const y = asFiniteNumber(value['y']);
  const z = asFiniteNumber(value['z']);
  if (x === undefined || y === undefined || z === undefined) {
    throw new MocapParseError(
      `Kloub „${jointName}“ nemá platné číselné souřadnice x, y, z (NaN a nekonečno nejsou povoleny).`,
    );
  }
  const coordinate: JointCoordinate = { x, y, z };
  const confidence = asFiniteNumber(value['confidence']);
  if (confidence !== undefined) {
    coordinate.confidence = confidence;
  }
  return coordinate;
}

function parseMotionFrame(value: unknown, index: number): MotionFrame {
  if (!isRecord(value)) {
    throw new MocapParseError(`Snímek č. ${index} není objekt.`);
  }
  const frameIndex = asFiniteNumber(value['frameIndex']);
  if (frameIndex === undefined || !Number.isInteger(frameIndex)) {
    throw new MocapParseError(`Snímek č. ${index} nemá celočíselné „frameIndex“.`);
  }
  const timestampSec = asFiniteNumber(value['timestampSec']);
  if (timestampSec === undefined) {
    throw new MocapParseError(`Snímek ${frameIndex} nemá číselné „timestampSec“.`);
  }
  const rawJoints = value['joints'];
  if (!isRecord(rawJoints)) {
    throw new MocapParseError(`Snímek ${frameIndex} nemá objekt „joints“.`);
  }
  const joints = {} as Record<JointName, JointCoordinate>;
  for (const jointName of ALL_JOINT_NAMES) {
    if (!(jointName in rawJoints)) {
      throw new MocapParseError(`Snímek ${frameIndex} postrádá kloub „${jointName}“.`);
    }
    joints[jointName] = parseJointCoordinate(rawJoints[jointName], jointName);
  }
  return { frameIndex, timestampSec, joints };
}

function parseBones(value: unknown): BoneConnection[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new MocapParseError('Pole „bones“ musí být pole dvojic kloubů.');
  }
  const valid = new Set<string>(ALL_JOINT_NAMES);
  return value.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) {
      throw new MocapParseError('Kost musí být dvojice dvou názvů kloubů.');
    }
    const [parent, child] = pair as [unknown, unknown];
    if (
      typeof parent !== 'string' ||
      typeof child !== 'string' ||
      !valid.has(parent) ||
      !valid.has(child)
    ) {
      throw new MocapParseError(`Kost „${String(parent)} → ${String(child)}“ odkazuje na neznámý kloub.`);
    }
    return [parent, child] as BoneConnection;
  });
}

function parseKeyEvents(
  value: unknown,
  maxFrameIndex: number,
): NonNullable<MocapClip['keyEvents']> | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    throw new MocapParseError('„keyEvents“ musí být objekt.');
  }
  const keyEvents: NonNullable<MocapClip['keyEvents']> = {};
  const readFrame = (key: 'takeoffFrame' | 'apexFrame' | 'landingFrame'): void => {
    const rawFrame = value[key];
    if (rawFrame === undefined) return;
    const frame = asFiniteNumber(rawFrame);
    if (frame === undefined || !Number.isInteger(frame)) {
      throw new MocapParseError(`„keyEvents.${key}“ musí být celé číslo.`);
    }
    if (frame < 0 || frame > maxFrameIndex) {
      throw new MocapParseError(`„keyEvents.${key}“ odkazuje mimo rozsah snímků klipu.`);
    }
    keyEvents[key] = frame;
  };
  readFrame('takeoffFrame');
  readFrame('apexFrame');
  readFrame('landingFrame');
  return Object.keys(keyEvents).length > 0 ? keyEvents : undefined;
}

/**
 * Validates unknown JSON (e.g. from `fetch` of `/mocap/*.json` or local user
 * upload) into a normalized `MocapClip`. Automatically detects raw Human3.6M
 * payloads (FS-Jump3D / AthletePose3D) and converts them before normalization.
 */
export function parseMocapClip(
  raw: unknown,
  fallbackMeta?: { id?: string; trickId?: string },
): MocapClip {
  if (isH36mPayload(raw)) {
    const converted = convertH36mToMocapClip(raw, {
      id: fallbackMeta?.id ?? 'custom-h36m',
      trickId: fallbackMeta?.trickId ?? 'custom',
      source: 'FS-Jump3D',
    });
    return normalizeMocapClip(converted);
  }

  if (!isRecord(raw)) {
    throw new MocapParseError('Mocap data nejsou platný JSON objekt.');
  }

  const id = typeof raw['id'] === 'string' ? raw['id'] : undefined;
  if (!id) throw new MocapParseError('Mocap klip postrádá pole „id“.');

  const trickId = typeof raw['trickId'] === 'string' ? raw['trickId'] : undefined;
  if (!trickId) throw new MocapParseError('Mocap klip postrádá pole „trickId“.');

  const source = raw['source'];
  if (
    source !== 'FS-Jump3D' &&
    source !== 'AthletePose3D' &&
    source !== 'figureskating-guide' &&
    source !== 'generated' &&
    source !== 'mock'
  ) {
    throw new MocapParseError(
      'Mocap klip má neznámý „source“ (očekáváno „FS-Jump3D“, „AthletePose3D“, „figureskating-guide“, „generated“ nebo „mock“).',
    );
  }

  const fps = asFiniteNumber(raw['fps']);
  if (fps === undefined || fps <= 0) {
    throw new MocapParseError('Mocap klip musí mít kladné číselné „fps“.');
  }

  const coordinateSystem = raw['coordinateSystem'];
  if (coordinateSystem !== 'y-up' && coordinateSystem !== 'z-up') {
    throw new MocapParseError('Mocap klip má neznámý „coordinateSystem“ (očekáváno „y-up“ nebo „z-up“).');
  }

  const rawFrames = raw['frames'];
  if (!Array.isArray(rawFrames) || rawFrames.length === 0) {
    throw new MocapParseError('Mocap klip musí obsahovat alespoň jeden snímek v „frames“.');
  }
  const frames = rawFrames.map((frame, index) => parseMotionFrame(frame, index));

  const bones = parseBones(raw['bones']) ?? [...DEFAULT_SKELETON_BONES];
  const keyEvents = parseKeyEvents(raw['keyEvents'], frames.length - 1);

  return normalizeMocapClip({
    id,
    trickId,
    source,
    fps,
    coordinateSystem,
    bones,
    frames,
    keyEvents,
  });
}

/**
 * Normalizes a clip to the Three.js `y-up` convention:
 * 1. `z-up` data is converted with `(x, y, z) -> (x, z, -y)`.
 * 2. The minimum `y` of the foot joints is anchored to the ice plane (`y = 0`),
 *    so the skater never sinks below the ice.
 * 3. Frames are sorted ascending by `frameIndex`.
 */
export function normalizeMocapClip(clip: MocapClip): MocapClip {
  const frames: MotionFrame[] = clip.frames.map((frame) => {
    const joints = {} as Record<JointName, JointCoordinate>;
    if (clip.coordinateSystem === 'z-up') {
      for (const jointName of ALL_JOINT_NAMES) {
        const { x, y, z, confidence } = frame.joints[jointName];
        const coordinate: JointCoordinate = { x, y: z, z: -y };
        if (confidence !== undefined) coordinate.confidence = confidence;
        joints[jointName] = coordinate;
      }
    } else {
      for (const jointName of ALL_JOINT_NAMES) {
        joints[jointName] = { ...frame.joints[jointName] };
      }
    }
    return { ...frame, joints };
  });

  // Anchor the lowest foot coordinate of the whole clip to y = 0 (a grounded
  // frame always defines the ice plane; jump frames are higher).
  let minFootY = Number.POSITIVE_INFINITY;
  for (const frame of frames) {
    for (const footName of FOOT_JOINTS) {
      minFootY = Math.min(minFootY, frame.joints[footName].y);
    }
  }
  if (Number.isFinite(minFootY) && minFootY !== 0) {
    for (const frame of frames) {
      for (const jointName of ALL_JOINT_NAMES) {
        const joint = frame.joints[jointName];
        frame.joints[jointName] = { ...joint, y: joint.y - minFootY };
      }
    }
  }

  const sortedFrames = [...frames].sort((a, b) => a.frameIndex - b.frameIndex);
  return { ...clip, coordinateSystem: 'y-up', frames: sortedFrames };
}

/**
 * Linearly interpolates the joint positions at a (possibly fractional) frame
 * position, enabling smooth slow-motion playback (0.25x / 0.5x) and scrubbing.
 * Frames are assumed sorted by `frameIndex` (see `normalizeMocapClip`).
 */
export function interpolateFrame(
  frames: readonly MotionFrame[],
  exactFrame: number,
): MotionFrame {
  if (frames.length === 0) {
    throw new MocapParseError('Interpolace vyžaduje alespoň jeden snímek.');
  }
  if (!Number.isFinite(exactFrame)) {
    throw new MocapParseError('Interpolace vyžaduje konečné číslo snímku.');
  }

  const first = frames[0];
  const last = frames[frames.length - 1];
  if (!first || !last) {
    throw new MocapParseError('Interpolace selhala: pole snímků je poškozené.');
  }
  if (exactFrame <= first.frameIndex) return first;
  if (exactFrame >= last.frameIndex) return last;

  let upperIndex = 1;
  while (
    upperIndex < frames.length &&
    (frames[upperIndex]?.frameIndex ?? Number.POSITIVE_INFINITY) <= exactFrame
  ) {
    upperIndex += 1;
  }
  const upper = frames[upperIndex];
  const lower = frames[upperIndex - 1];
  if (!upper || !lower || upper.frameIndex === lower.frameIndex) {
    return lower ?? first;
  }

  const t = (exactFrame - lower.frameIndex) / (upper.frameIndex - lower.frameIndex);
  const joints = {} as Record<JointName, JointCoordinate>;
  for (const jointName of ALL_JOINT_NAMES) {
    const a = lower.joints[jointName];
    const b = upper.joints[jointName];
    const coordinate: JointCoordinate = {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
    if (a.confidence !== undefined && b.confidence !== undefined) {
      coordinate.confidence = a.confidence + (b.confidence - a.confidence) * t;
    }
    joints[jointName] = coordinate;
  }

  return {
    frameIndex: exactFrame,
    timestampSec: lower.timestampSec + (upper.timestampSec - lower.timestampSec) * t,
    joints,
  };
}
