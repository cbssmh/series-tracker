import { useState } from 'react'

/** Things opened once on this phone, so they are never covered up again. */
export function useRemembered(name: string) {
  const [set, setSet] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(name) ?? '[]'))
    } catch {
      return new Set()
    }
  })
  const add = (key: string) => {
    const next = new Set(set).add(key)
    setSet(next)
    try {
      localStorage.setItem(name, JSON.stringify([...next]))
    } catch {
      /* then it is only remembered until this screen is left */
    }
  }
  return [set, add] as const
}
