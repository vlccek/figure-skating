<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { OrbitControls } from '@tresjs/cientos'
import { TresCanvas } from '@tresjs/core'

import type { MocapClip } from '@/types'

import SkeletonRig from './SkeletonRig.vue'

/**
 * WebGL canvas hosting the 3D scene: ice reference grid, lighting, orbit
 * camera (`OrbitControls` targeting the skater's center of mass) and the
 * animated skeleton rig.
 */
const props = defineProps<{
  clip: MocapClip
  currentFrame: number
  /** Increment to reset the orbit camera to its initial position. */
  resetSignal?: number
}>()

const ICE_TARGET = [0, 0.9, 0] as const

// Only the `reset()` method of three's OrbitControls is used here.
const controls = useTemplateRef<{ reset: () => void } | null>('orbit-controls')

watch(
  () => props.resetSignal,
  () => {
    controls.value?.reset()
  },
)
</script>

<template>
  <TresCanvas clear-color="#0f172a" :antialias="true" :preserve-drawing-buffer="false">
    <TresPerspectiveCamera :position="[2.4, 1.5, 3.4]" :look-at="ICE_TARGET" />
    <OrbitControls
      ref="orbit-controls"
      :target="ICE_TARGET"
      :enable-damping="true"
      :damping-factor="0.08"
      :min-distance="1"
      :max-distance="12"
      :max-polar-angle="Math.PI / 1.9"
    />
    <TresAmbientLight :intensity="0.65" />
    <TresDirectionalLight :position="[3, 6, 4]" :intensity="1.1" />
    <!-- Ice plane reference: grid lying exactly on y = 0 -->
    <TresGridHelper :args="[10, 20, '#334155', '#1e293b']" :position-y="0" />
    <TresMesh
      :position-y="-0.002"
      :rotation-x="-Math.PI / 2"
    >
      <TresPlaneGeometry :args="[10, 10]" />
      <TresMeshBasicMaterial color="#0b1220" :transparent="true" :opacity="0.85" />
    </TresMesh>
    <SkeletonRig :clip="clip" :current-frame="currentFrame" />
  </TresCanvas>
</template>
