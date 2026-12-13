<script setup lang="ts">
import { unref, useTemplateRef, watch, type ShallowRef } from 'vue'
import { OrbitControls } from '@tresjs/cientos'
import { TresCanvas } from '@tresjs/core'

import type { MocapClip } from '@/types'

import IceRinkEnvironment from './IceRinkEnvironment.vue'
import SkeletonRig from './SkeletonRig.vue'

/**
 * WebGL canvas hosting the 3D scene: indoor ice rink surroundings, lighting,
 * orbit camera (`OrbitControls` targeting the skater's center of mass) and
 * the animated 3D skater / wireframe skeleton rig.
 */
const props = withDefaults(
  defineProps<{
    clip: MocapClip
    currentFrame: number
    /** Increment to reset the orbit camera to its initial position. */
    resetSignal?: number
    viewMode?: 'figure' | 'skeleton'
    followSkater?: boolean
  }>(),
  {
    resetSignal: 0,
    viewMode: 'figure',
    followSkater: true,
  },
)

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
        :max-distance="16"
        :max-polar-angle="Math.PI / 1.9"
      />
      <TresAmbientLight :intensity="0.45" />
      <TresHemisphereLight :args="['#e0f2fe', '#334155', 0.85]" />
      <TresDirectionalLight :position="[5, 10, 6]" :intensity="1.2" color="#ffffff" />
      <TresDirectionalLight :position="[-6, 7, -5]" :intensity="0.55" color="#bae6fd" />
      <IceRinkEnvironment
        :clip="clip"
        :current-frame="currentFrame"
        :follow-skater="followSkater"
      />
      <SkeletonRig
        :clip="clip"
        :current-frame="currentFrame"
        :view-mode="viewMode"
        :follow-skater="followSkater"
      />
    </TresCanvas>
  </div>
</template>
