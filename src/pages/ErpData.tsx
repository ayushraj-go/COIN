// ERP data — the SAP Item Master (21 Oct 2026) and the Consolidated MRN FY'26, read-only, exactly as the PDF extracts print them.
// The data ships with the front end and is kept in this browser's localStorage (lib/erpStore.ts): no database, there on first open.
import React from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Icon, SkeletonGrid, Tabs } from '../components/ui'
import { fmtDateTime, num } from '../lib/format'
import { ERP_KEYS } from '../lib/erp'
import { erpStorageSize, useErp } from '../lib/erpStore'
import { Dot } from './erp/common'
import { ItemMasterTab } from './erp/ItemMasterTab'
import { MrnTab } from './erp/MrnTab'

const kb = (chars: number) => `${num(Math.round(chars / 1024))} KB`

export default function ErpData() {
  const data = useErp()
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') === 'mrn' ? 'mrn' : 'items'
  const q = sp.get('q') ?? ''
  const setParam = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  const size = data ? erpStorageSize() : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[var(--color-gray-900)] text-white grid place-items-center shrink-0 shadow-[0_6px_16px_-10px_rgb(16_24_40/.8)]">
            <Icon name="Database" size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] leading-tight font-bold tracking-[-0.02em] text-ink">ERP data</h1>
              <Badge color="var(--color-slate-600)" soft="var(--color-gray-100)" icon="Lock">Read-only</Badge>
            </div>
            <p className="text-[12.5px] text-muted mt-0.5">The SAP item master and the consolidated MRN, row for row. Capture My Idea picks part codes, prices and volumes from here.</p>
          </div>
        </div>
      </div>

      {/* provenance: which file, and where the copy lives */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <span className="h-5 px-1.5 rounded-md bg-[var(--color-gray-900)] text-white text-[10.5px] font-bold tracking-wide grid place-items-center">{tab === 'items' ? 'SAP' : 'MRN'}</span>
          {tab === 'items' ? 'Item Master · 21 Oct 2026' : "Consolidated MRN FY'26 · Apr–Sep"}
        </span>
        <Dot />
        <span className="inline-flex items-center gap-1"><Icon name="FileText" size={12} className="text-muted" />Source <span className="font-mono text-[11.5px] text-ink">{data ? (tab === 'items' ? data.itemPack.source.file : data.mrnPack.source.file) : '…'}</span>{data && <span className="text-muted">({tab === 'items' ? data.itemPack.source.pages : data.mrnPack.source.pages} pages)</span>}</span>
        <Dot />
        {data && (data.inStorage ? (
          <span className="inline-flex items-center gap-1" title={`localStorage keys ${ERP_KEYS.items} (${kb(size!.items)}) and ${ERP_KEYS.mrn} (${kb(size!.mrn)})`}>
            <Icon name="HardDrive" size={12} className="text-muted" />Kept in this browser <span className="font-mono text-[11.5px] text-ink">localStorage · {tab === 'items' ? ERP_KEYS.items : ERP_KEYS.mrn}</span>
            <span className="text-muted">({kb(tab === 'items' ? size!.items : size!.mrn)}, since {fmtDateTime(data.seededAt)})</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[var(--color-amber-700)]"><Icon name="TriangleAlert" size={12} />This browser's storage is full: the data is held for this session and written again on the next open</span>
        ))}
      </div>

      <Tabs layoutId="erp-tabs" value={tab} onChange={(k) => setSp((p) => { const n = new URLSearchParams(p); n.set('tab', k); n.delete('q'); return n }, { replace: true })} tabs={[
        { key: 'items', label: 'Item Master', icon: 'Package', count: data?.items.length },
        { key: 'mrn', label: "MRN FY'26", icon: 'Truck', count: data?.mrn.length },
      ]} />

      {!data ? <SkeletonGrid rows={3} /> : tab === 'items'
        ? <ItemMasterTab data={data} q={q} setQ={(v) => setParam('q', v)} />
        : <MrnTab data={data} q={q} setQ={(v) => setParam('q', v)} />}
    </div>
  )
}
