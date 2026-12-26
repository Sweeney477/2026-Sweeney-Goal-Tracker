import type { GoalMetric } from './metric-progress'

/** UTC date-key arithmetic keeps a local calendar week stable through DST. */
export function editorialWeek(today: string) {
  const day = new Date(today + 'T12:00:00Z')
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, idx) => {
    const date = new Date(day)
    date.setUTCDate(date.getUTCDate() + idx)
    return {
      key: date.toISOString().slice(0, 10),
      weekday: date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      number: date.getUTCDate(),
    }
  })
}

/** A clipped week should not be presented as a missed full weekly target. */
export function partialWeeklyPeriod(metric: GoalMetric, today: string): 'opening' | 'closing' | 'opening and closing' | null {
  if (metric.period !== 'week' || today < metric.start) return null
  const reference = metric.end && metric.end < today ? metric.end : today
  const week = editorialWeek(reference)
  const starts = metric.start > week[0].key
  const ends = Boolean(metric.end && metric.end < week[6].key)
  return starts && ends ? 'opening and closing' : starts ? 'opening' : ends ? 'closing' : null
}
