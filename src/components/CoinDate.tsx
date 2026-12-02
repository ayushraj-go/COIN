// COIN's date in the header. Everyone sees it; the Management ID can move it forward to watch a request run its months:
// the MRN of every month that has ended is read, locked timelines that ended move to Finance verification, and every
// action is dated on the new day. All open tabs follow (they reload on the change). "Back to today" returns to the real clock.
import { useEffect, useMemo, useState } from 'react'
import { useMe, useStore } from '../store/useStore'
import { Button, Field, Icon, Modal, cn } from './ui'
import { DEMO_DATE_KEY, addDays, adoptDemoDate, demoDateIso, fmtDate, fyOf, monthLong, quarterOf, QUARTER_MONTHS, realTodayIso, setDemoDate, todayIso } from '../lib/format'
import { addMonthsIso } from '../lib/workflow'
import { STAGE } from '../lib/masters'

const MOVED = 'coin-date-moved'

/** after the reload: say what moving the date did */
function useMovedToast() {
  const toast = useStore((s) => s.toast)
  useEffect(() => {
    let raw: string | null = null
    try { raw = sessionStorage.getItem(MOVED); sessionStorage.removeItem(MOVED) } catch { /* no session storage */ }
    if (!raw) return
    try {
      const m = JSON.parse(raw) as { d: string | null; months: string[]; closed: string[] }
      if (!m.d) return toast(`COIN date is back to today, ${fmtDate(realTodayIso())}`, 'info')
      const read = m.months.length ? `read MRN for ${m.months.length === 1 ? monthLong(m.months[0]) : `${monthLong(m.months[0])} – ${monthLong(m.months[m.months.length - 1])}`}` : 'no month to read'
      toast(`COIN date is ${fmtDate(m.d)} · ${read}${m.closed.length ? ` · ${m.closed.length} request${m.closed.length === 1 ? '' : 's'} moved to verification` : ''}`, 'success')
    } catch { /* ignore */ }
  }, [toast])
}

/** a change of date, in this tab or another, reloads the tab so every page recomputes on it */
function useReloadOnChange() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const here = () => { t = setTimeout(() => window.location.reload(), 60) }
    const other = (e: StorageEvent) => { if (e.key === DEMO_DATE_KEY) { adoptDemoDate(e.newValue); window.location.reload() } }
    window.addEventListener('coin-date', here)
    window.addEventListener('storage', other)
    return () => { window.removeEventListener('coin-date', here); window.removeEventListener('storage', other); if (t) clearTimeout(t) }
  }, [])
}

export function CoinDate() {
  const me = useMe()
  const [open, setOpen] = useState(false)
  useMovedToast()
  useReloadOnChange()
  const t = todayIso()
  const demo = demoDateIso()
  const q = quarterOf(t)
  const canMove = !!me?.roles.includes('admin')
  const label = demo ? <><span className="hidden sm:inline">COIN date </span><b className="font-semibold whitespace-nowrap">{fmtDate(t)}</b><span className="hidden 2xl:inline"> · {fyOf(t)} {q}</span></> : <>{fyOf(t)} · {q} ({QUARTER_MONTHS[q]})</>
  const cls = cn('shrink-0 items-center gap-1.5 text-[12px] font-medium rounded-lg', demo ? 'flex h-8 px-2.5 border border-amber-300 bg-amber-50 text-amber-900' : 'hidden xl:flex text-ink-2', canMove && !demo && 'md:flex h-8 px-2 hover:bg-[var(--color-gray-50)]')
  const icon = <Icon name={demo ? 'CalendarClock' : 'CalendarRange'} size={14} className={demo ? 'text-amber-700' : 'text-[var(--color-slate-400)]'} />
  return (
    <>
      {canMove
        ? <button type="button" onClick={() => setOpen(true)} className={cls} title="Move COIN's date (demo)" aria-label={demo ? `COIN date ${fmtDate(t)}, change` : "Move COIN's date"}>{icon}{label}<Icon name="ChevronDown" size={13} className="hidden sm:block opacity-60" /></button>
        : <div className={cls} title={demo ? `Management moved COIN's date for the demo; the real date is ${fmtDate(realTodayIso())}` : undefined}>{icon}{label}</div>}
      {canMove && open && <MoveDate onClose={() => setOpen(false)} />}
    </>
  )
}

function MoveDate({ onClose }: { onClose: () => void }) {
  const ideas = useStore((s) => s.ideas)
  const t = todayIso()
  const demo = demoDateIso()
  const [d, setD] = useState(addMonthsIso(t, 1))
  const min = addDays(t, 1)
  // requests running their locked timeline, the latest approval first (the one just approved is on top): one click moves
  // to three days after its end
  const ending = useMemo(() => ideas.filter((i) => i.stage === STAGE.execution && i.lock?.endDate && i.lock.endDate >= t)
    .sort((a, b) => (b.approvedAt ?? '').localeCompare(a.approvedAt ?? '') || a.lock!.endDate!.localeCompare(b.lock!.endDate!)).slice(0, 5), [ideas, t])
  const move = (to: string | null) => {
    if (to) {
      setDemoDate(to) // the header reloads the tab right after this handler
      const r = useStore.getState().syncMrn()
      try { sessionStorage.setItem(MOVED, JSON.stringify({ d: to, months: r.months, closed: r.closed })) } catch { /* no session storage */ }
    } else {
      try { sessionStorage.setItem(MOVED, JSON.stringify({ d: null, months: [], closed: [] })) } catch { /* no session storage */ }
      setDemoDate(null)
    }
  }
  const ok = d >= min
  return (
    <Modal open onClose={onClose} size="md" icon="CalendarClock" title="COIN date"
      subtitle={demo ? `Moved for the demo · the real date is ${fmtDate(realTodayIso())}` : 'Move the clock forward to watch requests run their months'}
      footer={<>
        {demo && <Button icon="RotateCcw" onClick={() => move(null)} className="mr-auto">Back to today</Button>}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" icon="FastForward" disabled={!ok} onClick={() => move(d)}>Move to {ok ? fmtDate(d) : '…'}</Button>
      </>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-[12.5px]">
          <div className="rounded-lg border border-line px-3 py-2"><div className="text-muted">COIN date now</div><div className="font-semibold text-ink num">{fmtDate(t)}</div></div>
          <div className="rounded-lg border border-line px-3 py-2"><div className="text-muted">Real date</div><div className="font-semibold text-ink num">{fmtDate(realTodayIso())}</div></div>
        </div>
        <Field label="Move to" hint="Forward only. Every open tab follows.">
          <input id="coin-date-input" type="date" className="input" min={min} value={d} onChange={(e) => setD(e.target.value)} aria-label="Move COIN's date to" />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {[['+1 week', addDays(t, 7)], ['+1 month', addMonthsIso(t, 1)], ['+3 months', addMonthsIso(t, 3)], ['+6 months', addMonthsIso(t, 6)]].map(([k, v]) => (
            <button key={k} type="button" onClick={() => setD(v)} className={cn('h-8 px-3 rounded-lg border text-[12.5px] font-semibold', d === v ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-line text-ink-2 hover:border-slate-300')}>{k}</button>
          ))}
        </div>
        {ending.length > 0 && (
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted mb-1.5">In execution · latest approval first</div>
            <div className="divide-y divide-line rounded-lg border border-line">
              {ending.map((i) => {
                const after = addDays(i.lock!.endDate!, 3)
                return (
                  <button key={i.id} type="button" onClick={() => setD(after)} className={cn('w-full flex items-center gap-3 px-3 py-2 text-left text-[12.5px] hover:bg-slate-50', d === after && 'bg-brand-50/60')}>
                    <span className="font-mono text-[11.5px] font-semibold text-ink shrink-0">{i.id}</span>
                    <span className="truncate flex-1 text-ink-2">{i.title}</span>
                    <span className="shrink-0 text-muted num">ends {fmtDate(i.lock!.endDate!)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <ul className="text-[12.5px] text-ink-2 space-y-1 list-disc pl-5">
          <li>The MRN of every month that has ended by then is read; receipts count against each request's locked plan.</li>
          <li>Requests whose locked timeline has ended move to Finance verification by themselves.</li>
          <li>Approvals, verifications and other actions are dated on COIN's date.</li>
          <li>Back to today keeps the months already read; Reset demo data starts over on the real date.</li>
        </ul>
      </div>
    </Modal>
  )
}
