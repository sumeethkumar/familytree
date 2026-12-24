import { useEffect, useMemo, useState } from 'react'
import { Camera, Crown, HandHeart, Heart, Loader2, Plus, Trash2, X, ArrowLeft, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { deletePerson, reorderChild, savePerson } from '@/lib/tree.functions'
import { formatDate, fullName, lifeSummary, photoUrl, type Gender, type Person, type PersonKind } from '@/lib/types'

export type SheetTarget =
  | { mode: 'view'; person: Person }
  | { mode: 'edit'; person: Person }
  | {
      mode: 'create'
      kind: PersonKind
      parentId?: number | null
      parentSpouseId?: number | null
      insertParentForId?: number
      spouseOfId?: number | null
      gender?: Gender
    }

interface Props {
  target: SheetTarget | null
  people: Person[]
  editMode: boolean
  onClose: () => void
  onChanged: (focusId?: number) => Promise<void>
  onNavigate: (id: number) => void
  onEdit: (p: Person) => void
}

interface Draft {
  firstName: string
  lastName: string
  nameUnknown: boolean
  gender: Gender
  maidenName: string
  nickname: string
  occupation: string
  birthDate: string
  deathDate: string
  deceased: boolean
  notes: string
  isHead: boolean
  singleParent: boolean
  adopted: boolean
  parentSpouseId: number | null
  photo: string | null | undefined
}

const emptyDraft = (gender: Gender = 'unknown'): Draft => ({
  firstName: '',
  lastName: '',
  nameUnknown: false,
  gender,
  maidenName: '',
  nickname: '',
  occupation: '',
  birthDate: '',
  deathDate: '',
  deceased: false,
  notes: '',
  isHead: false,
  singleParent: false,
  adopted: false,
  parentSpouseId: null,
  photo: undefined,
})

function fromPerson(p: Person): Draft {
  return {
    firstName: p.firstName,
    lastName: p.lastName ?? '',
    nameUnknown: p.nameUnknown,
    gender: p.gender,
    maidenName: p.maidenName ?? '',
    nickname: p.nickname ?? '',
    occupation: p.occupation ?? '',
    birthDate: p.birthDate ?? '',
    deathDate: p.deathDate ?? '',
    deceased: p.deceased,
    notes: p.notes ?? '',
    isHead: p.isHead,
    singleParent: p.singleParent,
    adopted: p.adopted,
    parentSpouseId: p.parentSpouseId,
    photo: undefined,
  }
}

async function resizePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Could not read that image.'))
      i.src = url
    })
    const max = 640
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const genderChip = {
  male: 'bg-sky-500/15 text-sky-200 ring-sky-400/40',
  female: 'bg-pink-500/15 text-pink-200 ring-pink-400/40',
  unknown: 'bg-amber-500/15 text-amber-200 ring-amber-400/40',
}

export function PersonSheet({ target, people, editMode, onClose, onChanged, onNavigate, onEdit }: Props) {
  const open = target != null
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto border-l border-amber-200/10 bg-stone-950/95 text-amber-50 backdrop-blur-xl sm:max-w-md"
      >
        {target?.mode === 'view' && (
          <Profile person={target.person} byId={byId} people={people} editMode={editMode} onNavigate={onNavigate} onEdit={onEdit} />
        )}
        {(target?.mode === 'edit' || target?.mode === 'create') && (
          <EditForm key={target.mode === 'edit' ? target.person.id : `new-${target.kind}-${target.parentId}-${target.parentSpouseId}-${target.spouseOfId}-${target.insertParentForId}`} target={target} byId={byId} people={people} onClose={onClose} onChanged={onChanged} />
        )}
      </SheetContent>
    </Sheet>
  )
}

function Avatar({ p, size = 112 }: { p: Person; size?: number }) {
  const ring = p.kind === 'ancestor' ? 'from-stone-700 to-black' : p.gender === 'male' ? 'from-sky-300 to-indigo-600' : p.gender === 'female' ? 'from-rose-300 to-fuchsia-600' : 'from-amber-200 to-orange-500'
  return (
    <span className={cn('relative inline-grid place-items-center rounded-full bg-gradient-to-br p-1 shadow-xl', ring)} style={{ width: size, height: size }}>
      <span className={cn('grid size-full place-items-center overflow-hidden rounded-full bg-stone-900', p.deceased && 'grayscale-[0.5]')}>
        {p.photoKey ? (
          <img src={photoUrl(p.photoKey, size * 2)} alt="" className="size-full object-cover" />
        ) : (
          <span className="font-display text-4xl font-semibold text-amber-100">{p.kind === 'ancestor' || p.nameUnknown ? '?' : p.firstName[0]?.toUpperCase()}</span>
        )}
      </span>
      {p.isHead && (
        <span className="absolute -top-2 grid size-9 place-items-center rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 text-amber-950 shadow-lg ring-2 ring-stone-950">
          <Crown className="size-5" />
        </span>
      )}
    </span>
  )
}

function Profile({
  person: p,
  byId,
  people,
  editMode,
  onNavigate,
  onEdit,
}: {
  person: Person
  byId: Map<number, Person>
  people: Person[]
  editMode: boolean
  onNavigate: (id: number) => void
  onEdit: (p: Person) => void
}) {
  const anchor = p.kind === 'spouse' && p.spouseOfId ? byId.get(p.spouseOfId) : p
  const parent = p.kind !== 'spouse' && p.parentId ? byId.get(p.parentId) : undefined
  const spouses = p.kind === 'spouse' ? (anchor ? [anchor] : []) : people.filter((x) => x.kind === 'spouse' && x.spouseOfId === p.id)
  const children = people.filter(
    (x) => x.kind !== 'spouse' && (p.kind === 'spouse' ? x.parentSpouseId === p.id : x.parentId === p.id),
  )
  const otherParent = p.parentSpouseId ? byId.get(p.parentSpouseId) : undefined
  const life = lifeSummary(p)

  return (
    <div className="flex flex-col">
      <SheetHeader className="items-center px-6 pt-10 pb-4 text-center">
        <Avatar p={p} />
        <SheetTitle className="mt-3 font-display text-2xl text-amber-50">{p.kind === 'ancestor' ? 'Unknown ancestor' : fullName(p)}</SheetTitle>
        <SheetDescription className="text-amber-100/60">
          {p.kind === 'ancestor' ? 'Where the known family takes root.' : p.occupation || (p.kind === 'spouse' ? 'Married into the family' : 'Family member')}
        </SheetDescription>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {p.kind !== 'ancestor' && <span className={cn('rounded-full px-2.5 py-0.5 text-xs capitalize ring-1', genderChip[p.gender])}>{p.gender === 'unknown' ? 'Gender not set' : p.gender}</span>}
          {p.deceased && <span className="rounded-full bg-stone-500/20 px-2.5 py-0.5 text-xs text-stone-200 ring-1 ring-stone-400/40">RIP</span>}
          {p.isHead && <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs text-amber-200 ring-1 ring-amber-300/40">Head of family</span>}
          {p.singleParent && <span className="rounded-full bg-violet-400/15 px-2.5 py-0.5 text-xs text-violet-200 ring-1 ring-violet-300/40">Single parent — honoured</span>}
          {p.adopted && <span className="rounded-full bg-violet-400/15 px-2.5 py-0.5 text-xs text-violet-200 ring-1 ring-violet-300/40">Adopted</span>}
        </div>
      </SheetHeader>

      <dl className="mx-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border border-amber-200/10 bg-white/[0.03] p-4 text-sm">
        {p.nickname && (<><dt className="text-amber-100/50">Nickname</dt><dd>{p.nickname}</dd></>)}
        {p.maidenName && (<><dt className="text-amber-100/50">Maiden name</dt><dd>{p.maidenName}</dd></>)}
        <dt className="text-amber-100/50">Born</dt>
        <dd>{formatDate(p.birthDate) ?? 'Unknown'}</dd>
        {p.deceased && (<><dt className="text-amber-100/50">Died</dt><dd>{formatDate(p.deathDate) ?? 'Unknown'}</dd></>)}
        {life && (<><dt className="text-amber-100/50">{p.deceased ? 'Lifetime' : 'Age'}</dt><dd>{life}</dd></>)}
        {p.notes && (<><dt className="text-amber-100/50">Notes</dt><dd className="whitespace-pre-line">{p.notes}</dd></>)}
      </dl>

      <div className="space-y-4 px-6 py-5">
        {parent && <RelativeRow title="Parent" people={[parent, ...(otherParent ? [otherParent] : [])]} onNavigate={onNavigate} />}
        {spouses.length > 0 && <RelativeRow title={p.kind === 'spouse' ? 'Spouse' : spouses.length > 1 ? 'Spouses' : 'Spouse'} people={spouses} onNavigate={onNavigate} />}
        {children.length > 0 && <RelativeRow title={p.kind === 'ancestor' ? 'Known descendants' : 'Children'} people={children} onNavigate={onNavigate} />}
      </div>

      {editMode && (
        <div className="px-6 pb-8">
          <Button className="w-full bg-amber-400 text-amber-950 hover:bg-amber-300" onClick={() => onEdit(p)}>
            Edit details
          </Button>
        </div>
      )}
    </div>
  )
}

function RelativeRow({ title, people, onNavigate }: { title: string; people: Person[]; onNavigate: (id: number) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wider text-amber-100/50 uppercase">{title}</p>
      <div className="flex flex-wrap gap-2">
        {people.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onNavigate(r.id)}
            className="flex items-center gap-2 rounded-full border border-amber-200/15 bg-white/5 py-1 pr-3 pl-1 text-sm transition hover:border-amber-300/50 hover:bg-amber-300/10"
          >
            <Avatar p={r} size={28} />
            {r.kind === 'ancestor' ? 'Unknown ancestor' : fullName(r)}
          </button>
        ))}
      </div>
    </div>
  )
}

function EditForm({
  target,
  byId,
  people,
  onClose,
  onChanged,
}: {
  target: Extract<SheetTarget, { mode: 'edit' | 'create' }>
  byId: Map<number, Person>
  people: Person[]
  onClose: () => void
  onChanged: (focusId?: number) => Promise<void>
}) {
  const existing = target.mode === 'edit' ? target.person : null
  const kind: PersonKind = existing?.kind ?? (target.mode === 'create' ? target.kind : 'member')
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? fromPerson(existing) : { ...emptyDraft(target.mode === 'create' ? target.gender : undefined), parentSpouseId: target.mode === 'create' ? (target.parentSpouseId ?? null) : null },
  )
  const [spouses, setSpouses] = useState<{ firstName: string; gender: Gender }[]>([])
  const [kids, setKids] = useState<{ firstName: string; gender: Gender }[]>([])
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parentId = existing ? existing.parentId : target.mode === 'create' ? target.parentId : null
  const parent = parentId ? byId.get(parentId) : undefined
  const parentSpouses = parent ? people.filter((x) => x.kind === 'spouse' && x.spouseOfId === parent.id) : []
  const anchorId = existing ? (existing.kind === 'spouse' ? existing.spouseOfId : existing.id) : null
  const mySpouses = anchorId && kind === 'member' ? people.filter((x) => x.kind === 'spouse' && x.spouseOfId === anchorId) : []
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const isAncestor = kind === 'ancestor'

  useEffect(() => setError(null), [draft])

  const previewSrc = draft.photo ? draft.photo : draft.photo === null ? null : existing?.photoKey ? photoUrl(existing.photoKey, 224) : null

  const title = existing
    ? isAncestor ? 'Unknown ancestor' : `Edit ${fullName(existing)}`
    : kind === 'spouse' ? `Add a spouse${target.mode === 'create' && target.spouseOfId ? ` for ${fullName(byId.get(target.spouseOfId)!)}` : ''}`
    : target.mode === 'create' && target.insertParentForId ? `Add parent of ${fullName(byId.get(target.insertParentForId)!)}`
    : kind === 'ancestor' ? 'Add a ground ancestor'
    : `Add a child${parent ? ` of ${parent.kind === 'ancestor' ? 'the unknown ancestor' : fullName(parent)}` : ''}`

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!isAncestor && !draft.nameUnknown && !draft.firstName.trim()) {
      setError('First name is required.')
      return
    }
    setSaving(true)
    try {
      const res = await savePerson({
        data: {
          id: existing?.id,
          kind,
          parentId: target.mode === 'create' ? (target.parentId ?? null) : undefined,
          insertParentForId: target.mode === 'create' ? target.insertParentForId : undefined,
          spouseOfId: target.mode === 'create' ? (target.spouseOfId ?? null) : undefined,
          parentSpouseId: draft.parentSpouseId,
          firstName: draft.nameUnknown ? draft.firstName.trim() || 'Unknown' : draft.firstName,
          lastName: draft.lastName,
          nameUnknown: isAncestor ? false : draft.nameUnknown,
          gender: draft.gender,
          maidenName: draft.maidenName,
          nickname: draft.nickname,
          occupation: draft.occupation,
          birthDate: draft.birthDate,
          deathDate: draft.deathDate,
          deceased: draft.deceased,
          notes: draft.notes,
          isHead: draft.isHead,
          singleParent: draft.singleParent,
          adopted: draft.adopted,
          photo: draft.photo,
          newSpouses: spouses.filter((s) => s.firstName.trim()),
          newChildren: kids.filter((k) => k.firstName.trim()),
        },
      })
      toast.success(existing ? 'Details saved' : 'Added to the tree', {
        description: kids.length ? `${kids.filter((k) => k.firstName.trim()).length} new child node(s) branched off.` : undefined,
      })
      await onChanged(res.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!existing) return
    setSaving(true)
    try {
      const r = await deletePerson({ data: { id: existing.id } })
      toast.success(r.removed > 1 ? `Removed ${r.removed} people from the tree` : 'Removed from the tree')
      await onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.')
    } finally {
      setSaving(false)
    }
  }

  async function move(direction: 'left' | 'right') {
    if (!existing) return
    try {
      await reorderChild({ data: { id: existing.id, direction } })
      await onChanged(existing.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not move.')
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <SheetHeader className="px-6 pt-8">
        <SheetTitle className="font-display text-2xl text-amber-50">{title}</SheetTitle>
        <SheetDescription className="text-amber-100/60">
          {target.mode === 'create' && target.insertParentForId
            ? 'This person will be inserted between the selected person and their current parent. Existing descendants and the rest of the family branch will stay connected.'
            : isAncestor
              ? 'Ground ancestors have no name. Add the first known descendants below.'
              : 'Only the first name is required — everything else is optional.'}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-5 px-6 py-5">
        {!isAncestor && (
          <>
            <div className="flex items-center gap-4">
              <label className="group relative grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-amber-200/30 bg-white/5 transition hover:border-amber-300">
                {previewSrc ? <img src={previewSrc} alt="" className="size-full object-cover" /> : <Camera className="size-7 text-amber-100/50" />}
                <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[10px] text-amber-50 opacity-0 transition group-hover:opacity-100">Change</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    try {
                      set('photo', await resizePhoto(f))
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Could not use that photo')
                    }
                  }}
                />
              </label>
              <div className="text-sm text-amber-100/60">
                <p>Photo (optional)</p>
                <p className="text-xs">Becomes the node icon. Without one, the first letter is shown.</p>
                {previewSrc && (
                  <button type="button" className="mt-1 text-xs text-rose-300 hover:underline" onClick={() => set('photo', null)}>
                    Remove photo
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="First name *" className="col-span-1">
                <Input value={draft.firstName} onChange={(e) => set('firstName', e.target.value)} placeholder={draft.nameUnknown ? 'e.g. First wife' : 'e.g. Manjunath'} autoFocus />
              </Field>
              <Field label="Last name">
                <Input value={draft.lastName} onChange={(e) => set('lastName', e.target.value)} placeholder="e.g. Naik" />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-amber-100/70">
              <Switch checked={draft.nameUnknown} onCheckedChange={(v) => set('nameUnknown', v)} size="sm" />
              Name not known (first name becomes a label like “First wife”)
            </label>

            <Field label="Sex">
              <div className="grid grid-cols-3 gap-2">
                {(['male', 'female', 'unknown'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => set('gender', g)}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-sm capitalize transition',
                      draft.gender === g ? genderChip[g] + ' border-transparent ring-2' : 'border-amber-200/15 text-amber-100/60 hover:bg-white/5',
                    )}
                  >
                    {g === 'unknown' ? 'Not set' : g}
                  </button>
                ))}
              </div>
            </Field>

            {draft.gender === 'female' && (
              <Field label="Maiden name" className="field-reveal">
                <Input value={draft.maidenName} onChange={(e) => set('maidenName', e.target.value)} placeholder="Name before marriage" />
              </Field>
            )}
            {draft.gender === 'male' && (
              <Field label="Nickname" className="field-reveal">
                <Input value={draft.nickname} onChange={(e) => set('nickname', e.target.value)} placeholder="What the family calls him" />
              </Field>
            )}

            <Field label="Occupation">
              <Input value={draft.occupation} onChange={(e) => set('occupation', e.target.value)} placeholder="e.g. Astrologer" />
            </Field>

            <div className="rounded-xl border border-amber-200/10 bg-white/[0.03] p-3">
              <p className="mb-2 text-xs font-semibold tracking-wider text-amber-100/50 uppercase">Timeline</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Born">
                  <Input type="date" value={draft.birthDate} onChange={(e) => set('birthDate', e.target.value)} className="[color-scheme:dark]" />
                </Field>
                {draft.deceased ? (
                  <Field label="Died" className="field-reveal">
                    <Input type="date" value={draft.deathDate} onChange={(e) => set('deathDate', e.target.value)} className="[color-scheme:dark]" />
                  </Field>
                ) : (
                  <div />
                )}
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-amber-100/70">
                <Switch checked={draft.deceased} onCheckedChange={(v) => set('deceased', v)} size="sm" />
                Deceased (shows an RIP badge)
              </label>
            </div>

            {kind === 'member' && parentSpouses.length > 0 && (
              <Field label="Other parent">
                <select
                  value={draft.parentSpouseId ?? ''}
                  onChange={(e) => set('parentSpouseId', e.target.value ? Number(e.target.value) : null)}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm [color-scheme:dark]"
                >
                  <option value="">Not specified</option>
                  {parentSpouses.map((s) => (
                    <option key={s.id} value={s.id}>{fullName(s)}</option>
                  ))}
                </select>
              </Field>
            )}

            <div className="space-y-2.5 rounded-xl border border-amber-200/10 bg-white/[0.03] p-3">
              <p className="text-xs font-semibold tracking-wider text-amber-100/50 uppercase">Badges</p>
              <Toggle icon={<Crown className="size-4 text-amber-300" />} label="Current head of the family" checked={draft.isHead} onChange={(v) => set('isHead', v)} />
              {kind === 'member' && (
                <Toggle icon={<HandHeart className="size-4 text-violet-300" />} label="Single parent (honours their line)" checked={draft.singleParent} onChange={(v) => set('singleParent', v)} />
              )}
              {kind === 'member' && (
                <Toggle icon={<Heart className="size-4 text-violet-300" />} label="Adopted child" checked={draft.adopted} onChange={(v) => set('adopted', v)} />
              )}
            </div>

            <Field label="Notes">
              <Textarea value={draft.notes} onChange={(e) => set('notes', e.target.value)} rows={2} placeholder="Stories, places, anything worth remembering" />
            </Field>
          </>
        )}

        {kind === 'member' && (
          <ListEditor
            title={`Wife / husband${mySpouses.length ? ` (${mySpouses.length} already)` : ''}`}
            hint="Each name creates an adjacent spouse node in the same row. More than one is allowed."
            addLabel="Add spouse name"
            items={spouses}
            setItems={setSpouses}
            defaultGender={draft.gender === 'female' ? 'male' : 'female'}
            icon={<Heart className="size-3.5" />}
          />
        )}
        {(kind === 'member' || kind === 'ancestor' || (kind === 'spouse' && existing)) && (
          <ListEditor
            title="Children"
            hint={kind === 'spouse' ? 'Children of this couple appear in the row below.' : 'All children appear together in the row below, eldest on the left when birth dates are set.'}
            addLabel="Add child"
            items={kids}
            setItems={setKids}
            defaultGender="unknown"
            countPicker
            icon={<Plus className="size-3.5" />}
          />
        )}

        {existing && existing.kind !== 'ancestor' && (
          <div className="flex items-center justify-between rounded-xl border border-amber-200/10 bg-white/[0.03] p-3 text-sm text-amber-100/70">
            Position among siblings
            <div className="flex gap-1">
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Move left" onClick={() => move('left')}><ArrowLeft /></Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Move right" onClick={() => move('right')}><ArrowRight /></Button>
            </div>
          </div>
        )}

        {error && <p role="alert" className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">{error}</p>}
      </div>

      <div className="sticky bottom-0 flex items-center gap-2 border-t border-amber-200/10 bg-stone-950/95 px-6 py-4 backdrop-blur">
        {existing && (
          confirmDelete ? (
            <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={saving}>
              Delete with descendants?
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="icon" aria-label="Delete" className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
            </Button>
          )
        )}
        <div className="flex-1" />
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={saving} className="bg-amber-400 text-amber-950 hover:bg-amber-300">
          {saving && <Loader2 className="animate-spin" />}
          {existing ? 'Save' : target.mode === 'create' && target.insertParentForId ? 'Add parent' : 'Add to tree'}
        </Button>
      </div>
    </form>
  )
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-amber-100/70">{label}</Label>
      {children}
    </div>
  )
}

function Toggle({ icon, label, checked, onChange }: { icon: React.ReactNode; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2.5 text-sm text-amber-100/80">
      <Switch checked={checked} onCheckedChange={onChange} size="sm" />
      {icon}
      {label}
    </label>
  )
}

function ListEditor({
  title,
  hint,
  addLabel,
  items,
  setItems,
  defaultGender,
  countPicker,
  icon,
}: {
  title: string
  hint: string
  addLabel: string
  items: { firstName: string; gender: Gender }[]
  setItems: (fn: (prev: { firstName: string; gender: Gender }[]) => { firstName: string; gender: Gender }[]) => void
  defaultGender: Gender
  countPicker?: boolean
  icon: React.ReactNode
}) {
  return (
    <div className="space-y-2 rounded-xl border border-emerald-300/15 bg-emerald-400/[0.04] p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wider text-emerald-200/80 uppercase">{title}</p>
        {countPicker && (
          <label className="flex items-center gap-1.5 text-xs text-amber-100/60">
            How many?
            <input
              type="number"
              min={0}
              max={30}
              value={items.length}
              onChange={(e) => {
                const n = Math.max(0, Math.min(30, Number(e.target.value) || 0))
                setItems((prev) => (n > prev.length ? [...prev, ...Array.from({ length: n - prev.length }, () => ({ firstName: '', gender: defaultGender }))] : prev.slice(0, n)))
              }}
              className="h-7 w-14 rounded-md border border-input bg-transparent px-2 text-sm text-amber-50"
            />
          </label>
        )}
      </div>
      <p className="text-xs text-amber-100/50">{hint}</p>
      {items.map((it, i) => (
        <div key={i} className="field-reveal flex gap-2">
          <Input
            value={it.firstName}
            placeholder={`Name ${i + 1}`}
            onChange={(e) => setItems((prev) => prev.map((p, j) => (j === i ? { ...p, firstName: e.target.value } : p)))}
          />
          <select
            value={it.gender}
            onChange={(e) => setItems((prev) => prev.map((p, j) => (j === i ? { ...p, gender: e.target.value as Gender } : p)))}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm [color-scheme:dark]"
            aria-label="Sex"
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="unknown">Not set</option>
          </select>
          <Button type="button" size="icon" variant="ghost" aria-label="Remove" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="ghost" className="text-emerald-200 hover:bg-emerald-400/10 hover:text-emerald-100" onClick={() => setItems((prev) => [...prev, { firstName: '', gender: defaultGender }])}>
        {icon}
        {addLabel}
      </Button>
    </div>
  )
}
