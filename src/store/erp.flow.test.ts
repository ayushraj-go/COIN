// A new request built from the real ERP data runs all five stages and is verified, the way the demo shows it: the
// Management ID moves COIN's date forward, the monthly MRN reads catch up, the timeline ends and Finance verifies.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import itemPack from '../data/erp/itemMaster.json'
import mrnPack from '../data/erp/mrnFy26.json'
import { useStore } from './useStore'
import { STAGE } from '../lib/masters'
import { ideaAnnualised } from '../lib/calc'
import { addMonthsIso, lockTarget } from '../lib/workflow'
import { addDays, setDemoDate, todayIso, ymOf } from '../lib/format'
import { erpCheck, itemRows, mrnByCode, mrnRows, searchErp, type ItemPack, type MrnPack } from '../lib/erp'
import { fromErp } from '../pages/submit/form'
import type { IdeaPart } from '../lib/types'

const st = () => useStore.getState()
const idea = (id: string) => st().ideas.find((i) => i.id === id)!
const items = itemRows(itemPack as unknown as ItemPack)
const byCode = mrnByCode(mrnRows(mrnPack as unknown as MrnPack))

beforeEach(() => { setDemoDate(null); st().resetDemo() })
afterEach(() => setDemoDate(null))

describe('a request from the real MRN data, start to verification on COIN\'s date', () => {
  it('captures ACA20MI00401 at its MRN price and volume, and Finance verifies it once the moved date has read its months', () => {
    // 1 · the R&D ID picks the MRN item: last MRN price ₹ 17.50, Apr–Sep quantity × 2
    const c = searchErp('ACA20MI00401', items, byCode)[0]
    const f = fromErp(c, 'BN')
    const part: IdeaPart = { partCode: f.partCode, description: f.description, uom: f.uom, currentSupplier: f.currentSupplier, baselinePrice: Number(f.baselinePrice), baselineSource: 'LBP', newPrice: 16.6, annualVolume: Number(f.annualVolume), volumeSource: 'MRN FY26' }
    expect(erpCheck(part, items, byCode)).toMatchObject({ found: 'MRN', baseline: { status: 'match' }, volume: { status: 'match' } })
    st().loginAs('id-rd')
    const id = st().submitIdea({ title: 'Re-quote ACA20MI00401 across the four plants', commodity: 'BN', leverId: 'L01', parts: [part], currentState: 'Bought at ₹ 17.50', proposedChange: 'Consolidated volume at ₹ 16.60', submitterName: 'Asha Verma', employeeId: 'AEL-10001' })
    expect(idea(id).stage).toBe(STAGE.feasibility)

    // 2 · workshop on the R&D ID
    const ev = st().createWorkshopEvent(id, { date: todayIso(), time: '11:00', venue: 'Jhajjar', points: ['Can one supplier hold ₹ 16.60?'], attendees: ['R&D', 'Sourcing'], spoc: { name: 'Asha Verma', email: 'asha.verma@ambergroupindia.com' } })
    st().recordFeasibility(id, { technical: 'Yes', cost: 'Valid', conflict: 'None', decision: 'Go', departments: ['R&D'], remarks: 'Feasible' })
    st().recordEvaluation(id, 'Recommend', 'Checked against MRN FY\'26')
    expect(st().closeWorkshopEvent(id, ev, { notes: 'Agreed', closedBy: 'Asha Verma', outcome: 'Go ahead' })).toBe(true)
    expect(idea(id).stage).toBe(STAGE.approval)

    // 3 · Management signs a 3-month lock from today and approves
    st().loginAs('id-management')
    const start = todayIso()
    const end = addMonthsIso(start, 3)
    st().signLock(id, { commercialOk: true, supplierAligned: 'Skipped', budget: 0, timelineMonths: 3, startDate: start, endDate: end, targetSaving: lockTarget(ideaAnnualised(idea(id)), 3), signatureName: 'Lata Krishnan' })
    expect(st().approve(id)).toBe(true)
    expect(idea(id).stage).toBe(STAGE.execution)
    if (idea(id).papRequestId) st().syncNpdPap(id, { papStatus: 'Price approved' }) // the Execution Manager records PAP

    // nothing to read yet: this month has not ended
    st().syncMrn()
    expect(st().ledger.filter((l) => l.ideaId === id)).toHaveLength(0)

    // 4 · Management moves COIN's date to three days after the timeline ends: the months are read, MRN from any vendor
    //     counts (the extract has none on record), and the request moves to verification by itself
    setDemoDate(addDays(end, 3))
    const r = st().syncMrn()
    expect(r.months[r.months.length - 1]).toBe(ymOf(addMonthsIso(end, -1)))
    const ledger = st().ledger.filter((l) => l.ideaId === id)
    expect(ledger.length).toBeGreaterThanOrEqual(3)
    expect(ledger.reduce((a, l) => a + l.realised, 0)).toBeGreaterThan(0)
    expect(r.closed).toContain(id)
    expect(idea(id).stage).toBe(STAGE.verification)
    expect(idea(id).verification?.actualAtClose).toBeTypeOf('number')

    // 5 · Finance verifies on the moved date
    st().loginAs('id-finance')
    expect(st().verifyIdea(id, { mrnAtApproved: true, financeValidated: true, targetAchieved: true, targetAtVerification: idea(id).lock!.targetSaving })).toBe(true)
    expect(idea(id).verification?.verifiedAt?.slice(0, 7)).toBe(todayIso().slice(0, 7))
  })
})
