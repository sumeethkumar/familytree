import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Crown, Eye, HandHeart, Heart, Loader2, Lock, LockOpen, Maximize2, Minus, Plus, Search, Sprout, Unlock } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { computeLayout } from '@/lib/layout'
import { getTree, lockEdit, removeSinglePerson, savePerson, unlockEdit } from '@/lib/tree.functions'
import { fullName, type Gender, type Person } from '@/lib/types'
import { TreeCanvas, type TreeCanvasHandle } from '@/components/tree/TreeCanvas'
import { PersonSheet, type SheetTarget } from '@/components/tree/PersonSheet'
import { SearchPanel, matchPeople, type SearchQuery } from '@/components/tree/SearchPanel'

export const Route = createFileRoute('/')({
  loader: () => getTree(),
  component: Home,
})

function Home() {
  const initial = Route.useLoaderData()
  const [people, setPeople] = useState<Person[]>(initial.people)
  const [canEdit, setCanEdit] = useState(initial.canEdit)
  const [editMode, setEditMode] = useState(false)
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [results, setResults] = useState<Person[] | null>(null)
  const [resultIndex, setResultIndex] = useState(0)
  const [genderFilter, setGenderFilter] = useState<Gender | 'all'>('all')
  const [unlockOpen, setUnlockOpen] = useState(false)
  const [currentId, setCurrentId] = useState<number | null>(null)
  const canvas = useRef<TreeCanvasHandle>(null)
  const [pendingDelete, setPendingDelete] = useState<Person | null>(null)
  const [deleting, setDeleting] = useState(false)

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      const r = await removeSinglePerson({ data: { id: pendingDelete.id } })
      toast.success(
        r.reconnected > 0
          ? `Removed. ${r.reconnected} ${r.reconnected === 1 ? 'child was' : 'children were'} reconnected to the parent above.`
          : 'Removed from the tree',
      )
      setPendingDelete(null)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete')
    } finally {
      setDeleting(false)
    }
  }

  const layout = useMemo(() => computeLayout(people), [people])
  const matches = useMemo(() => new Set(results?.map((r) => r.id) ?? []), [results])

  const refresh = useCallback(async (focusId?: number) => {
    const data = await getTree()
    setPeople(data.people)
    setCanEdit(data.canEdit)
    if (focusId) window.setTimeout(() => canvas.current?.flyTo(focusId), 120)
  }, [])

  const goTo = useCallback((id: number) => {
    setCurrentId(id)
    canvas.current?.flyTo(id)
  }, [])

  const runSearch = (q: SearchQuery) => {
    const found = matchPeople(people, q).sort((a, b) => {
      const na = layout.nodes.get(a.id)
      const nb = layout.nodes.get(b.id)
      return (na?.y ?? 0) - (nb?.y ?? 0) || (na?.x ?? 0) - (nb?.x ?? 0)
    })
    setResults(found)
    setResultIndex(0)
    if (found[0]) goTo(found[0].id)
  }

  const step = (dir: 1 | -1) => {
    if (!results?.length) return
    const i = (resultIndex + dir + results.length) % results.length
    setResultIndex(i)
    goTo(results[i].id)
  }

  // Arrow-key traversal between relatives.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (sheet || t.closest('input, textarea, select, [role="dialog"]')) return
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      const nodes = [...layout.nodes.values()]
      const cur = currentId != null ? layout.nodes.get(currentId) : undefined
      if (!cur) {
        if (nodes[0]) goTo(nodes[0].person.id)
        return
      }
      e.preventDefault()
      const p = cur.person
      let next: number | undefined
      if (e.key === 'ArrowUp') {
        const blood = p.kind === 'spouse' && p.spouseOfId ? layout.nodes.get(p.spouseOfId)?.person : p
        next = blood?.parentId ?? undefined
      } else if (e.key === 'ArrowDown') {
        const kids = layout.links.filter((l) => l.parentId === (p.kind === 'spouse' ? p.spouseOfId : p.id))
        next = kids.sort((a, b) => a.to.x - b.to.x)[0]?.childId
      } else {
        const row = nodes.filter((n) => n.y === cur.y).sort((a, b) => a.x - b.x)
        const i = row.findIndex((n) => n.person.id === p.id)
        next = row[e.key === 'ArrowLeft' ? i - 1 : i + 1]?.person.id
      }
      if (next != null) goTo(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [layout, currentId, goTo, sheet])

  const enterEdit = () => {
    if (canEdit) {
      setEditMode(true)
      toast('Edit mode on', { description: 'Click a circle to edit it. Double-click for quick (+) parent, child and spouse actions.' })
    } else setUnlockOpen(true)
  }

  const addAncestor = async () => {
    try {
      const r = await savePerson({ data: { kind: 'ancestor', firstName: '' } })
      toast.success('A new ground root was planted')
      await refresh(r.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add')
    }
  }

  const stats = useMemo(() => {
    const known = people.filter((p) => p.kind !== 'ancestor')
    const generations = new Set([...layout.nodes.values()].filter((n) => n.person.kind !== 'ancestor').map((n) => n.depth)).size
    return { members: known.length, generations, heads: known.filter((p) => p.isHead).length }
  }, [people, layout])

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#120c08] text-amber-50">
      <h1 className="sr-only">Naik Family Roots — interactive family tree</h1>
      <TreeCanvas
        ref={canvas}
        layout={layout}
        editMode={editMode}
        genderFilter={genderFilter}
        matches={matches}
        onOpen={(p) => {
          setCurrentId(p.id)
          setSheet({ mode: editMode ? 'edit' : 'view', person: p })
        }}
        onAddChild={(p) =>
          setSheet({
            mode: 'create',
            kind: 'member',
            parentId: p.kind === 'spouse' ? p.spouseOfId : p.id,
            parentSpouseId: p.kind === 'spouse' ? p.id : null,
          })
        }
        onAddParent={(p) =>
          setSheet({
            mode: 'create',
            kind: 'member',
            insertParentForId: p.id,
            gender: p.gender === 'female' ? 'male' : 'unknown',
          })
        }
        onAddSpouse={(p) => setSheet({ mode: 'create', kind: 'spouse', spouseOfId: p.id, gender: p.gender === 'female' ? 'male' : 'female' })}
        onDelete={setPendingDelete}
      />

      <Dialog open={pendingDelete != null} onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}>
        <DialogContent className="border-red-400/30 bg-stone-950 text-amber-50">
          <DialogHeader>
            <DialogTitle className="font-display text-amber-50">
              Delete {pendingDelete ? (pendingDelete.kind === 'ancestor' ? 'this unknown ancestor' : fullName(pendingDelete)) : ''}?
            </DialogTitle>
            <DialogDescription className="text-pretty leading-relaxed text-amber-100/70">
              {pendingDelete?.kind === 'spouse'
                ? 'Only this spouse will be removed. Their children stay in the tree under the blood-line parent.'
                : 'Only this person will be removed. Their children will be connected directly to the parent above. Any spouse attached to this person will also be removed.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" disabled={deleting} onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              disabled={deleting}
              onClick={confirmDelete}
              className="bg-red-600 text-red-50 hover:bg-red-500"
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              Delete this person
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Top bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-amber-200/15 bg-stone-950/75 py-2 pr-4 pl-2 shadow-xl backdrop-blur-xl">
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-amber-600 text-stone-950 shadow-inner">
            <Sprout className="size-5" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-lg font-semibold tracking-tight">Family Roots</p>
            <p className="text-xs text-amber-100/60">
              {stats.members} members · {stats.generations} generations · {stats.heads} family heads
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setSearchOpen((o) => !o)}
            className={cn('rounded-xl border border-amber-200/15 bg-stone-950/75 text-amber-50 backdrop-blur-xl hover:bg-stone-900 hover:text-amber-50', searchOpen && 'border-amber-300/60')}
          >
            <Search /> <span className="hidden sm:inline">Search</span>
          </Button>

          <div className="hidden items-center rounded-xl border border-amber-200/15 bg-stone-950/75 p-1 backdrop-blur-xl md:flex" role="group" aria-label="Highlight by sex">
            {(['all', 'male', 'female'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenderFilter(g)}
                aria-pressed={genderFilter === g}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition',
                  genderFilter === g ? 'bg-amber-400 text-amber-950' : 'text-amber-100/70 hover:text-amber-50',
                )}
              >
                {g !== 'all' && <span className={cn('size-2.5 rounded-full', g === 'male' ? 'bg-sky-400' : 'bg-pink-400')} />}
                {g === 'all' ? 'Everyone' : g === 'male' ? 'Men' : 'Women'}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-xl border border-amber-200/15 bg-stone-950/75 p-1 backdrop-blur-xl" role="group" aria-label="Mode">
            <button
              type="button"
              onClick={() => setEditMode(false)}
              aria-pressed={!editMode}
              className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition', !editMode ? 'bg-amber-50 text-stone-950' : 'text-amber-100/70 hover:text-amber-50')}
            >
              <Eye className="size-4" /> View
            </button>
            <button
              type="button"
              onClick={enterEdit}
              aria-pressed={editMode}
              className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition', editMode ? 'bg-emerald-400 text-emerald-950' : 'text-amber-100/70 hover:text-amber-50')}
            >
              {canEdit ? <LockOpen className="size-4" /> : <Lock className="size-4" />} Edit
            </button>
          </div>
        </div>
      </header>

      <SearchPanel
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        results={results}
        index={resultIndex}
        onSearch={runSearch}
        onStep={step}
        onClear={() => setResults(null)}
      />

      {editMode && (
        <div className="edit-banner pointer-events-auto absolute top-20 right-4 z-30 flex max-w-xs flex-col gap-2 rounded-2xl border border-emerald-300/30 bg-emerald-950/80 p-3 text-sm shadow-xl backdrop-blur-xl motion-reduce:animate-none">
          <p className="font-semibold text-emerald-100">Edit mode</p>
          <p className="text-xs text-emerald-100/70">Click a circle to edit its details. Double-click a circle for quick (+) parent, child and spouse actions.</p>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1 bg-emerald-400 text-emerald-950 hover:bg-emerald-300" onClick={addAncestor}>
              <Plus /> Ground root
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-emerald-100 hover:bg-emerald-400/10 hover:text-emerald-50"
              onClick={async () => {
                await lockEdit()
                setCanEdit(false)
                setEditMode(false)
                toast('Edit mode locked')
              }}
            >
              <Lock /> Lock
            </Button>
          </div>
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute right-4 bottom-4 z-30 flex flex-col gap-1 rounded-xl border border-amber-200/15 bg-stone-950/75 p-1 backdrop-blur-xl">
        <Button size="icon-sm" variant="ghost" aria-label="Zoom in" className="text-amber-50" onClick={() => canvas.current?.zoomBy(1.25)}><Plus /></Button>
        <Button size="icon-sm" variant="ghost" aria-label="Zoom out" className="text-amber-50" onClick={() => canvas.current?.zoomBy(0.8)}><Minus /></Button>
        <Button size="icon-sm" variant="ghost" aria-label="Fit whole tree" className="text-amber-50" onClick={() => canvas.current?.fit()}><Maximize2 /></Button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-30 hidden max-w-[calc(100vw-6rem)] flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-amber-200/15 bg-stone-950/75 px-4 py-2.5 text-xs text-amber-100/80 backdrop-blur-xl sm:flex">
        <Legend swatch={<span className="size-3 rounded-full bg-black ring-1 ring-amber-200/50" />} label="Unknown ancestor" />
        <Legend swatch={<span className="size-3 rounded-full bg-gradient-to-br from-sky-300 to-indigo-600" />} label="Male" />
        <Legend swatch={<span className="size-3 rounded-full bg-gradient-to-br from-rose-300 to-fuchsia-600" />} label="Female" />
        <Legend swatch={<Crown className="size-3.5 text-amber-300" />} label="Head of family" />
        <Legend swatch={<span className="rounded bg-stone-400 px-1 text-[8px] font-bold text-stone-900">RIP</span>} label="Deceased" />
        <Legend swatch={<HandHeart className="size-3.5 text-violet-300" />} label="Single parent" />
        <Legend swatch={<Heart className="size-3.5 text-violet-300" />} label="Adopted" />
        <span className="hidden text-amber-100/50 lg:inline">Drag to pan · scroll to zoom · arrow keys to walk the tree</span>
      </div>

      <PersonSheet
        target={sheet}
        people={people}
        editMode={editMode}
        onClose={() => setSheet(null)}
        onChanged={refresh}
        onNavigate={(id) => {
          const p = people.find((x) => x.id === id)
          setSheet(p ? { mode: 'view', person: p } : null)
          goTo(id)
        }}
        onEdit={(p) => setSheet({ mode: 'edit', person: p })}
      />

      <UnlockDialog
        open={unlockOpen}
        configured={initial.editConfigured}
        onOpenChange={setUnlockOpen}
        onUnlocked={() => {
          setCanEdit(true)
          setEditMode(true)
          setUnlockOpen(false)
          toast.success('Edit mode unlocked', { description: 'Click a circle to edit it. Double-click for quick (+) parent, child and spouse actions.' })
        }}
      />
    </div>
  )
}

function Legend({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      {swatch}
      {label}
    </span>
  )
}

function UnlockDialog({
  open,
  configured,
  onOpenChange,
  onUnlocked,
}: {
  open: boolean
  configured: boolean
  onOpenChange: (o: boolean) => void
  onUnlocked: () => void
}) {
  const [passcode, setPasscode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-amber-200/15 bg-stone-950 text-amber-50 sm:max-w-sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            try {
              await unlockEdit({ data: { passcode } })
              setPasscode('')
              onUnlocked()
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not unlock')
            } finally {
              setBusy(false)
            }
          }}
        >
          <DialogHeader>
            <span className="mx-auto mb-2 grid size-12 place-items-center rounded-full bg-amber-400/15 text-amber-300 sm:mx-0">
              <Unlock className="size-5" />
            </span>
            <DialogTitle className="font-display text-xl">Unlock edit mode</DialogTitle>
            <DialogDescription className="text-amber-100/60">
              Only family keepers can add or change people. Enter the family passcode to continue.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Family passcode"
            aria-label="Family passcode"
            className="my-4"
            autoFocus
            disabled={!configured}
          />
          {!configured && <p className="mb-3 text-sm text-amber-200/80">No passcode has been set up for this tree yet.</p>}
          {error && <p role="alert" className="mb-3 text-sm text-rose-300">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={busy || !passcode || !configured} className="w-full bg-amber-400 text-amber-950 hover:bg-amber-300">
              {busy && <Loader2 className="animate-spin" />} Unlock
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
