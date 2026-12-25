import { describe, expect, it } from 'vitest'
import { brief, countries } from './providers'

describe('where to watch', () => {
  it('picks the country from the time zone, both when unsure', () => {
    expect(countries('Asia/Seoul')).toEqual(['KR'])
    expect(countries('Europe/Berlin')).toEqual(['DE'])
    expect(countries('America/New_York')).toEqual(['KR', 'DE'])
  })

  it('lists a service once and at most three', () => {
    expect(brief(['Netflix', 'Netflix Standard with Ads', 'TVING'])).toBe('Netflix · TVING')
    expect(brief(['A', 'B', 'C', 'D', 'E'])).toBe('A · B · C +2')
    expect(brief([])).toBe('')
  })
})
