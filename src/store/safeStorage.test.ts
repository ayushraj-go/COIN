// The app's own data comes first in localStorage: when the browser runs out of room, the ERP copy (rebuilt from the front end on
// the next open) gives way before any demo history is trimmed, and nothing ever throws.
import { describe, expect, it } from 'vitest'
import { makeSafeStorage } from './safeStorage'
import { ERP_KEYS } from '../lib/erp'

/** a localStorage that refuses a write once the stored characters would pass `cap` */
function cappedStorage(cap: number) {
  const m = new Map<string, string>()
  const used = (skip?: string) => [...m].reduce((a, [k, v]) => a + (k === skip ? 0 : k.length + v.length), 0)
  return {
    m,
    get length() { return m.size },
    key: (i: number) => [...m.keys()][i] ?? null,
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    removeItem: (k: string) => { m.delete(k) },
    setItem: (k: string, v: string) => {
      if (used(k) + k.length + v.length > cap) throw new DOMException('full', 'QuotaExceededError')
      m.set(k, v)
    },
  } as Storage & { m: Map<string, string> }
}

const APP_KEY = 'coin-cost-innovation-hub-v15'
const appState = (emails: number) => JSON.stringify({ state: { ideas: ['x'], emails: Array.from({ length: emails }, (_, i) => `mail ${i}`), notifications: [] }, version: 7 })

describe('safe storage', () => {
  it('writes straight through when there is room', () => {
    const ls = cappedStorage(10_000)
    const events: string[] = []
    makeSafeStorage(() => ls, (e) => events.push(e)).setItem(APP_KEY, appState(3))
    expect(ls.getItem(APP_KEY)).toBe(appState(3))
    expect(events).toEqual([])
  })
  it('drops the ERP copy before anything of the app when the browser is full', () => {
    const ls = cappedStorage(2_000)
    ls.setItem(ERP_KEYS.items, 'x'.repeat(900))
    ls.setItem(ERP_KEYS.mrn, 'y'.repeat(400))
    const events: string[] = []
    const big = appState(60) // ~ 1 000 characters: fits only once the ERP copy is gone
    makeSafeStorage(() => ls, (e) => events.push(e)).setItem(APP_KEY, big)
    expect(ls.getItem(APP_KEY)).toBe(big)
    expect(ls.getItem(ERP_KEYS.items)).toBeNull()
    expect(ls.getItem(ERP_KEYS.mrn)).toBeNull()
    expect(events).toEqual(['coin-erp-evicted'])
  })
  it('then trims the e-mail log, and as a last resort reports storage full without throwing', () => {
    const ls = cappedStorage(900)
    const events: string[] = []
    const safe = makeSafeStorage(() => ls, (e) => events.push(e))
    safe.setItem(APP_KEY, appState(120))
    expect(JSON.parse(ls.getItem(APP_KEY)!).state.emails).toHaveLength(50)
    const tiny = cappedStorage(10)
    expect(() => makeSafeStorage(() => tiny, (e) => events.push(e)).setItem(APP_KEY, appState(1))).not.toThrow()
    expect(events[events.length - 1]).toBe('coin-storage-full')
  })
  it('reads and removes without throwing when storage is blocked', () => {
    const blocked = () => { throw new DOMException('denied', 'SecurityError') }
    const safe = makeSafeStorage(blocked as unknown as () => Storage, () => {})
    expect(safe.getItem(APP_KEY)).toBeNull()
    expect(() => safe.removeItem(APP_KEY)).not.toThrow()
    expect(safe.length).toBe(0)
  })
})
