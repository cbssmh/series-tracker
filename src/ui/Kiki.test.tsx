// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DOZE, Kiki } from './Kiki'

beforeEach(() => {
  vi.useFakeTimers()
  // Her idle blink is at random times; held still, it cannot fall on a check.
  vi.spyOn(Math, 'random').mockReturnValue(0.99)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

it('dozes off when left alone, and wakes when petted', () => {
  render(<Kiki />)
  const kiki = screen.getByRole('button', { name: 'Kiki' })
  pass(DOZE + 1600)
  expect(kiki.className).toContain('shut')
  expect(screen.getByText('z')).toBeTruthy()
  fireEvent.click(kiki)
  pass(1200)
  expect(kiki.className).not.toContain('shut')
  expect(screen.queryByText('z')).toBeNull()
})
