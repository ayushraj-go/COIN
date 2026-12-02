// ERP check: every part of a request against the real data (SAP Item Master 21 Oct 2026, Consolidated MRN FY'26). Shown on
// the request at every stage, so the workshop owner, Management, the Execution Manager and Finance can see at a glance
// whether the baseline price and the volume the request was raised on hold up.
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Idea } from '../../lib/types'
import { Badge, Button, Card, Icon, cn } from '../../components/ui'
import { inrPrice, num } from '../../lib/format'
import { CHECK_TOLERANCE, erpCheck, type CheckLine, type ErpCheck } from '../../lib/erp'
import { useErp } from '../../lib/erpStore'

const STATUS = {
  match: { label: 'Matches', icon: 'CircleCheck', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  differs: { label: 'Differs', icon: 'TriangleAlert', cls: 'text-amber-800 bg-amber-50 border-amber-200' },
  'no data': { label: 'Nothing to compare', icon: 'Minus', cls: 'text-slate-600 bg-slate-50 border-slate-200' },
} as const

function Verdict({ c, unit }: { c: CheckLine; unit: 'price' | 'qty' }) {
  const s = STATUS[c.status]
  const fmt = (v: number) => (unit === 'price' ? inrPrice(v) : num(v))
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="num font-semibold text-ink">{fmt(c.value)}</span>
        <span className={cn('inline-flex items-center gap-1 h-[22px] px-2 rounded-full border text-[11.5px] font-semibold', s.cls)}>
          <Icon name={s.icon} size={12} />{c.status === 'differs' && c.diffPct != null ? `${c.diffPct > 0 ? '+' : '−'}${Math.abs(c.diffPct).toFixed(1)}% vs data` : s.label}
        </span>
      </div>
      <div className="text-[11.5px] text-muted mt-0.5">{c.erp != null ? <>Data: <span className="num text-ink-2">{fmt(c.erp)}</span> · {c.basis}</> : unit === 'price' ? 'No usable price in the extracts' : 'No MRN volume for this part'}</div>
    </div>
  )
}

function PartRow({ k }: { k: ErpCheck }) {
  const nav = useNavigate()
  const prices = k.mrn ? [...new Set(k.mrn.rows.map((r) => r.unitPrice))].sort((a, b) => a - b) : []
  return (
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[12px] font-semibold text-ink">{k.partCode}</span>
          {k.found && <Badge color={k.found === 'MRN' ? 'var(--color-brand-600)' : 'var(--color-teal-600)'}>{k.found === 'MRN' ? "MRN FY'26" : 'SAP Item Master'}</Badge>}
        </div>
        <div className="text-[11.5px] text-muted mt-1 leading-snug">
          {k.mrn ? <>{k.mrn.rows.length} MRN rows · {k.mrn.sites.join(', ')} · unit price <span className="whitespace-nowrap">{prices.length > 1 ? `${inrPrice(prices[0])} – ${inrPrice(prices[prices.length - 1])}` : inrPrice(prices[0])}</span> · Apr–Sep qty {num(Math.round(k.mrn.qty))}</>
            : k.sap ? <>{k.sap.rows.length} plant row{k.sap.rows.length === 1 ? '' : 's'} · {k.sap.priced.length} priced · {k.sap.rows[0].description}</>
              : 'Not in the SAP Item Master or the MRN FY\'26 extract'}
        </div>
        {k.found && <Button size="xs" icon="ArrowUpRight" className="mt-1.5" onClick={() => nav(`/erp?tab=${k.found === 'MRN' ? 'mrn' : 'items'}&q=${encodeURIComponent(k.partCode)}`)}>Open in ERP data</Button>}
      </div>
      <div><div className="text-[11px] font-semibold uppercase tracking-[.06em] text-muted mb-1">Baseline price</div><Verdict c={k.baseline} unit="price" /></div>
      <div><div className="text-[11px] font-semibold uppercase tracking-[.06em] text-muted mb-1">Annual volume</div><Verdict c={k.volume} unit="qty" /></div>
    </div>
  )
}

/** Renders only when at least one part of the request is in the ERP data */
export function ErpCheckCard({ idea }: { idea: Idea }) {
  const erp = useErp()
  const checks = useMemo(() => (erp ? idea.parts.map((p) => erpCheck(p, erp.items, erp.mrnIndex)) : []), [erp, idea.parts])
  if (!checks.some((c) => c.found)) return null
  const lines = checks.flatMap((c) => [c.baseline, c.volume]).filter((l) => l.status !== 'no data')
  const differs = lines.filter((l) => l.status === 'differs').length
  return (
    <Card title="ERP check" icon="ShieldCheck" pad={false}
      subtitle={`Each part against the SAP Item Master (21 Oct 2026) and the Consolidated MRN FY'26 · price within ${CHECK_TOLERANCE.price}%, volume within ${CHECK_TOLERANCE.volume}%`}
      actions={differs
        ? <Badge color="var(--color-amber-600)" icon="TriangleAlert">{differs} of {lines.length} differ from the data</Badge>
        : <Badge color="var(--color-emerald-600)" icon="CircleCheck">{lines.length} of {lines.length} match the data</Badge>}>
      <div className="divide-y divide-line border-t border-line" data-testid="erp-check">
        {checks.map((k) => <PartRow key={k.partCode} k={k} />)}
      </div>
    </Card>
  )
}
