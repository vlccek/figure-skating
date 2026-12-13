<script setup lang="ts">
import { onUnmounted, watch, watchEffect } from 'vue'
import * as THREE from 'three'

import type { MocapClip, MotionFrame } from '@/types'

import { interpolateFrame } from '@/utils/mocapParser'

/**
 * Stylized indoor ice rink surroundings with ice markings, dasher boards,
 * plexiglass, overhead arena lights, and progressive 3D blade trails.
 * When `followSkater` is enabled, the entire rink translates by
 * `(-pelvis.x, 0, -pelvis.z)` so the rink glides smoothly under the skater.
 */
const props = withDefaults(
  defineProps<{
    clip: MocapClip
    currentFrame: number
    followSkater?: boolean
    showTrails?: boolean
  }>(),
  {
    followSkater: true,
    showTrails: true,
  },
)

const RINK_LENGTH = 28
const RINK_WIDTH = 18
const HALF_LENGTH = RINK_LENGTH / 2
const HALF_WIDTH = RINK_WIDTH / 2
const TRAIL_Y = 0.006
const MAX_BLADE_STEP_METERS = 0.5
const ON_ICE_TOLERANCE_METERS = 0.09

const rinkGroup = new THREE.Group()

const geometries: THREE.BufferGeometry[] = []
const materials: THREE.Material[] = []
const instancedMeshes: THREE.InstancedMesh[] = []

function trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
  geometries.push(geometry)
  return geometry
}

function trackMaterial<T extends THREE.Material>(material: T): T {
  materials.push(material)
  return material
}

// 1. Reflective ice surface + subtle reference grid
const iceGeometry = trackGeometry(new THREE.PlaneGeometry(RINK_LENGTH, RINK_WIDTH))
const iceMaterial = trackMaterial(
  new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.2,
    metalness: 0.06,
  }),
)
const iceSheet = new THREE.Mesh(iceGeometry, iceMaterial)
iceSheet.rotation.x = -Math.PI / 2
iceSheet.position.y = -0.004
rinkGroup.add(iceSheet)

const gridHelper = new THREE.GridHelper(RINK_LENGTH, 28, 0x93c5fd, 0xbfdbfe)
gridHelper.position.y = 0.001
const gridMaterials = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material]
for (const mat of gridMaterials) {
  mat.transparent = true
  mat.opacity = 0.32
}
rinkGroup.add(gridHelper)

// 2. Crisp vector ice markings on y = 0.002
function addIceMarking(
  geometry: THREE.BufferGeometry,
  color: number,
  opacity: number,
  x: number,
  z: number,
): void {
  const mat = trackMaterial(
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  const mesh = new THREE.Mesh(trackGeometry(geometry), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, 0.002, z)
  rinkGroup.add(mesh)
}

// Red center line & blue center circle/dot
addIceMarking(new THREE.PlaneGeometry(0.18, RINK_WIDTH), 0xdc2626, 0.72, 0, 0)
addIceMarking(new THREE.RingGeometry(2.08, 2.22, 48), 0x2563eb, 0.72, 0, 0)
addIceMarking(new THREE.CircleGeometry(0.18, 24), 0x2563eb, 0.85, 0, 0)

// Two blue zone lines & two red goal lines
addIceMarking(new THREE.PlaneGeometry(0.18, RINK_WIDTH), 0x2563eb, 0.68, -5.5, 0)
addIceMarking(new THREE.PlaneGeometry(0.18, RINK_WIDTH), 0x2563eb, 0.68, 5.5, 0)
addIceMarking(new THREE.PlaneGeometry(0.12, RINK_WIDTH), 0xdc2626, 0.52, -12.0, 0)
addIceMarking(new THREE.PlaneGeometry(0.12, RINK_WIDTH), 0xdc2626, 0.52, 12.0, 0)

// Four face-off circles & dots
const faceoffOffsets: ReadonlyArray<readonly [number, number]> = [
  [-8.5, -4.2],
  [-8.5, 4.2],
  [8.5, -4.2],
  [8.5, 4.2],
]
for (const [fx, fz] of faceoffOffsets) {
  addIceMarking(new THREE.RingGeometry(1.72, 1.84, 40), 0xdc2626, 0.58, fx, fz)
  addIceMarking(new THREE.CircleGeometry(0.14, 18), 0xdc2626, 0.72, fx, fz)
}

// 3. Perimeter dasher boards, kickplates, top rail & plexiglass
const kickplateMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }))
const boardMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }))
const railMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 }))
const glassMat = trackMaterial(
  new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  }),
)

function addPerimeterWall(length: number, x: number, z: number, rotY: number): void {
  const thickness = 0.14
  const wallGroup = new THREE.Group()
  wallGroup.position.set(x, 0, z)
  wallGroup.rotation.y = rotY

  const kick = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(length, 0.16, thickness)), kickplateMat)
  kick.position.y = 0.08
  const board = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(length, 1.02, thickness)), boardMat)
  board.position.y = 0.67
  const rail = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(length, 0.07, thickness + 0.04)), railMat)
  rail.position.y = 1.215
  const glass = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(length, 1.1, 0.03)), glassMat)
  glass.position.y = 1.8

  wallGroup.add(kick, board, rail, glass)
  rinkGroup.add(wallGroup)
}

addPerimeterWall(RINK_LENGTH, 0, -HALF_WIDTH, 0)
addPerimeterWall(RINK_LENGTH, 0, HALF_WIDTH, 0)
addPerimeterWall(RINK_WIDTH, -HALF_LENGTH, 0, Math.PI / 2)
addPerimeterWall(RINK_WIDTH, HALF_LENGTH, 0, Math.PI / 2)

// 4. Instanced perimeter stanchions, colored board panels & overhead arena lights for depth/parallax
const stanchionTransforms: Array<{ x: number; z: number; rotY: number }> = []
for (let x = -HALF_LENGTH + 1.25; x <= HALF_LENGTH - 1.25; x += 2.5) {
  stanchionTransforms.push({ x, z: -HALF_WIDTH, rotY: 0 })
  stanchionTransforms.push({ x, z: HALF_WIDTH, rotY: 0 })
}
for (let z = -HALF_WIDTH + 1.25; z <= HALF_WIDTH - 1.25; z += 2.5) {
  stanchionTransforms.push({ x: -HALF_LENGTH, z, rotY: Math.PI / 2 })
  stanchionTransforms.push({ x: HALF_LENGTH, z, rotY: Math.PI / 2 })
}

const stanchionGeometry = trackGeometry(new THREE.BoxGeometry(0.06, 2.35, 0.06))
const stanchionMaterial = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 }))
const stanchionMesh = new THREE.InstancedMesh(
  stanchionGeometry,
  stanchionMaterial,
  stanchionTransforms.length,
)
stanchionMesh.frustumCulled = false
const tempMatrix = new THREE.Matrix4()
const tempPos = new THREE.Vector3()
const tempQuat = new THREE.Quaternion()
const tempScale = new THREE.Vector3(1, 1, 1)
const tempEuler = new THREE.Euler()

stanchionTransforms.forEach((item, index) => {
  tempPos.set(item.x, 1.175, item.z)
  tempEuler.set(0, item.rotY, 0)
  tempQuat.setFromEuler(tempEuler)
  tempMatrix.compose(tempPos, tempQuat, tempScale)
  stanchionMesh.setMatrixAt(index, tempMatrix)
})
stanchionMesh.instanceMatrix.needsUpdate = true
instancedMeshes.push(stanchionMesh)
rinkGroup.add(stanchionMesh)

interface PanelTransform {
  x: number
  z: number
  rotY: number
  color: number
}

const panelTransforms: PanelTransform[] = []
let panelColorToggle = 0
for (let x = -HALF_LENGTH + 2.0; x <= HALF_LENGTH - 2.0; x += 3.5) {
  panelTransforms.push({
    x,
    z: -HALF_WIDTH + 0.08,
    rotY: 0,
    color: panelColorToggle++ % 2 === 0 ? 0x38bdf8 : 0x1e3a8a,
  })
  panelTransforms.push({
    x,
    z: HALF_WIDTH - 0.08,
    rotY: 0,
    color: panelColorToggle++ % 2 === 0 ? 0x38bdf8 : 0x1e3a8a,
  })
}
for (let z = -HALF_WIDTH + 2.0; z <= HALF_WIDTH - 2.0; z += 3.5) {
  panelTransforms.push({
    x: -HALF_LENGTH + 0.08,
    z,
    rotY: Math.PI / 2,
    color: panelColorToggle++ % 2 === 0 ? 0x38bdf8 : 0x1e3a8a,
  })
  panelTransforms.push({
    x: HALF_LENGTH - 0.08,
    z,
    rotY: Math.PI / 2,
    color: panelColorToggle++ % 2 === 0 ? 0x38bdf8 : 0x1e3a8a,
  })
}

const panelGeometry = trackGeometry(new THREE.BoxGeometry(2.1, 0.44, 0.02))
const panelMaterial = trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }))
const panelMesh = new THREE.InstancedMesh(panelGeometry, panelMaterial, panelTransforms.length)
panelMesh.frustumCulled = false
const tempColor = new THREE.Color()

panelTransforms.forEach((panel, index) => {
  tempPos.set(panel.x, 0.66, panel.z)
  tempEuler.set(0, panel.rotY, 0)
  tempQuat.setFromEuler(tempEuler)
  tempMatrix.compose(tempPos, tempQuat, tempScale)
  panelMesh.setMatrixAt(index, tempMatrix)
  tempColor.setHex(panel.color)
  panelMesh.setColorAt(index, tempColor)
})
panelMesh.instanceMatrix.needsUpdate = true
if (panelMesh.instanceColor) panelMesh.instanceColor.needsUpdate = true
instancedMeshes.push(panelMesh)
rinkGroup.add(panelMesh)

// Overhead arena light strips
const lightPositions: Array<{ x: number; z: number }> = []
for (let x = -10; x <= 10; x += 5) {
  lightPositions.push({ x, z: -7.5 })
  lightPositions.push({ x, z: 7.5 })
}
const arenaLightGeom = trackGeometry(new THREE.BoxGeometry(2.4, 0.12, 0.25))
const arenaLightMat = trackMaterial(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }))
const arenaLightMesh = new THREE.InstancedMesh(arenaLightGeom, arenaLightMat, lightPositions.length)
arenaLightMesh.frustumCulled = false
tempQuat.identity()
lightPositions.forEach((pos, index) => {
  tempPos.set(pos.x, 5.4, pos.z)
  tempMatrix.compose(tempPos, tempQuat, tempScale)
  arenaLightMesh.setMatrixAt(index, tempMatrix)
})
arenaLightMesh.instanceMatrix.needsUpdate = true
instancedMeshes.push(arenaLightMesh)
rinkGroup.add(arenaLightMesh)

// 5. Progressive 3D ice blade trails for left (sky-blue) and right (coral-orange) feet
const leftTrailMaterial = trackMaterial(
  new THREE.LineBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.85,
  }),
)
const rightTrailMaterial = trackMaterial(
  new THREE.LineBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.85,
  }),
)

let leftTrailGeometry = new THREE.BufferGeometry()
leftTrailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3))
let rightTrailGeometry = new THREE.BufferGeometry()
rightTrailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3))

const leftTrailLines = new THREE.LineSegments(leftTrailGeometry, leftTrailMaterial)
leftTrailLines.name = 'left-blade-trail'
leftTrailLines.frustumCulled = false
const rightTrailLines = new THREE.LineSegments(rightTrailGeometry, rightTrailMaterial)
rightTrailLines.name = 'right-blade-trail'
rightTrailLines.frustumCulled = false
rinkGroup.add(leftTrailLines, rightTrailLines)

interface TrailBuildResult {
  geometry: THREE.BufferGeometry
  vertexCountsByFrame: number[]
}

function computeMinimumFootY(frames: readonly MotionFrame[]): number {
  let minY = Infinity
  for (const frame of frames) {
    const j = frame.joints
    minY = Math.min(minY, j.left_toe.y, j.right_toe.y, j.left_ankle.y, j.right_ankle.y)
  }
  return Number.isFinite(minY) ? minY : 0
}

function buildFootTrail(
  frames: readonly MotionFrame[],
  side: 'left' | 'right',
  onIceThreshold: number,
): TrailBuildResult {
  const ankleKey = side === 'left' ? 'left_ankle' : 'right_ankle'
  const toeKey = side === 'left' ? 'left_toe' : 'right_toe'
  const segmentCoords: number[] = []
  const vertexCountsByFrame: number[] = frames.length > 0 ? [0] : []

  for (let i = 1; i < frames.length; i += 1) {
    const prevFrame = frames[i - 1]
    const currFrame = frames[i]
    if (!prevFrame || !currFrame) {
      vertexCountsByFrame.push(segmentCoords.length / 3)
      continue
    }

    const prevAnkle = prevFrame.joints[ankleKey]
    const prevToe = prevFrame.joints[toeKey]
    const currAnkle = currFrame.joints[ankleKey]
    const currToe = currFrame.joints[toeKey]

    const prevOnIce = Math.min(prevAnkle.y, prevToe.y) <= onIceThreshold
    const currOnIce = Math.min(currAnkle.y, currToe.y) <= onIceThreshold

    if (prevOnIce && currOnIce) {
      const prevX = 0.45 * prevAnkle.x + 0.55 * prevToe.x
      const prevZ = 0.45 * prevAnkle.z + 0.55 * prevToe.z
      const currX = 0.45 * currAnkle.x + 0.55 * currToe.x
      const currZ = 0.45 * currAnkle.z + 0.55 * currToe.z

      if (Math.hypot(currX - prevX, currZ - prevZ) < MAX_BLADE_STEP_METERS) {
        segmentCoords.push(prevX, TRAIL_Y, prevZ, currX, TRAIL_Y, currZ)
      }
    }

    vertexCountsByFrame.push(segmentCoords.length / 3)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segmentCoords), 3))
  geometry.setDrawRange(0, 0)
  return { geometry, vertexCountsByFrame }
}

let leftVertexCounts: number[] = []
let rightVertexCounts: number[] = []

watch(
  () => props.clip,
  (clip) => {
    const frames = clip.frames
    const threshold = computeMinimumFootY(frames) + ON_ICE_TOLERANCE_METERS

    const nextLeft = buildFootTrail(frames, 'left', threshold)
    leftTrailGeometry.dispose()
    leftTrailGeometry = nextLeft.geometry
    leftTrailLines.geometry = leftTrailGeometry
    leftVertexCounts = nextLeft.vertexCountsByFrame

    const nextRight = buildFootTrail(frames, 'right', threshold)
    rightTrailGeometry.dispose()
    rightTrailGeometry = nextRight.geometry
    rightTrailLines.geometry = rightTrailGeometry
    rightVertexCounts = nextRight.vertexCountsByFrame
  },
  { immediate: true },
)

watchEffect(() => {
  const frames = props.clip.frames
  if (frames.length === 0) {
    rinkGroup.position.set(0, 0, 0)
    leftTrailLines.visible = false
    rightTrailLines.visible = false
    return
  }

  if (props.followSkater) {
    const frame = interpolateFrame(frames, props.currentFrame)
    rinkGroup.position.set(-frame.joints.pelvis.x, 0, -frame.joints.pelvis.z)
  } else {
    rinkGroup.position.set(0, 0, 0)
  }

  const clampedIndex = Math.min(Math.max(Math.round(props.currentFrame), 0), frames.length - 1)
  leftTrailLines.visible = props.showTrails
  rightTrailLines.visible = props.showTrails
  leftTrailGeometry.setDrawRange(0, leftVertexCounts[clampedIndex] ?? 0)
  rightTrailGeometry.setDrawRange(0, rightVertexCounts[clampedIndex] ?? 0)
})

onUnmounted(() => {
  for (const instanced of instancedMeshes) {
    instanced.dispose()
  }
  for (const geometry of geometries) {
    geometry.dispose()
  }
  for (const material of materials) {
    material.dispose()
  }
  gridHelper.dispose()
  leftTrailGeometry.dispose()
  rightTrailGeometry.dispose()
  rinkGroup.clear()
})
</script>

<template>
  <primitive :object="rinkGroup" />
</template>
