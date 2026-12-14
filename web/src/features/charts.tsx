import { useId } from 'react'

interface Point {
  label: string
  value: number | null
}

const W = 600
const H = 200
const PAD = { l: 36, r: 24, t: 12, b: 28 }

/** `banded` gives every point its own slot (bars have width); otherwise the ends sit on the plot edges (lines). */
function frame(points: Point[], max: number, banded = false) {
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const x = (i: number) =>
    banded ? PAD.l + ((i + 0.5) / points.length) * iw : PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  return { x, y, ih, iw }
}

function Axes({ points, max, fmt, y, x }: { points: Point[]; max: number; fmt: (n: number) => string; y: (v: number) => number; x: (i: number) => number }) {
  return (
    <>
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(max * t)} y2={y(max * t)} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : '3 4'} />
          <text x={PAD.l - 6} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt(max * t)}</text>
        </g>
      ))}
      {points.map((p, i) =>
        // Count back from the newest point so it is always labelled without crowding its neighbour.
        (points.length - 1 - i) % Math.ceil(points.length / 6) === 0 ? (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{p.label}</text>
        ) : null,
      )}
    </>
  )
}

/** Line chart of 0–1 ratios. Gaps (null) break the line. Includes a text alternative. */
export function LineChart({ points, summary }: { points: Point[]; summary: string }) {
  const id = useId()
  const { x, y } = frame(points, 1)
  const segs: string[] = []
  let cur = ''
  points.forEach((p, i) => {
    if (p.value === null) {
      if (cur) segs.push(cur)
      cur = ''
    } else cur += `${cur ? 'L' : 'M'}${x(i)},${y(p.value)}`
  })
  if (cur) segs.push(cur)
  const first = points.findIndex((p) => p.value !== null)
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} className="h-auto w-full">
        <title id={id}>{summary}</title>
        <Axes points={points} max={1} fmt={(n) => `${Math.round(n * 100)}%`} x={x} y={y} />
        {segs.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
        {points.map((p, i) => p.value !== null && <circle key={i} cx={x(i)} cy={y(p.value)} r="4" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2"><title>{`${p.label}: ${Math.round(p.value * 100)}%`}</title></circle>)}
        {first === -1 && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="13" fill="var(--muted)">No revisions in this period yet</text>}
      </svg>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}

export function BarChart({ points, summary }: { points: Point[]; summary: string }) {
  const id = useId()
  const top = Math.max(4, ...points.map((p) => p.value ?? 0))
  const max = Math.ceil(top / 4) * 4
  const { x, y, iw } = frame(points, max, true)
  const bw = Math.min(28, (iw / points.length) * 0.6)
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} className="h-auto w-full">
        <title id={id}>{summary}</title>
        <Axes points={points} max={max} fmt={(n) => String(Math.round(n))} x={x} y={y} />
        {points.map((p, i) => (p.value ? <rect key={i} x={x(i) - bw / 2} y={y(p.value)} width={bw} height={y(0) - y(p.value)} rx="5" fill="var(--accent)" opacity="0.9"><title>{`${p.label}: ${p.value}`}</title></rect> : null))}
      </svg>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}
