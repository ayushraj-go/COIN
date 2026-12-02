// Pieces shared by the two ERP data tabs
import React from 'react'
import { Icon, cn } from '../../components/ui'

export const Dot = () => <span className="h-1 w-1 rounded-full bg-[var(--color-slate-300)]" aria-hidden />

export function StatTile({ icon, label, value, sub, pct, warn, onClick, active }: { icon: string; label: string; value: React.ReactNode; sub: React.ReactNode; pct?: number; warn?: boolean; onClick?: () => void; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className={cn('card text-left px-4 py-3.5 min-w-0 transition-colors', onClick && 'hover:border-[var(--color-slate-300)]', active && '!border-brand-300 bg-brand-50/40')}>
      <div className="flex items-center gap-2 text-[12px] font-medium text-muted">
        <span className="h-6 w-6 rounded-md bg-[var(--color-gray-100)] text-ink-2 grid place-items-center"><Icon name={icon} size={13} /></span>
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-baseline gap-2 mt-2">
        <span className="text-[24px] leading-none font-bold tracking-[-0.02em] text-ink num">{value}</span>
        {pct != null && <span className={cn('text-[12px] font-semibold num', warn ? 'text-[var(--color-amber-700)]' : 'text-accent-700')}>{Math.round(pct * 1000) / 10}%</span>}
      </div>
      {pct != null ? (
        <div className="mt-2 h-1.5 rounded-full bg-[var(--color-gray-100)] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(pct * 100, 1.5)}%`, background: warn ? 'var(--color-amber-600)' : 'var(--color-emerald-500)' }} /></div>
      ) : <div className="mt-2 h-1.5" />}
      <div className="text-[11.5px] text-muted mt-1.5 line-clamp-2">{sub}</div>
    </button>
  )
}

export function SearchBox({ value, onChange, placeholder, label, width = 260 }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; width?: number }) {
  return (
    <div className="relative" style={{ width }}>
      <Icon name="Search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
      <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input !h-9 !pl-8 !pr-8 w-full text-[12.5px]" />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center rounded text-muted hover:text-ink"><Icon name="X" size={13} /></button>}
    </div>
  )
}

export function Pick({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: { value: string; label: string }[] }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="input !h-9 !w-auto !py-0 text-[12.5px] max-w-[220px]">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/** A PDF amount: blank cell stays blank, a negative amount shows in brackets the way the pivot prints it */
export function Amount({ v, strong }: { v: number | null | undefined; strong?: boolean }) {
  if (v == null) return <span className="text-[var(--color-slate-300)]">·</span>
  const s = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return <span className={cn('num whitespace-nowrap', v < 0 && 'text-[var(--color-red-700)]', strong && 'font-semibold text-ink')}>{v < 0 ? `(${s})` : s}</span>
}
