import { describe, expect, it } from 'vitest'
import { consistency, weeklyPerformance } from './stats'
import type { Review } from './types'

describe('consistency', () => {
  it('counts a streak that is still alive from yesterday', () => {
    const c = consistency(new Set(['2026-03-08', '2026-03-09', '2026-03-10']), '2026-03-11')
    expect(c.current).toBe(3)
    expect(c.longest).toBe(3)
  })
  it('breaks the streak after a missed day', () => {
    const c = consistency(new Set(['2026-03-05', '2026-03-06', '2026-03-09']), '2026-03-11')
    expect(c.current).toBe(0)
    expect(c.longest).toBe(2)
    expect(c.activeLast30).toBe(3)
  })
})

describe('weeklyPerformance', () => {
  it('computes the Good+Easy share per week', () => {
    const r = (on: string, rating: 1 | 2 | 3 | 4): Review =>
      ({ id: on + rating, updatedAt: 0, deletedAt: null, dirty: 0, topicId: 't', at: 0, on, rating, method: 'fsrs', scheduledOn: null, nextDueOn: null })
    const pts = weeklyPerformance([r('2026-03-10', 3), r('2026-03-11', 1)], '2026-03-11', 2, 1)
    expect(pts).toHaveLength(2)
    expect(pts[1].reviews).toBe(2)
    expect(pts[1].recall).toBe(0.5)
    expect(pts[0].recall).toBeNull()
  })
})
