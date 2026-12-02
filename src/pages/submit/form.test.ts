import { describe, expect, it } from 'vitest'
import type { Part } from '../../lib/types'
import { fromErp, nextFreePart, searchParts, toIdeaPart } from './form'
import type { ErpCandidate } from '../../lib/erp'

const part = (code: string, description: string, commodity: string) => ({ code, description, commodity }) as Part
const parts = [part('AC03045612', 'Hex flange bolt M6', 'BN'), part('AC03121101', 'Brass flare nut', 'AX'), part('SP13000901', 'Compressor oil', 'CM')]
const commodities = [{ code: 'BN', name: 'Bolt' }, { code: 'AX', name: 'Brass Parts' }, { code: 'CM', name: 'Oil & Lubricants' }]
const codes = (commodity: string, q: string) => searchParts(parts, commodity, q, commodities).map((p) => p.code)

describe('ERP part search', () => {
  it('lists every part of the commodity before anything is typed', () => {
    expect(codes('AX', '')).toEqual(['AC03121101'])
  })
  it('finds a letter code however it is typed', () => {
    expect(codes('', 'sp13')).toEqual(['SP13000901'])
    expect(codes('', 'SP13')).toEqual(['SP13000901'])
    expect(codes('', 'ac03121')).toEqual(['AC03121101'])
  })
  it('finds a part by description or commodity name', () => {
    expect(codes('', 'flare')).toEqual(['AC03121101'])
    expect(codes('', 'lubricants')).toEqual(['SP13000901'])
  })
  it('stays inside the chosen commodity', () => {
    expect(codes('BN', 'ac03')).toEqual(['AC03045612'])
  })
})

describe('moving through the part list', () => {
  const rows = ['A', 'B', 'C', 'D'].map((code) => ({ code }))
  it('starts on the first part not on the idea yet', () => {
    expect(nextFreePart(rows, [], -1, 1)).toBe(0)
    expect(nextFreePart(rows, ['A', 'B'], -1, 1)).toBe(2)
  })
  it('steps over parts already on the idea, both ways', () => {
    expect(nextFreePart(rows, ['B', 'C'], 0, 1)).toBe(3)
    expect(nextFreePart(rows, ['B', 'C'], 3, -1)).toBe(0)
  })
  it('stays put at either end of the list', () => {
    expect(nextFreePart(rows, [], 3, 1)).toBe(3)
    expect(nextFreePart(rows, ['A'], 1, -1)).toBe(1)
  })
  it('has nowhere to go when every part is taken', () => {
    expect(nextFreePart(rows, ['A', 'B', 'C', 'D'], -1, 1)).toBe(-1)
  })
})

describe('a part picked from the ERP data (SAP item master or MRN FY26)', () => {
  const mrnItem: ErpCandidate = { source: 'MRN', code: 'ACA20MI00401', description: "MRN FY'26 item · DDN-V, DDN-VI", uom: 'Unit', price: 17.5, priceSource: 'LBP', volume: 276424, plant: 'DDN-V', note: '' }
  const sapItem: ErpCandidate = { source: 'Item master', code: '10000000', description: 'Bearing 20*32*10', uom: 'EA', price: 350, priceSource: 'Item master', volume: 0, plant: '1802', note: '' }
  it('takes the idea commodity, the last MRN price as LBP and the MRN volume', () => {
    const f = fromErp(mrnItem, 'BN')
    expect(f).toMatchObject({ partCode: 'ACA20MI00401', commodity: 'BN', supplierCode: '', currentSupplier: 'Vendor not in the ERP extract', autoBaseline: 17.5, autoBaselineSource: 'LBP', baselinePrice: '17.5', autoVolume: 276424, annualVolume: '276424', newPrice: '' })
    expect(toIdeaPart({ ...f, newPrice: '16' })).toMatchObject({ baselinePrice: 17.5, baselineSource: 'LBP', annualVolume: 276424, volumeSource: 'MRN FY26', newPrice: 16 })
  })
  it('labels an item master price as such, and leaves the volume to the submitter', () => {
    const f = fromErp(sapItem, 'BN')
    expect(f).toMatchObject({ autoBaseline: 350, autoBaselineSource: 'Item master', autoVolume: 0, annualVolume: '' })
    expect(toIdeaPart({ ...f, newPrice: '330', annualVolume: '1200' })).toMatchObject({ baselineSource: 'Item master', volumeSource: 'Override', annualVolume: 1200 })
  })
  it('offers no baseline when the item master has only the 0.01 placeholder', () => {
    expect(fromErp({ ...sapItem, price: 0 }, 'BN')).toMatchObject({ autoBaseline: 0, baselinePrice: '' })
  })
})
