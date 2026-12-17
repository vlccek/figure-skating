<script setup lang="ts">
import { onUnmounted, watchEffect } from 'vue'
import * as THREE from 'three'

import type { JointCoordinate, JointName, MocapClip } from '@/types'

import { ALL_JOINT_NAMES, interpolateFrame } from '@/utils/mocapParser'

/**
 * Renders one animated skater for the current motion frame in two toggleable
 * display modes:
 * - `'figure'`: stylized, smooth-shaded skater built from lathe-profiled tapered
 *   limbs, a two-segment bendable torso, a head with face-direction cues, mitt
 *   hands, color-coded figure skates (extruded boot, holder, rockered blade with
 *   toe pick) and soft height-reactive contact shadows.
 * - `'skeleton'`: classic wireframe skeleton (18 instanced joints + bone lines).
 *
 * Every body segment is modelled with unit length along local +Y and stretched
 * per frame to the measured bone length, so noisy mocap bone lengths never
 * change the girth of a limb. When `followSkater` is `true`, the rig is
 * recentered on the skater's pelvis `(x, z)` so the moving ice rink glides
 * beneath while `OrbitControls` stays locked on the skater. All geometries,
 * materials, textures and scratch math objects are pre-allocated once for
 * GC-free playback.
 */
const props = withDefaults(
  defineProps<{
    clip: MocapClip
    currentFrame: number
    viewMode?: 'figure' | 'skeleton'
    followSkater?: boolean
  }>(),
  {
    viewMode: 'figure',
    followSkater: true,
  },
)

const group = new THREE.Group()
const skeletonGroup = new THREE.Group()
const figureGroup = new THREE.Group()
group.add(skeletonGroup, figureGroup)

const geometries: THREE.BufferGeometry[] = []
const materials: THREE.Material[] = []
const textures: THREE.Texture[] = []

function trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
  geometries.push(geometry)
  return geometry
}

function trackMaterial<T extends THREE.Material>(material: T): T {
  materials.push(material)
  return material
}

function createMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

// --- 1. Wireframe skeleton rig (exactly 1 InstancedMesh + 1 LineSegments) ---
const jointGeometry = trackGeometry(new THREE.SphereGeometry(0.032, 12, 12))
const jointMaterial = trackMaterial(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
const jointMesh = new THREE.InstancedMesh(jointGeometry, jointMaterial, ALL_JOINT_NAMES.length)
jointMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
jointMesh.frustumCulled = false

function createBonePositionAttribute(boneCount: number): THREE.BufferAttribute {
  const attribute = new THREE.BufferAttribute(new Float32Array(boneCount * 2 * 3), 3)
  attribute.setUsage(THREE.DynamicDrawUsage)
  return attribute
}

const boneMaterial = trackMaterial(new THREE.LineBasicMaterial({ color: 0xe2e8f0 }))
const boneGeometry = trackGeometry(new THREE.BufferGeometry())
let bonePositionAttribute = createBonePositionAttribute(props.clip.bones.length)
boneGeometry.setAttribute('position', bonePositionAttribute)
const boneLines = new THREE.LineSegments(boneGeometry, boneMaterial)
boneLines.frustumCulled = false

skeletonGroup.add(jointMesh, boneLines)

// --- 2. Stylized 3D figure skater ---

// Costume palette (deep blue top with sky trim, slate trousers, warm skin).
const topMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.62 }))
const sleeveMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 }))
const trimMat = trackMaterial(
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.15 }),
)
const pantsMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }))
const skinMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf1c6a8, roughness: 0.62 }))
const hairMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.8 }))
const eyeMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.3 }))
const leftBootMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 }))
const rightBootMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42 }))
const bootRimMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }))
const holderMat = trackMaterial(
  new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.45 }),
)
const bladeMat = trackMaterial(
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.55 }),
)

/**
 * Builds a soft radial-gradient alpha texture (white RGB, alpha falling off to
 * the rim) used for blurred contact shadows. Uses a `DataTexture`, so it works
 * without a 2D canvas context (e.g. in jsdom tests).
 */
function createSoftShadowTexture(size: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const half = (size - 1) / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.min(1, Math.hypot(x - half, y - half) / half)
      const falloff = 1 - d * d * (3 - 2 * d)
      const index = (y * size + x) * 4
      data[index] = 255
      data[index + 1] = 255
      data[index + 2] = 255
      data[index + 3] = Math.round(255 * falloff * falloff)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  textures.push(texture)
  return texture
}

const shadowTexture = createSoftShadowTexture(64)

function createShadowMaterial(): THREE.MeshBasicMaterial {
  return trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0x0b1220,
      map: shadowTexture,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  )
}

/**
 * Creates a closed lathe (surface of revolution around +Y) from `[radius, y]`
 * profile pairs ordered bottom → top.
 */
function lathe(profile: ReadonlyArray<readonly [number, number]>, segments = 22): THREE.LatheGeometry {
  const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y))
  return trackGeometry(new THREE.LatheGeometry(points, segments))
}

/**
 * Builds a limb lathe of unit length (y ∈ [0, 1]) from `[radius in metres, t]`
 * pairs; flat caps are added at both ends (hidden inside the joint spheres).
 */
function limbLathe(profile: ReadonlyArray<readonly [number, number]>): THREE.LatheGeometry {
  const startY = profile[0]?.[1] ?? 0
  const endY = profile[profile.length - 1]?.[1] ?? 1
  return lathe([[0, startY], ...profile, [0, endY]])
}

function sphere(radius: number, widthSegments = 22, heightSegments = 16): THREE.SphereGeometry {
  return trackGeometry(new THREE.SphereGeometry(radius, widthSegments, heightSegments))
}

// Torso cross-section profiles are normalized: radius 1 = half-width given at runtime.
const hipsGeometry = lathe([
  [0, -0.34],
  [0.5, -0.31],
  [0.82, -0.22],
  [0.97, -0.08],
  [1, 0.08],
  [0.95, 0.28],
  [0.89, 0.46],
  [0.6, 0.52],
  [0, 0.54],
])
const abdomenGeometry = lathe([
  [0, 0.4],
  [0.9, 0.42],
  [0.9, 0.5],
  [0.82, 0.7],
  [0.76, 0.86],
  [0.66, 1.02],
  [0.4, 1.11],
  [0, 1.14],
])
const chestGeometry = lathe([
  [0, -0.16],
  [0.5, -0.14],
  [0.72, -0.08],
  [0.78, 0.02],
  [0.8, 0.12],
  [0.88, 0.34],
  [0.98, 0.56],
  [1, 0.72],
  [0.96, 0.86],
  [0.82, 0.97],
  [0.56, 1.04],
  [0.25, 1.08],
  [0, 1.09],
])

// Ring used for belt and trims: unit radius lying in the XZ plane.
const ringGeometry = trackGeometry(new THREE.TorusGeometry(1, 0.1, 10, 36))
ringGeometry.rotateX(Math.PI / 2)

/** Pelvis/hips + abdomen, oriented along hips-midpoint → spine. First child group of the figure. */
const lowerTorsoGroup = new THREE.Group()
const hipsMesh = createMesh(hipsGeometry, pantsMat)
const abdomenMesh = createMesh(abdomenGeometry, topMat)
const beltMesh = createMesh(ringGeometry, trimMat)
lowerTorsoGroup.add(hipsMesh, abdomenMesh, beltMesh)

/** Rib cage / chest / shoulders, oriented along spine → neck. */
const upperTorsoGroup = new THREE.Group()
const chestMesh = createMesh(chestGeometry, topMat)
const collarMesh = createMesh(ringGeometry, trimMat)
upperTorsoGroup.add(chestMesh, collarMesh)

figureGroup.add(lowerTorsoGroup, upperTorsoGroup)

// Neck & head (head modelled around its own center; +Z = face direction).
const neckMesh = createMesh(
  limbLathe([
    [0.052, -0.05],
    [0.047, 0.35],
    [0.045, 1],
  ]),
  skinMat,
)
const headGroup = new THREE.Group()
const unitSphere = sphere(1, 28, 20)
const headMesh = createMesh(unitSphere, skinMat)
headMesh.scale.set(0.086, 0.11, 0.1)
headMesh.position.set(0, 0.008, 0.004)
const hairCap = createMesh(
  trackGeometry(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56)),
  hairMat,
)
hairCap.scale.set(0.091, 0.114, 0.105)
hairCap.position.set(0, 0.014, -0.006)
hairCap.rotation.x = -0.3
const hairBun = createMesh(unitSphere, hairMat)
hairBun.scale.set(0.045, 0.042, 0.04)
hairBun.position.set(0, 0.05, -0.1)
const noseMesh = createMesh(unitSphere, skinMat)
noseMesh.scale.set(0.014, 0.022, 0.018)
noseMesh.position.set(0, -0.008, 0.1)
const eyeLeft = createMesh(unitSphere, eyeMat)
eyeLeft.scale.setScalar(0.0115)
eyeLeft.position.set(0.031, 0.02, 0.089)
const eyeRight = createMesh(unitSphere, eyeMat)
eyeRight.scale.setScalar(0.0115)
eyeRight.position.set(-0.031, 0.02, 0.089)
const earLeft = createMesh(unitSphere, skinMat)
earLeft.scale.set(0.012, 0.026, 0.018)
earLeft.position.set(0.083, 0.004, -0.004)
const earRight = createMesh(unitSphere, skinMat)
earRight.scale.set(0.012, 0.026, 0.018)
earRight.position.set(-0.083, 0.004, -0.004)
headGroup.add(headMesh, hairCap, hairBun, noseMesh, eyeLeft, eyeRight, earLeft, earRight)
figureGroup.add(neckMesh, headGroup)

// Tapered limb profiles: [radius (m), t along the bone].
const thighGeometry = limbLathe([
  [0.074, 0],
  [0.078, 0.1],
  [0.075, 0.28],
  [0.066, 0.52],
  [0.056, 0.78],
  [0.05, 0.93],
  [0.048, 1],
])
const shinGeometry = limbLathe([
  [0.047, 0],
  [0.05, 0.1],
  [0.054, 0.26],
  [0.048, 0.48],
  [0.038, 0.72],
  [0.032, 0.9],
  [0.031, 1],
])
const upperArmGeometry = limbLathe([
  [0.046, 0],
  [0.045, 0.18],
  [0.043, 0.42],
  [0.038, 0.78],
  [0.034, 1],
])
const forearmGeometry = limbLathe([
  [0.034, 0],
  [0.036, 0.16],
  [0.033, 0.45],
  [0.026, 0.86],
  [0.024, 1],
])
const hipJointGeometry = sphere(0.074)
const kneeGeometry = sphere(0.048)
const shoulderGeometry = sphere(0.05)
const elbowGeometry = sphere(0.034)

interface ArmParts {
  shoulder: THREE.Mesh
  upperArm: THREE.Mesh
  elbow: THREE.Mesh
  forearm: THREE.Mesh
  cuff: THREE.Mesh
  hand: THREE.Mesh
}

interface LegParts {
  hip: THREE.Mesh
  thigh: THREE.Mesh
  knee: THREE.Mesh
  shin: THREE.Mesh
}

function createArm(): ArmParts {
  const hand = createMesh(unitSphere, skinMat)
  const arm: ArmParts = {
    shoulder: createMesh(shoulderGeometry, sleeveMat),
    upperArm: createMesh(upperArmGeometry, sleeveMat),
    elbow: createMesh(elbowGeometry, sleeveMat),
    forearm: createMesh(forearmGeometry, sleeveMat),
    cuff: createMesh(ringGeometry, trimMat),
    hand,
  }
  arm.cuff.scale.set(0.027, 0.11, 0.027)
  figureGroup.add(arm.shoulder, arm.upperArm, arm.elbow, arm.forearm, arm.cuff, arm.hand)
  return arm
}

function createLeg(): LegParts {
  const leg: LegParts = {
    hip: createMesh(hipJointGeometry, pantsMat),
    thigh: createMesh(thighGeometry, pantsMat),
    knee: createMesh(kneeGeometry, pantsMat),
    shin: createMesh(shinGeometry, pantsMat),
  }
  figureGroup.add(leg.hip, leg.thigh, leg.knee, leg.shin)
  return leg
}

const leftArm = createArm()
const rightArm = createArm()
const leftLeg = createLeg()
const rightLeg = createLeg()

// --- Figure skates (local frame: origin = ankle joint, +Y = up, +Z = toe direction) ---

/** Distance from the ankle joint down to the lowest point of the blade in the skate model. */
const BLADE_DROP = 0.15
/** Rocker radius of the blade bottom (exaggerated slightly so the curve reads on screen). */
const ROCKER_RADIUS = 1.1
const ROCKER_LOW_Z = 0.035

/** Rocker bottom height relative to the ankle at forward offset `z`. */
function rockerY(z: number): number {
  const dz = z - ROCKER_LOW_Z
  return -BLADE_DROP + (dz * dz) / (2 * ROCKER_RADIUS)
}

/**
 * Extrudes a side-profile shape drawn in (forward, up) coordinates sideways and
 * returns geometry centered on X with the profile's forward axis mapped to +Z.
 */
function extrudeSideProfile(shape: THREE.Shape, width: number, bevel: number): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
  geometry.translate(0, 0, -width / 2)
  geometry.rotateY(-Math.PI / 2)
  return trackGeometry(geometry)
}

function createBootGeometry(): THREE.ExtrudeGeometry {
  // Foot part of the boot (sole, heel, toe box, instep); the ankle shaft is a
  // separate shin-aligned mesh so the boot flexes with the ankle.
  const shape = new THREE.Shape()
  shape.moveTo(-0.06, -0.076)
  shape.lineTo(0.16, -0.076)
  shape.quadraticCurveTo(0.196, -0.076, 0.196, -0.052)
  shape.quadraticCurveTo(0.194, -0.03, 0.158, -0.024)
  shape.quadraticCurveTo(0.1, -0.016, 0.06, 0.004)
  shape.quadraticCurveTo(0.03, 0.022, -0.02, 0.03)
  shape.quadraticCurveTo(-0.062, 0.03, -0.072, 0.0)
  shape.quadraticCurveTo(-0.082, -0.04, -0.076, -0.06)
  shape.quadraticCurveTo(-0.072, -0.076, -0.06, -0.076)

  const geometry = extrudeSideProfile(shape, 0.064, 0.013)
  // Narrow the toe box and the ankle shaft so the boot reads as a foot from above.
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i)
    let factor = 1
    if (z > 0.07) {
      const k = Math.min(1, (z - 0.07) / 0.14)
      factor *= 1 - 0.32 * k * k
    }
    position.setX(i, position.getX(i) * factor)
  }
  position.needsUpdate = true
  return geometry
}

function createHolderGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.07, -0.086)
  shape.lineTo(0.185, -0.086)
  shape.lineTo(0.17, -0.124)
  shape.lineTo(-0.064, -0.124)
  shape.lineTo(-0.07, -0.086)
  const hole = new THREE.Path()
  hole.moveTo(-0.03, -0.096)
  hole.lineTo(0.08, -0.096)
  hole.quadraticCurveTo(0.06, -0.114, 0.025, -0.114)
  hole.lineTo(-0.015, -0.114)
  hole.quadraticCurveTo(-0.03, -0.112, -0.03, -0.096)
  shape.holes.push(hole)
  return extrudeSideProfile(shape, 0.016, 0.003)
}

function createBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.078, -0.118)
  shape.lineTo(-0.083, -0.13)
  shape.quadraticCurveTo(-0.082, rockerY(-0.07), -0.07, rockerY(-0.07))
  // Rockered running edge (heel → front of the blade).
  for (let i = 1; i <= 12; i++) {
    const z = -0.07 + (i / 12) * 0.245
    shape.lineTo(z, rockerY(z))
  }
  shape.quadraticCurveTo(0.2, -0.141, 0.207, -0.129)
  // Toe pick teeth up the front of the blade.
  shape.lineTo(0.216, -0.125)
  shape.lineTo(0.21, -0.119)
  shape.lineTo(0.219, -0.114)
  shape.lineTo(0.212, -0.108)
  shape.lineTo(0.22, -0.102)
  shape.quadraticCurveTo(0.212, -0.094, 0.196, -0.098)
  shape.lineTo(0.17, -0.118)
  shape.lineTo(-0.078, -0.118)
  return extrudeSideProfile(shape, 0.0055, 0)
}

const bootGeometry = createBootGeometry()
/** Ankle shaft of the boot, normalized cross-section, absolute height (m) along the shin. */
const bootShaftGeometry = lathe([
  [0, -0.075],
  [0.7, -0.072],
  [0.94, -0.045],
  [1, 0.0],
  [0.98, 0.07],
  [0.95, 0.122],
  [0.6, 0.126],
  [0, 0.127],
])
const holderGeometry = createHolderGeometry()
const bladeGeometry = createBladeGeometry()

interface SkateParts {
  group: THREE.Group
  shaft: THREE.Group
  shadow: THREE.Mesh
  shadowMaterial: THREE.MeshBasicMaterial
}

const unitShadowGeometry = trackGeometry(new THREE.PlaneGeometry(1, 1))
unitShadowGeometry.rotateX(-Math.PI / 2)

function createSkate(bootMaterial: THREE.Material): SkateParts {
  const skateGroup = new THREE.Group()
  const boot = createMesh(bootGeometry, bootMaterial)
  const holder = createMesh(holderGeometry, holderMat)
  const blade = createMesh(bladeGeometry, bladeMat)
  skateGroup.add(boot, holder, blade)

  const shaft = new THREE.Group()
  const shaftMesh = createMesh(bootShaftGeometry, bootMaterial)
  shaftMesh.scale.set(0.05, 1, 0.06)
  shaftMesh.position.set(0, 0, -0.008)
  const rim = createMesh(ringGeometry, bootRimMat)
  rim.scale.set(0.047, 0.09, 0.056)
  rim.position.set(0, 0.122, -0.008)
  shaft.add(shaftMesh, rim)

  const shadowMaterial = createShadowMaterial()
  const shadow = createMesh(unitShadowGeometry, shadowMaterial)
  shadow.renderOrder = 1
  figureGroup.add(skateGroup, shaft, shadow)
  return { group: skateGroup, shaft, shadow, shadowMaterial }
}

const leftSkate = createSkate(leftBootMat)
const rightSkate = createSkate(rightBootMat)

// Soft body shadow under the skater (shrinks and fades as the skater leaves the ice).
const bodyShadowMaterial = createShadowMaterial()
const bodyShadow = createMesh(unitShadowGeometry, bodyShadowMaterial)
bodyShadow.renderOrder = 1
figureGroup.add(bodyShadow)

// --- Per-clip skate calibration (pitch between ankle→toe and the sole, ankle height) ---

interface FootCalibration {
  /** Angle (rad) by which the ankle→toe direction dips below the sole line. */
  pitch: number
  /** Height of the ankle joint above the blade's running edge. */
  ankleHeight: number
}

const leftFootCalibration: FootCalibration = { pitch: 0.6, ankleHeight: BLADE_DROP }
const rightFootCalibration: FootCalibration = { pitch: 0.6, ankleHeight: BLADE_DROP }
let calibratedClip: MocapClip | null = null

/**
 * Estimates how the clip's ankle and toe markers relate to a flat skate by
 * averaging the frames where the foot is closest to the ice. Runs once per clip.
 */
function calibrateFoot(clip: MocapClip, ankleName: JointName, toeName: JointName, target: FootCalibration): void {
  let minY = Number.POSITIVE_INFINITY
  for (const frame of clip.frames) {
    minY = Math.min(minY, frame.joints[ankleName].y, frame.joints[toeName].y)
  }
  let pitchSum = 0
  let heightSum = 0
  let count = 0
  for (const frame of clip.frames) {
    const ankle = frame.joints[ankleName]
    const toe = frame.joints[toeName]
    if (Math.min(ankle.y, toe.y) > minY + 0.03) continue
    const length = Math.hypot(toe.x - ankle.x, toe.y - ankle.y, toe.z - ankle.z)
    if (length < 1e-3) continue
    pitchSum += Math.asin(THREE.MathUtils.clamp((ankle.y - toe.y) / length, -1, 1))
    heightSum += ankle.y - Math.min(0, minY)
    count++
  }
  if (count === 0) {
    target.pitch = 0.6
    target.ankleHeight = BLADE_DROP
    return
  }
  target.pitch = THREE.MathUtils.clamp(pitchSum / count, 0.15, 0.95)
  target.ankleHeight = THREE.MathUtils.clamp(heightSum / count, 0.11, 0.19)
}

// --- Reusable scratch math objects (zero allocations inside watchEffect) ---
const jointMatrix = new THREE.Matrix4()
const basisMatrix = new THREE.Matrix4()
const UP_AXIS = new THREE.Vector3(0, 1, 0)
const X_AXIS = new THREE.Vector3(1, 0, 0)
const FALLBACK_FWD = new THREE.Vector3(0, 0, 1)

const pPelvis = new THREE.Vector3()
const pSpine = new THREE.Vector3()
const pNeck = new THREE.Vector3()
const pHead = new THREE.Vector3()
const pLShoulder = new THREE.Vector3()
const pLElbow = new THREE.Vector3()
const pLWrist = new THREE.Vector3()
const pRShoulder = new THREE.Vector3()
const pRElbow = new THREE.Vector3()
const pRWrist = new THREE.Vector3()
const pLHip = new THREE.Vector3()
const pLKnee = new THREE.Vector3()
const pLAnkle = new THREE.Vector3()
const pLToe = new THREE.Vector3()
const pRHip = new THREE.Vector3()
const pRKnee = new THREE.Vector3()
const pRAnkle = new THREE.Vector3()
const pRToe = new THREE.Vector3()
const pHipsMid = new THREE.Vector3()

const limbDir = new THREE.Vector3()
const segUp = new THREE.Vector3()
const segFwd = new THREE.Vector3()
const segLeft = new THREE.Vector3()
const leftHint = new THREE.Vector3()
const chestFwd = new THREE.Vector3()
const chestLeft = new THREE.Vector3()
const skateFwd = new THREE.Vector3()
const skateShinUp = new THREE.Vector3()
const skateRight = new THREE.Vector3()
const skateUp = new THREE.Vector3()
const soleFwd = new THREE.Vector3()
const soleUp = new THREE.Vector3()

let originX = 0
let originZ = 0

function setJoint(target: THREE.Vector3, joint: JointCoordinate): void {
  target.set(joint.x - originX, joint.y, joint.z - originZ)
}

/**
 * Writes an orthonormal basis (x = skater's left, y = `up`, z = forward) into
 * `segLeft`/`segUp`/`segFwd` and `basisMatrix`. `up` must be normalized.
 */
function buildBasis(up: THREE.Vector3, left: THREE.Vector3, fallbackForward: THREE.Vector3): void {
  segUp.copy(up)
  segFwd.crossVectors(left, segUp)
  if (segFwd.lengthSq() < 1e-6) {
    segFwd.copy(fallbackForward).addScaledVector(segUp, -fallbackForward.dot(segUp))
    if (segFwd.lengthSq() < 1e-6) segFwd.crossVectors(X_AXIS, segUp)
  }
  segFwd.normalize()
  segLeft.crossVectors(segUp, segFwd).normalize()
  basisMatrix.makeBasis(segLeft, segUp, segFwd)
}

/** Places a unit-length (+Y) segment mesh between `a` and `b`, stretching only its length. */
function alignSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  limbDir.subVectors(b, a)
  const len = limbDir.length()
  mesh.position.copy(a)
  if (len < 1e-4) {
    mesh.quaternion.identity()
    mesh.scale.set(1, 1e-3, 1)
    return
  }
  limbDir.divideScalar(len)
  mesh.quaternion.setFromUnitVectors(UP_AXIS, limbDir)
  mesh.scale.set(1, len, 1)
}

function poseArm(arm: ArmParts, shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3): void {
  arm.shoulder.position.copy(shoulder)
  alignSegment(arm.upperArm, shoulder, elbow)
  arm.elbow.position.copy(elbow)
  alignSegment(arm.forearm, elbow, wrist)

  limbDir.subVectors(wrist, elbow)
  if (limbDir.lengthSq() < 1e-8) limbDir.copy(UP_AXIS).negate()
  limbDir.normalize()
  arm.cuff.position.copy(wrist).addScaledVector(limbDir, -0.022)
  arm.cuff.quaternion.setFromUnitVectors(UP_AXIS, limbDir)

  // Mitt: flattened ellipsoid continuing the forearm, palm facing the body.
  buildBasis(limbDir, chestLeft, chestFwd)
  arm.hand.quaternion.setFromRotationMatrix(basisMatrix)
  arm.hand.position.copy(wrist).addScaledVector(limbDir, 0.042)
  arm.hand.scale.set(0.022, 0.052, 0.034)
}

function poseLeg(leg: LegParts, hip: THREE.Vector3, knee: THREE.Vector3, ankle: THREE.Vector3): void {
  leg.hip.position.copy(hip)
  alignSegment(leg.thigh, hip, knee)
  leg.knee.position.copy(knee)
  alignSegment(leg.shin, knee, ankle)
}

/**
 * Orients a skate from the ankle→toe direction (corrected by the calibrated
 * sole pitch) and the shin, keeps the blade above the ice and updates its soft
 * contact shadow. Returns the blade's lowest height above the ice.
 */
function poseSkate(
  skate: SkateParts,
  ankle: THREE.Vector3,
  toe: THREE.Vector3,
  knee: THREE.Vector3,
  fallbackForward: THREE.Vector3,
  calibration: FootCalibration,
): number {
  skateFwd.subVectors(toe, ankle)
  if (skateFwd.lengthSq() < 1e-6) skateFwd.copy(fallbackForward)
  skateFwd.normalize()

  skateShinUp.subVectors(knee, ankle)
  if (skateShinUp.lengthSq() < 1e-6) skateShinUp.copy(UP_AXIS)
  else skateShinUp.normalize()

  skateRight.crossVectors(skateShinUp, skateFwd)
  if (skateRight.lengthSq() < 1e-4) skateRight.crossVectors(UP_AXIS, skateFwd)
  if (skateRight.lengthSq() < 1e-6) skateRight.copy(X_AXIS)
  else skateRight.normalize()

  skateUp.crossVectors(skateFwd, skateRight).normalize()

  // Rotate the (downward-dipping) ankle→toe line up to the sole line.
  const cosPitch = Math.cos(calibration.pitch)
  const sinPitch = Math.sin(calibration.pitch)
  soleFwd.copy(skateFwd).multiplyScalar(cosPitch).addScaledVector(skateUp, sinPitch)
  soleUp.copy(skateUp).multiplyScalar(cosPitch).addScaledVector(skateFwd, -sinPitch)

  basisMatrix.makeBasis(skateRight, soleUp, soleFwd)
  const group = skate.group
  group.quaternion.setFromRotationMatrix(basisMatrix)
  group.position.copy(ankle).addScaledVector(soleUp, BLADE_DROP - calibration.ankleHeight)

  // Lowest of heel, middle and front of the running edge; never sink into the ice.
  const heelY = group.position.y + soleUp.y * rockerY(-0.07) + soleFwd.y * -0.07
  const midY = group.position.y + soleUp.y * rockerY(ROCKER_LOW_Z) + soleFwd.y * ROCKER_LOW_Z
  const frontY = group.position.y + soleUp.y * rockerY(0.175) + soleFwd.y * 0.175
  const lowest = Math.min(heelY, midY, frontY)
  if (lowest < 0) group.position.y -= lowest
  const bladeHeight = Math.max(0, lowest)

  // Ankle shaft follows the shin, pivoting at the (possibly lifted) ankle.
  buildBasis(skateShinUp, skateRight, soleFwd)
  skate.shaft.quaternion.setFromRotationMatrix(basisMatrix)
  skate.shaft.position.copy(group.position)

  // Elongated soft shadow under the blade.
  const horizontal = Math.hypot(soleFwd.x, soleFwd.z)
  const fade = THREE.MathUtils.clamp(1 - bladeHeight / 0.45, 0, 1)
  skate.shadow.position.set(
    group.position.x + soleFwd.x * 0.06,
    0.006,
    group.position.z + soleFwd.z * 0.06,
  )
  skate.shadow.rotation.set(0, horizontal > 1e-4 ? Math.atan2(soleFwd.x, soleFwd.z) : 0, 0)
  const spread = 1 + bladeHeight * 0.8
  skate.shadow.scale.set(0.13 * spread, 1, (0.14 + 0.24 * Math.max(horizontal, 0.3)) * spread)
  skate.shadowMaterial.opacity = 0.62 * fade * fade
  skate.shadow.visible = fade > 0.01
  return bladeHeight
}

watchEffect(() => {
  figureGroup.visible = props.viewMode === 'figure'
  skeletonGroup.visible = props.viewMode === 'skeleton'

  const clip = props.clip
  if (clip.frames.length === 0) return

  const requiredVertexCount = clip.bones.length * 2
  if (bonePositionAttribute.count !== requiredVertexCount) {
    bonePositionAttribute = createBonePositionAttribute(clip.bones.length)
    boneGeometry.setAttribute('position', bonePositionAttribute)
  }

  const frame = interpolateFrame(clip.frames, props.currentFrame)
  const joints = frame.joints
  originX = props.followSkater ? joints.pelvis.x : 0
  originZ = props.followSkater ? joints.pelvis.z : 0

  // Update wireframe skeleton buffers
  let jointIndex = 0
  for (const jointName of ALL_JOINT_NAMES) {
    const joint = joints[jointName]
    jointMatrix.makeTranslation(joint.x - originX, joint.y, joint.z - originZ)
    jointMesh.setMatrixAt(jointIndex++, jointMatrix)
  }
  jointMesh.instanceMatrix.needsUpdate = true

  const positions = bonePositionAttribute.array as Float32Array
  let boneIndex = 0
  for (const [parent, child] of clip.bones) {
    const a = joints[parent]
    const b = joints[child]
    const base = boneIndex * 6
    positions[base] = a.x - originX
    positions[base + 1] = a.y
    positions[base + 2] = a.z - originZ
    positions[base + 3] = b.x - originX
    positions[base + 4] = b.y
    positions[base + 5] = b.z - originZ
    boneIndex++
  }
  bonePositionAttribute.needsUpdate = true
  boneGeometry.computeBoundingSphere()

  if (!figureGroup.visible) return

  if (calibratedClip !== clip) {
    calibrateFoot(clip, 'left_ankle', 'left_toe', leftFootCalibration)
    calibrateFoot(clip, 'right_ankle', 'right_toe', rightFootCalibration)
    calibratedClip = clip
  }

  setJoint(pPelvis, joints.pelvis)
  setJoint(pSpine, joints.spine)
  setJoint(pNeck, joints.neck)
  setJoint(pHead, joints.head)
  setJoint(pLShoulder, joints.left_shoulder)
  setJoint(pLElbow, joints.left_elbow)
  setJoint(pLWrist, joints.left_wrist)
  setJoint(pRShoulder, joints.right_shoulder)
  setJoint(pRElbow, joints.right_elbow)
  setJoint(pRWrist, joints.right_wrist)
  setJoint(pLHip, joints.left_hip)
  setJoint(pLKnee, joints.left_knee)
  setJoint(pLAnkle, joints.left_ankle)
  setJoint(pLToe, joints.left_toe)
  setJoint(pRHip, joints.right_hip)
  setJoint(pRKnee, joints.right_knee)
  setJoint(pRAnkle, joints.right_ankle)
  setJoint(pRToe, joints.right_toe)
  pHipsMid.addVectors(pLHip, pRHip).multiplyScalar(0.5)

  // Upper torso (spine → neck), oriented by the shoulder line.
  limbDir.subVectors(pNeck, pSpine)
  const chestLen = Math.max(limbDir.length(), 0.12)
  if (limbDir.lengthSq() < 1e-8) limbDir.copy(UP_AXIS)
  limbDir.normalize()
  leftHint.subVectors(pLShoulder, pRShoulder)
  const shoulderSpan = leftHint.length()
  buildBasis(limbDir, leftHint, FALLBACK_FWD)
  chestFwd.copy(segFwd)
  chestLeft.copy(segLeft)
  upperTorsoGroup.position.copy(pSpine)
  upperTorsoGroup.quaternion.setFromRotationMatrix(basisMatrix)
  const chestHalfWidth = THREE.MathUtils.clamp(shoulderSpan * 0.45, 0.125, 0.175)
  const chestHalfDepth = THREE.MathUtils.clamp(chestHalfWidth * 0.72, 0.085, 0.112)
  chestMesh.scale.set(chestHalfWidth, chestLen, chestHalfDepth)
  collarMesh.position.set(0, chestLen * 1.02, 0.004)
  collarMesh.scale.set(0.05, 0.12, 0.048)

  // Lower torso (hips midpoint → spine), oriented by the hip line.
  limbDir.subVectors(pSpine, pHipsMid)
  const abdomenLen = Math.max(limbDir.length(), 0.12)
  if (limbDir.lengthSq() < 1e-8) limbDir.copy(UP_AXIS)
  limbDir.normalize()
  leftHint.subVectors(pLHip, pRHip)
  const hipSpan = leftHint.length()
  buildBasis(limbDir, leftHint, chestFwd)
  lowerTorsoGroup.position.copy(pHipsMid)
  lowerTorsoGroup.quaternion.setFromRotationMatrix(basisMatrix)
  const hipHalfWidth = THREE.MathUtils.clamp(hipSpan * 0.5 + 0.05, 0.13, 0.17)
  const hipHalfDepth = THREE.MathUtils.clamp(hipHalfWidth * 0.64, 0.09, 0.112)
  hipsMesh.scale.set(hipHalfWidth, abdomenLen, hipHalfDepth)
  const waistHalfWidth = Math.min(hipHalfWidth, chestHalfWidth)
  abdomenMesh.scale.set(waistHalfWidth, abdomenLen, (hipHalfDepth + chestHalfDepth) * 0.5)
  beltMesh.position.set(0, abdomenLen * 0.45, 0)
  beltMesh.scale.set(hipHalfWidth * 0.84, 0.1, hipHalfDepth * 0.86)

  // Neck & head (face follows the chest direction).
  const neckLen = pNeck.distanceTo(pHead)
  alignSegment(neckMesh, pNeck, pHead)
  neckMesh.scale.y = Math.max(neckLen, 0.04)
  // alignSegment leaves the normalized neck direction in limbDir.
  if (neckLen <= 1e-4) limbDir.copy(UP_AXIS)
  buildBasis(limbDir, chestLeft, chestFwd)
  headGroup.position.copy(pNeck).addScaledVector(limbDir, Math.max(neckLen - 0.02, 0.1))
  headGroup.quaternion.setFromRotationMatrix(basisMatrix)

  // Limbs
  poseArm(leftArm, pLShoulder, pLElbow, pLWrist)
  poseArm(rightArm, pRShoulder, pRElbow, pRWrist)
  poseLeg(leftLeg, pLHip, pLKnee, pLAnkle)
  poseLeg(rightLeg, pRHip, pRKnee, pRAnkle)

  // Skates + contact shadows
  const leftHeight = poseSkate(leftSkate, pLAnkle, pLToe, pLKnee, chestFwd, leftFootCalibration)
  const rightHeight = poseSkate(rightSkate, pRAnkle, pRToe, pRKnee, chestFwd, rightFootCalibration)

  // Soft body shadow centered between pelvis and feet.
  const airborne = Math.min(leftHeight, rightHeight)
  const lift = THREE.MathUtils.clamp(airborne / 0.9, 0, 1)
  const bodyScale = 0.95 * (1 - 0.4 * lift)
  bodyShadow.position.set(
    pPelvis.x * 0.5 + (pLAnkle.x + pRAnkle.x) * 0.25,
    0.005,
    pPelvis.z * 0.5 + (pLAnkle.z + pRAnkle.z) * 0.25,
  )
  bodyShadow.scale.set(bodyScale, 1, bodyScale)
  bodyShadowMaterial.opacity = 0.5 * (1 - 0.65 * lift)
})

onUnmounted(() => {
  jointMesh.dispose()
  for (const geometry of geometries) {
    geometry.dispose()
  }
  for (const material of materials) {
    material.dispose()
  }
  for (const texture of textures) {
    texture.dispose()
  }
  group.clear()
})
</script>

<template>
  <primitive :object="group" />
</template>
