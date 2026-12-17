<script setup lang="ts">
import { computed } from 'vue'

import type { FootSide } from '@/types'
import type { InterpolatedFootPose } from '@/utils/footworkMath'

/**
 * Plain-language telemetry cards for both skates at the current moment: on the ice /
 * lifted / toe pick / skid, direction of travel, edge and weight share. While the
 * skater is airborne it also shows how far the body has rotated since take-off.
 */
const props = defineProps<{
  left: InterpolatedFootPose
  right: InterpolatedFootPose
  /** Degrees rotated since take-off while airborne, otherwise `null`. */
  airRotationDeg: number | null
}>()

interface FootStatus {
  side: FootSide
  name: string
  state: string
  stateClass: string
  detail: string
  weightPct: number
}

function describe(side: FootSide, pose: InterpolatedFootPose, other: InterpolatedFootPose): FootStatus {
  const name = side === 'left' ? 'Levá brusle' : 'Pravá brusle'
  let state = 'Na ledě'
  let stateClass = 'bg-emerald-100 text-emerald-800 ring-emerald-200/80'
  let detail = ''

  if (!pose.onIce) {
    state = other.onIce ? 'Volná noha' : 'Ve vzduchu'
    stateClass = 'bg-slate-100 text-slate-600 ring-slate-200/80'
    detail = pose.lift > 0 ? `nad ledem ~${Math.round(pose.lift)} cm` : 'nad ledem'
  } else if (pose.edge === 'toepick') {
    state = 'Zoubek v ledu'
    stateClass = 'bg-rose-100 text-rose-800 ring-rose-200/80'
    detail = 'opora o špičku, nůž nad ledem'
  } else {
    if (pose.skid) {
      state = 'Smyk'
      stateClass = 'bg-amber-100 text-amber-800 ring-amber-200/80'
    }
    const direction =
      pose.direction === 'backward' ? 'vzad' : pose.direction === 'pivot' ? 'na místě' : 'vpřed'
    const edge =
      pose.edge === 'outside'
        ? 'vnější hrana'
        : pose.edge === 'inside'
          ? 'vnitřní hrana'
          : 'plochý nůž'
    detail = pose.skid ? `${edge}, nůž napříč směru jízdy` : `jede ${direction} · ${edge}`
  }

  return {
    side,
    name,
    state,
    stateClass,
    detail,
    weightPct: Math.round(Math.min(Math.max(pose.weight, 0), 1) * 100),
  }
}

const statuses = computed<FootStatus[]>(() => [
  describe('left', props.left, props.right),
  describe('right', props.right, props.left),
])

const airText = computed(() => {
  if (props.airRotationDeg === null) return null
  const deg = Math.abs(props.airRotationDeg)
  const turns = Math.round((deg / 360) * 4) / 4
  const turnsText = turns.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })
  return `Ve vzduchu · otočeno ${Math.round(deg)}° (${turnsText} ot.)`
})
</script>

<template>
  <div class="space-y-2.5" data-foot-status>
    <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <div
        v-for="s in statuses"
        :key="s.side"
        :data-foot-status-side="s.side"
        class="relative overflow-hidden rounded-2xl border bg-gradient-to-b px-3.5 py-3 shadow-sm"
        :class="
          s.side === 'left'
            ? 'border-sky-200/90 from-sky-50/60 to-white'
            : 'border-orange-200/90 from-orange-50/60 to-white'
        "
      >
        <span
          class="pointer-events-none absolute inset-x-0 top-0 h-0.5"
          :class="s.side === 'left' ? 'bg-sky-500' : 'bg-orange-500'"
          aria-hidden="true"
        />
        <div class="flex items-center justify-between gap-2">
          <span
            class="inline-flex items-center gap-1.5 truncate text-xs font-bold uppercase tracking-wider"
            :class="s.side === 'left' ? 'text-sky-700' : 'text-orange-700'"
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="s.side === 'left' ? 'bg-sky-500' : 'bg-orange-500'"
              aria-hidden="true"
            />
            {{ s.name }}
          </span>
          <span
            class="whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1"
            :class="s.stateClass"
          >
            {{ s.state }}
          </span>
        </div>

        <p class="mt-1.5 min-h-[1.25rem] text-sm font-medium text-slate-800">{{ s.detail }}</p>

        <div class="mt-2 flex items-center gap-2" :title="`Váha na noze: ${s.weightPct} %`">
          <span class="text-[11px] font-medium text-slate-500">Váha</span>
          <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/70">
            <div
              class="h-full rounded-full transition-[width] duration-100"
              :class="s.side === 'left' ? 'bg-sky-500' : 'bg-orange-500'"
              :style="{ width: `${s.weightPct}%` }"
            />
          </div>
          <span class="w-9 text-right text-[11px] font-semibold tabular-nums text-slate-600">{{ s.weightPct }} %</span>
        </div>
      </div>
    </div>

    <p
      v-if="airText"
      data-air-rotation
      class="rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-2 text-center text-sm font-semibold text-white shadow-sm shadow-indigo-500/20"
    >
      {{ airText }}
    </p>
  </div>
</template>
