import type { GoalMetric, GoalPeriod } from './metric-progress'
export type MetricFields = {
  metric_mode?: GoalMetric['mode'] | null
  metric_period?: GoalPeriod | null
  metric_unit?: string | null
  metric_target?: number | null
  metric_baseline?: number | null
}
export type MetricDraft = { mode: '' | GoalMetric['mode']; period: GoalPeriod; unit: string; target: string; baseline: string }
export const emptyMetric: MetricDraft = { mode: '', period: 'week', unit: '', target: '', baseline: '' }
export function metricDraft(fields: MetricFields): MetricDraft {
  return { mode: fields.metric_mode ?? '', period: fields.metric_period ?? 'week',
    unit: fields.metric_unit ?? '', target: fields.metric_target?.toString() ?? '', baseline: fields.metric_baseline?.toString() ?? '' }
}
const finite = (s: string) => s.trim() !== '' && Number.isFinite(Number(s)) && Math.abs(Number(s)) <= 1e12
export function serializeMetric(draft: MetricDraft): MetricFields {
  if (!draft.mode) return { metric_mode: null, metric_period: null, metric_unit: null, metric_target: null, metric_baseline: null }
  const target = Number(draft.target), baseline = Number(draft.baseline)
  const unit = draft.mode === 'count' ? 'days' : draft.unit.trim()
  if (!unit || unit.length > 40 || !finite(draft.target)) throw new Error('Enter a valid unit and numeric target.')
  if (draft.mode === 'latest' ? (!finite(draft.baseline) || target === baseline) : (target <= 0 || (draft.mode === 'count' && !Number.isInteger(target)))) {
    throw new Error(draft.mode === 'latest' ? 'Enter different starting and target values.' : 'Enter a positive target (whole days for frequency goals).')
  }
  const maxDays = { day:1, week:7, month:31, year:366, lifetime:Infinity }[draft.period]
  if (draft.mode === 'count' && target > maxDays) throw new Error('Target days exceed the selected period.')
  return { metric_mode: draft.mode, metric_period: draft.mode === 'latest' ? 'lifetime' : draft.period,
    metric_unit: unit, metric_target: target, metric_baseline: draft.mode === 'latest' ? baseline : null }
}
export function getMetric(row: MetricFields & { start_date?: string | null; end_date?: string | null }): GoalMetric | null {
  if (!row.metric_mode || !row.metric_period || row.metric_target == null || !row.start_date) return null
  return { mode: row.metric_mode, period: row.metric_period, target: row.metric_target, baseline: row.metric_baseline ?? undefined, start: row.start_date, end: row.end_date ?? undefined }
}
