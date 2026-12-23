import { useRef } from 'react'
import { Crown, HandHeart, Plus, Heart, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NODE } from '@/lib/layout'
import { fullName, lifeSummary, photoUrl, type Person } from '@/lib/types'

export type NodeState = 'normal' | 'hovered' | 'dimmed' | 'focused'

interface Props {
  person: Person
  x: number
  y: number
  depth: number
  state: NodeState
  isMatch: boolean
  showActions: boolean
  editMode: boolean
  onHover: (id: number | null) => void
  onOpen: (p: Person) => void
  onDoubleClick: (p: Person) => void
  onAddChild: (p: Person) => void
  onAddParent: (p: Person) => void
  onAddSpouse: (p: Person) => void
  onDelete: (p: Person) => void
}

const ringByGender = {
  male: 'from-sky-300 via-sky-500 to-indigo-600 shadow-sky-500/40',
  female: 'from-rose-300 via-pink-500 to-fuchsia-600 shadow-pink-500/40',
  unknown: 'from-amber-200 via-amber-400 to-orange-500 shadow-amber-400/40',
} as const

const fillByGender = {
  male: 'from-sky-800 to-indigo-950 text-sky-100',
  female: 'from-pink-800 to-fuchsia-950 text-pink-100',
  unknown: 'from-amber-800 to-stone-900 text-amber-100',
} as const

export function PersonNode({
  person: p,
  x,
  y,
  depth,
  state,
  isMatch,
  showActions,
  editMode,
  onHover,
  onOpen,
  onDoubleClick,
  onAddChild,
  onAddParent,
  onAddSpouse,
  onDelete,
}: Props) {
  const isAncestor = p.kind === 'ancestor'
  const name = fullName(p)
  const life = lifeSummary(p)
  const clickTimer = useRef<number | null>(null)
  const initial = p.nameUnknown ? '?' : (p.firstName.trim()[0] ?? '?').toUpperCase()

  return (
    <div
      className={cn(
        'absolute transition-[filter,opacity,transform] duration-300 ease-out motion-reduce:transition-none',
        state === 'dimmed' && 'opacity-40 blur-[2.5px] saturate-50',
        (state === 'hovered' || state === 'focused') && 'z-30',
      )}
      style={{ left: x - NODE / 2, top: y - NODE / 2, width: NODE }}
      data-person-id={p.id}
    >
      <div
        className="node-pop motion-reduce:animate-none"
        style={{ animationDelay: `${depth * 140 + 120}ms` }}
      >
        <button
          type="button"
          aria-label={`${name}${p.occupation ? `, ${p.occupation}` : ''}`}
          className={cn(
            'group relative block rounded-full outline-none focus-visible:ring-4 focus-visible:ring-amber-300/70',
            'transition-transform duration-300 ease-out motion-reduce:transition-none',
            state === 'hovered' && 'scale-[1.14]',
            state === 'focused' && 'scale-[1.2]',
          )}
          style={{ width: NODE, height: NODE }}
          onMouseEnter={() => onHover(p.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(p.id)}
          onBlur={() => onHover(null)}
          onClick={(e) => {
            e.stopPropagation()
            if (e.detail > 1) return
            if (!editMode) return onOpen(p)
            // In edit mode wait briefly so a double-click can show the (+) actions instead.
            clickTimer.current = window.setTimeout(() => onOpen(p), 260)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            if (clickTimer.current) window.clearTimeout(clickTimer.current)
            onDoubleClick(p)
          }}
        >
          {(state === 'focused' || isMatch) && (
            <span className="pointer-events-none absolute -inset-3 rounded-full border-2 border-amber-300/80 pulse-ring motion-reduce:animate-none" />
          )}
          {isAncestor ? (
            <span className="ancestor-orb absolute inset-0 grid place-items-center rounded-full">
              <span className="font-display text-4xl font-bold text-amber-100/90 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]">
                ?
              </span>
            </span>
          ) : (
            <span
              className={cn(
                'absolute inset-0 rounded-full bg-gradient-to-br p-[3px] shadow-lg',
                ringByGender[p.gender],
                state === 'hovered' && 'shadow-2xl',
              )}
            >
              <span
                className={cn(
                  'relative grid size-full place-items-center overflow-hidden rounded-full bg-gradient-to-br ring-2 ring-black/40',
                  fillByGender[p.gender],
                  p.deceased && 'grayscale-[0.55]',
                )}
              >
                {p.photoKey ? (
                  <img
                    src={photoUrl(p.photoKey, 168)}
                    alt=""
                    className="size-full object-cover"
                    loading="lazy"
                    draggable={false}
                  />
                ) : (
                  <span className="font-display text-3xl font-semibold">{initial}</span>
                )}
              </span>
            </span>
          )}

          {p.isHead && (
            <span
              className="crown-bob absolute -top-5 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 text-amber-950 shadow-lg shadow-amber-500/50 ring-2 ring-amber-950/40 motion-reduce:animate-none"
              title="Current head of the family"
            >
              <Crown className="size-4" strokeWidth={2.5} />
            </span>
          )}
          {p.deceased && !isAncestor && (
            <span
              className="absolute -right-2 -bottom-1 rounded-md border border-stone-400/50 bg-gradient-to-b from-stone-300 to-stone-500 px-1.5 py-px font-display text-[10px] font-bold tracking-widest text-stone-900 shadow-md"
              title="Deceased — rest in peace"
            >
              RIP
            </span>
          )}
          {(p.singleParent || p.adopted) && (
            <span
              className="absolute -left-2 -bottom-1 grid size-7 place-items-center rounded-full bg-gradient-to-b from-violet-300 to-violet-600 text-white shadow-lg shadow-violet-500/40 ring-2 ring-black/30"
              title={p.singleParent ? 'Single parent — honoured' : 'Adopted — chosen family'}
            >
              {p.singleParent ? <HandHeart className="size-4" /> : <Heart className="size-3.5 fill-current" />}
            </span>
          )}
        </button>

        <div className="pointer-events-none absolute top-full left-1/2 mt-2 w-[150px] -translate-x-1/2 text-center">
          <p
            className={cn(
              'truncate font-display text-[15px] leading-tight font-semibold text-amber-50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]',
              p.nameUnknown && 'italic text-amber-50/70',
            )}
          >
            {isAncestor ? 'Unknown roots' : name}
          </p>
          {!isAncestor && (p.nickname || p.occupation) && (
            <p className="truncate text-[11px] text-amber-100/60 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {p.nickname ? `“${p.nickname}”` : p.occupation}
            </p>
          )}
        </div>
      </div>

      {state === 'hovered' && (
        <div className="hover-card pointer-events-none absolute bottom-full left-1/2 mb-5 w-60 -translate-x-1/2 rounded-xl border border-amber-200/20 bg-stone-950/90 p-3 text-left shadow-2xl shadow-black/60 backdrop-blur-md motion-reduce:animate-none">
          <p className="font-display text-base leading-tight font-semibold text-amber-50">
            {isAncestor ? 'Unknown ancestor' : name}
          </p>
          {isAncestor ? (
            <p className="mt-1 text-xs text-amber-100/60">
              The roots of the family, believed but not known by name.
            </p>
          ) : (
            <>
              {p.occupation && <p className="mt-1 text-xs text-amber-100/80">{p.occupation}</p>}
              {life && (
                <p className={cn('mt-1 text-xs', p.deceased ? 'text-stone-300' : 'text-emerald-300')}>
                  {p.deceased ? '✝ ' : '● '}
                  {life}
                </p>
              )}
              {p.deceased && !life && <p className="mt-1 text-xs text-stone-300">✝ Deceased</p>}
            </>
          )}
        </div>
      )}

      {showActions && editMode && (
        <div className="absolute top-1/2 left-1/2 z-40">
          <ActionBubble
            label={isAncestor ? 'Add a known descendant' : 'Add child'}
            className="action-pop-down"
            style={{ transform: 'translate(-50%, 58px)' }}
            onClick={() => onAddChild(p)}
          />
          {p.kind !== 'spouse' && (
            <ActionBubble
              label="Add parent"
              className="action-pop-left"
              style={{ transform: 'translate(-100%, -50%)' }}
              onClick={() => onAddParent(p)}
            />
          )}
          {p.kind === 'member' && (
            <ActionBubble
              label="Add spouse"
              className="action-pop-right"
              heart
              style={{ transform: 'translate(52px, -50%)' }}
              onClick={() => onAddSpouse(p)}
            />
          )}
          <ActionBubble
            label="Delete this person"
            className="action-pop-down"
            danger
            style={{ transform: 'translate(-50%, 96px)' }}
            onClick={() => onDelete(p)}
          />
        </div>
      )}
    </div>
  )
}

function ActionBubble({
  label,
  onClick,
  className,
  style,
  heart,
  danger,
}: {
  label: string
  onClick: () => void
  className?: string
  style?: React.CSSProperties
  heart?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      className={cn(
        'absolute top-0 left-0 flex items-center gap-1 rounded-full bg-gradient-to-b from-emerald-300 to-emerald-600 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-emerald-950 shadow-lg shadow-emerald-500/40 ring-2 ring-black/30 transition hover:brightness-110',
        heart && 'from-pink-300 to-pink-600 text-pink-950 shadow-pink-500/40',
        danger && 'from-red-400 to-red-700 text-red-50 shadow-red-600/50',
        className,
      )}
      style={style}
    >
      {danger ? <Trash2 className="size-3.5" strokeWidth={2.5} /> : <Plus className="size-3.5" strokeWidth={3} />}
      {label}
    </button>
  )
}
