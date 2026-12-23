import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GROUND_Y, NODE, ROW, type TreeLayout } from '@/lib/layout'
import type { Gender, Person } from '@/lib/types'
import { PersonNode, type NodeState } from './PersonNode'

export interface TreeCanvasHandle {
  flyTo: (id: number, opts?: { pulse?: boolean }) => void
  fit: () => void
  zoomBy: (factor: number) => void
}

interface Props {
  layout: TreeLayout
  editMode: boolean
  genderFilter: Gender | 'all'
  matches: Set<number>
  onOpen: (p: Person) => void
  onAddChild: (p: Person) => void
  onAddParent: (p: Person) => void
  onAddSpouse: (p: Person) => void
  onDelete: (p: Person) => void
}

interface View {
  x: number
  y: number
  k: number
}

const GROUND_TOP = GROUND_Y - 330
const GROUND_H = 470
const TILE_W = Math.round((GROUND_H * 1493) / 640)
const MIN_K = 0.2
const MAX_K = 2.2

function rootPath(f: { x: number; y: number }, t: { x: number; y: number }) {
  const dy = t.y - f.y
  // A slight organic wobble so lines read as roots rather than wires.
  const wob = ((f.x * 7 + t.x * 13) % 23) - 11
  return `M ${f.x} ${f.y} C ${f.x + wob} ${f.y + dy * 0.55}, ${t.x - wob} ${t.y - dy * 0.5}, ${t.x} ${t.y}`
}

export const TreeCanvas = forwardRef<TreeCanvasHandle, Props>(function TreeCanvas(
  { layout, editMode, genderFilter, matches, onOpen, onAddChild, onAddParent, onAddSpouse, onDelete },
  ref,
) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.8 })
  const viewRef = useRef(view)
  viewRef.current = view
  const [animating, setAnimating] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const [actionsFor, setActionsFor] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const timers = useRef<number[]>([])
  const drag = useRef<{ px: number; py: number; vx: number; vy: number; moved: boolean } | null>(null)

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  const animateTo = useCallback((v: View, ms: number) => {
    setAnimating(true)
    document.documentElement.style.setProperty('--fly-ms', `${ms}ms`)
    setView(v)
  }, [])

  const fit = useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    const { minX, maxX, maxY } = layout.bounds
    const w = maxX - minX + 260
    const h = maxY - GROUND_TOP + 160
    const k = Math.min(1, Math.max(MIN_K, Math.min(el.clientWidth / w, el.clientHeight / h)))
    clearTimers()
    animateTo(
      {
        k,
        x: el.clientWidth / 2 - ((minX + maxX) / 2) * k,
        y: Math.max(20, (el.clientHeight - h * k) / 2) - (GROUND_TOP + 40) * k,
      },
      900,
    )
    timers.current.push(window.setTimeout(() => setAnimating(false), 950))
  }, [layout, animateTo])

  const flyTo = useCallback(
    (id: number, opts?: { pulse?: boolean }) => {
      const el = viewportRef.current
      const node = layout.nodes.get(id)
      if (!el || !node) return
      clearTimers()
      const cur = viewRef.current
      const vw = el.clientWidth
      const vh = el.clientHeight
      const targetK = Math.min(MAX_K, Math.max(1.05, cur.k))
      const target = { k: targetK, x: vw / 2 - node.x * targetK, y: vh / 2 - node.y * targetK }
      // Current world-centre, to decide whether a "zoom out, swoop in" hop is worth it.
      const cx = (vw / 2 - cur.x) / cur.k
      const cy = (vh / 2 - cur.y) / cur.k
      const dist = Math.hypot(node.x - cx, node.y - cy)
      setFocused(id)
      if (dist > 500) {
        const midK = Math.max(MIN_K, Math.min(cur.k, 0.55) * 0.85)
        const mx = (cx + node.x) / 2
        const my = (cy + node.y) / 2
        animateTo({ k: midK, x: vw / 2 - mx * midK, y: vh / 2 - my * midK }, 650)
        timers.current.push(window.setTimeout(() => animateTo(target, 850), 660))
        timers.current.push(window.setTimeout(() => setAnimating(false), 1560))
      } else {
        animateTo(target, 800)
        timers.current.push(window.setTimeout(() => setAnimating(false), 850))
      }
      if (opts?.pulse !== false) {
        timers.current.push(window.setTimeout(() => setFocused((f) => (f === id ? null : f)), 4200))
      }
    },
    [layout, animateTo],
  )

  useImperativeHandle(
    ref,
    () => ({
      flyTo,
      fit,
      zoomBy: (factor: number) => {
        const el = viewportRef.current
        if (!el) return
        const cur = viewRef.current
        const k = Math.min(MAX_K, Math.max(MIN_K, cur.k * factor))
        const cx = el.clientWidth / 2
        const cy = el.clientHeight / 2
        animateTo({ k, x: cx - ((cx - cur.x) / cur.k) * k, y: cy - ((cy - cur.y) / cur.k) * k }, 350)
        timers.current.push(window.setTimeout(() => setAnimating(false), 380))
      },
    }),
    [flyTo, fit, animateTo],
  )

  // Fit once on first paint.
  const didFit = useRef(false)
  useLayoutEffect(() => {
    if (didFit.current || !viewportRef.current) return
    didFit.current = true
    const el = viewportRef.current
    const { minX, maxX, maxY } = layout.bounds
    const w = maxX - minX + 260
    const h = maxY - GROUND_TOP + 160
    const k = Math.min(1, Math.max(MIN_K, Math.min(el.clientWidth / w, el.clientHeight / h)))
    setView({
      k,
      x: el.clientWidth / 2 - ((minX + maxX) / 2) * k,
      y: Math.max(20, (el.clientHeight - h * k) / 2) - (GROUND_TOP + 40) * k,
    })
  }, [layout])

  useEffect(() => () => clearTimers(), [])

  // Wheel zoom around the cursor.
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setAnimating(false)
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      setView((cur) => {
        if (e.ctrlKey || !e.shiftKey) {
          const k = Math.min(MAX_K, Math.max(MIN_K, cur.k * Math.exp(-e.deltaY * 0.0015)))
          return { k, x: px - ((px - cur.x) / cur.k) * k, y: py - ((py - cur.y) / cur.k) * k }
        }
        return { ...cur, x: cur.x - e.deltaX - e.deltaY }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const highlightChain = useMemo(() => {
    const id = hovered ?? focused
    return id != null ? new Set(layout.lineage(id)) : new Set<number>()
  }, [hovered, focused, layout])

  const nodes = [...layout.nodes.values()]
  const { minX, maxX, maxY } = layout.bounds
  const groundLeft = Math.floor((minX - 2400) / TILE_W) * TILE_W
  const groundWidth = maxX - groundLeft + 2400
  const soilBottom = maxY + ROW * 2

  const stateFor = (p: Person): NodeState => {
    if (focused === p.id && hovered == null) return 'focused'
    if (hovered === p.id) return 'hovered'
    if (hovered != null) return 'dimmed'
    if (genderFilter !== 'all' && (p.kind === 'ancestor' || p.gender !== genderFilter)) return 'dimmed'
    return 'normal'
  }

  const ancestors = nodes.filter((n) => n.person.kind === 'ancestor')

  return (
    <div
      ref={viewportRef}
      className={cn(
        'relative size-full touch-none overflow-hidden bg-[#120c08] select-none',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
      )}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        clearTimers()
        setAnimating(false)
        setDragging(true)
        drag.current = { px: e.clientX, py: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y, moved: false }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const dx = e.clientX - d.px
        const dy = e.clientY - d.py
        if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true
        setView((cur) => ({ ...cur, x: d.vx + dx, y: d.vy + dy }))
      }}
      onPointerUp={() => {
        if (drag.current && !drag.current.moved) setActionsFor(null)
        drag.current = null
        setDragging(false)
      }}
      onPointerCancel={() => {
        drag.current = null
        setDragging(false)
      }}
    >
      <div
        className={cn('absolute top-0 left-0 origin-top-left will-change-transform', animating && 'fly')}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
      >
        {/* Sky above the ground */}
        <div
          className="absolute"
          style={{
            left: groundLeft,
            width: groundWidth,
            top: GROUND_TOP - 1600,
            height: 1620,
            background: 'linear-gradient(to bottom, #0c1424 0%, #3b3552 55%, #e7b98a 100%)',
          }}
        />
        {/* Underground soil */}
        <div
          className="absolute"
          style={{
            left: groundLeft,
            width: groundWidth,
            top: GROUND_TOP + GROUND_H - 40,
            height: soilBottom - (GROUND_TOP + GROUND_H) + 40,
            backgroundImage:
              'linear-gradient(to bottom, rgba(18,12,8,0.15), rgba(10,6,4,0.75)), url(/img/soil.jpg)',
            backgroundSize: 'auto, 512px 512px',
          }}
        />
        {/* The ground: grass and topsoil cross-section */}
        <div
          className="absolute"
          style={{
            left: groundLeft,
            width: groundWidth,
            top: GROUND_TOP,
            height: GROUND_H,
            backgroundImage: 'url(/img/ground.jpg)',
            backgroundSize: `${TILE_W}px ${GROUND_H}px`,
            backgroundRepeat: 'repeat-x',
            maskImage: 'linear-gradient(to bottom, black 88%, transparent)',
          }}
        />

        <svg
          className="pointer-events-none absolute overflow-visible"
          style={{ left: 0, top: 0, width: 1, height: 1 }}
          aria-hidden
        >
          <defs>
            <linearGradient id="bark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c08a55" />
              <stop offset="1" stopColor="#7a4e2a" />
            </linearGradient>
            <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fde68a" />
              <stop offset="1" stopColor="#c4b5fd" />
            </linearGradient>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Fine rootlets around each ground ancestor */}
          {ancestors.map((a) => (
            <g key={`tendril-${a.person.id}`} className="draw-in" style={{ animationDelay: '0ms' }}>
              {[-1, -0.45, 0.4, 1].map((s, i) => (
                <path
                  key={i}
                  pathLength={1}
                  d={`M ${a.x + s * 22} ${a.y + 30} q ${s * 30} 30 ${s * 46} ${60 + i * 6}`}
                  stroke="#9a6b40"
                  strokeOpacity={0.55}
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                />
              ))}
              <path
                pathLength={1}
                d={`M ${a.x} ${a.y - 44} C ${a.x - 6} ${a.y - 80}, ${a.x + 8} ${a.y - 110}, ${a.x} ${a.y - 140}`}
                stroke="#6b8e3a"
                strokeWidth={4}
                fill="none"
                strokeLinecap="round"
              />
            </g>
          ))}

          {layout.links.map((l) => {
            const d = rootPath(l.from, l.to)
            const w = Math.max(3.5, 11 - l.depth * 1.8)
            const lit = highlightChain.has(l.childId) && highlightChain.has(l.parentId)
            const delay = l.depth * 140 + 60
            return (
              <g key={l.id}>
                <path d={d} stroke="#1b110a" strokeWidth={w + 4} strokeOpacity={0.7} fill="none" strokeLinecap="round" className="draw-in" pathLength={1} style={{ animationDelay: `${delay}ms` }} />
                <path
                  d={d}
                  pathLength={1}
                  fill="none"
                  strokeLinecap="round"
                  stroke={l.style === 'blood' ? 'url(#bark)' : 'url(#gold)'}
                  strokeWidth={w}
                  className={l.style === 'adopted' ? 'fade-in' : 'draw-in'}
                  strokeDasharray={l.style === 'adopted' ? '0.03 0.025' : undefined}
                  style={{ animationDelay: `${delay}ms` }}
                />
                {l.style === 'single' && (
                  <path d={d} pathLength={1} fill="none" stroke="#e9d5ff" strokeOpacity={0.5} strokeWidth={1.5} strokeLinecap="round" className="draw-in" style={{ animationDelay: `${delay + 200}ms` }} />
                )}
                {lit && (
                  <path
                    d={d}
                    pathLength={1}
                    fill="none"
                    stroke="#fcd34d"
                    strokeWidth={Math.max(3, w * 0.6)}
                    strokeLinecap="round"
                    filter="url(#glow)"
                    className="sap-flow motion-reduce:animate-none"
                  />
                )}
              </g>
            )
          })}

          {layout.marriages.map((m) => {
            const lit = highlightChain.has(m.spouseId)
            const d =
              m.index === 0
                ? `M ${m.a.x + NODE / 2} ${m.a.y} L ${m.b.x - NODE / 2} ${m.b.y}`
                : `M ${m.a.x} ${m.a.y - NODE / 2} Q ${(m.a.x + m.b.x) / 2} ${m.a.y - 120 - m.index * 14} ${m.b.x} ${m.b.y - NODE / 2}`
            return (
              <path
                key={m.id}
                d={d}
                pathLength={1}
                fill="none"
                stroke={lit ? '#fcd34d' : '#f9a8d4'}
                strokeOpacity={lit ? 1 : 0.75}
                strokeWidth={3}
                strokeDasharray={m.index === 0 ? undefined : '0.02 0.015'}
                strokeLinecap="round"
                className={m.index === 0 ? 'draw-in' : 'fade-in'}
                style={{ animationDelay: `${m.a.y / ROW * 140 + 200}ms` }}
              />
            )
          })}
        </svg>

        {layout.marriages
          .filter((m) => m.index === 0)
          .map((m) => (
            <span
              key={`h-${m.id}`}
              className="node-pop absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-pink-950/90 text-pink-300 ring-1 ring-pink-300/50"
              style={{ left: (m.a.x + m.b.x) / 2, top: m.a.y, animationDelay: '400ms' }}
            >
              <Heart className="size-3 fill-current" />
            </span>
          ))}

        {nodes.map((n) => (
          <PersonNode
            key={n.person.id}
            person={n.person}
            x={n.x}
            y={n.y}
            depth={n.depth}
            state={stateFor(n.person)}
            isMatch={matches.has(n.person.id)}
            showActions={actionsFor === n.person.id}
            editMode={editMode}
            onHover={setHovered}
            onOpen={(p) => {
              setActionsFor(null)
              onOpen(p)
            }}
            onDoubleClick={(p) => {
              if (editMode) setActionsFor((cur) => (cur === p.id ? null : p.id))
              else onOpen(p)
            }}
            onAddChild={(p) => {
              setActionsFor(null)
              onAddChild(p)
            }}
            onAddParent={(p) => {
              setActionsFor(null)
              onAddParent(p)
            }}
            onAddSpouse={(p) => {
              setActionsFor(null)
              onAddSpouse(p)
            }}
            onDelete={(p) => {
              setActionsFor(null)
              onDelete(p)
            }}
          />
        ))}
      </div>
    </div>
  )
})
