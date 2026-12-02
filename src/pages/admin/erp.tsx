// Admin & Masters → ERP data: what the SAP item master and the MRN FY'26 extracts hold, where the browser keeps them, and the way in
import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Icon, KV, SkeletonGrid } from '../../components/ui'
import { fmtDateTime, inrShort, num } from '../../lib/format'
import { ERP_DATA_VERSION, ERP_KEYS, itemStats, mrnStats } from '../../lib/erp'
import { erpStorageSize, useErp } from '../../lib/erpStore'

export function ErpDataAdmin() {
  const data = useErp()
  const nav = useNavigate()
  const s = useMemo(() => (data ? { i: itemStats(data.items), m: mrnStats(data.mrn), size: erpStorageSize() } : null), [data])
  if (!data || !s) return <SkeletonGrid rows={2} />
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card title="Item Master (SAP)" subtitle={`${data.itemPack.source.file} · ${data.itemPack.source.pages} pages`} icon="Package"
          actions={<Button size="sm" icon="ArrowRight" onClick={() => nav('/erp?tab=items')}>Open</Button>}>
          <KV k="Materials" v={num(s.i.materials)} />
          <KV k="Material × plant rows" v={num(s.i.rows)} />
          <KV k="Plants · material groups" v={`${s.i.plants.length} · ${s.i.groups.length}`} />
          <KV k="Rows with a price" v={`${num(s.i.priced)} (${num(s.i.placeholder)} with no price yet: ₹ 0.01 or 0.00)`} />
          <KV k="Material type" v={s.i.mtyp.map((m) => m.key).join(', ')} />
        </Card>
        <Card title="Consolidated MRN FY'26" subtitle={`${data.mrnPack.source.file} · ${data.mrnPack.source.pages} pages`} icon="Truck"
          actions={<Button size="sm" icon="ArrowRight" onClick={() => nav('/erp?tab=mrn')}>Open</Button>}>
          <KV k={`MRN value ${data.mrnPack.months[0]}–${data.mrnPack.months[data.mrnPack.months.length - 1]}`} v={inrShort(s.m.total)} />
          <KV k="Rows · item codes" v={`${num(s.m.rows)} · ${s.m.codes}`} />
          <KV k="Business units" v={s.m.bySite.length} />
          <KV k="Vendors" v={`Not listed (pivot filter ${data.mrnPack.source.vendorFilter})`} />
        </Card>
      </div>
      <div className="rounded-xl border border-line bg-white px-4 py-3 text-[12.5px] text-ink-2 flex items-start gap-2.5">
        <Icon name="HardDrive" size={15} className="text-muted mt-0.5 shrink-0" />
        <div>
          {data.inStorage
            ? <>Kept in this browser's localStorage as <span className="font-mono text-ink">{ERP_KEYS.items}</span> ({num(Math.round(s.size.items / 1024))} KB) and <span className="font-mono text-ink">{ERP_KEYS.mrn}</span> ({num(Math.round(s.size.mrn / 1024))} KB), version {ERP_DATA_VERSION}, since {fmtDateTime(data.seededAt)}. </>
            : <>This browser's storage is full, so the ERP data is held for this session only. </>}
          The data ships with COIN and is written again whenever a browser does not have a current copy, so it is there on every first open. It is read-only: change it in SAP and rebuild it with <span className="font-mono text-ink">tools/erp/extract_erp_pdfs.py</span>.
        </div>
      </div>
    </div>
  )
}
