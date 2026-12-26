import type { SupabaseClient } from '@supabase/supabase-js'
import { getMetric, type MetricFields } from './definition'
import { partialWeeklyPeriod } from './editorial-week'
import { calculateMetricProgress } from './metric-progress'

type Row = MetricFields & { id: string; start_date?: string | null; end_date?: string | null }
export async function measuredProgress(client: SupabaseClient, goal: Row, today: string) {
  const metric = getMetric(goal)
  if (!metric) return { outcomePercent: null, outcomeLabel: 'No numeric tracking configured', actual: null, loggedToday: null, partialWeek: null, available: false }
  const window = calculateMetricProgress(metric, [], today)
  if (!window.from || !window.through) return { outcomePercent: null, outcomeLabel: 'Not started yet', actual: null, loggedToday: null, partialWeek: null, available: false }
  const { data, error } = await client.from('goal_readings').select('date,value').eq('goal_id', goal.id)
    .gte('date', window.from).lte('date', window.through).order('date', {ascending: true}).limit(1000)
  if (error || !data || data.length >= 1000) return { outcomePercent: null, outcomeLabel: 'Progress unavailable; try again later', actual: null, loggedToday: null, partialWeek: null, available: false }
  const progress = calculateMetricProgress(metric, data, today)
  const period = {day:'today',week:'this week',month:'this month',year:'this year',lifetime:'overall'}[metric.period]
  const label = progress.actual == null ? `No readings ${period}` :
    `${Number(progress.actual.toFixed(3)).toLocaleString()} / ${metric.target.toLocaleString()} ${goal.metric_unit} · ${period}`
  const partialWeek = partialWeeklyPeriod(metric, today)
  return { outcomePercent: partialWeek ? null : progress.percent, outcomeLabel: partialWeek ? `${label} · Short ${partialWeek} week` : label, actual: progress.actual, loggedToday: data.some(r => r.date === today), partialWeek, available: true }
}
