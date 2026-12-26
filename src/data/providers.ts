export type Country = 'KR' | 'DE'
/** Names of services for one country. */
export type Offers = { stream: string[]; rent: string[] }
export type Providers = Record<Country, Offers>

/** The phone's time zone says where it is, without asking for anything. */
export function countries(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone): Country[] {
  if (timeZone === 'Asia/Seoul') return ['KR']
  if (timeZone === 'Europe/Berlin' || timeZone === 'Europe/Busingen') return ['DE']
  return ['KR', 'DE']
}

/** One service once, however many plans it sells; three names at most unless asked for more. */
export function brief(names: string[], max = 3): string {
  const own = names.filter((name) => !names.some((other) => name !== other && name.startsWith(`${other} `)))
  const more = own.length - max
  return own.slice(0, max).join(' · ') + (more > 0 ? ` +${more}` : '')
}
