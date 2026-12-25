import type { Backup } from './export'

export type Episode = { number: number; airDate: string | null }
export type Season = { number: number; posterUrl?: string; episodes: Episode[] }
export type Show = { id: number; name: string; posterUrl?: string; seasons: Season[] }
export type Position = { season: number; episode: number }
export type Watch = Position & { showId: number; watchedAt: string | null }
export type Found = { id: number; name: string; year: string | null; posterUrl?: string }
export const EMOJIS = ['😍', '😂', '😱', '😢', '😡', '🥱'] as const
export type Emoji = (typeof EMOJIS)[number]
export type EpisodeKey = Position & { showId: number }
export type Reaction = EpisodeKey & { emoji: Emoji; mine: boolean }
export type Review = { showId: number; season: number; rating: number; body: string; mine: boolean }

export type Library = {
  shows: Show[]
  mine: Watch[]
  partner: Watch[]
  /** Only what this account may see: theirs appear once you have watched that far. */
  reactions: Reaction[]
  reviews: Review[]
  /** Up to four shows, in the order picked. A review with season 0 rates the whole series. */
  favorites?: number[]
  /** Episodes the other person reacted to that are still locked. */
  locked: EpisodeKey[]
  /** Shows you stopped watching. They stay loaded so they can still be rated. */
  dropped: number[]
  /** When each show was added or last resumed, by show id. */
  since?: Record<number, string>
  myName?: string
  partnerName?: string
  greeting?: string
  /** Shows on the other person's list that are not on yours. */
  partnerShows?: Show[]
  /** Of the other person's shows, the ones they stopped watching. */
  partnerDropped?: number[]
  partnerFavorites?: number[]
  /** Saved for later. Titles and posters only, so `seasons` is empty. */
  watchlist?: Show[]
}

/** The only door to user data. A Supabase version will replace the sample one. */
export interface Store {
  load(): Promise<Library>
  check(showId: number, at: Position): Promise<void>
  uncheck(showId: number, at: Position): Promise<void>
  /** Several past episodes at once; only the last one gets a time. */
  checkMany(showId: number, ats: Position[]): Promise<void>
  react(showId: number, at: Position, emoji: Emoji | null): Promise<void>
  review(showId: number, season: number, rating: number, body: string): Promise<void>
  setDropped(showId: number, dropped: boolean): Promise<void>
  /** Deletes everything I logged for a show. The other person's records stay. */
  remove(showId: number): Promise<void>
  /** Everything this account can see, read fresh from the database. */
  export(): Promise<Backup>
  setFavorites(showIds: number[]): Promise<void>
  /** When an episode was watched; null if not known. */
  setDate(showId: number, at: Position, watchedAt: string | null): Promise<void>
  /** Gives one date to my watches that have none, in one season or the whole show. */
  dateMissing(showId: number, season: number | null, watchedAt: string): Promise<void>
  /** Puts a show that is not on the watching list aside for later. */
  want(show: Show): Promise<void>
  unwant(showId: number): Promise<void>
  search(query: string): Promise<Found[]>
  details(showId: number): Promise<Show>
  /** Re-reads outdated show data so new episodes appear. True if anything was saved. */
  refresh(): Promise<boolean>
  /** Puts a show on the watching list; `seen` are past episodes, saved without a time. */
  add(show: Show, seen: Position[]): Promise<void>
}
