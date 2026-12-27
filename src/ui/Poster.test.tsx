// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster } from './Poster'

afterEach(cleanup)

const show = { id: 1, name: 'Lights', posterUrl: 'https://image.tmdb.org/t/p/w500/a.jpg', seasons: [] }
const season = { number: 1, episodes: [] }
const source = () => screen.getByRole('img').getAttribute('src')

describe('poster', () => {
  it('asks for the full picture where it is drawn large', () => {
    render(<Poster show={show} season={season} />)
    expect(source()).toBe(show.posterUrl)
  })

  it('fetches the one on screen ahead and leaves the rest until they come near', () => {
    render(<Poster show={show} season={season} turn="first" />)
    expect(screen.getByRole('img').getAttribute('fetchpriority')).toBe('high')
    cleanup()
    render(<Poster show={show} season={season} turn="later" />)
    expect(screen.getByRole('img').getAttribute('loading')).toBe('lazy')
  })

  it('asks for a smaller copy where it is drawn small', () => {
    render(<Poster show={show} season={season} width={185} />)
    expect(source()).toBe('https://image.tmdb.org/t/p/w185/a.jpg')
  })
})
