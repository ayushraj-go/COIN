// COIN's date: Management can move the demo's clock forward to watch a request run its months; every date and timestamp
// in COIN follows it, and "Back to today" returns to the real clock.
import { afterEach, describe, expect, it } from 'vitest'
import { demoDateIso, iso, nowIso, nowMs, setDemoDate, todayIso } from './format'

afterEach(() => setDemoDate(null))

describe("COIN's date", () => {
  it('runs on the real clock until a demo date is set', () => {
    expect(demoDateIso()).toBeNull()
    expect(todayIso()).toBe(iso(new Date()))
    expect(Math.abs(nowMs() - Date.now())).toBeLessThan(1000)
  })
  it('a demo date moves today and now together, keeping the time of day', () => {
    setDemoDate('2027-03-05')
    expect(demoDateIso()).toBe('2027-03-05')
    expect(todayIso()).toBe('2027-03-05')
    const n = new Date(nowIso())
    const real = new Date()
    expect(iso(n)).toBe('2027-03-05')
    expect(Math.abs(n.getHours() * 60 + n.getMinutes() - (real.getHours() * 60 + real.getMinutes()))).toBeLessThanOrEqual(1)
  })
  it('back to today restores the real clock', () => {
    setDemoDate('2027-03-05')
    setDemoDate(null)
    expect(demoDateIso()).toBeNull()
    expect(todayIso()).toBe(iso(new Date()))
  })
  it('ignores a malformed date', () => {
    setDemoDate('5 March 2027')
    expect(demoDateIso()).toBeNull()
    expect(todayIso()).toBe(iso(new Date()))
  })
})
