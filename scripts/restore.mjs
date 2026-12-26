#!/usr/bin/env node
// Turns a JSON export into SQL that puts its owner's records back.
// Run the output in the Supabase SQL editor; no secret key is needed here.
//   node scripts/restore.mjs my.backup.json > restore.sql
//   node scripts/restore.mjs my.backup.json --as <new user id>   (different project or account)
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const OWNED = ['watches', 'show_status', 'reactions', 'season_reviews', 'series_reviews', 'favorites', 'rewatches', 'year_picks', 'recommendations', 'goals', 'worn_badges']

export function restoreSql(backup, as) {
  if (backup?.app !== 'series-tracker' || backup.version !== 1) throw new Error('Not a series-tracker backup')
  if (as !== undefined && !UUID.test(as)) throw new Error('--as needs a user id')
  // Parents first: each table refers to the one before it.
  const tables = ['shows', 'seasons', 'episodes', ...OWNED].map((table) => {
    let rows = backup[table] ?? [] // older exports lack the newer tables
    if (OWNED.includes(table)) {
      // What was sent belongs to its sender; every other table names its owner user_id.
      const owner = table === 'recommendations' ? 'from_user' : 'user_id'
      rows = rows.filter((r) => r[owner] === backup.me).map((r) => ({ ...r, [owner]: as ?? r[owner] }))
    }
    // Exports made before rewatching have no viewing number, and the column must not be empty.
    if (table === 'watches' || table === 'show_status') rows = rows.map((r) => ({ ...r, round: r.round ?? 1 }))
    return [table, rows]
  })
  const statements = tables
    .filter(([, rows]) => rows.length)
    .map(([table, rows]) => {
      const json = JSON.stringify(rows)
      // A quoting tag that the data cannot contain, so typed text stays text.
      let tag = 'backup'
      while (json.includes(`$${tag}`)) tag += '_'
      return `insert into public.${table} select * from json_populate_recordset(null::public.${table}, $${tag}$${json}$${tag}$)\n  on conflict do nothing;`
    })
  return ['begin;', ...statements, 'commit;', ''].join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, flag, as] = process.argv.slice(2)
  if (!file || (flag && flag !== '--as')) {
    console.error('Usage: node scripts/restore.mjs <backup.json> [--as <user id>]')
    process.exit(1)
  }
  process.stdout.write(restoreSql(JSON.parse(readFileSync(file, 'utf8')), flag ? (as ?? '') : undefined))
}
