<script setup lang="ts">
import { unref, useTemplateRef, watch, type ShallowRef } from 'vue'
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

interface OrbitControlsInstance {
  object: {
    position: {
      set: (x: number, y: number, z: number) => void
    }
  }
  target: {
    set: (x: number, y: number, z: number) => void
  }
  update: () => void
}

interface OrbitControlsExpose {
  instance: OrbitControlsInstance | null | ShallowRef<OrbitControlsInstance | null>
}

const INITIAL_CAMERA_POSITION = [2.4, 1.5, 3.4] as const
const ICE_TARGET = [0, 0.9, 0] as const

const controls = useTemplateRef<OrbitControlsExpose>('orbit-controls')

watch(
  () => props.resetSignal,
  () => {
    const instance = unref(controls.value?.instance)
    if (!instance) return
    instance.object.position.set(...INITIAL_CAMERA_POSITION)
    instance.target.set(...ICE_TARGET)
    instance.update()
  },
)
</script>

<template>
  <div class="h-72 w-full overflow-hidden rounded-xl sm:h-96">
    <TresCanvas clear-color="#0f172a" :antialias="true" :preserve-drawing-buffer="false">
      <TresPerspectiveCamera :position="INITIAL_CAMERA_POSITION" :look-at="ICE_TARGET" />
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
  </div>
</template>
