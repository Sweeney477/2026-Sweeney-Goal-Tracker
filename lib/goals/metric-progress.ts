/** Deterministic goal progress; not an AI estimate. Dates are local yyyy-mm-dd keys. */
export type GoalPeriod = 'day' | 'week' | 'month' | 'year' | 'lifetime'
export type GoalMetric = {
  period: GoalPeriod
  mode: 'latest' | 'sum' | 'count'
  target: number
  direction?: 'increase' | 'decrease'
  baseline?: number
  start: string
  end?: string
}
export type MetricReading = { date: string; value: number }

function parseDay(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const date = new Date(day + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? date : null
}
const key = (date: Date) => date.toISOString().slice(0, 10)
function periodStart(day: Date, period: GoalPeriod): string {
  const d = new Date(day.getTime())
  if (period === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  if (period === 'month') d.setUTCDate(1)
  if (period === 'year') d.setUTCMonth(0, 1)
  return key(d)
}
const percent = (n: number) => Math.round(Math.max(0, Math.min(100, n)))

export function calculateMetricProgress(metric: GoalMetric, readings: readonly MetricReading[], asOf: string) {
  const asOfDay = parseDay(asOf)
  const start = parseDay(metric.start)
  const end = metric.end ? parseDay(metric.end) : null
  const invalid = !asOfDay || !start || (Boolean(metric.end) && !end) ||
    (end && start && end < start) || !Number.isFinite(metric.target)
  const empty = { actual: null, percent: null, samples: 0, from: null, through: null }
  if (invalid || !asOfDay || !start || asOf < metric.start) return empty
  const through = metric.end && metric.end < asOf ? metric.end : asOf
  const reference = parseDay(through)!
  const windowStart = metric.period === 'lifetime' ? metric.start : periodStart(reference, metric.period)
  const from = windowStart < metric.start ? metric.start : windowStart
  const valid = readings.filter(r => parseDay(r.date) && r.date >= from && r.date <= through && Number.isFinite(r.value))
  const samples = valid.length
  if (!samples) return { ...empty, from, through }
  const actual = metric.mode === 'count' ? samples : metric.mode === 'sum'
    ? valid.reduce((total, r) => total + r.value, 0)
    : [...valid].sort((a,b) => a.date.localeCompare(b.date))[samples - 1].value
  let p: number | null = null
  if (metric.mode === 'latest') {
    const baseline = metric.baseline
    if (baseline != null && Number.isFinite(baseline)) {
      const direction = metric.direction ?? (metric.target < baseline ? 'decrease' : 'increase')
      const span = direction === 'decrease' ? baseline - metric.target : metric.target - baseline
      if (span > 0) {
        const movement = direction === 'decrease' ? baseline - actual : actual - baseline
        p = percent(movement / span * 100)
      }
    }
  } else if (metric.target > 0 && metric.direction !== 'decrease') {
    p = percent(actual / metric.target * 100)
  }
  return { actual, percent: p, samples, from, through }
}
