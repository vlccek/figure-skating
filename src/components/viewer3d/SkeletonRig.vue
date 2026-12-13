<script setup lang="ts">
import { onUnmounted, watchEffect } from 'vue'
import * as THREE from 'three'

import type { MocapClip } from '@/types'

import { ALL_JOINT_NAMES, interpolateFrame } from '@/utils/mocapParser'

/**
 * Renders one animated skater for the current motion frame in two toggleable
 * display modes:
 * - `'figure'`: stylized articulated 3D skater mannequin with jersey, tights,
 *   helmet/visor orientation cue, left/right color-coded boots & steel blades,
 *   and a height-reactive ice shadow.
 * - `'skeleton'`: classic wireframe skeleton (18 instanced joints + bone lines).
 *
 * When `followSkater` is `true`, the rig is recentered on the skater's pelvis
 * `(x, z)` so the moving ice rink glides beneath while `OrbitControls` stays locked
 * on the skater. All geometries and materials are pre-allocated once for GC-free playback.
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

function trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
  geometries.push(geometry)
  return geometry
}

function trackMaterial<T extends THREE.Material>(material: T): T {
  materials.push(material)
  return material
}

function createMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): THREE.Mesh {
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
const jacketMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 }))
const trimMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }))
const sleeveMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 }))
const tightsMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }))
const skinMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf1c6a8, roughness: 0.6 }))
const hairMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 }))
const leftBootMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }))
const rightBootMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 }))
const holderMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }))
const bladeMat = trackMaterial(
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 }),
)
const shadowMat = trackMaterial(
  new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  }),
)

// Torso & pelvis
const torsoGroup = new THREE.Group()
const chestMesh = createMesh(
  trackGeometry(new THREE.CylinderGeometry(0.145, 0.105, 1, 14)),
  jacketMat,
)
const chestStripeMesh = createMesh(
  trackGeometry(new THREE.BoxGeometry(0.17, 0.24, 0.03)),
  trimMat,
)
chestStripeMesh.position.set(0, 0.06, 0.085)
const collarMesh = createMesh(
  trackGeometry(new THREE.CylinderGeometry(0.068, 0.085, 0.06, 12)),
  trimMat,
)
torsoGroup.add(chestMesh, chestStripeMesh, collarMesh)

const pelvisMesh = createMesh(
  trackGeometry(new THREE.SphereGeometry(0.115, 14, 12)),
  tightsMat,
)
figureGroup.add(torsoGroup, pelvisMesh)

// Neck & head with directional visor/hair cue
const neckMesh = createMesh(
  trackGeometry(new THREE.CylinderGeometry(0.038, 0.044, 1, 10)),
  skinMat,
)
const headGroup = new THREE.Group()
const headSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.095, 16, 14)), skinMat)
const hairCap = createMesh(
  trackGeometry(new THREE.SphereGeometry(0.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
  hairMat,
)
hairCap.rotation.x = -0.35
const visorBar = createMesh(trackGeometry(new THREE.BoxGeometry(0.11, 0.026, 0.04)), hairMat)
visorBar.position.set(0, 0.02, 0.084)
headGroup.add(headSphere, hairCap, visorBar)
figureGroup.add(neckMesh, headGroup)

// Limb segment cylinders (unit height along local Y: radiusBottom at pA, radiusTop at pB)
const upperArmLeft = createMesh(trackGeometry(new THREE.CylinderGeometry(0.036, 0.044, 1, 12)), jacketMat)
const upperArmRight = createMesh(trackGeometry(new THREE.CylinderGeometry(0.036, 0.044, 1, 12)), jacketMat)
const forearmLeft = createMesh(trackGeometry(new THREE.CylinderGeometry(0.026, 0.034, 1, 12)), sleeveMat)
const forearmRight = createMesh(trackGeometry(new THREE.CylinderGeometry(0.026, 0.034, 1, 12)), sleeveMat)
const thighLeft = createMesh(trackGeometry(new THREE.CylinderGeometry(0.05, 0.068, 1, 12)), tightsMat)
const thighRight = createMesh(trackGeometry(new THREE.CylinderGeometry(0.05, 0.068, 1, 12)), tightsMat)
const shinLeft = createMesh(trackGeometry(new THREE.CylinderGeometry(0.035, 0.048, 1, 12)), tightsMat)
const shinRight = createMesh(trackGeometry(new THREE.CylinderGeometry(0.035, 0.048, 1, 12)), tightsMat)

// Articulation joint spheres
const shoulderLeftSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.048, 12, 10)), jacketMat)
const shoulderRightSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.048, 12, 10)), jacketMat)
const elbowLeftSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.036, 10, 10)), sleeveMat)
const elbowRightSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.036, 10, 10)), sleeveMat)
const handLeftSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.035, 10, 10)), skinMat)
const handRightSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.035, 10, 10)), skinMat)
const kneeLeftSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.048, 12, 10)), tightsMat)
const kneeRightSphere = createMesh(trackGeometry(new THREE.SphereGeometry(0.048, 12, 10)), tightsMat)

figureGroup.add(
  upperArmLeft,
  upperArmRight,
  forearmLeft,
  forearmRight,
  thighLeft,
  thighRight,
  shinLeft,
  shinRight,
  shoulderLeftSphere,
  shoulderRightSphere,
  elbowLeftSphere,
  elbowRightSphere,
  handLeftSphere,
  handRightSphere,
  kneeLeftSphere,
  kneeRightSphere,
)

// 3D Ice skates (boot + ankle cuff + blade holder + steel blade)
function createSkateGroup(bootMaterial: THREE.Material): THREE.Group {
  const skateGroup = new THREE.Group()
  const boot = createMesh(trackGeometry(new THREE.BoxGeometry(0.085, 0.065, 0.22)), bootMaterial)
  boot.position.set(0, 0, 0.015)

  const cuff = createMesh(trackGeometry(new THREE.CylinderGeometry(0.042, 0.046, 0.08, 10)), bootMaterial)
  cuff.position.set(0, 0.045, -0.055)

  const holder = createMesh(trackGeometry(new THREE.BoxGeometry(0.036, 0.028, 0.17)), holderMat)
  holder.position.set(0, -0.042, 0.01)

  const blade = createMesh(trackGeometry(new THREE.BoxGeometry(0.008, 0.014, 0.26)), bladeMat)
  blade.position.set(0, -0.056, 0.02)

  skateGroup.add(boot, cuff, holder, blade)
  return skateGroup
}

const leftSkateGroup = createSkateGroup(leftBootMat)
const rightSkateGroup = createSkateGroup(rightBootMat)
figureGroup.add(leftSkateGroup, rightSkateGroup)

// Height-reactive ice shadow directly beneath the pelvis
const shadowMesh = createMesh(trackGeometry(new THREE.CircleGeometry(0.34, 24)), shadowMat)
shadowMesh.rotation.x = -Math.PI / 2
figureGroup.add(shadowMesh)

// Reusable scratch math objects (zero allocations inside watchEffect)
const jointMatrix = new THREE.Matrix4()
const basisMatrix = new THREE.Matrix4()
const UP_AXIS = new THREE.Vector3(0, 1, 0)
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

const limbMid = new THREE.Vector3()
const limbDir = new THREE.Vector3()
const torsoUp = new THREE.Vector3()
const torsoLeft = new THREE.Vector3()
const torsoFwd = new THREE.Vector3()
const torsoLeftOrtho = new THREE.Vector3()
const skateFwd = new THREE.Vector3()
const skateShinUp = new THREE.Vector3()
const skateRight = new THREE.Vector3()
const skateUp = new THREE.Vector3()

function alignLimb(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  limbDir.subVectors(b, a)
  const len = limbDir.length()
  if (len < 1e-4) {
    mesh.position.copy(a)
    mesh.quaternion.identity()
    mesh.scale.set(1, 0.01, 1)
    return
  }
  limbMid.addVectors(a, b).multiplyScalar(0.5)
  limbDir.divideScalar(len)
  mesh.position.copy(limbMid)
  mesh.quaternion.setFromUnitVectors(UP_AXIS, limbDir)
  mesh.scale.set(1, len, 1)
}

function orientSkate(
  skateGroup: THREE.Group,
  ankle: THREE.Vector3,
  toe: THREE.Vector3,
  knee: THREE.Vector3,
  fallbackForward: THREE.Vector3,
): void {
  skateGroup.position.set(
    0.45 * ankle.x + 0.55 * toe.x,
    Math.max(0.062, Math.min(ankle.y, toe.y) + 0.014),
    0.45 * ankle.z + 0.55 * toe.z,
  )

  skateFwd.subVectors(toe, ankle)
  if (skateFwd.lengthSq() < 1e-5) {
    skateFwd.copy(fallbackForward)
  }
  skateFwd.normalize()

  skateShinUp.subVectors(knee, ankle)
  if (skateShinUp.lengthSq() < 1e-5) {
    skateShinUp.copy(UP_AXIS)
  } else {
    skateShinUp.normalize()
  }

  skateRight.crossVectors(skateShinUp, skateFwd)
  if (skateRight.lengthSq() < 1e-5) {
    skateRight.crossVectors(UP_AXIS, skateFwd)
  }
  if (skateRight.lengthSq() < 1e-5) {
    skateRight.set(1, 0, 0)
  } else {
    skateRight.normalize()
  }

  skateUp.crossVectors(skateFwd, skateRight).normalize()
  basisMatrix.makeBasis(skateRight, skateUp, skateFwd)
  skateGroup.quaternion.setFromRotationMatrix(basisMatrix)
}

watchEffect(() => {
  figureGroup.visible = props.viewMode === 'figure'
  skeletonGroup.visible = props.viewMode === 'skeleton'

  if (props.clip.frames.length === 0) return

  const requiredVertexCount = props.clip.bones.length * 2
  if (bonePositionAttribute.count !== requiredVertexCount) {
    bonePositionAttribute = createBonePositionAttribute(props.clip.bones.length)
    boneGeometry.setAttribute('position', bonePositionAttribute)
  }

  const frame = interpolateFrame(props.clip.frames, props.currentFrame)
  const pelvis = frame.joints['pelvis']
  const originX = props.followSkater ? pelvis.x : 0
  const originZ = props.followSkater ? pelvis.z : 0

  // Update wireframe skeleton buffers
  ALL_JOINT_NAMES.forEach((jointName, index) => {
    const joint = frame.joints[jointName]
    jointMatrix.makeTranslation(joint.x - originX, joint.y, joint.z - originZ)
    jointMesh.setMatrixAt(index, jointMatrix)
  })
  jointMesh.instanceMatrix.needsUpdate = true

  const positions = bonePositionAttribute.array as Float32Array
  props.clip.bones.forEach(([parent, child], boneIndex) => {
    const a = frame.joints[parent]
    const b = frame.joints[child]
    const base = boneIndex * 6
    positions[base] = a.x - originX
    positions[base + 1] = a.y
    positions[base + 2] = a.z - originZ
    positions[base + 3] = b.x - originX
    positions[base + 4] = b.y
    positions[base + 5] = b.z - originZ
  })
  bonePositionAttribute.needsUpdate = true
  boneGeometry.computeBoundingSphere()

  if (!figureGroup.visible) return

  // Extract offset joints into reusable scratch vectors
  const setJ = (target: THREE.Vector3, j: { x: number; y: number; z: number }): void => {
    target.set(j.x - originX, j.y, j.z - originZ)
  }

  setJ(pPelvis, frame.joints.pelvis)
  setJ(pSpine, frame.joints.spine)
  setJ(pNeck, frame.joints.neck)
  setJ(pHead, frame.joints.head)
  setJ(pLShoulder, frame.joints.left_shoulder)
  setJ(pLElbow, frame.joints.left_elbow)
  setJ(pLWrist, frame.joints.left_wrist)
  setJ(pRShoulder, frame.joints.right_shoulder)
  setJ(pRElbow, frame.joints.right_elbow)
  setJ(pRWrist, frame.joints.right_wrist)
  setJ(pLHip, frame.joints.left_hip)
  setJ(pLKnee, frame.joints.left_knee)
  setJ(pLAnkle, frame.joints.left_ankle)
  setJ(pLToe, frame.joints.left_toe)
  setJ(pRHip, frame.joints.right_hip)
  setJ(pRKnee, frame.joints.right_knee)
  setJ(pRAnkle, frame.joints.right_ankle)
  setJ(pRToe, frame.joints.right_toe)

  // Compute torso orthonormal basis: x=left, y=up, z=forward
  torsoUp.subVectors(pNeck, pPelvis)
  const torsoLen = Math.max(torsoUp.length(), 0.25)
  torsoUp.normalize()

  torsoLeft.subVectors(pLShoulder, pRShoulder)
  const shoulderSpan = Math.max(torsoLeft.length(), 0.22)
  if (torsoLeft.lengthSq() < 1e-5) {
    torsoLeft.set(1, 0, 0)
  } else {
    torsoLeft.normalize()
  }

  torsoFwd.crossVectors(torsoLeft, torsoUp)
  if (torsoFwd.lengthSq() < 1e-5) {
    torsoFwd.copy(FALLBACK_FWD)
  } else {
    torsoFwd.normalize()
  }
  torsoLeftOrtho.crossVectors(torsoUp, torsoFwd).normalize()
  basisMatrix.makeBasis(torsoLeftOrtho, torsoUp, torsoFwd)

  // Torso placement & proportion scaling
  torsoGroup.position.addVectors(pPelvis, pNeck).multiplyScalar(0.5)
  torsoGroup.quaternion.setFromRotationMatrix(basisMatrix)

  const chestWidthScale = Math.min(Math.max(shoulderSpan / 0.34, 0.72), 1.3)
  chestMesh.scale.set(chestWidthScale, torsoLen * 0.94, 0.76)
  collarMesh.position.set(0, torsoLen * 0.44, 0)
  chestStripeMesh.position.set(0, torsoLen * 0.08, 0.088)
  chestStripeMesh.scale.set(chestWidthScale * 0.9, Math.max(torsoLen * 0.55, 0.6), 1)

  const hipSpan = Math.max(pLHip.distanceTo(pRHip), 0.16)
  pelvisMesh.position.copy(pPelvis)
  pelvisMesh.quaternion.copy(torsoGroup.quaternion)
  pelvisMesh.scale.set(Math.min(Math.max(hipSpan / 0.21, 0.8), 1.3), 0.85, 0.82)

  // Neck & head
  limbDir.subVectors(pHead, pNeck)
  const neckTargetLen = Math.max(limbDir.length() - 0.06, 0.04)
  if (limbDir.lengthSq() > 1e-5) {
    limbDir.normalize()
    limbMid.copy(pNeck).addScaledVector(limbDir, neckTargetLen * 0.5)
    neckMesh.position.copy(limbMid)
    neckMesh.quaternion.setFromUnitVectors(UP_AXIS, limbDir)
    neckMesh.scale.set(1, neckTargetLen, 1)
  }

  headGroup.position.copy(pHead)
  headGroup.quaternion.copy(torsoGroup.quaternion)

  // Articulated arms & legs
  alignLimb(upperArmLeft, pLShoulder, pLElbow)
  alignLimb(upperArmRight, pRShoulder, pRElbow)
  alignLimb(forearmLeft, pLElbow, pLWrist)
  alignLimb(forearmRight, pRElbow, pRWrist)
  alignLimb(thighLeft, pLHip, pLKnee)
  alignLimb(thighRight, pRHip, pRKnee)
  alignLimb(shinLeft, pLKnee, pLAnkle)
  alignLimb(shinRight, pRKnee, pRAnkle)

  shoulderLeftSphere.position.copy(pLShoulder)
  shoulderRightSphere.position.copy(pRShoulder)
  elbowLeftSphere.position.copy(pLElbow)
  elbowRightSphere.position.copy(pRElbow)
  handLeftSphere.position.copy(pLWrist)
  handRightSphere.position.copy(pRWrist)
  kneeLeftSphere.position.copy(pLKnee)
  kneeRightSphere.position.copy(pRKnee)

  // Skates
  orientSkate(leftSkateGroup, pLAnkle, pLToe, pLKnee, torsoFwd)
  orientSkate(rightSkateGroup, pRAnkle, pRToe, pRKnee, torsoFwd)

  // Dynamic ground contact shadow
  const heightAboveIce = Math.max(
    0,
    Math.min(pLToe.y, pRToe.y, pLAnkle.y, pRAnkle.y),
  )
  const shadowScale = Math.max(0.45, 1 - heightAboveIce * 0.45)
  shadowMesh.position.set(pPelvis.x, 0.004, pPelvis.z)
  shadowMesh.scale.set(shadowScale, shadowScale, 1)
  shadowMat.opacity = Math.max(0.08, 0.3 - heightAboveIce * 0.22)
})

onUnmounted(() => {
  jointMesh.dispose()
  for (const geometry of geometries) {
    geometry.dispose()
  }
  for (const material of materials) {
    material.dispose()
  }
  group.clear()
})
</script>

<template>
  <primitive :object="group" />
</template>
