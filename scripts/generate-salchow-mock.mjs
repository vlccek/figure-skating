// One-off generator for public/mocap/salchow-mock.json (not part of the repo).
// Produces 90 frames @ 60 fps of a synthetic Salchow jump: glide, load-up,
// takeoff with right-knee swing, airborne 360° rotation, landing on the right
// leg and an exit glide. Output matches the MocapClip contract exactly.

import { writeFileSync } from 'node:fs';

const FPS = 60;
const TOTAL_FRAMES = 90;

const JOINT_NAMES = [
  'pelvis', 'spine', 'neck', 'head',
  'left_shoulder', 'left_elbow', 'left_wrist',
  'right_shoulder', 'right_elbow', 'right_wrist',
  'left_hip', 'left_knee', 'left_ankle', 'left_toe',
  'right_hip', 'right_knee', 'right_ankle', 'right_toe',
];

const BONES = [
  ['pelvis', 'spine'], ['spine', 'neck'], ['neck', 'head'],
  ['neck', 'left_shoulder'], ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
  ['neck', 'right_shoulder'], ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
  ['pelvis', 'left_hip'], ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'], ['left_ankle', 'left_toe'],
  ['pelvis', 'right_hip'], ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'], ['right_ankle', 'right_toe'],
];

// Rest-pose skeleton offsets relative to pelvis (y-up, meters).
const BASE = {
  pelvis: [0, 1.0, 0],
  spine: [0, 0.28, 0],
  neck: [0, 0.5, 0],
  head: [0, 0.63, 0.02],
  left_shoulder: [0.2, 0.46, 0],
  left_elbow: [0.32, 0.24, 0],
  left_wrist: [0.38, 0.04, 0.02],
  right_shoulder: [-0.2, 0.46, 0],
  right_elbow: [-0.32, 0.24, 0],
  right_wrist: [-0.38, 0.04, 0.02],
  left_hip: [0.14, -0.02, 0],
  left_knee: [0.18, -0.44, 0],
  left_ankle: [0.2, -0.92, -0.02],
  left_toe: [0.2, -0.97, 0.2],
  right_hip: [-0.14, -0.02, 0],
  right_knee: [-0.18, -0.44, 0],
  right_ankle: [-0.2, -0.92, -0.02],
  right_toe: [-0.2, -0.97, 0.2],
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
const smooth = (t) => t * t * (3 - 2 * t);

function buildFrame(frameIndex) {
  const f = frameIndex;
  const joints = {};

  // Phase boundaries
  const glideEnd = 19;        // 0..19  forward glide
  const loadEnd = 28;         // 20..28 load-up & takeoff extension
  const airStart = 29;        // 29..62 airborne (rotation + ballistics)
  const airEnd = 62;
  const landingAt = 65;       // key event landing

  // --- Knee bend (both legs) -------------------------------------------------
  // Glide: gentle oscillation; load: deep crouch; flight: tuck then extend; exit: mild.
  let kneeBend;
  if (f <= glideEnd) {
    kneeBend = 0.05 * Math.sin((f / (glideEnd + 1)) * Math.PI); // shallow
  } else if (f <= loadEnd) {
    // deep crouch right before takeoff (deeper than glide), releasing at extension
    const t = (f - glideEnd) / (loadEnd - glideEnd);
    kneeBend = t < 0.6 ? 0.22 * smooth(t / 0.6) : 0.22 * (1 - 0.8 * ((t - 0.6) / 0.4));
  } else if (f <= airEnd) {
    const t = (f - loadEnd) / (airEnd - loadEnd);
    kneeBend = 0.12 * Math.sin(t * Math.PI) + 0.02;
  } else {
    const t = clamp((f - airEnd) / (TOTAL_FRAMES - airEnd), 0, 1);
    kneeBend = 0.08 * (1 - t) + 0.03 * t;
  }

  // --- Forward travel (x) and ballistics (y) ---------------------------------
  const glideSpeed = 0.55; // m per frame at 60fps ≈ realistic slow glide
  const baseX = f * glideSpeed * (f <= glideEnd ? 1 : 0.85) - (f > landingAt ? (f - landingAt) * 0.18 : 0);

  let extraY = 0;
  if (f >= loadEnd && f <= landingAt) {
    const t = (f - loadEnd) / (landingAt - loadEnd); // 0..1 airborne window
    extraY = 0.75 * Math.sin(Math.PI * clamp(t, 0, 1)); // apex ~0.75 m at t=0.5 (frame ~46)
  }
  const pelvisY = BASE.pelvis[1] - kneeBend * 0.9 + extraY;

  // --- Y-axis rotation (360° in the air, slight pre-rotation) ----------------
  let theta = 0;
  if (f > glideEnd && f <= loadEnd) {
    theta = -0.25 * ((f - glideEnd) / (loadEnd - glideEnd)); // counter-rotation
  } else if (f > loadEnd && f <= airEnd) {
    const t = (f - loadEnd) / (airEnd - loadEnd);
    theta = -0.25 + 2 * Math.PI * (0.1 + 0.9 * easeInOut(t)); // rotate forward to +2π
  } else if (f > airEnd) {
    theta = 2 * Math.PI; // landing face forward again
  }
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // --- Free leg (right) swing -------------------------------------------------
  // Swing amplitude: knee forward-up during load/flight, extended behind before, back after.
  let rightKneeSwingZ = 0;    // +z = forward
  let rightLegLift = 0;       // vertical lift of right leg joints
  if (f <= glideEnd) {
    rightKneeSwingZ = -0.05;
  } else if (f <= loadEnd) {
    const t = (f - glideEnd) / (loadEnd - glideEnd);
    rightKneeSwingZ = -0.05 + 0.75 * smooth(t);
    rightLegLift = 0.25 * smooth(t);
  } else if (f <= airEnd) {
    const t = (f - loadEnd) / (airEnd - loadEnd);
    rightKneeSwingZ = 0.7 - 0.9 * smooth(t); // swings through to behind
    rightLegLift = 0.25 - 0.35 * smooth(t) + (f > airEnd - 8 ? 0.2 : 0);
  } else {
    const t = clamp((f - airEnd) / (TOTAL_FRAMES - airEnd), 0, 1);
    rightKneeSwingZ = -0.2 + 0.2 * t;
    rightLegLift = 0.05 * (1 - t);
  }

  // --- Landing: right foot down, left leg extended behind --------------------
  const landingProgress = f > airEnd ? clamp((f - airEnd) / (landingAt - airEnd), 0, 1) : 0;
  const leftLegLift = f <= airEnd ? 0 : 0.35 * (1 - landingProgress); // left leg lifts on exit

  for (const name of JOINT_NAMES) {
    const [bx, by, bz] = BASE[name];
    let x = bx;
    let y = pelvisY + by;
    let z = bz;

    // leg-specific animation
    if (name.startsWith('left_')) {
      y -= kneeBend * 0.35; // standing/odraz leg stays grounded while grounded
      if (f > airEnd) y -= leftLegLift * 0.6; // left leg lifts during exit (foot off ice)
      if (name === 'left_toe') z += kneeBend * 0.1;
    }
    if (name.startsWith('right_')) {
      const isFoot = name === 'right_ankle' || name === 'right_toe';
      const isKnee = name === 'right_knee';
      const isHip = name === 'right_hip';
      if (isHip) {
        y += rightLegLift * 0.1;
        z += rightKneeSwingZ * 0.15;
      } else if (isKnee) {
        y += rightLegLift * 0.35;
        z += rightKneeSwingZ * 0.55;
      } else if (isFoot) {
        y += rightLegLift * 0.6;
        z += rightKneeSwingZ * 0.95;
        if (f > airEnd && f <= landingAt) {
          // right foot reaches for the ice and lands
          const reach = clamp((f - airEnd) / (landingAt - airEnd), 0, 1);
          y *= 1 - reach * 0.9;
        }
      }
    }

    // rotation of the whole body around the pelvis axis (x/z plane)
    if (theta !== 0) {
      const rx = x;
      const rz = z;
      x = rx * cosT - rz * sinT;
      z = rx * sinT + rz * cosT;
    }

    const px = Number((x + baseX).toFixed(3));
    const py = Number(y.toFixed(3));
    const pz = Number(z.toFixed(3));
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
      throw new Error(`Non-finite coordinate at frame ${f}, joint ${name}`);
    }
    joints[name] = { x: px, y: py, z: pz, confidence: 0.98 };
  }

  return {
    frameIndex: f,
    timestampSec: Number((f / FPS).toFixed(5)),
    joints,
  };
}

const frames = Array.from({ length: TOTAL_FRAMES }, (_, i) => buildFrame(i));

const clip = {
  id: 'salchow-mock',
  trickId: 'salchow-jump',
  source: 'mock',
  fps: FPS,
  coordinateSystem: 'y-up',
  bones: BONES,
  frames,
  keyEvents: {
    takeoffFrame: 25,
    apexFrame: 45,
    landingFrame: 65,
  },
};

writeFileSync(
  new URL('/home/jvlk/projekty/figure-skating/public/mocap/salchow-mock.json', 'file://'),
  JSON.stringify(clip, null, 2),
);
console.log(`OK: wrote ${frames.length} frames`);
