// Consolidated MRN FY'26 — every row of the pivot (business unit × item code × unit price), the month columns and the totals the
// PDF prints, a month-by-month chart and the business-unit split
import React, { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Button, DataTable, Icon, cn, type Column } from '../../components/ui'
import { inrPrice, inrShort, num } from '../../lib/format'
import { mrnStats, type MrnRow } from '../../lib/erp'
import type { ErpData } from '../../lib/erpStore'
import { AXIS_TICK, GRID_STROKE } from '../home/shared'
import { Amount, Pick, SearchBox, StatTile } from './common'

const qtyOf = (r: MrnRow) => (r.unitPrice ? r.total / r.unitPrice : 0)

export function MrnTab({ data, q, setQ }: { data: ErpData; q: string; setQ: (v: string) => void }) {
  const months = data.mrnPack.months
  const all = useMemo(() => mrnStats(data.mrn), [data.mrn])
  const [site, setSite] = useState('All')
  const [month, setMonth] = useState('All')
  const rows = useMemo(() => {
    const k = q.trim().toLowerCase()
    const m = months.indexOf(month)
    return data.mrn.filter((r) => (site === 'All' || r.site === site) && (m < 0 || r.months[m] != null) && (!k || r.itemCode.toLowerCase().includes(k) || r.businessUnit.toLowerCase().includes(k)))
  }, [data.mrn, q, site, month, months])
  const shown = useMemo(() => mrnStats(rows), [rows])
  const filtered = q.trim() !== '' || site !== 'All' || month !== 'All'
  const clear = () => { setQ(''); setSite('All'); setMonth('All') }
  const peak = all.byMonth.indexOf(Math.max(...all.byMonth))
  const chart = months.map((m, i) => ({ month: m, value: shown.byMonth[i] ?? 0 }))
  const maxSite = Math.max(...all.bySite.map((s) => s.total))

  const columns: Column<MrnRow>[] = [
    { key: 'site', label: 'Business Unit', value: (r) => r.businessUnit, exportLabel: 'Business Unit', render: (r) => <span className="whitespace-nowrap" title={r.businessUnit}><span className="text-muted">Amber · </span><b className="font-semibold text-ink">{r.site}</b></span> },
    { key: 'itemCode', label: 'Item Code', render: (r) => <span className="font-mono text-[12px] font-semibold text-ink">{r.itemCode}</span> },
    { key: 'unitPrice', label: 'Unit Price', align: 'right', value: (r) => r.unitPrice, render: (r) => <span className="num">{r.unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
    ...months.map((m, i): Column<MrnRow> => ({ key: `m${i}`, label: m, align: 'right', value: (r) => r.months[i] ?? '', exportLabel: `${m} (₹)`, render: (r) => <Amount v={r.months[i]} /> })),
    { key: 'total', label: 'Grand Total', align: 'right', value: (r) => r.total, exportLabel: 'Grand Total (₹)', render: (r) => <Amount v={r.total} strong /> },
    { key: 'qty', label: 'Qty', align: 'right', value: qtyOf, exportLabel: 'Qty (amount ÷ unit price)', render: (r) => <span className="num text-ink-2">{num(qtyOf(r))}</span> },
  ]
  const footer = rows.length ? (
    <tfoot>
      <tr className="bg-slate-50 font-semibold">
        <td colSpan={3} className="text-ink">{filtered ? `Total of ${num(rows.length)} rows shown` : 'Grand Total'}</td>
        {shown.byMonth.map((v, i) => <td key={i} style={{ textAlign: 'right' }}><Amount v={v} strong /></td>)}
        <td style={{ textAlign: 'right' }}><Amount v={shown.total} strong /></td>
        <td />
      </tr>
    </tfoot>
  ) : undefined

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile icon="IndianRupee" label={`MRN value · ${months[0]}–${months[months.length - 1]}`} value={inrShort(all.total)} sub={<>₹ {all.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })} — the PDF's Grand Total</>} />
        <StatTile icon="Barcode" label="Item codes" value={all.codes} sub={`${num(all.rows)} rows: one per business unit, item code and unit price`} />
        <StatTile icon="Factory" label="Business units" value={all.bySite.length} sub={`Largest ${all.bySite[0].site} ${inrShort(all.bySite[0].total)} · ${all.bySite[1].site} ${inrShort(all.bySite[1].total)}`} />
        <StatTile icon="CalendarRange" label="Peak month" value={months[peak]} sub={`${inrShort(all.byMonth[peak])} · ${all.reversals} cells are reversals (negative amounts)`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-3">
        <section className="card p-4 min-w-0">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[14px] font-bold text-ink">MRN value by month</h2>
              <p className="text-[12px] text-muted">{filtered ? `${num(rows.length)} rows shown` : `All ${num(all.rows)} rows`} · ₹ by MRN date</p>
            </div>
            <span className="text-[13px] font-bold text-ink num">{inrShort(shown.total)}</span>
          </div>
          <div className="h-[220px]" role="img" aria-label={`MRN value by month: ${chart.map((d) => `${d.month} ${inrShort(d.value)}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => inrShort(v, 1)} tick={AXIS_TICK} axisLine={false} tickLine={false} width={72} />
                <RTooltip cursor={{ fill: 'rgb(27 49 111 / .05)' }} content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload as (typeof chart)[number]
                  return (
                    <div className="rounded-xl bg-white border border-line shadow-xl px-3 py-2 text-[12px] min-w-[170px]">
                      <div className="font-semibold text-ink">{d.month} · FY'26</div>
                      <div className="flex justify-between gap-4 mt-1"><span className="text-muted">MRN value</span><b className="num">{inrShort(d.value)}</b></div>
                      <div className="text-[11px] text-muted num">₹ {d.value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                  )
                }} />
                <Bar dataKey="value" name="MRN value" fill="var(--color-brand-600)" radius={[4, 4, 0, 0]} maxBarSize={44} cursor="pointer" onClick={(d: any) => setMonth((m) => (m === d.month ? 'All' : d.month))} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-4 min-w-0">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[14px] font-bold text-ink">By business unit</h2>
              <p className="text-[12px] text-muted">Click one to filter the rows</p>
            </div>
            {site !== 'All' && <Button size="sm" variant="ghost" icon="X" onClick={() => setSite('All')}>All units</Button>}
          </div>
          <div className="space-y-1 max-h-[220px] overflow-y-auto pr-1">
            {all.bySite.map((s) => (
              <button key={s.businessUnit} type="button" onClick={() => setSite((v) => (v === s.site ? 'All' : s.site))} title={s.businessUnit}
                className={cn('w-full grid grid-cols-[104px_minmax(0,1fr)_74px] items-center gap-2 rounded-lg px-1.5 py-1 text-left text-[12px] hover:bg-slate-50', site === s.site && 'bg-brand-50/70')}>
                <span className="font-semibold text-ink truncate">{s.site}</span>
                <span className="h-2.5 rounded-full bg-[var(--color-gray-100)] overflow-hidden"><span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.max((s.total / maxSite) * 100, 1)}%`, opacity: site === 'All' || site === s.site ? 1 : 0.35 }} /></span>
                <span className="num text-right text-ink-2">{inrShort(s.total)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-line bg-white px-3.5 py-2 text-[12px] text-ink-2">
        <Icon name="Info" size={14} className="text-muted mt-0.5 shrink-0" />
        <span>The pivot is filtered on <b className="text-ink">Vendor Name = {data.mrnPack.source.vendorFilter}</b> and does not list the vendors, so these rows carry no vendor. Qty is the amount divided by the unit price; a bracketed amount is a reversal.</span>
      </div>

      <DataTable rows={rows} columns={columns} rowKey={(r) => `${r.businessUnit}|${r.itemCode}|${r.unitPrice}`} exportName="COIN_Consolidated_MRN_FY26" footer={footer}
        toolbar={<>
          <SearchBox label="Search the MRN" value={q} onChange={setQ} placeholder="Item code or business unit…" width={240} />
          <Pick label="Business unit" value={site} onChange={setSite} options={[{ value: 'All', label: 'All business units' }, ...all.bySite.map((s) => ({ value: s.site, label: `${s.site} (${s.rows})` }))]} />
          <Pick label="Month" value={month} onChange={setMonth} options={[{ value: 'All', label: 'Any month' }, ...months.map((m) => ({ value: m, label: `MRN in ${m}` }))]} />
          {filtered && <Button size="sm" variant="ghost" icon="X" onClick={clear}>Clear</Button>}
        </>} />
      <p className="text-[11.5px] text-muted">Unit prices are ₹ per unit as billed; {inrPrice(Math.min(...data.mrn.map((r) => r.unitPrice)))} to {inrPrice(Math.max(...data.mrn.map((r) => r.unitPrice)))} across the {num(all.rows)} rows.</p>
    </div>
  )
}
