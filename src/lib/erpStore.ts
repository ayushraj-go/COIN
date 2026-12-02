// The ERP data in the browser. On every start (main.tsx) COIN checks localStorage for a current copy of both packs; when one is
// missing, stale or broken it loads the packs that ship with the front end and writes them in, so the data is there the moment
// the link opens, with no database. Pages read through `useErp`.
import { useEffect, useSyncExternalStore } from 'react'
import { ERP_KEYS, itemRows, loadErp, mrnByCode, mrnRows, seedErp, type ItemPack, type ItemRow, type MrnItem, type MrnPack, type MrnRow } from './erp'

export interface ErpData {
  itemPack: ItemPack
  mrnPack: MrnPack
  items: ItemRow[]
  mrn: MrnRow[]
  mrnIndex: Map<string, MrnItem>
  seededAt: string
  /** false when the browser refused the copy (storage full or blocked): the data is then held for this session only */
  inStorage: boolean
}

let cache: ErpData | null = null
let pending: Promise<ErpData> | null = null
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())
const ls = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

const build = (itemPack: ItemPack, mrnPack: MrnPack, seededAt: string, inStorage: boolean): ErpData => {
  const mrn = mrnRows(mrnPack)
  return { itemPack, mrnPack, items: itemRows(itemPack), mrn, mrnIndex: mrnByCode(mrn), seededAt, inStorage }
}

/** Reads the copy in localStorage, or seeds it from the packs in the front end. Safe to call any number of times */
export function ensureErpSeeded(): Promise<ErpData> {
  if (cache) return Promise.resolve(cache)
  if (pending) return pending
  const st = ls()
  const have = st ? loadErp(st) : null
  if (have) {
    cache = build(have.items, have.mrn, have.seededAt, true)
    notify()
    return Promise.resolve(cache)
  }
  pending = Promise.all([import('../data/erp/itemMaster.json'), import('../data/erp/mrnFy26.json')]).then(([a, b]) => {
    const items = ((a as any).default ?? a) as ItemPack
    const mrn = ((b as any).default ?? b) as MrnPack
    const now = new Date().toISOString()
    const res = st ? seedErp(st, { items, mrn }, now) : { stored: false }
    cache = build(items, mrn, now, res.stored)
    pending = null
    notify()
    return cache
  })
  return pending
}

/** Characters each key takes in localStorage (0 when absent) */
export function erpStorageSize(): Record<keyof typeof ERP_KEYS, number> {
  const st = ls()
  const len = (k: string) => { try { return st?.getItem(k)?.length ?? 0 } catch { return 0 } }
  return { items: len(ERP_KEYS.items), mrn: len(ERP_KEYS.mrn) }
}

// the app's own data took the room (src/store/safeStorage.ts): the copy is now held for this session only
try {
  window.addEventListener('coin-erp-evicted', () => { if (cache) { cache = { ...cache, inStorage: false }; notify() } })
} catch { /* no window */ }

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useErp(): ErpData | null {
  const data = useSyncExternalStore(subscribe, () => cache)
  useEffect(() => { if (!cache) void ensureErpSeeded() }, [])
  return data
}
