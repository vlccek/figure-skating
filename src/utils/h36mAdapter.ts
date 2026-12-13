import type {
  BoneConnection,
  JointCoordinate,
  JointName,
  MocapClip,
  MocapKeyEvents,
  MotionFrame,
} from '@/types';

/**
 * Standard 17-joint Human3.6M joint ordering used by FS-Jump3D and AthletePose3D.
 */
export const H36M_JOINT_ORDER: readonly string[] = [
  'Hip',
  'RHip',
  'RKnee',
  'RAnkle',
  'LHip',
  'LKnee',
  'LAnkle',
  'Spine',
  'Thorax',
  'Neck',
  'Head',
  'LShoulder',
  'LElbow',
  'LWrist',
  'RShoulder',
  'RElbow',
  'RWrist',
] as const;

type H36mJointKey = (typeof H36M_JOINT_ORDER)[number];

/** Options controlling conversion from Human3.6M payloads into `MocapClip`. */
export interface H36mConvertOptions {
  id: string;
  trickId: string;
  source: MocapClip['source'];
  fps?: number;
  coordinateSystem?: 'y-up' | 'z-up';
  keyEvents?: MocapKeyEvents;
}

const DEFAULT_SKELETON_BONES: readonly BoneConnection[] = [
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

const ALL_TARGET_JOINTS: readonly JointName[] = [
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

const FOOT_JOINTS: readonly JointName[] = [
  'left_ankle',
  'left_toe',
  'right_ankle',
  'right_toe',
] as const;

const TOE_FORWARD_OFFSET_M = 0.16;
const TOE_VERTICAL_OFFSET_M = -0.04;
const MILLIMETER_SPAN_THRESHOLD = 10;

class H36mAdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'H36mAdapterError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseRawPoint(value: unknown): JointCoordinate | undefined {
  if (Array.isArray(value)) {
    if (value.length < 3) return undefined;
    const x = asFiniteNumber(value[0]);
    const y = asFiniteNumber(value[1]);
    const z = asFiniteNumber(value[2]);
    if (x === undefined || y === undefined || z === undefined) return undefined;
    const coord: JointCoordinate = { x, y, z };
    if (value.length >= 4) {
      const confidence = asFiniteNumber(value[3]);
      if (confidence !== undefined) coord.confidence = confidence;
    }
    return coord;
  }

  if (isRecord(value)) {
    const x = asFiniteNumber(value['x']);
    const y = asFiniteNumber(value['y']);
    const z = asFiniteNumber(value['z']);
    if (x === undefined || y === undefined || z === undefined) return undefined;
    const coord: JointCoordinate = { x, y, z };
    const confidence = asFiniteNumber(value['confidence']);
    if (confidence !== undefined) coord.confidence = confidence;
    return coord;
  }

  return undefined;
}

interface ExtractedH36mFrame {
  frameIndex: number;
  joints: Record<H36mJointKey, JointCoordinate>;
}

function parseTupleFrame(
  rawFrame: unknown,
  fallbackIndex: number,
): ExtractedH36mFrame | undefined {
  if (!Array.isArray(rawFrame) || rawFrame.length !== H36M_JOINT_ORDER.length) {
    return undefined;
  }
  const joints: Record<string, JointCoordinate> = {};
  for (let i = 0; i < H36M_JOINT_ORDER.length; i += 1) {
    const jointName = H36M_JOINT_ORDER[i];
    if (!jointName) return undefined;
    const parsed = parseRawPoint(rawFrame[i]);
    if (!parsed) return undefined;
    joints[jointName] = parsed;
  }
  return {
    frameIndex: fallbackIndex,
    joints: joints as Record<H36mJointKey, JointCoordinate>,
  };
}

function parseNamedJointMap(
  rawMap: Record<string, unknown>,
  fallbackIndex: number,
): ExtractedH36mFrame | undefined {
  const joints: Record<string, JointCoordinate> = {};
  for (const jointName of H36M_JOINT_ORDER) {
    if (!(jointName in rawMap)) return undefined;
    const parsed = parseRawPoint(rawMap[jointName]);
    if (!parsed) return undefined;
    joints[jointName] = parsed;
  }
  return {
    frameIndex: fallbackIndex,
    joints: joints as Record<H36mJointKey, JointCoordinate>,
  };
}

function parseSingleRawFrame(
  rawFrame: unknown,
  fallbackIndex: number,
): ExtractedH36mFrame | undefined {
  const asTuple = parseTupleFrame(rawFrame, fallbackIndex);
  if (asTuple) return asTuple;

  if (!isRecord(rawFrame)) return undefined;

  const explicitIndex = asFiniteNumber(rawFrame['frameIndex']);
  const frameIndex =
    explicitIndex !== undefined && Number.isInteger(explicitIndex)
      ? explicitIndex
      : fallbackIndex;

  if (isRecord(rawFrame['joints'])) {
    return parseNamedJointMap(rawFrame['joints'], frameIndex);
  }
  if (Array.isArray(rawFrame['joints'])) {
    return parseTupleFrame(rawFrame['joints'], frameIndex);
  }
  if (Array.isArray(rawFrame['pose'])) {
    return parseTupleFrame(rawFrame['pose'], frameIndex);
  }

  return parseNamedJointMap(rawFrame, frameIndex);
}

interface ExtractedPayload {
  frames: ExtractedH36mFrame[];
  fps?: number;
  coordinateSystem?: 'y-up' | 'z-up';
}

function extractRawFrameArray(raw: unknown): {
  frameList: unknown[];
  fps?: number;
  coordinateSystem?: 'y-up' | 'z-up';
} | undefined {
  if (Array.isArray(raw)) {
    return { frameList: raw };
  }
  if (!isRecord(raw)) return undefined;

  const candidateKeys = ['poses', 'frames', 'joints3d'] as const;
  let frameList: unknown[] | undefined;
  for (const key of candidateKeys) {
    const candidate = raw[key];
    if (Array.isArray(candidate)) {
      frameList = candidate;
      break;
    }
  }
  if (!frameList) return undefined;

  const fps = asFiniteNumber(raw['fps']);
  const rawCoord = raw['coordinateSystem'];
  const coordinateSystem =
    rawCoord === 'y-up' || rawCoord === 'z-up' ? rawCoord : undefined;

  return {
    frameList,
    fps: fps !== undefined && fps > 0 ? fps : undefined,
    coordinateSystem,
  };
}

function extractH36mPayload(raw: unknown): ExtractedPayload | undefined {
  const container = extractRawFrameArray(raw);
  if (!container || container.frameList.length === 0) return undefined;

  const frames: ExtractedH36mFrame[] = [];
  for (let i = 0; i < container.frameList.length; i += 1) {
    const parsed = parseSingleRawFrame(container.frameList[i], i);
    if (!parsed) return undefined;
    frames.push(parsed);
  }

  return {
    frames,
    fps: container.fps,
    coordinateSystem: container.coordinateSystem,
  };
}

/**
 * Checks whether `raw` is a valid Human3.6M 17-joint payload:
 * either a `[frame][17][3]` array, an array of 17-joint H36M maps, or an
 * object containing `poses`, `frames`, or `joints3d` with 17-joint H36M data.
 */
export function isH36mPayload(raw: unknown): boolean {
  return extractH36mPayload(raw) !== undefined;
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  const lower = sorted[mid - 1] ?? 0;
  const upper = sorted[mid] ?? 0;
  return (lower + upper) / 2;
}

function detectMillimeterScale(frames: readonly ExtractedH36mFrame[]): boolean {
  const spans: number[] = [];
  for (const frame of frames) {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const jointName of H36M_JOINT_ORDER) {
      const joint = frame.joints[jointName];
      if (!joint) continue;
      if (joint.x < minX) minX = joint.x;
      if (joint.x > maxX) maxX = joint.x;
      if (joint.y < minY) minY = joint.y;
      if (joint.y > maxY) maxY = joint.y;
      if (joint.z < minZ) minZ = joint.z;
      if (joint.z > maxZ) maxZ = joint.z;
    }
    const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
    if (Number.isFinite(span)) spans.push(span);
  }
  return computeMedian(spans) > MILLIMETER_SPAN_THRESHOLD;
}

function inferCoordinateSystem(
  frames: readonly ExtractedH36mFrame[],
): 'y-up' | 'z-up' {
  const dyList: number[] = [];
  const dzList: number[] = [];
  for (const frame of frames) {
    const hip = frame.joints['Hip'];
    const head = frame.joints['Head'];
    if (!hip || !head) continue;
    dyList.push(head.y - hip.y);
    dzList.push(head.z - hip.z);
  }
  const medianDy = computeMedian(dyList);
  const medianDz = computeMedian(dzList);
  if (medianDz > Math.abs(medianDy)) return 'z-up';
  if (medianDy > Math.abs(medianDz)) return 'y-up';
  return 'z-up';
}

function toYUpPoint(
  point: JointCoordinate,
  scale: number,
  sourceCoord: 'y-up' | 'z-up',
): JointCoordinate {
  const x = point.x * scale;
  const y = point.y * scale;
  const z = point.z * scale;
  const converted: JointCoordinate =
    sourceCoord === 'z-up' ? { x, y: z, z: -y } : { x, y, z };
  if (point.confidence !== undefined) {
    converted.confidence = point.confidence;
  }
  return converted;
}

function normalizeHorizontalVector(dx: number, dz: number): [number, number] | undefined {
  const length = Math.hypot(dx, dz);
  if (length < 1e-5) return undefined;
  return [dx / length, dz / length];
}

function computeBodyForwardXZ(
  leftHip: JointCoordinate,
  rightHip: JointCoordinate,
  leftShoulder: JointCoordinate,
  rightShoulder: JointCoordinate,
): [number, number] {
  // In right-handed y-up space, cross(left - right, +Y) points forward.
  const hipLeftToRightX = leftHip.x - rightHip.x;
  const hipLeftToRightZ = leftHip.z - rightHip.z;
  const fromHips = normalizeHorizontalVector(-hipLeftToRightZ, hipLeftToRightX);
  if (fromHips) return fromHips;

  const shLeftToRightX = leftShoulder.x - rightShoulder.x;
  const shLeftToRightZ = leftShoulder.z - rightShoulder.z;
  const fromShoulders = normalizeHorizontalVector(-shLeftToRightZ, shLeftToRightX);
  if (fromShoulders) return fromShoulders;

  return [0, 1];
}

function synthesizeToe(
  ankle: JointCoordinate,
  knee: JointCoordinate,
  bodyForward: readonly [number, number],
): JointCoordinate {
  const shinDir = normalizeHorizontalVector(knee.x - ankle.x, knee.z - ankle.z);
  let dirX = bodyForward[0];
  let dirZ = bodyForward[1];

  if (shinDir) {
    const dot = shinDir[0] * bodyForward[0] + shinDir[1] * bodyForward[1];
    if (dot >= 0) {
      const blended = normalizeHorizontalVector(
        bodyForward[0] * 0.7 + shinDir[0] * 0.3,
        bodyForward[1] * 0.7 + shinDir[1] * 0.3,
      );
      if (blended) {
        dirX = blended[0];
        dirZ = blended[1];
      }
    }
  }

  const toe: JointCoordinate = {
    x: ankle.x + dirX * TOE_FORWARD_OFFSET_M,
    y: ankle.y + TOE_VERTICAL_OFFSET_M,
    z: ankle.z + dirZ * TOE_FORWARD_OFFSET_M,
  };
  if (ankle.confidence !== undefined) {
    toe.confidence = ankle.confidence;
  }
  return toe;
}

function mapFrameToTargetJoints(
  frame: ExtractedH36mFrame,
  scale: number,
  sourceCoord: 'y-up' | 'z-up',
): Record<JointName, JointCoordinate> {
  const get = (key: H36mJointKey): JointCoordinate => {
    const point = frame.joints[key];
    if (!point) {
      throw new H36mAdapterError(`Snímek ${frame.frameIndex} postrádá H36M kloub „${key}“.`);
    }
    return toYUpPoint(point, scale, sourceCoord);
  };

  const pelvis = get('Hip');
  const spine = get('Spine');
  const neck = get('Neck');
  const head = get('Head');
  const left_shoulder = get('LShoulder');
  const left_elbow = get('LElbow');
  const left_wrist = get('LWrist');
  const right_shoulder = get('RShoulder');
  const right_elbow = get('RElbow');
  const right_wrist = get('RWrist');
  const left_hip = get('LHip');
  const left_knee = get('LKnee');
  const left_ankle = get('LAnkle');
  const right_hip = get('RHip');
  const right_knee = get('RKnee');
  const right_ankle = get('RAnkle');

  const bodyForward = computeBodyForwardXZ(
    left_hip,
    right_hip,
    left_shoulder,
    right_shoulder,
  );
  const left_toe = synthesizeToe(left_ankle, left_knee, bodyForward);
  const right_toe = synthesizeToe(right_ankle, right_knee, bodyForward);

  return {
    pelvis,
    spine,
    neck,
    head,
    left_shoulder,
    left_elbow,
    left_wrist,
    right_shoulder,
    right_elbow,
    right_wrist,
    left_hip,
    left_knee,
    left_ankle,
    left_toe,
    right_hip,
    right_knee,
    right_ankle,
    right_toe,
  };
}

function getMinFootY(frame: MotionFrame): number {
  let minY = Number.POSITIVE_INFINITY;
  for (const foot of FOOT_JOINTS) {
    minY = Math.min(minY, frame.joints[foot].y);
  }
  return minY;
}

function detectKeyEvents(frames: readonly MotionFrame[]): MocapKeyEvents | undefined {
  if (frames.length === 0) return undefined;

  let apexIdx = 0;
  let maxPelvisY = Number.NEGATIVE_INFINITY;
  let minPelvisY = Number.POSITIVE_INFINITY;
  let maxFootClearance = 0;

  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (!frame) continue;
    const pelvisY = frame.joints.pelvis.y;
    if (pelvisY > maxPelvisY) {
      maxPelvisY = pelvisY;
      apexIdx = i;
    }
    if (pelvisY < minPelvisY) {
      minPelvisY = pelvisY;
    }
    const footClearance = getMinFootY(frame);
    if (footClearance > maxFootClearance) {
      maxFootClearance = footClearance;
    }
  }

  const apexFrame = frames[apexIdx]?.frameIndex ?? apexIdx;
  if (frames.length < 3 || maxPelvisY - minPelvisY < 0.05) {
    return { apexFrame };
  }

  const footThreshold = Math.min(0.06, Math.max(0.025, maxFootClearance * 0.15));
  let takeoffIdx: number | undefined;
  let landingIdx: number | undefined;

  if (maxFootClearance > footThreshold) {
    for (let i = apexIdx - 1; i >= 0; i -= 1) {
      const frame = frames[i];
      if (frame && getMinFootY(frame) <= footThreshold) {
        takeoffIdx = i;
        break;
      }
    }
    for (let i = apexIdx + 1; i < frames.length; i += 1) {
      const frame = frames[i];
      if (frame && getMinFootY(frame) <= footThreshold) {
        landingIdx = i;
        break;
      }
    }
  }

  // Fallback to pelvis height rise/drop when foot clearance never crosses threshold.
  const pelvisThreshold = minPelvisY + (maxPelvisY - minPelvisY) * 0.15;
  if (takeoffIdx === undefined) {
    for (let i = apexIdx - 1; i >= 0; i -= 1) {
      const frame = frames[i];
      if (frame && frame.joints.pelvis.y <= pelvisThreshold) {
        takeoffIdx = i;
        break;
      }
    }
  }
  if (landingIdx === undefined) {
    for (let i = apexIdx + 1; i < frames.length; i += 1) {
      const frame = frames[i];
      if (frame && frame.joints.pelvis.y <= pelvisThreshold) {
        landingIdx = i;
        break;
      }
    }
  }

  const events: MocapKeyEvents = { apexFrame };
  if (takeoffIdx !== undefined && takeoffIdx < apexIdx) {
    events.takeoffFrame = frames[takeoffIdx]?.frameIndex ?? takeoffIdx;
  }
  if (landingIdx !== undefined && landingIdx > apexIdx) {
    events.landingFrame = frames[landingIdx]?.frameIndex ?? landingIdx;
  }
  return events;
}

/**
 * Converts a Human3.6M 17-joint payload (`[frame][17][3]` or named joint maps)
 * into a normalized `y-up`, meter-scaled, ice-anchored 18-joint `MocapClip`.
 */
export function convertH36mToMocapClip(
  raw: unknown,
  options: H36mConvertOptions,
): MocapClip {
  if (!options.id.trim()) {
    throw new H36mAdapterError('Parametr „id“ nesmí být prázdný.');
  }
  if (!options.trickId.trim()) {
    throw new H36mAdapterError('Parametr „trickId“ nesmí být prázdný.');
  }

  const payload = extractH36mPayload(raw);
  if (!payload) {
    throw new H36mAdapterError(
      'Neplatný Human3.6M vstup: očekáváno pole [frame][17][3] nebo objekt s poli poses / frames / joints3d.',
    );
  }

  const fps = options.fps ?? payload.fps ?? 60;
  if (!Number.isFinite(fps) || fps <= 0) {
    throw new H36mAdapterError('Parametr „fps“ musí být kladné konečné číslo.');
  }

  const sortedRawFrames = [...payload.frames].sort((a, b) => a.frameIndex - b.frameIndex);
  const scale = detectMillimeterScale(sortedRawFrames) ? 0.001 : 1;
  const sourceCoord =
    options.coordinateSystem ??
    payload.coordinateSystem ??
    inferCoordinateSystem(sortedRawFrames);

  const frames: MotionFrame[] = sortedRawFrames.map((rawFrame) => ({
    frameIndex: rawFrame.frameIndex,
    timestampSec: rawFrame.frameIndex / fps,
    joints: mapFrameToTargetJoints(rawFrame, scale, sourceCoord),
  }));

  // Center horizontal trajectory (x, z) around [0, 0] using pelvis mean.
  let sumPelvisX = 0;
  let sumPelvisZ = 0;
  for (const frame of frames) {
    sumPelvisX += frame.joints.pelvis.x;
    sumPelvisZ += frame.joints.pelvis.z;
  }
  const meanPelvisX = sumPelvisX / frames.length;
  const meanPelvisZ = sumPelvisZ / frames.length;

  // Anchor minimum foot height to y = 0.
  let minFootY = Number.POSITIVE_INFINITY;
  for (const frame of frames) {
    minFootY = Math.min(minFootY, getMinFootY(frame));
  }
  const yOffset = Number.isFinite(minFootY) ? minFootY : 0;

  for (const frame of frames) {
    for (const jointName of ALL_TARGET_JOINTS) {
      const joint = frame.joints[jointName];
      frame.joints[jointName] = {
        ...joint,
        x: Number((joint.x - meanPelvisX).toFixed(6)),
        y: Number((joint.y - yOffset).toFixed(6)),
        z: Number((joint.z - meanPelvisZ).toFixed(6)),
      };
    }
  }

  const keyEvents = options.keyEvents ?? detectKeyEvents(frames);

  return {
    id: options.id,
    trickId: options.trickId,
    source: options.source,
    fps,
    coordinateSystem: 'y-up',
    bones: [...DEFAULT_SKELETON_BONES],
    frames,
    ...(keyEvents ? { keyEvents } : {}),
  };
}
