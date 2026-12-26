'use client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { MetricDraft } from '@/lib/goals/definition'
import type { GoalPeriod } from '@/lib/goals/metric-progress'

const selectClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-10'
export function GoalMetricFields({ value, onChange, locked = false }: { value: MetricDraft; onChange: (value: MetricDraft) => void; locked?: boolean }) {
  const change = (part: Partial<MetricDraft>) => onChange({ ...value, ...part })
  return <fieldset className="space-y-4 border-t pt-4" disabled={locked}>
    <legend className="pr-2 text-sm font-semibold">How will you measure it?</legend>
    <p className="text-sm text-muted-foreground">{locked ? 'Measurement type is locked because readings exist.' : 'Choose a measurement or leave this as a qualitative goal. You can log your own values.'}</p>
    <div className="space-y-1">
      <Label htmlFor="metricMode">Tracking method</Label>
      <select id="metricMode" className={selectClass} value={value.mode} onChange={e => change({mode: e.target.value as MetricDraft['mode']})}>
        <option value="">Qualitative / no numeric tracking</option>
        <option value="latest">Reach a measured outcome</option>
        <option value="sum">Accumulate an amount</option>
        <option value="count">Complete on a number of days</option>
      </select>
    </div>
    {value.mode && <>
      {value.mode !== 'latest' && <div className="space-y-1"><Label htmlFor="metricPeriod">Repeat every</Label><select id="metricPeriod" className={selectClass} value={value.period} onChange={e => change({period:e.target.value as GoalPeriod})}><option value="day">Day</option><option value="week">Week (Monday–Sunday)</option><option value="month">Month</option><option value="year">Calendar year</option><option value="lifetime">Entire goal</option></select></div>}
      {value.mode !== 'count' && <div className="space-y-1"><Label htmlFor="metricUnit">Unit</Label><Input id="metricUnit" value={value.unit} maxLength={40} required placeholder="e.g. books, minutes, miles" onChange={e => change({unit:e.target.value})}/></div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {value.mode === 'latest' && <div className="space-y-1"><Label htmlFor="metricBaseline">Starting value</Label><Input id="metricBaseline" type="number" step="any" required value={value.baseline} onChange={e => change({baseline:e.target.value})}/></div>}
        <div className="space-y-1"><Label htmlFor="metricTarget">{value.mode === 'count' ? 'Target days' : 'Target value'}</Label><Input id="metricTarget" type="number" step={value.mode === 'count' ? '1' : 'any'} required value={value.target} onChange={e => change({target:e.target.value})}/></div>
      </div>
      <p className="text-xs text-muted-foreground">{value.mode === 'count' ? 'One completed day counts once.' : value.mode === 'sum' ? 'Log the total for each day. Updating a date replaces its previous total.' : 'Progress is measured from the starting value toward the target, in either direction.'}</p>
    </>}
  </fieldset>
}
