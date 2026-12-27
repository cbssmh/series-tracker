// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Splash, WAIT } from './Splash'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('splash', () => {
  it('never appears when loading is quick', () => {
    const view = render(<Splash done={false} />)
    pass(WAIT - 1)
    view.rerender(<Splash done />)
    pass(1000)
    expect(view.container.querySelector('.splash')).toBeNull()
  })

  it('appears for a slow load, then fades away once the data is there', () => {
    const view = render(<Splash done={false} />)
    pass(WAIT)
    expect(view.container.querySelector('.splash')).not.toBeNull()
    view.rerender(<Splash done />)
    expect(view.container.querySelector('.splash.leaving')).not.toBeNull()
    pass(1000)
    expect(view.container.querySelector('.splash')).toBeNull()
  })

  it('carries on a cat the page already shows, however quick the load', () => {
    const page = document.body.appendChild(document.createElement('div'))
    page.className = 'splash boot'
    const view = render(<Splash done={false} />)
    page.remove()
    expect(view.container.querySelector('.splash.boot')).not.toBeNull()
    view.rerender(<Splash done />)
    expect(view.container.querySelector('.splash.leaving')).not.toBeNull()
    pass(1000)
    expect(view.container.querySelector('.splash')).toBeNull()
  })

  it('comes back for a second slow load, as after signing in again', () => {
    const view = render(<Splash done />)
    view.rerender(<Splash done={false} />)
    pass(WAIT)
    expect(view.container.querySelector('.splash')).not.toBeNull()
  })
})
