// The SAP Item Master (21 Oct 2026) and the Consolidated MRN FY'26 as COIN reads them: every row of both PDFs, the totals the
// PDFs print, and the copy kept in the browser's localStorage so the data is there the moment the link opens.
import { describe, expect, it } from 'vitest'
import itemPack from '../data/erp/itemMaster.json'
import mrnPack from '../data/erp/mrnFy26.json'
import {
  ERP_KEYS, ERP_DATA_VERSION, ERP_NO_VENDOR, erpCheck, itemRows, itemStats, loadErp, mrnByCode, mrnRows, mrnStats, searchErp, seedErp, siteOf,
  type ItemPack, type MrnPack,
} from './erp'

const ITEMS = itemPack as unknown as ItemPack
const MRN = mrnPack as unknown as MrnPack

/** an in-memory Storage; `full` makes every write fail the way a full localStorage does */
function memStorage(full = false) {
  const m = new Map<string, string>()
  return {
    m,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { if (full) throw new DOMException('quota', 'QuotaExceededError'); m.set(k, String(v)) },
    removeItem: (k: string) => { m.delete(k) },
  }
}

describe('Item Master (SAP, 21 Oct 2026)', () => {
  const rows = itemRows(ITEMS)
  it('has every row of the 100-page PDF, one per material and plant', () => {
    expect(rows).toHaveLength(5099)
    expect(new Set(rows.map((r) => r.material)).size).toBe(2574)
  })
  it('keeps every column of the PDF, the first and the last row exactly as printed', () => {
    expect(rows[0]).toEqual({
      material: '10000000', plant: '1802', valType: '', description: 'Bearing 20*32*10', lastChange: '2026-09-28', unit: 'EA', pgr: 'P01', abc: '',
      valClass: '3000', price: 350, currency: 'INR', per: 1, createdBy: 'SAP_MM2', matlGroup: 'RM0014', mtyp: 'ROH',
    })
    expect(rows[rows.length - 1]).toMatchObject({ material: '10002877', plant: '2901', description: 'Noise_VS102 Pro_Protector film', lastChange: '2026-10-06', price: 1.19, matlGroup: 'RM0101' })
    // one material, a price per plant: 10000016 is ₹ 6,300 at 1801 and 1806, the ₹ 0.01 placeholder elsewhere
    expect(rows.filter((r) => r.material === '10000016').map((r) => [r.plant, r.price])).toEqual([['1801', 6300], ['1804', 0.01], ['1805', 0.01], ['1806', 6300], ['1807', 0.01]])
  })
  it('counts plants, material groups, units, placeholder prices and the change dates', () => {
    const s = itemStats(rows)
    expect(s.plants).toHaveLength(14)
    expect(s.plants[0]).toEqual({ key: '2901', rows: 1704, materials: expect.any(Number) })
    expect(s.groups).toHaveLength(40)
    expect(s.units).toEqual([{ key: 'EA', rows: 4009, materials: expect.any(Number) }, { key: 'G', rows: 1054, materials: expect.any(Number) }, { key: 'KG', rows: 29, materials: expect.any(Number) }, { key: 'M', rows: 7, materials: expect.any(Number) }])
    // no valuation price yet: the PDF prints 0.01 on 1,629 rows and 0.00 on 404
    expect(s.placeholder).toBe(2033)
    expect(s.zeroPrice).toBe(404)
    expect(s.priced).toBe(3066)
    expect([s.firstChange, s.lastChange]).toEqual(['2026-09-26', '2026-10-19'])
    expect(s.mtyp).toEqual([{ key: 'ROH', rows: 5099, materials: 2574 }])
  })
})

describe("Consolidated MRN FY'26", () => {
  const rows = mrnRows(MRN)
  it('has every row of the pivot: business unit x item code x unit price', () => {
    expect(rows).toHaveLength(454)
    expect(new Set(rows.map((r) => r.itemCode)).size).toBe(158)
    expect(new Set(rows.map((r) => r.site)).size).toBe(14)
    expect(rows[0]).toEqual({ businessUnit: 'Amber Enterprises India Limited (Chennai PLI)', site: 'Chennai PLI', itemCode: 'KFI999052393', unitPrice: 5.16, months: [null, 77400, null, null, null, null], total: 77400 })
  })
  it('adds up to the Grand Total row the PDF prints, month by month', () => {
    const s = mrnStats(rows)
    expect(MRN.months).toEqual(['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'])
    expect(s.byMonth.map((v) => Math.round(v * 100) / 100)).toEqual([21485941.74, 23861779.25, 13833583.75, 6063087.14, 5441619.32, 6917160.39])
    expect(Math.round(s.total * 100) / 100).toBe(77603171.59)
    for (const r of rows) expect(r.months.reduce<number>((a, v) => a + (v ?? 0), 0)).toBeCloseTo(r.total, 2)
  })
  it('totals each business unit, the largest first, and counts reversals (negative amounts)', () => {
    const s = mrnStats(rows)
    expect(s.bySite.slice(0, 3).map((x) => [x.site, Math.round(x.total * 100) / 100])).toEqual([['Jhajjar-II', 23533635.87], ['DDN-V', 22052568.9], ['DDN-VI', 9948466.65]])
    expect(s.reversals).toBe(7)
    expect(siteOf('Amber Enterprises India Limited (Sri City P-2)')).toBe('Sri City P-2')
  })
  it('gives each item code its quantity (amount / unit price) and its last price', () => {
    const c = mrnByCode(rows).get('ACA20MI00401')!
    expect(c.rows).toHaveLength(13)
    expect(c.qty).toBeCloseTo(138212, 6)
    // the latest month with a receipt is Sep; of Sep's prices the largest receipt (Jhajjar-II, ₹ 1,02,200) sets it
    expect(c.lastPrice).toBe(17.5)
    expect(c.sites).toEqual(['DDN-V', 'DDN-VI', 'Jhajjar-II', 'Sri City P-2'])
  })
})

describe('kept in localStorage', () => {
  const packs = { items: ITEMS, mrn: MRN }
  it('writes both packs on the first open and reads them back unchanged', () => {
    const st = memStorage()
    expect(seedErp(st, packs, '2026-12-02T10:00:00')).toEqual({ written: [ERP_KEYS.items, ERP_KEYS.mrn], stored: true })
    const back = loadErp(st)!
    expect(back.items).toEqual(ITEMS)
    expect(back.mrn).toEqual(MRN)
    expect(back.seededAt).toBe('2026-12-02T10:00:00')
    expect(JSON.parse(st.m.get(ERP_KEYS.items)!).v).toBe(ERP_DATA_VERSION)
  })
  it('leaves a current copy alone, and writes again when a key is missing, stale or broken', () => {
    const st = memStorage()
    seedErp(st, packs, '2026-12-02T10:00:00')
    expect(seedErp(st, packs, '2026-12-03T10:00:00').written).toEqual([])
    st.removeItem(ERP_KEYS.mrn)
    expect(seedErp(st, packs, '2026-12-03T10:00:00').written).toEqual([ERP_KEYS.mrn])
    st.setItem(ERP_KEYS.items, JSON.stringify({ v: ERP_DATA_VERSION - 1, seededAt: 'x', pack: ITEMS }))
    expect(seedErp(st, packs, '2026-12-03T10:00:00').written).toEqual([ERP_KEYS.items])
    st.setItem(ERP_KEYS.mrn, '{not json')
    expect(loadErp(st)).toBeNull()
    expect(seedErp(st, packs, '2026-12-03T10:00:00').written).toEqual([ERP_KEYS.mrn])
    expect(loadErp(st)).not.toBeNull()
  })
  it('does not throw when the browser refuses the write (storage full or blocked)', () => {
    const st = memStorage(true)
    expect(seedErp(st, packs, '2026-12-02T10:00:00')).toEqual({ written: [], stored: false })
    expect(loadErp(st)).toBeNull()
  })
})

describe('part picker search over the ERP data', () => {
  const items = itemRows(ITEMS)
  const byCode = mrnByCode(mrnRows(MRN))
  it('finds an MRN item code with its last price and its Apr–Sep quantity doubled to a year', () => {
    const [c] = searchErp('ACA20MI00401', items, byCode)
    expect(c).toMatchObject({ code: 'ACA20MI00401', source: 'MRN', price: 17.5, priceSource: 'LBP', volume: 276424, uom: 'Unit' })
    expect(c.description).toBe("MRN FY'26 item · DDN-V, DDN-VI, Jhajjar-II, Sri City P-2")
  })
  it('finds a SAP material by description, priced from its latest priced plant row', () => {
    const res = searchErp('bearing', items, byCode)
    expect(res.map((c) => c.code)).toEqual(['10000000', '10000271'])
    expect(res[0]).toMatchObject({ source: 'Item master', price: 350, priceSource: 'Item master', volume: 0, uom: 'EA', plant: '1802', description: 'Bearing 20*32*10' })
    // only the ₹ 0.01 placeholder in the item master: no baseline offered, the submitter types the last buying price
    expect(res[1]).toMatchObject({ price: 0, note: expect.stringMatching(/^Item master has no price \(₹ 0\.01 or 0\.00 at \d+ plants?\)$/) })
    expect(searchErp('10000016', items, byCode)[0]).toMatchObject({ price: 6300, plant: '1801', note: expect.stringContaining('2 of 5 plants priced') })
  })
  it('marks a part picked from the extract as having no vendor on record', () => {
    expect(ERP_NO_VENDOR).toBe('Vendor not in the ERP extract')
  })
  it('needs two characters and returns at most the limit', () => {
    expect(searchErp('a', items, byCode)).toEqual([])
    expect(searchErp('noise', items, byCode, 8)).toHaveLength(8)
  })
})

describe('ERP check on a request: its parts against the real data', () => {
  const items = itemRows(ITEMS)
  const byCode = mrnByCode(mrnRows(MRN))
  it('checks an MRN item against its last MRN price and its Apr–Sep quantity × 2', () => {
    const c = erpCheck({ partCode: 'ACA20MI00401', baselinePrice: 17.5, annualVolume: 276424 }, items, byCode)
    expect(c.found).toBe('MRN')
    expect(c.mrn?.sites).toEqual(['DDN-V', 'DDN-VI', 'Jhajjar-II', 'Sri City P-2'])
    expect(c.mrn?.rows).toHaveLength(13)
    expect(c.baseline).toMatchObject({ erp: 17.5, status: 'match', basis: 'Last MRN price' })
    expect(c.volume).toMatchObject({ erp: 276424, status: 'match', basis: "MRN Apr–Sep qty × 2" })
  })
  it('flags a baseline or a volume that differs from the data, with the gap', () => {
    const c = erpCheck({ partCode: 'ACA20MI00401', baselinePrice: 20, annualVolume: 400000 }, items, byCode)
    expect(c.baseline.status).toBe('differs')
    expect(c.baseline.diffPct).toBeCloseTo(14.29, 1)
    expect(c.volume.status).toBe('differs')
    expect(c.volume.diffPct).toBeCloseTo(44.7, 0)
    // within 1 % on price and 10 % on volume still matches
    const near = erpCheck({ partCode: 'ACA20MI00401', baselinePrice: 17.6, annualVolume: 300000 }, items, byCode)
    expect([near.baseline.status, near.volume.status]).toEqual(['match', 'match'])
  })
  it('checks a SAP material against its latest priced plant; there is no MRN volume to compare', () => {
    const c = erpCheck({ partCode: '10000016', baselinePrice: 6300, annualVolume: 100 }, items, byCode)
    expect(c.found).toBe('Item master')
    expect(c.sap?.rows).toHaveLength(5)
    expect(c.baseline).toMatchObject({ erp: 6300, status: 'match', basis: 'SAP price · plant 1801' })
    expect(c.volume.status).toBe('no data')
    // a material with only 0.01 / 0.00 rows has no price to check against
    expect(erpCheck({ partCode: '10000271', baselinePrice: 50, annualVolume: 1 }, items, byCode).baseline.status).toBe('no data')
  })
  it('says when a part is in neither extract', () => {
    const c = erpCheck({ partCode: 'FAC-CANTEEN-01', baselinePrice: 110, annualVolume: 240000 }, items, byCode)
    expect(c.found).toBeNull()
    expect([c.baseline.status, c.volume.status]).toEqual(['no data', 'no data'])
  })
})
