// Item Master — SAP material master as of 21 Oct 2026, every row and every column of the PDF, with search and filters
import React, { useMemo, useState } from 'react'
import { Badge, Button, DataTable, Drawer, Icon, cn, type Column } from '../../components/ui'
import { fmtDate, inrPrice, num } from '../../lib/format'
import { ITEM_HEADINGS, isPlaceholderPrice, itemStats, type ItemRow } from '../../lib/erp'
import type { ErpData } from '../../lib/erpStore'
import { Pick, SearchBox, StatTile } from './common'

type PriceFilter = 'all' | 'priced' | 'placeholder'

export function ItemMasterTab({ data, q, setQ }: { data: ErpData; q: string; setQ: (v: string) => void }) {
  const stats = useMemo(() => itemStats(data.items), [data.items])
  const [plant, setPlant] = useState('All')
  const [group, setGroup] = useState('All')
  const [unit, setUnit] = useState('All')
  const [price, setPrice] = useState<PriceFilter>('all')
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => {
    const k = q.trim().toLowerCase()
    return data.items.filter((r) =>
      (plant === 'All' || r.plant === plant) && (group === 'All' || r.matlGroup === group) && (unit === 'All' || r.unit === unit) &&
      (price === 'all' || (price === 'placeholder') === isPlaceholderPrice(r.price)) &&
      (!k || r.material.toLowerCase().includes(k) || r.description.toLowerCase().includes(k) || r.matlGroup.toLowerCase().includes(k)))
  }, [data.items, q, plant, group, unit, price])
  const filtered = q.trim() !== '' || plant !== 'All' || group !== 'All' || unit !== 'All' || price !== 'all'
  const clear = () => { setQ(''); setPlant('All'); setGroup('All'); setUnit('All'); setPrice('all') }

  const columns: Column<ItemRow>[] = [
    { key: 'material', label: ITEM_HEADINGS.material, render: (r) => <span className="font-mono text-[12px] font-semibold text-ink">{r.material}</span> },
    { key: 'plant', label: ITEM_HEADINGS.plant, render: (r) => <span className="font-mono text-[12px]">{r.plant}</span> },
    { key: 'valType', label: ITEM_HEADINGS.valType, render: (r) => r.valType || <span className="text-[var(--color-slate-300)]">·</span> },
    { key: 'description', label: ITEM_HEADINGS.description, render: (r) => <span className="text-ink">{r.description}</span> },
    { key: 'lastChange', label: ITEM_HEADINGS.lastChange, value: (r) => r.lastChange, render: (r) => <span className="num whitespace-nowrap">{fmtDate(r.lastChange)}</span> },
    { key: 'unit', label: ITEM_HEADINGS.unit },
    { key: 'pgr', label: ITEM_HEADINGS.pgr, render: (r) => r.pgr || <span className="text-[var(--color-slate-300)]">·</span> },
    { key: 'abc', label: ITEM_HEADINGS.abc, render: (r) => r.abc || <span className="text-[var(--color-slate-300)]">·</span> },
    { key: 'valClass', label: ITEM_HEADINGS.valClass },
    { key: 'price', label: ITEM_HEADINGS.price, align: 'right', value: (r) => r.price, render: (r) => <span className={cn('num whitespace-nowrap', isPlaceholderPrice(r.price) ? 'text-muted' : 'font-semibold text-ink')} title={isPlaceholderPrice(r.price) ? 'No valuation price at this plant yet (SAP placeholder)' : undefined}>{r.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
    { key: 'currency', label: ITEM_HEADINGS.currency },
    { key: 'per', label: ITEM_HEADINGS.per, align: 'right' },
    { key: 'createdBy', label: ITEM_HEADINGS.createdBy },
    { key: 'matlGroup', label: ITEM_HEADINGS.matlGroup, render: (r) => <span className="font-mono text-[12px]">{r.matlGroup}</span> },
    { key: 'mtyp', label: ITEM_HEADINGS.mtyp, render: (r) => <Badge color="var(--color-slate-600)" soft="var(--color-gray-100)">{r.mtyp}</Badge> },
  ]
  const material = open ? data.items.filter((r) => r.material === open) : []

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile icon="Package" label="Materials" value={num(stats.materials)} sub={`${num(stats.rows)} material × plant rows · type ${stats.mtyp.map((m) => m.key).join(', ')} (raw material)`} />
        <StatTile icon="Factory" label="Plants" value={stats.plants.length} sub={stats.plants.slice(0, 4).map((p) => `${p.key} · ${num(p.rows)}`).join('  ·  ')} />
        <StatTile icon="Boxes" label="Material groups" value={stats.groups.length} sub={`Largest ${stats.groups[0].key} (${num(stats.groups[0].materials)} materials) · units ${stats.units.map((u) => u.key).join(', ')}`} />
        <StatTile icon="IndianRupee" label="Rows with a price" value={num(stats.priced)} pct={stats.priced / stats.rows} warn
          sub={<>{num(stats.placeholder)} rows have no price yet ({num(stats.placeholder - stats.zeroPrice)} at ₹ 0.01, {num(stats.zeroPrice)} at ₹ 0.00) · changed {fmtDate(stats.firstChange)} – {fmtDate(stats.lastChange)}</>}
          active={price === 'placeholder'} onClick={() => setPrice((p) => (p === 'placeholder' ? 'all' : 'placeholder'))} />
      </div>

      <DataTable rows={rows} columns={columns} rowKey={(r) => `${r.material}-${r.plant}`} exportName="COIN_SAP_Item_Master_21-Oct-2026" onRowClick={(r) => setOpen(r.material)}
        toolbar={<>
          <SearchBox label="Search the item master" value={q} onChange={setQ} placeholder="Material, description or group…" />
          <Pick label="Plant" value={plant} onChange={setPlant} options={[{ value: 'All', label: 'All plants' }, ...stats.plants.map((p) => ({ value: p.key, label: `Plant ${p.key} (${num(p.rows)})` }))]} />
          <Pick label="Material group" value={group} onChange={setGroup} options={[{ value: 'All', label: 'All groups' }, ...[...stats.groups].sort((a, b) => a.key.localeCompare(b.key)).map((g) => ({ value: g.key, label: `${g.key} (${num(g.rows)})` }))]} />
          <Pick label="Unit" value={unit} onChange={setUnit} options={[{ value: 'All', label: 'All units' }, ...stats.units.map((u) => ({ value: u.key, label: `${u.key} (${num(u.rows)})` }))]} />
          <Pick label="Price" value={price} onChange={(v) => setPrice(v as PriceFilter)} options={[{ value: 'all', label: 'Any price' }, { value: 'priced', label: 'Priced' }, { value: 'placeholder', label: 'No price (₹ 0.01 or 0.00)' }]} />
          {filtered && <Button size="sm" variant="ghost" icon="X" onClick={clear}>Clear</Button>}
        </>} />

      <Drawer open={!!open} onClose={() => setOpen(null)} width={560} title={material[0] ? <span><span className="font-mono">{material[0].material}</span> · {material[0].description}</span> : ''}
        subtitle={material[0] ? `Material group ${material[0].matlGroup} · ${material[0].mtyp} · ${material.length} plant${material.length === 1 ? '' : 's'} in the item master` : ''}>
        {material[0] && (
          <div className="p-5 space-y-4">
            <div className="card overflow-hidden">
              <table className="tbl">
                <thead><tr><th>Plant</th><th>Last Chg.</th><th>BUn</th><th>PGr</th><th style={{ textAlign: 'right' }}>Price</th></tr></thead>
                <tbody>
                  {material.map((r) => (
                    <tr key={r.plant}>
                      <td className="font-mono">{r.plant}</td>
                      <td className="num">{fmtDate(r.lastChange)}</td>
                      <td>{r.unit}</td>
                      <td>{r.pgr || '·'}</td>
                      <td style={{ textAlign: 'right' }} className={cn('num', isPlaceholderPrice(r.price) ? 'text-muted' : 'font-semibold text-ink')}>{inrPrice(r.price)}{isPlaceholderPrice(r.price) && <div className="text-[10.5px]">placeholder</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card p-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
              {(['valClass', 'currency', 'per', 'createdBy', 'valType', 'abc'] as const).map((k) => (
                <div key={k} className="flex justify-between gap-2 border-b border-dashed border-line pb-1.5"><span className="text-muted">{ITEM_HEADINGS[k]}</span><span className="font-medium text-ink">{String(material[0][k] || '—')}</span></div>
              ))}
            </div>
            <p className="text-[12px] text-muted flex items-start gap-1.5"><Icon name="Info" size={13} className="mt-0.5 shrink-0" />A row priced ₹ 0.01 (or 0.00) has no valuation price at that plant yet. When this material is picked on Capture My Idea, COIN offers the price of its latest priced plant row as the baseline.</p>
          </div>
        )}
      </Drawer>
    </div>
  )
}
