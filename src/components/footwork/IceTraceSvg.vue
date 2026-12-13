<script setup lang="ts">
import { computed } from 'vue'

import type { BladeEdge, FootSide, FootworkAnimation } from '@/types'
import {
  buildFootTraceSegments,
  collectToepickPoints,
  interpolateFootPose,
  type InterpolatedFootPose,
  type TraceSegment,
} from '@/utils/footworkMath'

/**
 * Top-down 2D SVG visualization of the ice surface, left/right skate traces,
 * edge/airborne line styles, toepick strikes, and rotating skate silhouettes.
 */
const props = withDefaults(
  defineProps<{
    animation: FootworkAnimation
    progress: number
    mirrored?: boolean
  }>(),
  {
    mirrored: false,
  },
)

const LEFT_COLOR = '#0284c7'
const RIGHT_COLOR = '#ea580c'
const GRID_STEP = 40

const viewBoxAttr = computed(
  () => `0 0 ${props.animation.viewBox.width} ${props.animation.viewBox.height}`,
)

const gridXLines = computed(() => {
  const lines: number[] = []
  for (let x = GRID_STEP; x < props.animation.viewBox.width; x += GRID_STEP) {
    lines.push(x)
  }
  return lines
})

const gridYLines = computed(() => {
  const lines: number[] = []
  for (let y = GRID_STEP; y < props.animation.viewBox.height; y += GRID_STEP) {
    lines.push(y)
  }
  return lines
})

const leftSegments = computed(() =>
  buildFootTraceSegments(props.animation.leftFoot, props.progress),
)
const rightSegments = computed(() =>
  buildFootTraceSegments(props.animation.rightFoot, props.progress),
)

const leftPose = computed(() => interpolateFootPose(props.animation.leftFoot, props.progress))
const rightPose = computed(() => interpolateFootPose(props.animation.rightFoot, props.progress))

const leftToepicks = computed(() =>
  collectToepickPoints(props.animation.leftFoot, props.progress),
)
const rightToepicks = computed(() =>
  collectToepickPoints(props.animation.rightFoot, props.progress),
)

function segmentStrokeWidth(segment: TraceSegment): number {
  if (!segment.onIce || segment.edge === 'air') return 2.2
  switch (segment.edge) {
    case 'outside':
      return 4
    case 'inside':
      return 2.5
    case 'flat':
      return 3
    case 'toepick':
      return 2.5
    default:
      return 2.5
  }
}

function segmentOpacity(segment: TraceSegment): number {
  if (!segment.onIce || segment.edge === 'air') return 0.6
  return segment.edge === 'outside' ? 0.95 : 0.8
}

function segmentDashArray(segment: TraceSegment): string | undefined {
  return !segment.onIce || segment.edge === 'air' ? '6 5' : undefined
}

function skateTransform(pose: InterpolatedFootPose): string {
  const scale = (0.9 + 0.2 * pose.weight).toFixed(3)
  return `translate(${pose.x.toFixed(2)}, ${pose.y.toFixed(2)}) rotate(${pose.angleDeg.toFixed(2)}) scale(${scale})`
}

function skateOpacity(pose: InterpolatedFootPose): number {
  if (!pose.onIce) return 0.45
  return Number((0.65 + 0.35 * pose.weight).toFixed(2))
}

function edgeIndicatorOffsetY(side: FootSide, edge: BladeEdge): number | null {
  if (edge !== 'inside' && edge !== 'outside') return null
  if (side === 'left') {
    return edge === 'outside' ? -7 : 7
  }
  return edge === 'outside' ? 7 : -7
}

function toepickStarPath(x: number, y: number, radius = 6): string {
  const rInner = radius * 0.42
  const points: string[] = []
  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI / 6) * i - Math.PI / 2
    const r = i % 2 === 0 ? radius : rInner
    const px = (x + Math.cos(angle) * r).toFixed(2)
    const py = (y + Math.sin(angle) * r).toFixed(2)
    points.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`)
  }
  return `${points.join(' ')} Z`
}

const leftEdgeDotY = computed(() => edgeIndicatorOffsetY('left', leftPose.value.edge))
const rightEdgeDotY = computed(() => edgeIndicatorOffsetY('right', rightPose.value.edge))
</script>

<template>
  <div class="space-y-3">
    <div class="overflow-hidden rounded-xl border border-sky-200 bg-sky-50/70 shadow-inner">
      <svg
        :viewBox="viewBoxAttr"
        class="block h-auto max-h-[420px] w-full select-none"
        role="img"
        :aria-label="`2D půdorys stop bruslí: ${animation.title}${mirrored ? ' (zrcadleno L/P)' : ''}`"
      >
        <!-- Ice surface background -->
        <rect
          x="0"
          y="0"
          :width="animation.viewBox.width"
          :height="animation.viewBox.height"
          fill="#f0f9ff"
        />

        <!-- Subtle ice grid -->
        <g stroke="#bae6fd" stroke-width="0.75" stroke-opacity="0.55">
          <line
            v-for="gx in gridXLines"
            :key="`gx-${gx}`"
            :x1="gx"
            y1="0"
            :x2="gx"
            :y2="animation.viewBox.height"
          />
          <line
            v-for="gy in gridYLines"
            :key="`gy-${gy}`"
            x1="0"
            :y1="gy"
            :x2="animation.viewBox.width"
            :y2="gy"
          />
        </g>

        <!-- Center rink cross -->
        <g stroke="#7dd3fc" stroke-width="1" stroke-dasharray="4 4" stroke-opacity="0.7">
          <line
            :x1="animation.viewBox.width / 2"
            y1="0"
            :x2="animation.viewBox.width / 2"
            :y2="animation.viewBox.height"
          />
          <line
            x1="0"
            :y1="animation.viewBox.height / 2"
            :x2="animation.viewBox.width"
            :y2="animation.viewBox.height / 2"
          />
        </g>

        <!-- Left foot trace segments -->
        <g data-trace="left" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path
            v-for="(seg, idx) in leftSegments"
            :key="`left-seg-${idx}`"
            :d="seg.pathD"
            :stroke="LEFT_COLOR"
            :stroke-width="segmentStrokeWidth(seg)"
            :stroke-opacity="segmentOpacity(seg)"
            :stroke-dasharray="segmentDashArray(seg)"
            :data-edge="seg.edge"
            :data-on-ice="String(seg.onIce)"
          />
        </g>

        <!-- Right foot trace segments -->
        <g data-trace="right" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path
            v-for="(seg, idx) in rightSegments"
            :key="`right-seg-${idx}`"
            :d="seg.pathD"
            :stroke="RIGHT_COLOR"
            :stroke-width="segmentStrokeWidth(seg)"
            :stroke-opacity="segmentOpacity(seg)"
            :stroke-dasharray="segmentDashArray(seg)"
            :data-edge="seg.edge"
            :data-on-ice="String(seg.onIce)"
          />
        </g>

        <!-- Toepick markers -->
        <g v-for="(pt, idx) in leftToepicks" :key="`left-tp-${idx}`" data-toepick="left">
          <path
            :d="toepickStarPath(pt.x, pt.y)"
            :fill="LEFT_COLOR"
            fill-opacity="0.25"
            :stroke="LEFT_COLOR"
            stroke-width="1.3"
          />
          <circle :cx="pt.x" :cy="pt.y" r="2.2" :fill="LEFT_COLOR" />
        </g>

        <g v-for="(pt, idx) in rightToepicks" :key="`right-tp-${idx}`" data-toepick="right">
          <path
            :d="toepickStarPath(pt.x, pt.y)"
            :fill="RIGHT_COLOR"
            fill-opacity="0.25"
            :stroke="RIGHT_COLOR"
            stroke-width="1.3"
          />
          <circle :cx="pt.x" :cy="pt.y" r="2.2" :fill="RIGHT_COLOR" />
        </g>

        <!-- Left skate silhouette -->
        <g
          v-if="animation.leftFoot.length > 0"
          data-skate="left"
          :transform="skateTransform(leftPose)"
          :opacity="skateOpacity(leftPose)"
          :data-on-ice="String(leftPose.onIce)"
        >
          <path
            d="M -15 -5 C -10 -7, 4 -7, 13 -4 L 18 0 L 13 4 C 4 7, -10 7, -15 5 Z"
            fill="#e0f2fe"
            :stroke="LEFT_COLOR"
            stroke-width="1.8"
            :stroke-dasharray="leftPose.onIce ? undefined : '3 2'"
          />
          <!-- Blade & front toe-pick indicator -->
          <line x1="-16" y1="0" x2="19" y2="0" :stroke="LEFT_COLOR" stroke-width="1.6" />
          <polygon points="17,-2.5 21,0 17,2.5" :fill="LEFT_COLOR" />
          <!-- Active edge dot -->
          <circle
            v-if="leftEdgeDotY !== null"
            cx="2"
            :cy="leftEdgeDotY"
            r="2.6"
            :fill="LEFT_COLOR"
          />
        </g>
        <text
          v-if="animation.leftFoot.length > 0"
          :x="leftPose.x"
          :y="leftPose.y - 16"
          text-anchor="middle"
          font-size="10"
          font-weight="700"
          :fill="LEFT_COLOR"
        >
          L
        </text>

        <!-- Right skate silhouette -->
        <g
          v-if="animation.rightFoot.length > 0"
          data-skate="right"
          :transform="skateTransform(rightPose)"
          :opacity="skateOpacity(rightPose)"
          :data-on-ice="String(rightPose.onIce)"
        >
          <path
            d="M -15 -5 C -10 -7, 4 -7, 13 -4 L 18 0 L 13 4 C 4 7, -10 7, -15 5 Z"
            fill="#ffedd5"
            :stroke="RIGHT_COLOR"
            stroke-width="1.8"
            :stroke-dasharray="rightPose.onIce ? undefined : '3 2'"
          />
          <!-- Blade & front toe-pick indicator -->
          <line x1="-16" y1="0" x2="19" y2="0" :stroke="RIGHT_COLOR" stroke-width="1.6" />
          <polygon points="17,-2.5 21,0 17,2.5" :fill="RIGHT_COLOR" />
          <!-- Active edge dot -->
          <circle
            v-if="rightEdgeDotY !== null"
            cx="2"
            :cy="rightEdgeDotY"
            r="2.6"
            :fill="RIGHT_COLOR"
          />
        </g>
        <text
          v-if="animation.rightFoot.length > 0"
          :x="rightPose.x"
          :y="rightPose.y - 16"
          text-anchor="middle"
          font-size="10"
          font-weight="700"
          :fill="RIGHT_COLOR"
        >
          P
        </text>
      </svg>
    </div>

    <!-- Czech legend directly under the SVG -->
    <div
      class="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
      aria-label="Legenda 2D stopy"
    >
      <span class="inline-flex items-center gap-1.5 font-medium">
        <span class="h-2.5 w-2.5 rounded-full bg-sky-600" />
        Levá brusle
      </span>
      <span class="inline-flex items-center gap-1.5 font-medium">
        <span class="h-2.5 w-2.5 rounded-full bg-orange-600" />
        Pravá brusle
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block h-1 w-5 rounded bg-slate-700" />
        Vnější hrana
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block h-0.5 w-5 rounded bg-slate-500" />
        Vnitřní hrana
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block w-5 border-t-2 border-dashed border-slate-500" />
        Ve vzduchu
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="font-bold text-slate-700">✦</span>
        Zoubek
      </span>
    </div>
  </div>
</template>
