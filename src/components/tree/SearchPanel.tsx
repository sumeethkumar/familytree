import { useState } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { fullName, type Gender, type Person } from '@/lib/types'

export interface SearchQuery {
  firstName: string
  lastName: string
  birthDate: string
  occupation: string
  gender: Gender | 'any'
}

export function matchPeople(people: Person[], q: SearchQuery) {
  const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().trim()
  const first = norm(q.firstName)
  return people.filter((p) => {
    if (p.kind === 'ancestor') return false
    const firsts = [p.firstName, p.nickname].map(norm)
    if (!firsts.some((f) => f.startsWith(first) || f.includes(first))) return false
    if (q.lastName && ![p.lastName, p.maidenName].map(norm).some((l) => l.includes(norm(q.lastName)))) return false
    if (q.birthDate && p.birthDate !== q.birthDate) return false
    if (q.occupation && !norm(p.occupation).includes(norm(q.occupation))) return false
    if (q.gender !== 'any' && p.gender !== q.gender) return false
    return true
  })
}

interface Props {
  open: boolean
  onClose: () => void
  results: Person[] | null
  index: number
  onSearch: (q: SearchQuery) => void
  onStep: (dir: 1 | -1) => void
  onClear: () => void
}

export function SearchPanel({ open, onClose, results, index, onSearch, onStep, onClear }: Props) {
  const [q, setQ] = useState<SearchQuery>({ firstName: '', lastName: '', birthDate: '', occupation: '', gender: 'any' })
  const [touched, setTouched] = useState(false)
  const set = <K extends keyof SearchQuery>(k: K, v: SearchQuery[K]) => setQ((s) => ({ ...s, [k]: v }))
  const current = results && results.length ? results[index] : null

  return (
    <div
      className={cn(
        'pointer-events-auto absolute top-20 left-4 z-40 w-[min(22rem,calc(100vw-2rem))] origin-top-left rounded-2xl border border-amber-200/15 bg-stone-950/85 p-4 text-amber-50 shadow-2xl shadow-black/50 backdrop-blur-xl transition duration-300 motion-reduce:transition-none',
        open ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-2 scale-95 opacity-0',
      )}
      aria-hidden={!open}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Find a family member</h2>
        <Button size="icon-sm" variant="ghost" aria-label="Close search" onClick={onClose} className="text-amber-100/70">
          <X />
        </Button>
      </div>
      <form
        className="space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          setTouched(true)
          if (q.firstName.trim()) onSearch(q)
        }}
      >
        <div>
          <Input
            value={q.firstName}
            onChange={(e) => set('firstName', e.target.value)}
            placeholder="First name *"
            aria-label="First name (required)"
            aria-invalid={touched && !q.firstName.trim()}
            tabIndex={open ? 0 : -1}
          />
          {touched && !q.firstName.trim() && <p className="mt-1 text-xs text-rose-300">First name is required to search.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input value={q.lastName} onChange={(e) => set('lastName', e.target.value)} placeholder="Last name" aria-label="Last name" tabIndex={open ? 0 : -1} />
          <Input value={q.occupation} onChange={(e) => set('occupation', e.target.value)} placeholder="Occupation" aria-label="Occupation" tabIndex={open ? 0 : -1} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={q.birthDate} onChange={(e) => set('birthDate', e.target.value)} aria-label="Date of birth" className="[color-scheme:dark]" tabIndex={open ? 0 : -1} />
          <select
            value={q.gender}
            onChange={(e) => set('gender', e.target.value as SearchQuery['gender'])}
            aria-label="Sex"
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm [color-scheme:dark]"
            tabIndex={open ? 0 : -1}
          >
            <option value="any">Any sex</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1 bg-amber-400 text-amber-950 hover:bg-amber-300" tabIndex={open ? 0 : -1}>
            <Search /> Search
          </Button>
          {results && (
            <Button type="button" variant="ghost" onClick={() => { onClear(); setTouched(false) }} tabIndex={open ? 0 : -1}>
              Clear
            </Button>
          )}
        </div>
      </form>

      {results && (
        <div className="mt-3 rounded-xl border border-amber-200/10 bg-white/[0.04] p-3">
          {results.length === 0 ? (
            <p className="text-sm text-amber-100/60">No one in the tree matches that search.</p>
          ) : (
            <div className="flex items-center gap-2">
              <Button size="icon-sm" variant="ghost" aria-label="Previous match" onClick={() => onStep(-1)} disabled={results.length < 2}>
                <ChevronLeft />
              </Button>
              <div className="min-w-0 flex-1 text-center">
                <p className="truncate font-display font-semibold">{current ? fullName(current) : ''}</p>
                <p className="text-xs text-amber-100/60">
                  Match {index + 1} of {results.length}
                  {current?.occupation ? ` · ${current.occupation}` : ''}
                </p>
              </div>
              <Button size="sm" className="bg-amber-400/90 text-amber-950 hover:bg-amber-300" aria-label="Next match" onClick={() => onStep(1)} disabled={results.length < 2}>
                Next <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
