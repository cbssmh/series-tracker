export type Tab = 'home' | 'add' | 'activity' | 'profile'

const icons: Record<Tab, [string, string]> = {
  home: ['Home', 'M5 4h10v16H5zM18 6v12M21 8v8'],
  add: ['Add', 'M12 7v10M7 12h10'],
  activity: ['Activity', 'M13 3 5 14h6l-1 7 8-11h-6z'],
  profile: ['Profile', 'M12 3.5a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4.5 20c0-4 3-6 7.5-6s7.5 2 7.5 6z'],
}

export function Tabs({ current, news, onPick }: { current?: Tab; news?: boolean; onPick: (tab: Tab) => void }) {
  return (
    <nav className="tabs">
      {(Object.keys(icons) as Tab[]).map((tab) => (
        <button key={tab} className={tab} aria-label={tab === 'activity' && news ? 'Activity, new' : icons[tab][0]} aria-current={current === tab && 'page'} onClick={() => onPick(tab)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {tab === 'add' && <circle cx="12" cy="12" r="10.5" />}
            <path d={icons[tab][1]} />
          </svg>
          {tab === 'activity' && news && <span className="dot" />}
        </button>
      ))}
    </nav>
  )
}
