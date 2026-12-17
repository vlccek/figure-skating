// Dev contact sheet of builder-made footwork animations (edges, skids, body, skates).
// usage: bun scripts/footwork-preview.ts <out.html> [trickId,...]
// then e.g.: google-chrome-stable --headless=new --screenshot=out.png --window-size=1300,1500 out.html
import { buildFootworkAnimation, type MoveSpec } from '../src/utils/footworkBuilder.ts'
import { BASICS_MOVES } from '../src/data/footwork/moves/basics.ts'
import { FIGURE_MOVES } from '../src/data/footwork/moves/figure.ts'
import { FREESTYLE_MOVES } from '../src/data/footwork/moves/freestyle.ts'
import type { FootKeyframe } from '../src/types/footwork.ts'

const out = process.argv[2]!
const only = process.argv[3]?.split(',')
const all: MoveSpec[] = [...BASICS_MOVES, ...FIGURE_MOVES, ...FREESTYLE_MOVES]
const EDGE_COL: Record<string, string> = { outside: '#7c3aed', inside: '#059669', flat: '#64748b', toepick: '#dc2626', air: '#94a3b8' }
const FOOT_COL = { L: '#0284c7', R: '#ea580c' }

function at<T extends { t: number }>(arr: T[], t: number): T {
  let best = arr[0]!
  for (const a of arr) if (a.t <= t) best = a
  return best
}

const html: string[] = ['<html><body style="margin:0;font:12px sans-serif;background:#fff"><div style="display:flex;flex-wrap:wrap">']
for (const spec of all) {
  if (only && !only.includes(spec.trickId)) continue
  const a = buildFootworkAnimation(spec)
  const { width: w, height: h } = a.viewBox
  const W = 620
  let s = `<div style="width:${W}px;margin:4px;border:1px solid #ccc"><b>${spec.trickId}</b> ${w}×${h}cm ${a.durationSec}s<br/>`
  // edge timeline
  for (const [side, kfs] of [['L', a.leftFoot], ['R', a.rightFoot]] as const) {
    s += `<div style="display:flex;height:8px;margin:1px 0"><span style="width:14px;font-size:8px">${side}</span>`
    let run = { e: '', n: 0 }
    const flush = () => { if (run.n) s += `<span style="flex:${run.n};background:${EDGE_COL[run.e.split('|')[0]!]};opacity:${run.e.includes('skid') ? 0.4 : 1};border-right:1px solid #fff" title="${run.e}"></span>` }
    for (const k of kfs) { const e = `${k.edge}|${k.direction}${k.skid ? '|skid' : ''}`; if (e !== run.e) { flush(); run = { e, n: 0 } } run.n++ }
    flush()
    s += '</div>'
  }
  const labels: string[] = []
  for (const [side, kfs] of [['L', a.leftFoot], ['R', a.rightFoot]] as const) {
    let prev = ''
    for (const k of kfs) { const e = `${k.edge[0]}${k.direction[0]}${k.skid ? 's' : ''}`; if (e !== prev) { labels.push(`${side}@${k.t.toFixed(2)}:${k.direction}/${k.edge}${k.skid ? '/skid' : ''}`); prev = e } }
  }
  s += `<div style="font-size:9px;color:#555">${labels.join(' · ')}</div>`
  s += `<svg viewBox="0 0 ${w} ${h}" width="${W}" style="background:#f0f9ff">`
  for (let gx = 100; gx < w; gx += 100) s += `<line x1="${gx}" y1="0" x2="${gx}" y2="${h}" stroke="#dbeafe"/>`
  for (let gy = 100; gy < h; gy += 100) s += `<line x1="0" y1="${gy}" x2="${w}" y2="${gy}" stroke="#dbeafe"/>`
  for (const [side, kfs] of [['L', a.leftFoot], ['R', a.rightFoot]] as const) {
    for (let i = 1; i < kfs.length; i++) {
      const p = kfs[i - 1]!, q = kfs[i]!
      if (!p.onIce) { s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="3 4"/>`; continue }
      if (p.skid) { s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${FOOT_COL[side]}" stroke-opacity="0.25" stroke-width="14"/>`; continue }
      s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${EDGE_COL[p.edge]}" stroke-width="${p.edge === 'outside' ? 4 : 2.5}"/>`
    }
  }
  const body = a.body!
  const N = 10
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const b = at(body, t)
    const op = 0.25 + 0.75 * (i / N)
    const sh = b.shoulderDeg * Math.PI / 180
    const hp = b.hipDeg * Math.PI / 180
    const r = 22
    s += `<g opacity="${op}"><line x1="${b.x - Math.sin(sh) * -r}" y1="${b.y - Math.cos(sh) * r}" x2="${b.x + Math.sin(sh) * -r}" y2="${b.y + Math.cos(sh) * r}" stroke="#334155" stroke-width="3"/>`
    s += `<line x1="${b.x}" y1="${b.y}" x2="${b.x + Math.cos(hp) * 16}" y2="${b.y + Math.sin(hp) * 16}" stroke="#334155" stroke-width="2"/><circle cx="${b.x}" cy="${b.y}" r="3" fill="#334155"/>`
    s += `<text x="${b.x + 4}" y="${b.y - 6}" font-size="9">${i}</text></g>`
    for (const [side, kfs] of [['L', a.leftFoot], ['R', a.rightFoot]] as const) {
      const k: FootKeyframe = at(kfs, t)
      s += `<g transform="translate(${k.x},${k.y}) rotate(${k.angleDeg})" opacity="${op}"><path d="M -14 -4 L 12 -4 L 16 0 L 12 4 L -14 4 Z" fill="${k.onIce ? '#fff' : 'none'}" stroke="${FOOT_COL[side]}" stroke-width="1.5" ${k.onIce ? '' : 'stroke-dasharray="2 2"'}/></g>`
    }
  }
  html.push(s + '</svg></div>')
}
html.push('</div></body></html>')
await Bun.write(out, html.join(''))
