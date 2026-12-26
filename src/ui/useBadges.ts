import { badges, finishedShows } from '../data/records'
import { everMine } from '../data/progress'
import type { About, Library, Person, Store } from '../data/types'
import { useAsked } from './useAsked'

/** Genres, countries and casts are asked for once; the counting is redone from the records each time. */
export function useBadges(store: Store, library: Library, today: string, wanted: boolean) {
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  const ids = wanted ? finishedShows(shows, everMine(library), today).map((s) => s.id).sort((a, b) => a - b) : []
  const asked = useAsked(async () => {
    const facts: Record<number, About> = ids.length ? await store.about(ids) : {}
    const casts: Record<number, Person[]> = {}
    for (let i = 0; i < ids.length; i += 6) {
      await Promise.all(
        // One cast that cannot be had only leaves that show out of the actor count.
        ids.slice(i, i + 6).map((id) => store.cast(id).then((c) => void (casts[id] = c), () => {})),
      )
    }
    return { facts, casts }
  }, ids.join())
  return { ...asked, value: asked.value && badges(library, today, asked.value.facts, asked.value.casts) }
}
