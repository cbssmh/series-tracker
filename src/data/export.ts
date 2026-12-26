/** Database rows as they are, so a restore can put them back unchanged. */
export type Row = Record<string, string | number | number[] | null>

export type Backup = {
  app: 'series-tracker'
  version: 1
  exportedAt: string
  /** Whose export this is. A restore only writes this account's records. */
  me: string
  members: Row[]
  shows: Row[]
  seasons: Row[]
  episodes: Row[]
  watches: Row[]
  show_status: Row[]
  reactions: Row[]
  season_reviews: Row[]
  /** Absent from older exports. */
  series_reviews?: Row[]
  favorites?: Row[]
  rewatches?: Row[]
  recommendations?: Row[]
  year_picks?: Row[]
  goals?: Row[]
  worn_badges?: Row[]
}

function cell(value: Row[string] | undefined): string {
  let text = String(value ?? '')
  // A leading = + - @ would run as a formula in a spreadsheet.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const HEADER = ['show', 'status', 'season', 'episode', 'watched_at', 'reaction', 'rating', 'review', 'viewing']

/** My own records for reading: one line per episode, then one per rated season. */
export function toCsv(backup: Backup): string {
  const mine = (rows: Row[]) => rows.filter((r) => r.user_id === backup.me)
  const name = new Map(backup.shows.map((s) => [s.tmdb_id, s.name]))
  const status = new Map(mine(backup.show_status).map((s) => [s.tmdb_id, s.status]))
  const key = (r: Row) => `${r.tmdb_id}/${r.season}/${r.episode}`
  const reaction = new Map(mine(backup.reactions).map((r) => [key(r), r.emoji]))
  const watched = new Set(mine(backup.watches).map(key))

  const lines = [
    ...mine(backup.watches),
    ...mine(backup.rewatches ?? []),
    // A reaction outlives an undone watch; it is still mine.
    ...mine(backup.reactions).filter((r) => !watched.has(key(r))),
    ...mine(backup.season_reviews),
    // A rating of the whole series has no season.
    ...mine(backup.series_reviews ?? []),
    // Shows with nothing recorded yet.
    ...mine(backup.show_status).filter(
      (s) => ![backup.watches, backup.reactions, backup.season_reviews, backup.series_reviews ?? []].some((t) => mine(t).some((r) => r.tmdb_id === s.tmdb_id)),
    ),
  ]
    .map((r) => ({
      id: r.tmdb_id,
      values: [
        name.get(r.tmdb_id),
        status.get(r.tmdb_id),
        r.season,
        r.episode,
        r.watched_at,
        r.episode ? reaction.get(key(r)) : '',
        r.rating,
        r.body,
        r.watched_at === undefined ? '' : (r.round ?? 1),
      ],
    }))
    .sort(
      (a, b) =>
        String(a.values[0]).localeCompare(String(b.values[0])) ||
        Number(a.id) - Number(b.id) ||
        Number(a.values[2] ?? 0) - Number(b.values[2] ?? 0) ||
        Number(a.values[3] ?? Infinity) - Number(b.values[3] ?? Infinity),
    )
  // The byte order mark makes Excel read the file as UTF-8.
  return '\uFEFF' + [HEADER, ...lines.map((l) => l.values)].map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n'
}
