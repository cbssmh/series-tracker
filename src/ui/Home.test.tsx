// @vitest-environment jsdom
// The main flows, clicked through against the sample data.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleStore } from '../data/sampleStore'
import type { Store } from '../data/types'
import { Home } from './Home'

beforeEach(() => {
  window.scrollTo = () => {}
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

const tap = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const confirm = () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
const see = (text: string | RegExp) => screen.findByText(text)
const title = () => screen.getByRole('heading', { level: 1 }).textContent

async function open(store: Store = sampleStore()) {
  render(<Home store={store} />)
  await screen.findByRole('button', { name: 'Episodes of Harbor Lights' })
  return store
}

async function find(query: string, name: RegExp) {
  tap('Add')
  const input = screen.getByRole('searchbox')
  fireEvent.change(input, { target: { value: query } })
  fireEvent.submit(input.closest('form')!)
  fireEvent.click(await screen.findByRole('button', { name }))
}

const tab = (name: RegExp) => fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name }))

describe('screens', () => {
  it('goes back the way it came', async () => {
    await open()
    tab(/^Activity/)
    tap(/^Salt Road/)
    await screen.findByRole('button', { name: 'Start watching' })
    expect(title()).toBe('Salt Road')
    tap('‹ Back')
    await waitFor(() => expect(title()).toBe('Activity'))
  })

  it('shows the title while a show is still being fetched', async () => {
    const store = sampleStore()
    store.details = () => new Promise(() => {})
    await open(store)
    await find('glass', /Glass Orchard/)
    expect(title()).toBe('Glass Orchard')
    await see('Loading…')
  })

  it('does not jump back to a slow show after another tab was opened', async () => {
    const store = sampleStore()
    const real = store.details
    let arrive = () => {}
    store.details = (id) => new Promise((done) => (arrive = () => done(real(id))))
    await open(store)
    await find('glass', /Glass Orchard/)
    tab(/^Activity/)
    arrive()
    await new Promise((done) => setTimeout(done, 20))
    expect(title()).toBe('Activity')
  })
})

describe('watching', () => {
  it('saves for later at once, without waiting for the server', async () => {
    const store = sampleStore()
    store.want = () => new Promise(() => {})
    await open(store)
    await find('glass', /Glass Orchard/)
    fireEvent.click(await screen.findByRole('button', { name: 'Watch later' }))
    expect(screen.getByRole('button', { name: 'Remove from watchlist' })).toBeTruthy()
  })

  it('asks when past episodes were watched, and records today in one tap', async () => {
    const store = sampleStore()
    const add = vi.spyOn(store, 'add')
    await open(store)
    await find('glass', /Glass Orchard/)
    fireEvent.click((await screen.findByText('E3')).closest('button')!)
    tap('I watched up to E3')
    confirm()
    // Adding a show stays on it; Home is a tap away.
    await screen.findByRole('button', { name: 'Stop watching this show' })
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: /^Home/ }))
    await screen.findByRole('button', { name: 'Episodes of Glass Orchard' })
    await waitFor(() => expect(add).toHaveBeenCalled())
    expect(add.mock.calls[0][1]).toHaveLength(3)
    expect(Date.now() - Date.parse(add.mock.calls[0][2]!)).toBeLessThan(60_000)
  })

  it('does not offer to resume a show that was watched to the end', async () => {
    await open()
    tap('Episodes of Paper Kingdom')
    tap('Stop watching this show')
    await screen.findByRole('button', { name: 'Resume watching' })
    fireEvent.click(screen.getByText('E10').closest('button')!)
    tap('I watched up to E10')
    confirm()
    await see('All watched')
    tap('Later')
    await waitFor(() => expect(title()).toBe('Paper Kingdom'))
    expect(screen.queryByRole('button', { name: 'Resume watching' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Watch later' })).toBeTruthy()
  })
})

describe('seen before', () => {
  it('asks when, takes a whole show without a date, stays put, and can be undone', async () => {
    const store = sampleStore()
    await open(store)
    await find('salt', /Salt Road/)
    fireEvent.click(await screen.findByRole('button', { name: 'Watched all' }))
    tap('Don’t remember')
    await screen.findByRole('button', { name: 'Watched all', pressed: true })
    const logged = (await store.load()).mine.filter((w) => w.showId === 6)
    expect(logged.map((w) => w.watchedAt)).toEqual(Array(6).fill(null))
    fireEvent.click(screen.getByRole('button', { name: 'Watched all', pressed: true }))
    await screen.findByRole('button', { name: 'Watched all', pressed: false })
    expect((await store.load()).mine.filter((w) => w.showId === 6)).toEqual([])
  })

  it('saves the picked day on every episode, and nothing when cancelled', async () => {
    const store = sampleStore()
    await open(store)
    await find('salt', /Salt Road/)
    fireEvent.click(await screen.findByRole('button', { name: 'Watched all' }))
    tap('Cancel')
    expect((await store.load()).mine.filter((w) => w.showId === 6)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Watched all' }))
    tap('Save')
    await screen.findByRole('button', { name: 'Watched all', pressed: true })
    const logged = (await store.load()).mine.filter((w) => w.showId === 6)
    expect(logged).toHaveLength(6)
    expect(logged.every((w) => w.watchedAt !== null)).toBe(true)
  })

  it('puts a show that was saved for later back where it was', async () => {
    const store = sampleStore()
    await open(store)
    await find('salt', /Salt Road/)
    fireEvent.click(await screen.findByRole('button', { name: 'Watch later' }))
    fireEvent.click(screen.getByRole('button', { name: 'Watched all' }))
    tap('Don’t remember')
    fireEvent.click(await screen.findByRole('button', { name: 'Watched all', pressed: true }))
    await screen.findByRole('button', { name: 'Remove from watchlist' })
    await waitFor(async () => expect((await store.load()).watchlist?.map((s) => s.id)).toContain(6))
  })
})

describe('watching again', () => {
  const finish = async () => {
    fireEvent.click((await screen.findByText('E10')).closest('button')!)
    tap('I watched up to E10')
    confirm()
    await see('All watched')
    tap('Later')
    await see('Finished ★')
  }

  it('starts a finished show over, keeps the first viewing, and can be undone', async () => {
    const store = await open()
    tap('Episodes of Paper Kingdom')
    await finish()
    tap('Start watching')
    await screen.findByRole('button', { name: 'Not watching again? Undo' })
    expect(screen.queryByRole('button', { name: 'Added by mistake? Remove' })).toBeNull()
    await waitFor(async () => expect((await store.load()).past).toHaveLength(10))
    tap('Not watching again? Undo')
    await see('Finished ★')
  })

  it('logs the next episode on top of the old record', async () => {
    const store = await open()
    tap('Episodes of Paper Kingdom')
    await finish()
    tap('Start watching')
    tap('‹ Back')
    fireEvent.click(await screen.findByRole('button', { name: 'Watched E1' }))
    await waitFor(async () => {
      const library = await store.load()
      expect(library.mine.filter((w) => w.showId === 3)).toEqual([expect.objectContaining({ episode: 1, round: 2 })])
      expect(library.past).toHaveLength(10)
    })
    tab(/^Profile/)
    tap(/^Diary/)
    expect(screen.queryByText(/All time/)).toBeNull()
    fireEvent.click(document.querySelector('.month')!)
    expect(within(document.querySelector('.glance') as HTMLElement).getByText(/episodes?$/)).toBeTruthy()
    expect(screen.getAllByTitle('Watched again')).toHaveLength(1)
  })
})

describe('spoilers and dates', () => {
  it('keeps an unseen title blurred until it is tapped', async () => {
    await open()
    tap('Episodes of Harbor Lights')
    fireEvent.click((await screen.findByText('E5')).closest('button')!)
    tap('Show the title of E5')
    expect(screen.queryByRole('button', { name: 'Show the title of E5' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Show the title of E4' })).toBeNull()
    expect(screen.getByText('E6').nextElementSibling?.className).toContain('spoil')
  })

  it('moves everything logged together, or only one', async () => {
    const store = sampleStore()
    const setDate = vi.spyOn(store, 'setDate')
    await open(store)
    await find('glass', /Glass Orchard/)
    fireEvent.click((await screen.findByText('E3')).closest('button')!)
    tap('I watched up to E3')
    confirm()
    // Adding a show stays on it; Home is a tap away.
    await screen.findByRole('button', { name: 'Stop watching this show' })
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: /^Home/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Episodes of Glass Orchard' }))
    fireEvent.click((await screen.findByText('E3')).closest('button')!)
    tap('Pick date')
    tap('All 3 logged together')
    confirm()
    await waitFor(() => expect(setDate).toHaveBeenCalled())
    expect(setDate.mock.calls[0][1]).toHaveLength(3)
    tap('Pick date')
    tap('Only E3')
    confirm()
    await waitFor(() => expect(setDate).toHaveBeenCalledTimes(2))
    expect(setDate.mock.calls[1][1]).toHaveLength(1)
  })
})

describe('finishing what is already being watched', () => {
  it('fills in the rest with one date, and undo takes back only that', async () => {
    const store = await open()
    const before = (await store.load()).mine.filter((w) => w.showId === 1)
    tap('Episodes of Harbor Lights')
    fireEvent.click(await screen.findByRole('button', { name: 'Watched all' }))
    tap('Don’t remember')
    await screen.findByRole('button', { name: 'Watched all', pressed: true })
    expect((await store.load()).mine.filter((w) => w.showId === 1).length).toBeGreaterThan(before.length)
    fireEvent.click(screen.getByRole('button', { name: 'Watched all', pressed: true }))
    await waitFor(async () => expect((await store.load()).mine.filter((w) => w.showId === 1)).toEqual(before))
  })
})
