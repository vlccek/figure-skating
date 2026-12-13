<script setup lang="ts">
import { onUnmounted, watchEffect } from 'vue'
import * as THREE from 'three'

import type { MocapClip } from '@/types'

import { ALL_JOINT_NAMES, interpolateFrame } from '@/utils/mocapParser'

/**
 * Renders one wireframe skater for the current motion frame.
 * All geometry is allocated once (shared `SphereGeometry` inside an
 * `InstancedMesh` for the 18 joints, one dynamic `BufferGeometry` for the
 * bones) and only buffer contents are updated per frame — no per-frame
 * allocations, so playback stays GC-free.
 *
 * The rig is recentered on the skater's pelvis (x/z) for display, so the
 * camera can orbit a fixed point while the clip itself travels forward.
 */
const props = defineProps<{
  clip: MocapClip
  currentFrame: number
}>()

const group = new THREE.Group()

const jointGeometry = new THREE.SphereGeometry(0.032, 12, 12)
const jointMaterial = new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
const jointMesh = new THREE.InstancedMesh(jointGeometry, jointMaterial, ALL_JOINT_NAMES.length)
jointMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
jointMesh.frustumCulled = false

function createBonePositionAttribute(boneCount: number): THREE.BufferAttribute {
  const attribute = new THREE.BufferAttribute(new Float32Array(boneCount * 2 * 3), 3)
  attribute.setUsage(THREE.DynamicDrawUsage)
  return attribute
}

const boneMaterial = new THREE.LineBasicMaterial({ color: 0xe2e8f0 })
const boneGeometry = new THREE.BufferGeometry()
let bonePositionAttribute = createBonePositionAttribute(props.clip.bones.length)
boneGeometry.setAttribute('position', bonePositionAttribute)
const boneLines = new THREE.LineSegments(boneGeometry, boneMaterial)
boneLines.frustumCulled = false

group.add(jointMesh, boneLines)

const jointMatrix = new THREE.Matrix4()

watchEffect(() => {
  if (props.clip.frames.length === 0) return

  const requiredVertexCount = props.clip.bones.length * 2
  if (bonePositionAttribute.count !== requiredVertexCount) {
    bonePositionAttribute = createBonePositionAttribute(props.clip.bones.length)
    boneGeometry.setAttribute('position', bonePositionAttribute)
  }

  const frame = interpolateFrame(props.clip.frames, props.currentFrame)

  // Recenter on the pelvis so the camera target stays on the skater.
  const pelvis = frame.joints['pelvis'];
  const originX = pelvis.x
  const originZ = pelvis.z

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
})

onUnmounted(() => {
  jointMesh.dispose()
  jointGeometry.dispose()
  jointMaterial.dispose()
  boneGeometry.dispose()
  boneMaterial.dispose()
  group.clear()
})
</script>

<template>
  <primitive :object="group" />
</template>
