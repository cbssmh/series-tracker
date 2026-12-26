// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RatingButton } from './RatingButton'
import { Seasons } from './Seasons'

afterEach(cleanup)

describe('season switch', () => {
  it('is not there for a single season', () => {
    render(<Seasons numbers={[1]} chosen={1} onPick={() => {}} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('offers every season and marks the chosen one', () => {
    const pick = vi.fn()
    render(<Seasons numbers={[1, 2, 3, 4, 5, 6, 7, 8]} chosen={2} onPick={pick} />)
    expect(screen.getAllByRole('button')).toHaveLength(8)
    expect(screen.getByRole('button', { name: 'S2' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'S8' }))
    expect(pick).toHaveBeenCalledWith(8)
  })
})

describe('rating sheet', () => {
  it('saves stars alone, with the note folded, and closes', () => {
    const save = vi.fn()
    render(<RatingButton label="Rate series" partnerName="Partner" onSave={save} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rate series' }))
    const sheet = within(screen.getByRole('dialog'))
    expect(sheet.queryByRole('textbox')).toBeNull()
    fireEvent.click(sheet.getByRole('button', { name: '4 stars' }))
    fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledWith(4, '')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens with the note already written', () => {
    render(<RatingButton label="Rate series" mine={{ showId: 1, season: 0, rating: 3, body: 'slow start', mine: true }} partnerName="Partner" onSave={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rate series' }))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('slow start')
  })
})
