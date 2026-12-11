import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useCalendar, useDownloadApps, type Arr, type CalendarItem } from '../../api/downloads'
import { PageHeader } from '../../components/layout/PageHeader'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { useHotkeys } from '../../lib/hotkeys'
import { NotRunning } from '../apps/NotRunning'
import { notRunning, useAppStates } from '../apps/useAppStates'
import { MediaTitle } from '../downloads/MediaTitle'
import { Thumb } from '../downloads/Thumb'
import styles from './CalendarPage.module.css'

type Show = 'all' | Arr

const shows: { value: Show; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sonarr', label: 'TV' },
  { value: 'radarr', label: 'Films' },
]

const releases: Record<CalendarItem['release'], string> = {
  air: '',
  cinemas: 'In cinemas',
  digital: 'Digital release',
  physical: 'Physical release',
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const dayKey = (d: Date) => d.toDateString()

/** Local midnight on the Monday of d's week. */
function monday(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7))
}

/** A week of what Sonarr and Radarr expect: episodes airing and films released, day by day. */
export function CalendarPage() {
  const apps = useDownloadApps()
  const down = notRunning(useAppStates(apps.arrs))
  const [week, setWeek] = useState(() => monday(new Date()))
  const [show, setShow] = useState<Show>('all')
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const { data, error, isFetching } = useCalendar(week, addDays(week, 7), apps.arrs.length > 0 && down.length === 0)
  const move = (weeks: number) => setWeek((w) => addDays(w, weeks * 7))
  const thisWeek = () => setWeek(monday(new Date()))
  useHotkeys([
    { keys: 'p', label: 'Previous week', group: 'Calendar', run: () => move(-1) },
    { keys: 'n', label: 'Next week', group: 'Calendar', run: () => move(1) },
    { keys: 't', label: 'This week', group: 'Calendar', run: thisWeek },
  ])

  if (apps.loaded && apps.arrs.length === 0)
    return (
      <>
        <PageHeader title="Calendar" />
        <p className="muted">
          The calendar comes from Sonarr and Radarr, which are turned off. Turn them on in{' '}
          <Link to="/settings" search={{ step: 'services' }}>
            Settings → Services
          </Link>
          .
        </p>
      </>
    )

  const items = (data ?? []).filter((it) => show === 'all' || it.app === show)
  const today = dayKey(new Date())
  const range = `${days[0].toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
  return (
    <>
      <PageHeader eyebrow={apps.arrs.map((a) => (a === 'sonarr' ? 'Sonarr' : 'Radarr')).join(' · ')} title="Calendar" />
      <div className={styles.controls}>
        <Button tip="Previous week" shortcut="p" aria-label="Previous week" onClick={() => move(-1)}>
          ‹
        </Button>
        <Button shortcut="t" onClick={thisWeek}>
          This week
        </Button>
        <Button tip="Next week" shortcut="n" aria-label="Next week" onClick={() => move(1)}>
          ›
        </Button>
        <h2 className={styles.range} aria-live="polite">
          {range}
        </h2>
        {apps.arrs.length > 1 && <Segmented label="Show" value={show} options={shows} onChange={setShow} />}
      </div>
      <NotRunning apps={down} />
      {error && (
        <p role="alert" className="error">
          {error.message}
        </p>
      )}
      <ol className={styles.week} aria-busy={isFetching}>
        {days.map((d) => {
          const list = items.filter((it) => dayKey(new Date(it.date)) === dayKey(d))
          const isToday = dayKey(d) === today
          return (
            <li key={dayKey(d)} className={isToday ? `${styles.day} ${styles.today}` : styles.day}>
              <h3 className={styles.dayName} aria-current={isToday ? 'date' : undefined}>
                {d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
              </h3>
              {list.length === 0 ? (
                <p className={`muted ${styles.none}`}>{data ? 'Nothing' : ''}</p>
              ) : (
                <ul className={styles.items}>
                  {list.map((it) => (
                    <Entry key={`${it.app}-${it.id}-${it.episodeId ?? it.release}`} item={it} />
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </>
  )
}

function Entry({ item }: { item: CalendarItem }) {
  const when = new Date(item.date)
  const detail = item.app === 'sonarr' ? [item.code, item.episode].filter(Boolean).join(' · ') : releases[item.release]
  const missing = !item.hasFile && when < new Date()
  return (
    <li className={styles.item}>
      <Thumb app={item.app} id={item.id} />
      <div className={styles.body}>
        <MediaTitle
          app={item.app}
          itemId={item.id}
          episodeId={item.episodeId}
          title={item.title}
          detail={detail}
          className={styles.title}
        />
        <span className={`muted ${styles.detail}`}>
          {item.app === 'sonarr' && `${when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · `}
          {detail}
        </span>
        {item.hasFile && <Badge tone="ok">Downloaded</Badge>}
        {missing && <Badge tone="warn">Missing</Badge>}
      </div>
    </li>
  )
}
