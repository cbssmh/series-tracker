// @vitest-environment jsdom
// Averages, suggestions and the cast, clicked through against the sample data.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { liked } from '../data/liked'
import { sampleStore } from '../data/sampleStore'
import { Home } from './Home'

beforeEach(() => {
  window.scrollTo = () => {}
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

const tap = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const title = () => screen.getByRole('heading', { level: 1 }).textContent

async function open() {
  render(<Home store={sampleStore()} />)
  await screen.findByRole('button', { name: 'Episodes of Harbor Lights' })
}

it('shows averages for the series, and each episode on its row', async () => {
  await open()
  tap('Episodes of Harbor Lights')
  await screen.findByText('TMDB')
  expect(screen.getAllByTitle('TMDB').length).toBeGreaterThan(1)
})

it('turns the poster into the cast, and comes back to it from a person', async () => {
  await open()
  tap('Episodes of Harbor Lights')
  tap('Cast of Harbor Lights')
  fireEvent.click(await screen.findByRole('button', { name: /Mina Park/ }))
  expect(title()).toBe('Mina Park')
  tap('Back')
  await screen.findByRole('button', { name: /Mina Park/ })
  tap('Back to your record')
  expect(screen.queryByRole('button', { name: /Mina Park/ })).toBeNull()
  expect(screen.getByText('E6')).toBeTruthy()
})

it('suggests shows before a search, leaving out ones already listed', async () => {
  await open()
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Add' }))
  const popular = (await screen.findByText('Popular')).closest('section')!
  expect(within(popular).getByRole('button', { name: 'Glass Orchard' })).toBeTruthy()
  expect(within(popular).queryByRole('button', { name: 'Harbor Lights' })).toBeNull()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'salt' } })
  fireEvent.submit(screen.getByRole('searchbox').closest('form')!)
  await screen.findByRole('button', { name: /Salt Road/ })
  expect(screen.queryByText('Popular')).toBeNull()
})

it('keeps Kiki under the suggestions, out of the way of a search', async () => {
  await open()
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Add' }))
  const kiki = await screen.findByRole('button', { name: 'Kiki' })
  fireEvent.click(kiki)
  expect(screen.getByText('♥')).toBeTruthy()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'salt' } })
  expect(screen.queryByRole('button', { name: 'Kiki' })).toBeNull()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  expect(screen.getByRole('button', { name: 'Kiki' })).toBeTruthy()
})

it('draws suggestions from four stars and up, else from what was finished or is being watched', async () => {
  const library = await sampleStore().load()
  expect(liked(library)).toEqual([1])
  expect(liked({ ...library, reviews: [] }).length).toBeGreaterThan(0)
  expect(liked({ ...library, reviews: [{ showId: 1, season: 0, rating: 2, body: '', mine: true }] })).not.toContain(1)
})
