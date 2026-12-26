// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleStore } from '../data/sampleStore'
import { Home } from './Home'

beforeEach(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'standalone')
})

const swipe = (from: number, to: number, on: Element = document.body) => {
  fireEvent.touchStart(on, { touches: [{ clientX: from, clientY: 300 }] })
  fireEvent.touchEnd(on, { changedTouches: [{ clientX: to, clientY: 310 }] })
}

describe('swipe back in the home screen app', () => {
  it('goes back from the left edge without any browser history', async () => {
    window.scrollTo = () => {}
    const pushed = vi.spyOn(history, 'pushState')
    render(<Home store={sampleStore()} />)
    await screen.findByRole('navigation')
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: /^Profile/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Diary/ }))
    expect(screen.getByRole('heading', { name: 'Diary' })).toBeTruthy()

    swipe(120, 300) // not from the edge
    expect(screen.getByRole('heading', { name: 'Diary' })).toBeTruthy()
    swipe(8, 40) // too short
    expect(screen.getByRole('heading', { name: 'Diary' })).toBeTruthy()

    swipe(8, 200)
    expect(screen.getByRole('heading', { name: 'Favorites' })).toBeTruthy()
    expect(document.querySelector('.pull')).toBeTruthy()
    expect(pushed).not.toHaveBeenCalled()
  })
})
