import type { Backup } from './export'
import type { Providers } from './providers'

export type Episode = { number: number; airDate: string | null; runtime?: number | null; name?: string | null; /** TMDB's average, out of five. */ rating?: number | null }
export type Season = { number: number; posterUrl?: string; episodes: Episode[] }
export type Show = {
  id: number
  name: string
  posterUrl?: string
  seasons: Season[]
  /** Only on a freshly fetched show, for the recap: nothing stores these. */
  genres?: string[]
  countries?: string[]
  year?: number | null
  rating?: number | null
}
/** TMDB's averages out of five; episodes are keyed "season/episode". */
export type Ratings = { show: number | null; episodes: Record<string, number> }
export type Person = { id: number; name: string; role: string | null; photoUrl?: string }
export type Discovery = { forYou: Found[]; popular: Found[] }
/** What the year's recap needs to know about a show beyond its episodes. */
export type About = Pick<Show, 'genres' | 'countries' | 'year'>
export type Position = { season: number; episode: number }
/** `round` is the viewing it belongs to: 1 the first time, 2 and up when watched again. */
export type Watch = Position & { showId: number; watchedAt: string | null; round?: number; /** When an undated one was first recorded. */ loggedAt?: string }
export type Found = { id: number; name: string; year: string | null; posterUrl?: string }
export const EMOJIS = ['😍', '😂', '😱', '😢', '😡', '🥱'] as const
export type Emoji = (typeof EMOJIS)[number]
export type EpisodeKey = Position & { showId: number }
export type Reaction = EpisodeKey & { emoji: Emoji; mine: boolean }
export type Review = { showId: number; season: number; rating: number; body: string; mine: boolean }

/** The badge someone chose to show. Its text is stored, so the other phone needs nothing to draw it. */
export type Worn = { id: string; label: string; icon: string }

export type Library = {
  shows: Show[]
  /** The viewing each show is on now; progress is counted from these. */
  mine: Watch[]
  partner: Watch[]
  /** Earlier viewings of shows being watched again. */
  past?: Watch[]
  partnerPast?: Watch[]
  /** Which viewing I am on, for shows watched more than once. */
  rounds?: Record<number, number>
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
  /** The same for the other person. */
  partnerSince?: Record<number, string>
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
  partnerWatchlist?: Show[]
  /** Shows the other person sent that I have not opened yet, newest first. */
  inbox?: Show[]
  /** Shows I have sent them. */
  sent?: number[]
  /** The shows each of us chose for the year's recap. */
  picks?: number[]
  partnerPicks?: number[]
  /** Shows I mean to finish this year. */
  goal?: number
  /** Last year's, which January's recap looks back on. */
  lastGoal?: number
  badge?: Worn
  partnerBadge?: Worn
}

/** The only door to user data. A Supabase version will replace the sample one. */
export interface Store {
  load(): Promise<Library>
  check(showId: number, at: Position): Promise<void>
  uncheck(showId: number, at: Position): Promise<void>
  /** Several past episodes at once, all on one date, or none if it is not known. */
  checkMany(showId: number, ats: Position[], watchedAt: string | null): Promise<void>
  react(showId: number, at: Position, emoji: Emoji | null): Promise<void>
  review(showId: number, season: number, rating: number, body: string): Promise<void>
  setDropped(showId: number, dropped: boolean): Promise<void>
  /** Deletes everything I logged for a show. The other person's records stay. */
  remove(showId: number): Promise<void>
  /** Everything this account can see, read fresh from the database. */
  export(): Promise<Backup>
  setFavorites(showIds: number[]): Promise<void>
  /** When an episode was watched; null if not known. */
  setDate(showId: number, ats: Position[], watchedAt: string | null): Promise<void>
  /** Moves to another viewing of a show: the next one to watch it again, or back to undo that. */
  setRound(showId: number, round: number): Promise<void>
  /** Saves a show for later; a finished one can be saved to watch again. */
  want(show: Show): Promise<void>
  unwant(showId: number): Promise<void>
  /** Sends the other person a show. */
  recommend(show: Show): Promise<void>
  /** Puts away one they sent, once dealt with. */
  dismissRecommendation(showId: number): Promise<void>
  /** Keeps which shows belong to a year's recap. */
  setYearPicks(year: number, showIds: number[]): Promise<void>
  /** Shows to finish in a year; null takes the goal away. */
  setGoal(year: number, shows: number | null): Promise<void>
  setBadge(badge: Worn | null): Promise<void>
  search(query: string): Promise<Found[]>
  details(showId: number): Promise<Show>
  /** Genre, country and first year of several shows at once. One that cannot be found is left out. */
  about(showIds: number[]): Promise<Record<number, About>>
  /** How others rate a show and its episodes. Not part of anyone's records. */
  ratings(showId: number): Promise<Ratings>
  /** Shows like the ones liked, and what is popular. */
  discover(likedIds: number[]): Promise<Discovery>
  cast(showId: number): Promise<Person[]>
  /** Series a person has acted in. */
  credits(personId: number): Promise<Found[]>
  /** Where a season can be watched now. Not part of anyone's records. */
  providers(showId: number, season: number): Promise<Providers>
  /** Re-reads outdated show data so new episodes appear. True if anything was saved. */
  refresh(): Promise<boolean>
  /** Puts a show on the watching list; `seen` are past episodes. */
  add(show: Show, seen: Position[], watchedAt: string | null): Promise<void>
}
