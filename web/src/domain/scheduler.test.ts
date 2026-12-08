import { beforeAll, describe, expect, it } from 'vitest'
import { applyReview, initSchedule, loadScheduler, projectedLadder, type Scheduler } from './scheduler'
import type { Topic } from './types'
import { DEFAULT_INTERVALS } from './types'

let fsrs: Scheduler
beforeAll(async () => {
  fsrs = await loadScheduler(0.9)
})

function topic(partial: Partial<Topic>): Topic {
  return {
    id: 't', updatedAt: 0, deletedAt: null, dirty: 0, subjectId: 's', parentId: null, title: 'T', description: '',
    tags: [], studiedOn: '2026-01-01', method: 'fixed', intervals: DEFAULT_INTERVALS, card: null, step: 0,
    dueOn: null, archived: false, createdAt: 0, ...partial,
  }
}
const at = (day: string) => new Date(`${day}T10:00:00`)

describe('fixed intervals', () => {
  const start = () => {
    const s = initSchedule('fixed', '2026-01-01', DEFAULT_INTERVALS, null)
    return topic({ ...s })
  }
  it('schedules the first revision from the study day', () => {
    expect(start().dueOn).toBe('2026-01-02')
  })
  it('Good moves along the ladder using the gap between steps', () => {
    const o = applyReview(start(), 3, null, at('2026-01-02'))
    expect(o.step).toBe(1)
    expect(o.dueOn).toBe('2026-01-04') // 3 - 1 = 2 days later
  })
  it('Again restarts the ladder', () => {
    const t = topic({ ...start(), step: 3, dueOn: '2026-01-15' })
    const o = applyReview(t, 1, null, at('2026-01-15'))
    expect(o.step).toBe(0)
    expect(o.dueOn).toBe('2026-01-16')
  })
  it('Hard repeats the current step', () => {
    const t = topic({ ...start(), step: 2, dueOn: '2026-01-08' })
    const o = applyReview(t, 2, null, at('2026-01-08'))
    expect(o.step).toBe(2)
    expect(o.dueOn).toBe('2026-01-12') // gap(3 -> 7) = 4
  })
  it('Easy skips a step and counts from the real review day', () => {
    const o = applyReview(start(), 4, null, at('2026-01-10')) // reviewed late
    expect(o.step).toBe(2)
    expect(o.dueOn).toBe('2026-01-16') // 7 - 1 = 6 days after Jan 10
  })
  it('finishes after the last interval', () => {
    const t = topic({ ...start(), step: DEFAULT_INTERVALS.length - 1 })
    expect(applyReview(t, 3, null, at('2026-06-01')).dueOn).toBeNull()
  })
  it('projects the remaining ladder', () => {
    const ladder = projectedLadder(start())
    expect(ladder).toHaveLength(DEFAULT_INTERVALS.length)
    expect(ladder[ladder.length - 1]).toBe('2026-05-01') // 120 days after Jan 1
  })
})

describe('fsrs', () => {
  it('grows intervals on repeated Good ratings', () => {
    let t = topic({ method: 'fsrs', ...initSchedule('fsrs', '2026-01-01', [], fsrs) })
    let prev = 0
    for (let i = 0; i < 4; i++) {
      const o = applyReview(t, 3, fsrs, new Date(t.card!.dueAt))
      expect(o.intervalDays).toBeGreaterThan(prev)
      prev = o.intervalDays
      t = { ...t, ...o }
    }
  })
  it('Again shortens the next interval versus Easy', () => {
    const t = topic({ method: 'fsrs', ...initSchedule('fsrs', '2026-01-01', [], fsrs) })
    const when = new Date(t.card!.dueAt)
    expect(applyReview(t, 1, fsrs, when).intervalDays).toBeLessThan(applyReview(t, 4, fsrs, when).intervalDays)
  })
})
