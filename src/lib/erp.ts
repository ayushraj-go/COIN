// ERP data from the two PDF extracts the business shared (built by tools/erp/extract_erp_pdfs.py):
//  · Item Master — SAP material master as of 21 Oct 2026, one row per material and plant, every column of the PDF
//  · Consolidated MRN FY'26 — MRN amount (₹) by business unit, item code and unit price, Apr–Sep
// The packs ship with the front end and are kept in the browser's localStorage (src/lib/erpStore.ts); this file is pure.
// Neither extract names a vendor: the MRN pivot is filtered on Vendor Name = "(Multiple Items)" without listing them.

export interface ItemRow {
  material: string
  plant: string
  valType: string
  description: string
  /** "Last Chg." of the PDF, YYYY-MM-DD */
  lastChange: string
  unit: string
  pgr: string
  abc: string
  valClass: string
  price: number
  currency: string
  per: number
  createdBy: string
  matlGroup: string
  mtyp: string
}

export interface ItemPack {
  kind: 'item-master'
  source: { file: string; title: string; system: string; asOf: string; pages: number }
  /** columns holding one value in every row of the PDF */
  constants: Partial<Record<keyof ItemRow, string | number>>
  columns: (keyof ItemRow)[]
  rows: (string | number)[][]
}

export interface MrnRow {
  businessUnit: string
  /** the business unit's site, the part in brackets: "DDN-V", "Jhajjar-II", "Sri City P-2" */
  site: string
  itemCode: string
  unitPrice: number
  /** amount (₹) per month in `MrnPack.months` order; null where the PDF cell is blank */
  months: (number | null)[]
  total: number
}

export interface MrnPack {
  kind: 'mrn'
  source: { file: string; title: string; fy: string; pages: number; measure: string; vendorFilter: string }
  months: string[]
  businessUnits: string[]
  /** [business unit index, item code, unit price, months, total] */
  rows: [number, string, number, (number | null)[], number][]
  grandTotal: { months: number[]; total: number }
}

export const ITEM_FIELDS: (keyof ItemRow)[] = ['material', 'plant', 'valType', 'description', 'lastChange', 'unit', 'pgr', 'abc', 'valClass', 'price', 'currency', 'per', 'createdBy', 'matlGroup', 'mtyp']
/** the PDF's own column headings */
export const ITEM_HEADINGS: Record<keyof ItemRow, string> = {
  material: 'Material', plant: 'Plant', valType: 'Val. Type', description: 'Description', lastChange: 'Last Chg.', unit: 'BUn', pgr: 'PGr', abc: 'ABC',
  valClass: 'ValCl', price: 'Price', currency: 'Crcy', per: 'Per', createdBy: 'Created By', matlGroup: 'Matl Group', mtyp: 'MTyp',
}
/** SAP shows a price of ₹ 0.01 (or 0.00) where the plant has no valuation price yet */
export const isPlaceholderPrice = (p: number) => p <= 0.01

export function itemRows(pack: ItemPack): ItemRow[] {
  const idx = pack.columns.map((c) => [c, pack.columns.indexOf(c)] as const)
  return pack.rows.map((r) => {
    const row = { ...pack.constants } as Record<string, string | number>
    for (const [c, i] of idx) row[c] = r[i]
    return row as unknown as ItemRow
  })
}

export const siteOf = (businessUnit: string) => /\(([^)]+)\)\s*$/.exec(businessUnit)?.[1] ?? businessUnit

export function mrnRows(pack: MrnPack): MrnRow[] {
  return pack.rows.map(([bu, itemCode, unitPrice, months, total]) => ({ businessUnit: pack.businessUnits[bu], site: siteOf(pack.businessUnits[bu]), itemCode, unitPrice, months, total }))
}

export interface Tally { key: string; rows: number; materials: number }
function tally(rows: ItemRow[], key: (r: ItemRow) => string): Tally[] {
  const m = new Map<string, { rows: number; mats: Set<string> }>()
  for (const r of rows) {
    const k = key(r)
    const t = m.get(k) ?? { rows: 0, mats: new Set<string>() }
    t.rows++
    t.mats.add(r.material)
    m.set(k, t)
  }
  return [...m].map(([k, t]) => ({ key: k, rows: t.rows, materials: t.mats.size })).sort((a, b) => b.rows - a.rows || a.key.localeCompare(b.key))
}

export function itemStats(rows: ItemRow[]) {
  const dates = rows.map((r) => r.lastChange).sort()
  const placeholder = rows.filter((r) => isPlaceholderPrice(r.price)).length
  return {
    rows: rows.length,
    materials: new Set(rows.map((r) => r.material)).size,
    plants: tally(rows, (r) => r.plant),
    groups: tally(rows, (r) => r.matlGroup),
    units: tally(rows, (r) => r.unit),
    mtyp: tally(rows, (r) => r.mtyp),
    placeholder,
    /** of the placeholder rows, those the PDF prints as 0.00 rather than 0.01 */
    zeroPrice: rows.filter((r) => r.price === 0).length,
    priced: rows.length - placeholder,
    firstChange: dates[0],
    lastChange: dates[dates.length - 1],
  }
}

export function mrnStats(rows: MrnRow[]) {
  const n = rows[0]?.months.length ?? 0
  const byMonth = Array.from({ length: n }, (_, k) => rows.reduce((a, r) => a + (r.months[k] ?? 0), 0))
  const sites = new Map<string, { site: string; businessUnit: string; total: number; byMonth: number[]; rows: number; codes: Set<string> }>()
  for (const r of rows) {
    const s = sites.get(r.businessUnit) ?? { site: r.site, businessUnit: r.businessUnit, total: 0, byMonth: Array(n).fill(0), rows: 0, codes: new Set<string>() }
    s.total += r.total
    r.months.forEach((v, k) => { s.byMonth[k] += v ?? 0 })
    s.rows++
    s.codes.add(r.itemCode)
    sites.set(r.businessUnit, s)
  }
  return {
    rows: rows.length,
    codes: new Set(rows.map((r) => r.itemCode)).size,
    total: rows.reduce((a, r) => a + r.total, 0),
    byMonth,
    bySite: [...sites.values()].map((s) => ({ ...s, codes: s.codes.size })).sort((a, b) => b.total - a.total),
    /** cells with a negative amount: returns or reversals booked in that month */
    reversals: rows.reduce((a, r) => a + r.months.filter((v) => v != null && v < 0).length, 0),
  }
}

export interface MrnItem {
  code: string
  rows: MrnRow[]
  total: number
  /** Σ amount / unit price over the rows, net of reversals */
  qty: number
  /** price of the latest month with a receipt; within that month the largest receipt */
  lastPrice: number
  lastMonth: number
  sites: string[]
}

export function mrnByCode(rows: MrnRow[]): Map<string, MrnItem> {
  const out = new Map<string, MrnItem>()
  for (const r of rows) {
    const c = out.get(r.itemCode) ?? { code: r.itemCode, rows: [], total: 0, qty: 0, lastPrice: 0, lastMonth: -1, sites: [] }
    c.rows.push(r)
    c.total += r.total
    c.qty += r.unitPrice ? r.total / r.unitPrice : 0
    if (!c.sites.includes(r.site)) c.sites.push(r.site)
    out.set(r.itemCode, c)
  }
  for (const c of out.values()) {
    let best: { k: number; v: number; p: number } | null = null
    for (const r of c.rows) {
      for (let k = r.months.length - 1; k >= 0; k--) {
        const v = r.months[k]
        if (v != null && v > 0) {
          if (!best || k > best.k || (k === best.k && v > best.v)) best = { k, v, p: r.unitPrice }
          break
        }
      }
    }
    c.lastPrice = best?.p ?? c.rows[0].unitPrice
    c.lastMonth = best?.k ?? -1
  }
  return out
}

// ─── localStorage ─────────────────────────────────────────────────────────────
export const ERP_KEYS = { items: 'coin-erp-item-master', mrn: 'coin-erp-mrn-fy26' } as const
/** bump when the packs change shape or are rebuilt from new PDFs: every browser then takes the new copy on its next open */
export const ERP_DATA_VERSION = 1

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
interface Stored<P> { v: number; seededAt: string; pack: P }

function readKey<P extends { kind: string }>(st: StorageLike, key: string, kind: P['kind']): Stored<P> | null {
  try {
    const raw = st.getItem(key)
    if (!raw) return null
    const s = JSON.parse(raw) as Stored<P>
    return s && s.v === ERP_DATA_VERSION && s.pack?.kind === kind && Array.isArray((s.pack as any).rows) && (s.pack as any).rows.length > 0 ? s : null
  } catch {
    return null
  }
}

/** Puts both packs in storage unless a current copy is already there. Never throws: a full or blocked storage reports stored: false */
export function seedErp(st: StorageLike, packs: { items: ItemPack; mrn: MrnPack }, now: string): { written: string[]; stored: boolean } {
  const written: string[] = []
  try {
    if (!readKey(st, ERP_KEYS.items, 'item-master')) { st.setItem(ERP_KEYS.items, JSON.stringify({ v: ERP_DATA_VERSION, seededAt: now, pack: packs.items })); written.push(ERP_KEYS.items) }
    if (!readKey(st, ERP_KEYS.mrn, 'mrn')) { st.setItem(ERP_KEYS.mrn, JSON.stringify({ v: ERP_DATA_VERSION, seededAt: now, pack: packs.mrn })); written.push(ERP_KEYS.mrn) }
    return { written, stored: true }
  } catch {
    return { written: [], stored: false }
  }
}

/** Both packs from storage, or null when either is missing, stale or unreadable */
export function loadErp(st: StorageLike): { items: ItemPack; mrn: MrnPack; seededAt: string } | null {
  const items = readKey<ItemPack>(st, ERP_KEYS.items, 'item-master')
  const mrn = readKey<MrnPack>(st, ERP_KEYS.mrn, 'mrn')
  return items && mrn ? { items: items.pack, mrn: mrn.pack, seededAt: items.seededAt < mrn.seededAt ? items.seededAt : mrn.seededAt } : null
}

// ─── part picker ──────────────────────────────────────────────────────────────
export interface ErpCandidate {
  source: 'MRN' | 'Item master'
  code: string
  description: string
  uom: string
  /** baseline offered to the submitter; 0 when the extract has no usable price */
  price: number
  priceSource: 'LBP' | 'Item master'
  /** annual volume offered: MRN Apr–Sep quantity × 2; 0 for SAP materials (no MRN in the extract) */
  volume: number
  plant: string
  note: string
}

const mrnCandidate = (c: MrnItem): ErpCandidate => ({
  source: 'MRN', code: c.code, description: `MRN FY'26 item · ${c.sites.join(', ')}`, uom: 'Unit',
  price: c.lastPrice, priceSource: 'LBP', volume: Math.round(c.qty * 2), plant: c.sites[0] ?? '',
  note: `Last MRN price · Apr–Sep qty ${Math.round(c.qty).toLocaleString('en-IN')} × 2`,
})

function itemCandidate(rows: ItemRow[]): ErpCandidate {
  const priced = rows.filter((r) => !isPlaceholderPrice(r.price))
  // the latest priced plant row; on a tie, the first in the item master
  const pick = priced.reduce<ItemRow | null>((a, r) => (!a || r.lastChange > a.lastChange ? r : a), null)
  const r = pick ?? rows[0]
  return {
    source: 'Item master', code: r.material, description: r.description, uom: r.unit,
    price: pick ? pick.price : 0, priceSource: 'Item master', volume: 0, plant: r.plant,
    note: pick ? `Plant ${pick.plant} · ${priced.length} of ${rows.length} plants priced` : `Item master has no price (₹ 0.01 or 0.00 at ${rows.length} plant${rows.length === 1 ? '' : 's'})`,
  }
}

/** Code or description search over the MRN item codes and the SAP materials, MRN first (they carry a volume). Two characters at least */
export function searchErp(q: string, items: ItemRow[], mrn: Map<string, MrnItem>, limit = 8): ErpCandidate[] {
  const k = q.trim().toLowerCase()
  if (k.length < 2) return []
  const rank = (code: string) => (code.toLowerCase() === k ? 0 : code.toLowerCase().startsWith(k) ? 1 : 2)
  const fromMrn = [...mrn.values()].filter((c) => c.code.toLowerCase().includes(k) || c.sites.some((s) => s.toLowerCase().includes(k))).sort((a, b) => rank(a.code) - rank(b.code))
  const out: ErpCandidate[] = fromMrn.slice(0, limit).map(mrnCandidate)
  if (out.length >= limit) return out
  const mats = new Map<string, ItemRow[]>()
  for (const r of items) {
    if (!(r.material.toLowerCase().includes(k) || r.description.toLowerCase().includes(k) || r.matlGroup.toLowerCase() === k)) continue
    const list = mats.get(r.material)
    if (list) list.push(r)
    else if (mats.size < limit * 4) mats.set(r.material, [r])
  }
  const ranked = [...mats.values()].sort((a, b) => rank(a[0].material) - rank(b[0].material))
  for (const rows of ranked) {
    if (out.length >= limit) break
    out.push(itemCandidate(rows))
  }
  return out
}

/** Neither extract names a vendor: a part picked from it carries this as its supplier, and its MRN counts from any vendor */
export const ERP_NO_VENDOR = 'Vendor not in the ERP extract'

// ─── ERP check on a request ───────────────────────────────────────────────────
export type CheckStatus = 'match' | 'differs' | 'no data'
export interface CheckLine { value: number; erp?: number; basis?: string; plant?: string; diffPct?: number; status: CheckStatus }
export interface ErpCheck {
  partCode: string
  /** which extract holds the part code: MRN first (it carries a volume), then the SAP item master */
  found: 'MRN' | 'Item master' | null
  mrn?: MrnItem
  sap?: { rows: ItemRow[]; priced: ItemRow[] }
  baseline: CheckLine
  volume: CheckLine
}
/** a baseline within 1 % of the data matches; a volume within 10 % (the MRN volume is six months doubled) */
export const CHECK_TOLERANCE = { price: 1, volume: 10 } as const

function line(value: number, erp: number | undefined, tolPct: number, basis: string, plant?: string): CheckLine {
  if (erp == null || !(erp > 0)) return { value, status: 'no data' }
  const diffPct = ((value - erp) / erp) * 100
  return { value, erp, basis, plant, diffPct, status: Math.abs(diffPct) <= tolPct + 1e-9 ? 'match' : 'differs' }
}

/** One part of a request against the real data: its last MRN price and Apr–Sep volume × 2, or its SAP price at the latest
 *  priced plant. Anyone looking at the request at any stage sees whether its baseline and volume hold up */
export function erpCheck(part: { partCode: string; baselinePrice: number; annualVolume: number }, items: ItemRow[], mrn: Map<string, MrnItem>): ErpCheck {
  const m = mrn.get(part.partCode)
  const rows = items.filter((r) => r.material === part.partCode)
  const sap = rows.length ? { rows, priced: rows.filter((r) => !isPlaceholderPrice(r.price)) } : undefined
  const latest = sap?.priced.reduce<ItemRow | null>((a, r) => (!a || r.lastChange > a.lastChange ? r : a), null) ?? null
  const found = m ? 'MRN' : sap ? 'Item master' : null
  const baseline = m ? line(part.baselinePrice, m.lastPrice, CHECK_TOLERANCE.price, 'Last MRN price')
    : latest ? line(part.baselinePrice, latest.price, CHECK_TOLERANCE.price, `SAP price · plant ${latest.plant}`, latest.plant)
      : { value: part.baselinePrice, status: 'no data' as const }
  const volume = m ? line(part.annualVolume, Math.round(m.qty * 2), CHECK_TOLERANCE.volume, 'MRN Apr–Sep qty × 2') : { value: part.annualVolume, status: 'no data' as const }
  return { partCode: part.partCode, found, mrn: m, sap, baseline, volume }
}
