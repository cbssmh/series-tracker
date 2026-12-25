export type Episode = { number: number; airDate: string | null }
export type Season = { number: number; posterUrl?: string; episodes: Episode[] }
export type Show = { id: number; name: string; posterUrl?: string; seasons: Season[] }
export type Position = { season: number; episode: number }
export type Watch = Position & { showId: number; watchedAt: string | null }
export type Found = { id: number; name: string; year: string | null; posterUrl?: string }
export type Library = {
  shows: Show[]
  mine: Watch[]
  partner: Watch[]
  myName?: string
  partnerName?: string
  greeting?: string
  /** What the other person is watching and you are not. Titles and posters only. */
  partnerShows?: Omit<Found, 'year'>[]
}

/** The only door to user data. A Supabase version will replace the sample one. */
export interface Store {
  load(): Promise<Library>
  check(showId: number, at: Position): Promise<void>
  uncheck(showId: number, at: Position): Promise<void>
  search(query: string): Promise<Found[]>
  details(showId: number): Promise<Show>
  /** Re-reads outdated show data so new episodes appear. True if anything was saved. */
  refresh(): Promise<boolean>
  /** Puts a show on the watching list; `seen` are past episodes, saved without a time. */
  add(show: Show, seen: Position[]): Promise<void>
}
