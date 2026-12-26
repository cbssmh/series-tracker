// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleStore } from '../data/sampleStore'
import { Home } from './Home'

beforeEach(() => {
  window.scrollTo = () => {}
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const tap = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const nav = (name: RegExp) => fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name }))

async function open(store = sampleStore()) {
  render(<Home store={store} />)
  await screen.findByRole('button', { name: 'Episodes of Harbor Lights' })
  return store
}

describe('search', () => {
  it('searches after a pause in typing, only for the last words', async () => {
    const store = await open()
    const search = vi.spyOn(store, 'search')
    nav(/^Add/)
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: 'gl' } })
    fireEvent.change(box, { target: { value: 'glass' } })
    await screen.findByRole('button', { name: /Glass Orchard/ })
    expect(search.mock.calls).toEqual([['glass']])
    fireEvent.change(box, { target: { value: '' } })
    await waitFor(() => expect(screen.queryByRole('button', { name: /Glass Orchard/ })).toBeNull())
  })
})

describe('dates', () => {
  it('saves no date at all when it is not remembered', async () => {
    const store = await open()
    const many = vi.spyOn(store, 'checkMany')
    nav(/^Add/)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'glass' } })
    fireEvent.click(await screen.findByRole('button', { name: /Glass Orchard/ }))
    fireEvent.click((await screen.findByText('E3')).closest('button')!)
    tap('I watched up to E3')
    tap('Don’t remember')
    await waitFor(async () => {
      const mine = (await store.load()).mine.filter((w) => w.episode <= 3 && w.watchedAt === null)
      expect(mine.length).toBeGreaterThanOrEqual(3)
    })
    expect(many.mock.calls.every((c) => c[2] === null)).toBe(true)

    // All of them can then be given one date together.
    const setDate = vi.spyOn(store, 'setDate')
    fireEvent.click(await screen.findByRole('button', { name: 'Episodes of Glass Orchard' }))
    const row = (await screen.findByText(/3 episodes without a date/)).closest('p')!
    fireEvent.click(within(row).getByRole('button', { name: 'Pick date' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(setDate).toHaveBeenCalled())
    expect(setDate.mock.calls[0][1]).toHaveLength(3)
  })
})

describe('profile', () => {
  it('shows favorites and recent, and keeps the rest as lines', async () => {
    await open()
    nav(/^Profile/)
    expect(screen.getByRole('heading', { name: 'Recent' })).toBeTruthy()
    for (const line of [/^Finished/, /^Diary/, /^Watchlist/]) expect(screen.getByRole('button', { name: line })).toBeTruthy()
    expect(document.querySelector('.journal')).toBeNull()
  })
})
