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
  it('saves as soon as a star is tapped, and stays open for a note', () => {
    const save = vi.fn()
    render(<RatingButton label="Rate series" partnerName="Partner" onSave={save} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rate series' }))
    const sheet = within(screen.getByRole('dialog'))
    expect(sheet.queryByRole('textbox')).toBeNull()
    fireEvent.click(sheet.getByRole('button', { name: '4 stars' }))
    expect(save).toHaveBeenCalledWith(4, '')
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('follows a finger along the stars and saves where it is lifted', () => {
    const save = vi.fn()
    render(<RatingButton label="Rate series" partnerName="Partner" onSave={save} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rate series' }))
    const row = screen.getByRole('dialog').querySelector('.stars')!
    // The test screen has no pointers to capture, and no layout: five stars, 40 wide, from 0.
    ;(row as HTMLElement).setPointerCapture = () => {}
    ;[...row.children].forEach((star, i) => {
      star.getBoundingClientRect = () => ({ left: i * 40, width: 40 }) as DOMRect
    })
    const at = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number) =>
      fireEvent(row, new MouseEvent(type.toLowerCase(), { clientX: x, bubbles: true }))
    at('pointerDown', 10)
    at('pointerMove', 90)
    expect(save).not.toHaveBeenCalled()
    at('pointerMove', 130)
    at('pointerUp', 130)
    expect(save).toHaveBeenCalledExactlyOnceWith(3.5, '')
  })

  it('opens with the note already written', () => {
    render(<RatingButton label="Rate series" mine={{ showId: 1, season: 0, rating: 3, body: 'slow start', mine: true }} partnerName="Partner" onSave={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rate series' }))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('slow start')
  })
})
