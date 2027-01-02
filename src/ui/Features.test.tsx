// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleStore } from '../data/sampleStore'
import { Home } from './Home'

beforeEach(() => {
  window.scrollTo = () => {}
})
afterEach(() => vi.useRealTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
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
    await waitFor(() => expect(document.querySelector('.results li')).toBeNull())
  })
})

describe('waiting on the add screen', () => {
  it('shows the dots until suggestions arrive, and as soon as something is typed', async () => {
    const store = sampleStore()
    let arrive = () => {}
    const real = store.discover.bind(store)
    store.discover = (liked) => new Promise((done) => (arrive = () => done(real(liked))))
    await open(store)
    nav(/^Add/)
    expect(screen.getByText('Loading…')).toBeTruthy()
    arrive()
    await screen.findByRole('heading', { name: 'Popular' })
    expect(screen.queryByText('Loading…')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Show title' }), { target: { value: 'salt' } })
    expect(screen.getByText('Loading…')).toBeTruthy()
  })
})

describe('an answer for older words', () => {
  it('is dropped, and the dots stay until the newest one', async () => {
    const store = sampleStore()
    const answers: (() => void)[] = []
    const real = store.search.bind(store)
    store.search = (query) => new Promise((done) => answers.push(() => done(real(query))))
    await open(store)
    nav(/^Add/)
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: 'glass' } })
    await waitFor(() => expect(answers).toHaveLength(1))
    fireEvent.change(box, { target: { value: 'salt' } })
    await act(async () => answers[0]())
    expect(screen.queryByRole('button', { name: /Glass Orchard/ })).toBeNull()
    expect(screen.getByText('Loading…')).toBeTruthy()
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
    // Adding a show stays on it; Home is a tap away.
    await screen.findByRole('button', { name: 'Stop watching this show' })
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: /^Home/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Episodes of Glass Orchard' }))
    tap('Season date: No date')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(setDate).toHaveBeenCalled())
    expect(setDate.mock.calls[0][1]).toHaveLength(3)
  })
})

describe('profile', () => {
  it('shows two rows of posters and keeps the rest as lines', async () => {
    await open()
    nav(/^Profile/)
    for (const line of [/^Watching/, /^Finished/, /^Diary/, /^Watchlist/]) expect(screen.getByRole('button', { name: line })).toBeTruthy()
    expect(document.querySelector('.journal')).toBeNull()
  })

  const names = () =>
    within(screen.getByRole('heading', { name: /^Watching/ }).closest('header')!.nextElementSibling as HTMLElement)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))

  it('orders shows without any date by when they were added', async () => {
    const store = sampleStore()
    const library = await store.load()
    const undated = library.mine.map((w) => ({ ...w, watchedAt: null }))
    const ids = [...new Set(undated.map((w) => w.showId))]
    // The last one in the list was added most recently.
    const since = Object.fromEntries(ids.map((id, i) => [id, `2026-12-${10 + i}T00:00:00Z`]))
    vi.spyOn(store, 'load').mockResolvedValue({ ...library, mine: undated, past: [], since })
    await open(store)
    nav(/^Profile/)
    const newest = library.shows.find((s) => s.id === ids.at(-1))!.name
    expect(names()[0]).toBe(newest)
  })

  it('shows progress, not stars, while a finished show is watched again', async () => {
    const store = sampleStore()
    const library = await store.load()
    const show = library.shows[0]
    const all = show.seasons.flatMap((s) =>
      s.episodes.map((e) => ({ showId: show.id, season: s.number, episode: e.number, watchedAt: '2026-01-01T00:00:00Z' })),
    )
    const now = { ...all[0], round: 2, watchedAt: new Date().toISOString() }
    vi.spyOn(store, 'load').mockResolvedValue({ ...library, mine: [now], past: all, rounds: { [show.id]: 2 } })
    render(<Home store={store} />)
    await screen.findByRole('navigation')
    nav(/^Profile/)
    const card = screen.getByRole('heading', { name: /^Watching/ }).closest('header')!.nextElementSibling as HTMLElement
    expect(within(card).getByRole('button', { name: show.name }).querySelector('progress')).toBeTruthy()
  })
})

describe('recommendations', () => {
  const asked = () => screen.queryByRole('dialog', { name: /sent you a show/ })
  const saved = async (store: ReturnType<typeof sampleStore>) => (await store.load()).watchlist?.map((s) => s.id) ?? []

  it('asks about a sent show as the app opens, and keeps the whole of it when wanted', async () => {
    const store = sampleStore()
    const want = vi.spyOn(store, 'want')
    await open(store)
    expect(asked()!.textContent).toContain('Glass Orchard')
    expect(await saved(store)).not.toContain(4)
    fireEvent.click(within(asked()!).getByRole('button', { name: 'Watch later' }))
    expect(asked()).toBeNull()
    await waitFor(async () => expect(await saved(store)).toContain(4))
    expect(want.mock.calls[0][0].seasons.length).toBeGreaterThan(0)
  })

  it.each([
    ['the button', () => fireEvent.click(within(asked()!).getByRole('button', { name: 'No thanks' }))],
    ['a tap outside', () => fireEvent.click(document.querySelector('.sheet-back')!)],
  ])('takes %s as a no, and does not ask again', async (_, pass) => {
    const store = sampleStore()
    await open(store)
    pass()
    expect(asked()).toBeNull()
    await waitFor(async () => expect((await store.load()).inbox).toEqual([]))
    expect(await saved(store)).not.toContain(4)
  })

  it('sends a show once, and only one they do not have', async () => {
    const store = sampleStore()
    const send = vi.spyOn(store, 'recommend')
    await open(store)
    nav(/^Add/)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'glass' } })
    fireEvent.click(await screen.findByRole('button', { name: /Glass Orchard/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^Recommend to/ }))
    const sent = await screen.findByRole('button', { name: /^Sent to/ })
    expect((sent as HTMLButtonElement).disabled).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
  })
})

describe('year recap', () => {
  it('has a card for the goal and one for the badges earned so far', async () => {
    // The recap is of the year that is running only until New Year; the test must not depend on today.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T12:00:00') })
    const store = sampleStore()
    await store.setGoal(new Date().getFullYear(), 12)
    const show = (await store.load()).shows.find((s) => s.name !== 'Harbor Lights')!
    const all = show.seasons.flatMap((s) => s.episodes.map((e) => ({ season: s.number, episode: e.number })))
    await store.checkMany(show.id, all, new Date().toISOString())
    await open(store)
    nav(/^Profile/)
    tap(/^Your \d{4}/)
    tap(/^Show my/)
    await screen.findByText('countries', {}, { timeout: 3000 })
    const seen: string[] = []
    for (const card of screen.getAllByRole('button', { name: /^Card \d/ })) {
      fireEvent.click(card)
      seen.push(document.querySelector('.recap .track')!.textContent!)
    }
    expect(seen.some((text) => text.includes('of your 12'))).toBe(true)
    expect(seen.some((text) => text.includes('Couch Regular'))).toBe(true)
  })

  it('leaves the goal card out while nothing is finished', async () => {
    // The recap is of the year that is running only until New Year; the test must not depend on today.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T12:00:00') })
    const store = sampleStore()
    await store.setGoal(new Date().getFullYear(), 12)
    await open(store)
    nav(/^Profile/)
    tap(/^Your \d{4}/)
    tap(/^Show my/)
    await screen.findByText('countries', {}, { timeout: 3000 })
    for (const card of screen.getAllByRole('button', { name: /^Card \d/ })) {
      fireEvent.click(card)
      expect(document.querySelector('.recap .hand')).toBeNull()
    }
  })

  it('asks which shows belong to the year, keeps them, and draws the cards', async () => {
    const store = sampleStore()
    const save = vi.spyOn(store, 'setYearPicks')
    await open(store)
    nav(/^Profile/)
    tap(/^Your \d{4}/)
    tap('Harbor Lights')
    tap('Harbor Lights')
    tap(/^Show my/)
    await screen.findByText('countries', {}, { timeout: 3000 })
    expect(save.mock.calls[0][1].length).toBeGreaterThan(0)
    const cards = screen.getAllByRole('button', { name: /^Card \d/ })
    for (const [i] of cards.entries()) fireEvent.click(cards[i])
    expect(screen.getByRole('button', { name: 'Save image' })).toBeTruthy()
    tap('Close')
    expect(await screen.findByRole('heading', { name: /^Watching/ })).toBeTruthy()
  })
})

describe('diary', () => {
  it('leaves out what has no date, and says so on the finished poster', async () => {
    const store = sampleStore()
    const library = await store.load()
    vi.spyOn(store, 'load').mockResolvedValue({ ...library, // Paper Kingdom seen to the end, so there is a finished show to carry the mark.
      mine: [
        ...library.mine.filter((w) => w.showId !== 3),
        ...Array.from({ length: 10 }, (_, i) => ({ showId: 3, season: 1, episode: i + 1, watchedAt: null })),
      ].map((w) => ({ ...w, watchedAt: null })), past: [] })
    await open(store)
    nav(/^Profile/)
    tap(/^Diary/)
    expect(await screen.findByText('Watches with a date show up here.')).toBeTruthy()
    tap(/Back/)
    await screen.findByRole('heading', { name: 'Favorites' })
    tap(/^Finished/)
    expect(await screen.findAllByText('No date')).not.toHaveLength(0)
  })
})

describe('watchlist', () => {
  it('is the same on my profile as under Home', async () => {
    const store = sampleStore()
    await open(store)
    tap('Watch later')
    nav(/^Profile/)
    tap(/^Watchlist/)
    expect(screen.getByRole('button', { name: 'Glass Orchard' })).toBeTruthy()
  })
})

describe('a show caught up on', () => {
  it('is under Finished only, though more of it is still to air', async () => {
    const store = sampleStore()
    const library = await store.load()
    // The Night Archive: every aired episode of its two seasons, three more announced.
    const all = [1, 2].flatMap((season) =>
      Array.from({ length: season === 1 ? 6 : 3 }, (_, i) => ({ showId: 2, season, episode: i + 1, watchedAt: null })),
    )
    vi.spyOn(store, 'load').mockResolvedValue({ ...library, mine: [...library.mine.filter((w) => w.showId !== 2), ...all] })
    await open(store)
    nav(/^Profile/)
    tap(/^Watching/)
    expect(screen.queryByRole('button', { name: 'The Night Archive' })).toBeNull()
    tap(/Back/)
    await screen.findByRole('heading', { name: 'Favorites' })
    tap(/^Finished/)
    expect(screen.getByRole('button', { name: 'The Night Archive' })).toBeTruthy()
  })
})

describe('a tab scrolled down', () => {
  it('keeps the one title, which still turns the list, and lands at the top', async () => {
    const to = vi.fn()
    window.scrollTo = to
    await open()
    nav(/^Activity/)
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true })
    fireEvent.scroll(window)
    const turn = screen.getAllByRole('button', { name: 'Activity. Switch to Diary' })
    expect(turn).toHaveLength(1)
    to.mockClear()
    fireEvent.click(turn[0])
    expect(to).toHaveBeenCalledWith(0, 0)
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })
})

describe('awards', () => {
  it('shows three of those still to earn, and the rest on a tap', async () => {
    await open()
    nav(/^Profile/)
    tap(/^Awards/)
    await screen.findByText('Couch Regular')
    const locked = () => document.querySelectorAll('.badges li.locked').length
    expect(locked()).toBe(3)
    tap(/^Show all/)
    expect(locked()).toBeGreaterThan(20)
    tap('Show less')
    expect(locked()).toBe(3)
  })

  it('sets a show goal and takes it away', async () => {
    const store = await open()
    nav(/^Profile/)
    tap(/^Awards/)
    tap(/Set a \d{4} goal/)
    tap('Save')
    await screen.findByText(/of 12 shows/)
    expect((await store.load()).goal).toBe(12)
    tap(/of 12 shows/)
    tap('Remove goal')
    await screen.findByText(/Set a \d{4} goal/)
  })

  it('wears an earned badge next to the name', async () => {
    const store = await open()
    nav(/^Profile/)
    tap(/^Awards/)
    fireEvent.click((await screen.findByText('Couch Regular')).closest('button')!)
    tap('Wear on profile')
    await waitFor(async () => expect((await store.load()).badge).toBeDefined())
    tap('Back')
    await waitFor(() => expect(document.querySelector('.worn')).not.toBeNull())
  })
})
