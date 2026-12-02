// localStorage that never throws. When the browser is full the app's own data wins: first the ERP copy goes (COIN rebuilds it
// from the front end on the next open), then the e-mail / notification logs (demo-only history) are trimmed, and only then does
// the app say its changes are not being kept.
import { ERP_KEYS } from '../lib/erp'

const emitWindow = (name: string) => { try { window.dispatchEvent(new Event(name)) } catch { /* no window */ } }

export function makeSafeStorage(ls: () => Storage, emit: (event: 'coin-erp-evicted' | 'coin-storage-full') => void = emitWindow): Storage {
  const tryWrite = (k: string, v: string) => { try { ls().setItem(k, v); return true } catch { return false } }
  return {
    get length() { try { return ls().length } catch { return 0 } },
    key: (i) => { try { return ls().key(i) } catch { return null } },
    clear: () => { try { ls().clear() } catch { /* ignore */ } },
    getItem: (k) => { try { return ls().getItem(k) } catch { return null } },
    removeItem: (k) => { try { ls().removeItem(k) } catch { /* ignore */ } },
    setItem: (k, v) => {
      if (tryWrite(k, v)) return
      // 1. the ERP copy gives way
      let evicted = false
      for (const key of Object.values(ERP_KEYS)) {
        try { if (ls().getItem(key) != null) { ls().removeItem(key); evicted = true } } catch { /* ignore */ }
      }
      if (evicted) emit('coin-erp-evicted')
      if (evicted && tryWrite(k, v)) return
      // 2. trim the demo-only logs
      try {
        const o = JSON.parse(v)
        if (o?.state) { o.state.emails = (o.state.emails ?? []).slice(0, 50); o.state.notifications = (o.state.notifications ?? []).slice(0, 50) }
        if (tryWrite(k, JSON.stringify(o))) return
      } catch { /* not JSON */ }
      // 3. keep working in memory, and tell the user their changes are not being kept
      emit('coin-storage-full')
    },
  }
}
