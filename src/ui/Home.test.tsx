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

/** The sample data with nothing sent across, so that no question is over the screen under test. */
function calm() {
  const store = sampleStore()
  void store.dismissRecommendation(4)
  return store
}

const tap = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const confirm = () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
const see = (text: string | RegExp) => screen.findByText(text)
const title = () => screen.getByRole('heading', { level: 1 }).textContent

async function open(store: Store = calm()) {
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
    tap('Back')
    await waitFor(() => expect(title()).toBe('Activity ⇄'))
  })

  it('asks for the rating in a sheet after the last episode is logged from Home', async () => {
    const store = calm()
    await store.checkMany(3, Array.from({ length: 9 }, (_, i) => ({ season: 1, episode: i + 1 })), null)
    await open(store)
    tap('Watched E10')
    await see('All watched')
    tap('Later')
    expect(title()).toBe('Watching ⇄')
  })

  it('shows the badge I am wearing when its medal is tapped', async () => {
    const store = calm()
    await store.setBadge!({ id: 'finisher', icon: '🏁', label: 'Finisher' })
    await open(store)
    tab(/^Profile/)
    fireEvent.click(await screen.findByRole('button', { name: /wearing/ }))
    // What its wearer is called, in one line.
    expect(screen.getByRole('dialog').querySelector('.epithet')?.textContent).toBe('me the Finisher')
  })

  it('stops asking about an episode that turned out not to be saved', async () => {
    const store = calm()
    store.check = () => Promise.reject(new Error('offline'))
    await open(store)
    tap(/^Watched E/)
    await see('Could not save. Try again.')
    await waitFor(() => expect(screen.queryByText(/^How was/)).toBeNull())
  })

  it('says there is no connection, and offers no way to sign out', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const store = calm()
    store.load = () => Promise.reject(new Error('offline'))
    render(<Home store={store} onSignOut={() => {}} />)
    await screen.findByText('No internet connection.')
    screen.getByRole('button', { name: 'Try again' })
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
    online.mockRestore()
  })

  it('turns Activity over to my diary and back', async () => {
    await open()
    tab(/^Activity/)
    tap('Activity. Switch to Diary')
    expect(title()).toBe('Diary ⇄')
    tap('Diary. Switch to Activity')
    expect(title()).toBe('Activity ⇄')
  })

  it('shows the title while a show is still being fetched', async () => {
    const store = calm()
    store.details = () => new Promise(() => {})
    await open(store)
    await find('glass', /Glass Orchard/)
    expect(title()).toBe('Glass Orchard')
    await see('Loading…')
  })

  it('does not jump back to a slow show after another tab was opened', async () => {
    const store = calm()
    const real = store.details
    let arrive = () => {}
    store.details = (id) => new Promise((done) => (arrive = () => done(real(id))))
    await open(store)
    await find('glass', /Glass Orchard/)
    tab(/^Activity/)
    arrive()
    await new Promise((done) => setTimeout(done, 20))
    expect(title()).toBe('Activity ⇄')
  })
})

describe('watching', () => {
  it('saves for later at once, without waiting for the server', async () => {
    const store = calm()
    store.want = () => new Promise(() => {})
    await open(store)
    await find('glass', /Glass Orchard/)
    fireEvent.click(await screen.findByRole('button', { name: 'Watch later' }))
    expect(screen.getByRole('button', { name: 'Remove from watchlist' })).toBeTruthy()
  })

  it('asks when past episodes were watched, and records today in one tap', async () => {
    const store = calm()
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
    expect(screen.queryByRole('button', { name: 'Watch later' })).toBeNull()
  })
})

describe('seen before', () => {
  it('asks when, takes a whole show without a date, stays put, and can be undone', async () => {
    const store = calm()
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
    const store = calm()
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
    const store = calm()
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
    await screen.findByRole('button', { name: 'Rate series' })
  }

  it('is not offered for now', async () => {
    await open()
    tap('Episodes of Paper Kingdom')
    await finish()
    expect(screen.queryByRole('button', { name: 'Start watching' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Watch later' })).toBeNull()
  })
})

describe('titles and dates', () => {
  it('shows the titles of unseen episodes too', async () => {
    await open()
    tap('Episodes of Harbor Lights')
    expect((await screen.findByText('E6')).nextElementSibling?.className).toBe('title')
  })

  it('moves a season logged at once from its line, and one episode from its row', async () => {
    const store = calm()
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
    tap(/^Season date:/)
    confirm()
    await waitFor(() => expect(setDate).toHaveBeenCalled())
    expect(setDate.mock.calls[0][1]).toHaveLength(3)
    fireEvent.click((await screen.findByText('E3')).closest('button')!)
    tap('Pick date')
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

describe('taking a rating off', () => {
  it('removes it when the chosen score is tapped again', async () => {
    const store = await open()
    const before = (await store.load()).reviews.filter((r) => r.mine)
    tap('Episodes of Harbor Lights')
    fireEvent.click(await screen.findByRole('button', { name: 'S1' }))
    tap('Rate season 1')
    tap('4 stars')
    await waitFor(async () => expect((await store.load()).reviews.filter((r) => r.mine)).toHaveLength(before.length - 1))
  })
})
