<script setup lang="ts">
import { computed } from 'vue'

import type { BladeEdge, FootKeyframe, FootSide, FootworkAnimation } from '@/types'
import {
  buildFootTraceSegments,
  canFollowAnimation,
  collectToepickPoints,
  FOLLOW_CAMERA_WIDTH_CM,
  interpolateBodyPose,
  interpolateFootPose,
  type InterpolatedFootPose,
  type TraceSegment,
} from '@/utils/footworkMath'

/**
 * Top-down ice view: a faint ghost of the whole pattern, the tracing drawn so far
 * (edge-styled, skids as bands, toe-pick stars), the skater's body (shoulders, head
 * with facing cue, direction of travel) and both skates (boot, blade, toe pick, edge
 * dot, weight shading, lifted-foot shadow). Supports a follow camera with a minimap
 * for metric (`unitCm`) animations.
 */
const props = withDefaults(
  defineProps<{
    animation: FootworkAnimation
    progress: number
    mirrored?: boolean
    camera?: 'follow' | 'full'
    showBody?: boolean
  }>(),
  {
    mirrored: false,
    camera: 'full',
    showBody: true,
  },
)

const COLORS: Record<FootSide, { stroke: string; fill: string; label: string }> = {
  left: { stroke: '#0284c7', fill: '#7dd3fc', label: 'L' },
  right: { stroke: '#ea580c', fill: '#fdba74', label: 'P' },
}
const ASPECT = 16 / 10
const FOLLOW_WIDTH_CM = FOLLOW_CAMERA_WIDTH_CM

const isMetric = computed(() => props.animation.unitCm !== undefined && props.animation.unitCm > 0)
/** viewBox units per centimetre. */
const unitsPerCm = computed(() => (isMetric.value ? 1 / props.animation.unitCm! : 0.9))
/** Skate glyph scale: glyph is authored in cm (~32 cm boot) and enlarged a little for legibility. */
const glyphScale = computed(() => unitsPerCm.value * (isMetric.value ? 1.25 : 1))

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------
const leftPose = computed(() => interpolateFootPose(props.animation.leftFoot, props.progress))
const rightPose = computed(() => interpolateFootPose(props.animation.rightFoot, props.progress))
const bodyPose = computed(() => interpolateBodyPose(props.animation.body, props.progress))

const travelDeg = computed<number | null>(() => {
  const body = props.animation.body
  if (!body || body.length < 2) return null
  const dt = 0.02
  const a = interpolateBodyPose(body, Math.max(0, props.progress - dt))
  const b = interpolateBodyPose(body, Math.min(1, props.progress + dt))
  if (!a || !b) return null
  const dx = b.x - a.x
  const dy = b.y - a.y
  const speedCmPerSec =
    (Math.hypot(dx, dy) / unitsPerCm.value) /
    (Math.max(1e-6, Math.min(1, props.progress + dt) - Math.max(0, props.progress - dt)) *
      props.animation.durationSec)
  if (speedCmPerSec < 25) return null
  return (Math.atan2(dy, dx) * 180) / Math.PI
})

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
interface Box {
  x: number
  y: number
  w: number
  h: number
}

function fitAspect(box: Box): Box {
  if (box.w / box.h > ASPECT) {
    const h = box.w / ASPECT
    return { x: box.x, y: box.y - (h - box.h) / 2, w: box.w, h }
  }
  const w = box.h * ASPECT
  return { x: box.x - (w - box.w) / 2, y: box.y, w, h: box.h }
}

const fullBox = computed<Box>(() =>
  fitAspect({ x: 0, y: 0, w: props.animation.viewBox.width, h: props.animation.viewBox.height }),
)

const following = computed(() => props.camera === 'follow' && canFollowAnimation(props.animation))

/** Camera centre: body (or feet) averaged over a short window so spins don't shake the view. */
const cameraCentre = computed(() => {
  const samples = [-0.03, -0.015, 0, 0.015, 0.03]
  let x = 0
  let y = 0
  for (const d of samples) {
    const t = Math.min(1, Math.max(0, props.progress + d))
    const body = interpolateBodyPose(props.animation.body, t)
    if (body) {
      x += body.x
      y += body.y
    } else {
      const l = interpolateFootPose(props.animation.leftFoot, t)
      const r = interpolateFootPose(props.animation.rightFoot, t)
      x += (l.x + r.x) / 2
      y += (l.y + r.y) / 2
    }
  }
  return { x: x / samples.length, y: y / samples.length }
})

const viewBox = computed<Box>(() => {
  if (!following.value) return fullBox.value
  const w = FOLLOW_WIDTH_CM * unitsPerCm.value
  const h = w / ASPECT
  // Keep the skater centred: a clamped camera lets them drift to the edge of the frame.
  const { x, y } = cameraCentre.value
  return { x: x - w / 2, y: y - h / 2, w, h }
})

const viewBoxAttr = computed(() => {
  const b = viewBox.value
  return `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}`
})

// ---------------------------------------------------------------------------
// Grid & scale bar
// ---------------------------------------------------------------------------
const gridStep = computed(() => (isMetric.value ? 100 * unitsPerCm.value : 40))
const gridLines = computed(() => {
  const full = fullBox.value
  const step = gridStep.value
  const xs: number[] = []
  const ys: number[] = []
  for (let x = Math.ceil(full.x / step) * step; x < full.x + full.w; x += step) xs.push(x)
  for (let y = Math.ceil(full.y / step) * step; y < full.y + full.h; y += step) ys.push(y)
  return { xs, ys }
})

const scaleBar = computed(() => {
  if (!isMetric.value) return null
  const b = viewBox.value
  const len = 100 * unitsPerCm.value
  const x = b.x + b.w * 0.04
  const y = b.y + b.h * 0.94
  return { x, y, len, font: b.w * 0.022 }
})

// ---------------------------------------------------------------------------
// Traces
// ---------------------------------------------------------------------------
const ghostSegments = computed(() => ({
  left: buildFootTraceSegments(props.animation.leftFoot, 1).filter((s) => s.onIce),
  right: buildFootTraceSegments(props.animation.rightFoot, 1).filter((s) => s.onIce),
}))

/** How long (s) the swing of a lifted foot stays visible behind it. */
const AIR_TRAIL_SEC = 0.35

const liveSegments = computed(() => {
  const build = (frames: readonly FootKeyframe[]): TraceSegment[] => {
    const all = buildFootTraceSegments(frames, props.progress)
    if (!isMetric.value) return all
    // Metric (dense) animations: blade tracings stay, the swing of a lifted foot only as a short trail.
    const trailFrom = props.progress - AIR_TRAIL_SEC / Math.max(0.1, props.animation.durationSec)
    const recent = frames.filter((k) => k.t >= trailFrom)
    const trail = buildFootTraceSegments(recent, props.progress).filter((seg) => !seg.onIce)
    return [...all.filter((seg) => seg.onIce), ...trail]
  }
  return { left: build(props.animation.leftFoot), right: build(props.animation.rightFoot) }
})

/** Numbered phase markers at the skater's position where each phase starts. */
const phaseMarkers = computed(() => {
  const body = props.animation.body
  const r = (isMetric.value ? 11 : 9) * unitsPerCm.value
  return props.animation.phases.map((phase, index) => {
    const t = phase.startT
    let x: number
    let y: number
    const b = interpolateBodyPose(body, t)
    if (b) {
      x = b.x
      y = b.y
    } else {
      const l = interpolateFootPose(props.animation.leftFoot, t)
      const rr = interpolateFootPose(props.animation.rightFoot, t)
      x = (l.x + rr.x) / 2
      y = (l.y + rr.y) / 2
    }
    const active = props.progress >= phase.startT && (props.progress < phase.endT || index === props.animation.phases.length - 1)
    return { x, y, r, n: index + 1, active, done: props.progress >= phase.endT }
  })
})

/** Phase markers without overlaps (spins start several phases on the same spot); the active one always shows. */
const visiblePhaseMarkers = computed(() => {
  const shown: Array<(typeof phaseMarkers.value)[number]> = []
  for (const m of phaseMarkers.value) {
    const clash = shown.findIndex((o) => Math.hypot(o.x - m.x, o.y - m.y) < m.r * 2.4)
    if (clash === -1) shown.push(m)
    else if (m.active) shown.splice(clash, 1, m)
  }
  return shown
})

const toepicks = computed(() => ({
  left: collectToepickPoints(props.animation.leftFoot, props.progress),
  right: collectToepickPoints(props.animation.rightFoot, props.progress),
}))

interface StrokeStyle {
  width: number
  opacity: number
  dash?: string
  scaling: boolean
}

function segmentStyle(segment: TraceSegment): StrokeStyle {
  if (segment.skid) return { width: 24 * unitsPerCm.value, opacity: 0.22, scaling: true }
  if (!segment.onIce || segment.edge === 'air') return { width: 2, opacity: 0.55, dash: '1 6', scaling: false }
  switch (segment.edge) {
    case 'outside':
      return { width: 3.6, opacity: 0.95, scaling: false }
    case 'inside':
      return { width: 2.6, opacity: 0.9, dash: '9 5', scaling: false }
    case 'toepick':
      return { width: 2, opacity: 0.8, dash: '2 3', scaling: false }
    default:
      return { width: 2, opacity: 0.6, scaling: false }
  }
}

function toepickStarPath(x: number, y: number): string {
  const radius = 9 * unitsPerCm.value
  const rInner = radius * 0.42
  const points: string[] = []
  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI / 6) * i - Math.PI / 2
    const r = i % 2 === 0 ? radius : rInner
    points.push(`${i === 0 ? 'M' : 'L'} ${(x + Math.cos(angle) * r).toFixed(2)} ${(y + Math.sin(angle) * r).toFixed(2)}`)
  }
  return `${points.join(' ')} Z`
}

// ---------------------------------------------------------------------------
// Skates
// ---------------------------------------------------------------------------
interface SkateView {
  side: FootSide
  pose: InterpolatedFootPose
  transform: string
  textTransform: string
  shadow: { cx: number; cy: number; rx: number; ry: number; opacity: number } | null
  edgeDotY: number | null
  fillOpacity: number
  present: boolean
}

function edgeDotOffset(side: FootSide, edge: BladeEdge): number | null {
  if (edge !== 'inside' && edge !== 'outside') return null
  const toRightFoot = side === 'left' ? 1 : -1
  return (edge === 'inside' ? toRightFoot : -toRightFoot) * 5.2
}

function skateView(side: FootSide, pose: InterpolatedFootPose, keyframes: readonly FootKeyframe[]): SkateView {
  const liftCm = pose.onIce ? 0 : Math.max(pose.lift, 6)
  const liftScale = 1 + Math.min(liftCm, 60) / 220
  const s = glyphScale.value * liftScale
  return {
    side,
    pose,
    transform: `translate(${pose.x.toFixed(2)}, ${pose.y.toFixed(2)}) rotate(${pose.angleDeg.toFixed(2)}) scale(${s.toFixed(4)})`,
    textTransform: `translate(${pose.x.toFixed(2)}, ${pose.y.toFixed(2)}) scale(${s.toFixed(4)})`,
    shadow: pose.onIce
      ? null
      : {
          cx: pose.x,
          cy: pose.y,
          rx: 15 * glyphScale.value,
          ry: 7 * glyphScale.value,
          opacity: Math.max(0.06, 0.22 - liftCm / 400),
        },
    edgeDotY: edgeDotOffset(side, pose.edge),
    fillOpacity: pose.onIce ? 0.3 + 0.7 * pose.weight : 0.12,
    present: keyframes.length > 0,
  }
}

const skates = computed<SkateView[]>(() => {
  const list = [
    skateView('left', leftPose.value, props.animation.leftFoot),
    skateView('right', rightPose.value, props.animation.rightFoot),
  ]
  // Lifted feet are nearer the camera: draw them last.
  return list.sort((a, b) => Number(!a.pose.onIce) - Number(!b.pose.onIce))
})

// ---------------------------------------------------------------------------
// Body
// ---------------------------------------------------------------------------
const bodyView = computed(() => {
  const body = bodyPose.value
  if (!props.showBody || !body) return null
  const k = unitsPerCm.value
  const airborne = !leftPose.value.onIce && !rightPose.value.onIce
  const heightAbove = body.hipHeight !== null ? Math.max(0, body.hipHeight - 95) : 0
  return {
    hipTransform: `translate(${body.x.toFixed(2)}, ${body.y.toFixed(2)}) rotate(${body.hipDeg.toFixed(2)}) scale(${k.toFixed(4)})`,
    shoulderTransform: `translate(${body.x.toFixed(2)}, ${body.y.toFixed(2)}) rotate(${body.shoulderDeg.toFixed(2)}) scale(${k.toFixed(4)})`,
    travelTransform:
      travelDeg.value === null
        ? null
        : `translate(${body.x.toFixed(2)}, ${body.y.toFixed(2)}) rotate(${travelDeg.value.toFixed(2)}) scale(${k.toFixed(4)})`,
    shadow: airborne
      ? { cx: body.x, cy: body.y, r: (26 + heightAbove * 0.2) * k, opacity: Math.max(0.08, 0.2 - heightAbove / 400) }
      : null,
  }
})
</script>

<template>
  <div class="relative overflow-hidden rounded-xl border border-sky-200 bg-sky-50 shadow-inner">
    <svg
      :viewBox="viewBoxAttr"
      class="block aspect-[16/10] w-full select-none"
      role="img"
      :aria-label="`2D půdorys stop bruslí: ${animation.title}${mirrored ? ' (zrcadleno L/P)' : ''}`"
    >
      <defs>
        <radialGradient id="ice-sheen" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="100%" stop-color="#e0f2fe" />
        </radialGradient>
      </defs>

      <rect :x="fullBox.x - fullBox.w" :y="fullBox.y - fullBox.h" :width="fullBox.w * 3" :height="fullBox.h * 3" fill="url(#ice-sheen)" />

      <!-- 1 m grid -->
      <g stroke="#bae6fd" stroke-width="1" vector-effect="non-scaling-stroke" stroke-opacity="0.7">
        <line
          v-for="gx in gridLines.xs"
          :key="`gx-${gx}`"
          :x1="gx"
          :y1="fullBox.y"
          :x2="gx"
          :y2="fullBox.y + fullBox.h"
          vector-effect="non-scaling-stroke"
        />
        <line
          v-for="gy in gridLines.ys"
          :key="`gy-${gy}`"
          :x1="fullBox.x"
          :y1="gy"
          :x2="fullBox.x + fullBox.w"
          :y2="gy"
          vector-effect="non-scaling-stroke"
        />
      </g>

      <!-- Ghost of the whole pattern -->
      <g data-ghost fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.22">
        <path
          v-for="(seg, idx) in ghostSegments.left"
          :key="`gl-${idx}`"
          :d="seg.pathD"
          :stroke="COLORS.left.stroke"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
        <path
          v-for="(seg, idx) in ghostSegments.right"
          :key="`gr-${idx}`"
          :d="seg.pathD"
          :stroke="COLORS.right.stroke"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
      </g>

      <!-- Phase numbers where each phase starts -->
      <g data-phase-markers>
        <g
          v-for="m in visiblePhaseMarkers"
          :key="`pm-${m.n}`"
          :data-phase-marker="m.n"
          :opacity="m.active ? 1 : m.done ? 0.55 : 0.8"
        >
          <circle
            :cx="m.x"
            :cy="m.y"
            :r="m.r"
            :fill="m.active ? '#0f172a' : '#ffffff'"
            stroke="#0f172a"
            stroke-width="1.4"
            vector-effect="non-scaling-stroke"
          />
          <text
            :x="m.x"
            :y="m.y + m.r * 0.42"
            text-anchor="middle"
            :font-size="m.r * 1.2"
            font-weight="700"
            :fill="m.active ? '#ffffff' : '#0f172a'"
          >
            {{ m.n }}
          </text>
        </g>
      </g>

      <!-- Live tracing -->
      <g
        v-for="side in (['left', 'right'] as const)"
        :key="`trace-${side}`"
        :data-trace="side"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path
          v-for="(seg, idx) in liveSegments[side]"
          :key="`${side}-seg-${idx}`"
          :d="seg.pathD"
          :stroke="COLORS[side].stroke"
          :stroke-width="segmentStyle(seg).width"
          :stroke-opacity="segmentStyle(seg).opacity"
          :stroke-dasharray="segmentStyle(seg).dash"
          :vector-effect="segmentStyle(seg).scaling ? undefined : 'non-scaling-stroke'"
          :data-edge="seg.edge"
          :data-on-ice="String(seg.onIce)"
          :data-skid="seg.skid ? 'true' : undefined"
        />
      </g>

      <!-- Toe-pick strikes -->
      <template v-for="side in (['left', 'right'] as const)" :key="`tp-${side}`">
        <g v-for="(pt, idx) in toepicks[side]" :key="`${side}-tp-${idx}`" :data-toepick="side">
          <path
            :d="toepickStarPath(pt.x, pt.y)"
            :fill="COLORS[side].stroke"
            fill-opacity="0.25"
            :stroke="COLORS[side].stroke"
            stroke-width="1.3"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </template>

      <!-- Body (top view): light outline of shoulders + head with nose, hip line, travel arrow -->
      <g v-if="bodyView" data-body>
        <circle
          v-if="bodyView.shadow"
          :cx="bodyView.shadow.cx"
          :cy="bodyView.shadow.cy"
          :r="bodyView.shadow.r"
          fill="#0f172a"
          :fill-opacity="bodyView.shadow.opacity"
        />
        <g v-if="bodyView.travelTransform" :transform="bodyView.travelTransform" data-travel-arrow>
          <line x1="30" y1="0" x2="44" y2="0" stroke="#16a34a" stroke-width="3" stroke-linecap="round" />
          <path d="M 42 -6 L 54 0 L 42 6 Z" fill="#16a34a" />
        </g>
        <g :transform="bodyView.hipTransform" data-hips>
          <line x1="0" y1="-15" x2="0" y2="15" stroke="#334155" stroke-width="2" stroke-linecap="round" stroke-opacity="0.55" vector-effect="non-scaling-stroke" />
        </g>
        <g :transform="bodyView.shoulderTransform" data-shoulders>
          <rect x="-7" y="-24" width="14" height="48" rx="7" fill="#ffffff" fill-opacity="0.35" stroke="#334155" stroke-width="1.6" stroke-opacity="0.7" vector-effect="non-scaling-stroke" />
          <path d="M 8 -4 L 15 0 L 8 4 Z" fill="#334155" fill-opacity="0.8" />
          <circle cx="0" cy="0" r="8" fill="#fde2cf" stroke="#334155" stroke-width="1.4" vector-effect="non-scaling-stroke" />
        </g>
      </g>

      <!-- Skates -->
      <template v-for="skate in skates" :key="`skate-${skate.side}`">
        <ellipse
          v-if="skate.present && skate.shadow"
          :cx="skate.shadow.cx"
          :cy="skate.shadow.cy"
          :rx="skate.shadow.rx"
          :ry="skate.shadow.ry"
          fill="#0f172a"
          :fill-opacity="skate.shadow.opacity"
        />
        <g
          v-if="skate.present"
          :data-skate="skate.side"
          :transform="skate.transform"
          :data-on-ice="String(skate.pose.onIce)"
          :data-edge="skate.pose.edge"
        >
          <!-- blade (runner) -->
          <line
            x1="-17"
            y1="0"
            x2="17"
            y2="0"
            stroke="#475569"
            stroke-width="2"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
          <!-- boot -->
          <path
            d="M -15 -4.2 C -15.8 -2.5 -15.8 2.5 -15 4.2 L -4 5 C 3 6.2 9 5.8 12.5 3.6 C 14.6 2.2 14.6 -2.2 12.5 -3.6 C 9 -5.8 3 -6.2 -4 -5 Z"
            :fill="COLORS[skate.side].fill"
            :fill-opacity="skate.fillOpacity"
            :stroke="COLORS[skate.side].stroke"
            stroke-width="2"
            :stroke-dasharray="skate.pose.onIce ? undefined : '4 3'"
            vector-effect="non-scaling-stroke"
          />
          <!-- toe pick teeth at the front -->
          <path d="M 15 -1.6 L 18.5 0 L 15 1.6 Z" :fill="skate.pose.edge === 'toepick' ? '#dc2626' : '#475569'" />
          <!-- active edge dot -->
          <circle
            v-if="skate.edgeDotY !== null && skate.pose.onIce"
            cx="2"
            :cy="skate.edgeDotY"
            r="2.4"
            :fill="COLORS[skate.side].stroke"
            stroke="#fff"
            stroke-width="0.8"
          />
        </g>
        <g v-if="skate.present" :transform="skate.textTransform" pointer-events="none">
          <text
            x="0"
            y="3.4"
            text-anchor="middle"
            font-size="9.5"
            font-weight="800"
            :fill="COLORS[skate.side].stroke"
            stroke="#fff"
            stroke-width="2.4"
            paint-order="stroke"
          >
            {{ COLORS[skate.side].label }}
          </text>
        </g>
      </template>

      <!-- Scale bar -->
      <g v-if="scaleBar" data-scale-bar>
        <line
          :x1="scaleBar.x"
          :y1="scaleBar.y"
          :x2="scaleBar.x + scaleBar.len"
          :y2="scaleBar.y"
          stroke="#0f172a"
          stroke-width="2.5"
          vector-effect="non-scaling-stroke"
        />
        <text :x="scaleBar.x + scaleBar.len / 2" :y="scaleBar.y - scaleBar.font * 0.5" text-anchor="middle" :font-size="scaleBar.font" fill="#0f172a">
          1 m
        </text>
      </g>
    </svg>

    <!-- Minimap of the whole pattern while following the skater -->
    <svg
      v-if="following"
      data-minimap
      :viewBox="`${fullBox.x} ${fullBox.y} ${fullBox.w} ${fullBox.h}`"
      class="pointer-events-none absolute right-2 top-2 w-28 rounded-md border border-sky-200 bg-white/85 shadow-sm sm:w-36"
      aria-hidden="true"
    >
      <path
        v-for="(seg, idx) in ghostSegments.left"
        :key="`ml-${idx}`"
        :d="seg.pathD"
        fill="none"
        :stroke="COLORS.left.stroke"
        stroke-opacity="0.5"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <path
        v-for="(seg, idx) in ghostSegments.right"
        :key="`mr-${idx}`"
        :d="seg.pathD"
        fill="none"
        :stroke="COLORS.right.stroke"
        stroke-opacity="0.5"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
      <rect
        :x="viewBox.x"
        :y="viewBox.y"
        :width="viewBox.w"
        :height="viewBox.h"
        fill="#0ea5e9"
        fill-opacity="0.08"
        stroke="#0369a1"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  </div>
</template>
