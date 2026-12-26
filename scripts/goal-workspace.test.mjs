import test from 'node:test'
import assert from 'node:assert/strict'
import { workspaceYearForDay, goalWorkspaceYear, selectWorkspaceGoals, goalStartForWorkspace } from '../lib/goals/workspace.ts'
import { calculateMetricProgress } from '../lib/goals/metric-progress.ts'

test('fresh workspace excludes earlier goals without deleting them', () => {
  const rows = [{id:'old',created_at:'2026-12-01T00:00:00Z'}, {id:'new',start_date:'2027-01-01',created_at:'2026-12-25T00:00:00Z'}, {id:'unknown'}]
  assert.equal(workspaceYearForDay('2026-12-25'), 2027)
  assert.equal(workspaceYearForDay('2028-01-01'), 2028)
  assert.equal(goalWorkspaceYear(rows[1]), 2027)
  assert.deepEqual(selectWorkspaceGoals(rows, 2027).map(g => g.id), ['new'])
  assert.deepEqual(selectWorkspaceGoals(rows, 2027,true).map(g => g.id), ['old','unknown'])
  assert.equal(goalStartForWorkspace('2026-12-25'),'2027-01-01')
  assert.equal(goalStartForWorkspace('2027-04-03'),'2027-04-03')
})
test('weekly activity counts only actual records in the local Monday week', () => {
  const m = {period:'week',mode:'count',target:3,start:'2027-01-01'}
  const r = [{date:'2027-01-03',value:1},{date:'2027-01-04',value:1},{date:'2027-01-06',value:1},{date:'2027-01-10',value:1}]
  assert.deepEqual(calculateMetricProgress(m,r,'2027-01-08'), {actual:2,percent:67,samples:2,from:'2027-01-04',through:'2027-01-08'})
})
test('daily sum excludes prior dates; zero target never divides by zero', () => {
  const m = {period:'day',mode:'sum',target:100,start:'2027-01-01'}
  const r = [{date:'2027-01-02',value:90},{date:'2027-01-03',value:20},{date:'2027-01-03',value:30}]
  assert.equal(calculateMetricProgress(m,r,'2027-01-03').percent,50)
  assert.equal(calculateMetricProgress({...m,target:0},r,'2027-01-03').percent,null)
})
test('outcome progress is based on baseline-to-target movement in both directions', () => {
  const m = {period:'lifetime',mode:'latest',target:80,baseline:100,start:'2027-01-01',direction:'decrease'}
  const r = [{date:'2027-01-02',value:96},{date:'2027-01-03',value:90}]
  assert.equal(calculateMetricProgress(m,r,'2027-01-03').percent,50)
  assert.equal(calculateMetricProgress({...m,baseline:80,target:100,direction:'increase'},r,'2027-01-03').percent,50)
  assert.equal(calculateMetricProgress({...m,baseline:undefined},r,'2027-01-03').percent,null)
})
test('no result is distinct from zero and future or invalid data are ignored', () => {
  const m = {period:'year',mode:'sum',target:100,start:'2027-01-01'}
  assert.equal(calculateMetricProgress(m,[],'2027-02-01').actual,null)
  assert.equal(calculateMetricProgress(m,[{date:'2027-01-02',value:0}], '2027-02-01').actual,0)
  assert.equal(calculateMetricProgress(m,[{date:'2027-02-30',value:42},{date:'2027-03-01',value:30}], '2027-02-01').actual,null)
})
test('monthly end date bounds the window', () => {
  const m = {period:'month',mode:'sum',target:10,start:'2027-01-01',end:'2027-02-10'}
  let r = [{date:'2027-01-31',value:10},{date:'2027-02-06',value:5},{date:'2027-02-11',value:8}]
  assert.deepEqual(calculateMetricProgress(m,r,'2027-03-01'),{actual:5,percent:50,samples:1,from:'2027-02-01',through:'2027-02-10'})
})

test('new definitions distinguish qualitative, accumulating, and decreasing outcome goals', async () => {
  const { serializeMetric, emptyMetric, getMetric } = await import('../lib/goals/definition.ts')
  assert.equal(serializeMetric(emptyMetric).metric_mode,null)
  assert.throws(() => serializeMetric({...emptyMetric,mode:'count',target:'2.5'}))
  assert.throws(() => serializeMetric({...emptyMetric,mode:'count',target:'8'}))
  const row = serializeMetric({...emptyMetric,mode:'latest',unit:'units',baseline:'100',target:'80'})
  assert.equal(row.metric_period,'lifetime')
  assert.equal(calculateMetricProgress(getMetric({...row,start_date:'2027-01-01'}),[{date:'2027-01-03',value:90}],'2027-01-03').percent,50)
  assert.throws(() => serializeMetric({...emptyMetric,mode:'sum',target:'0',unit:'units'}))
})

test('calendar week tracks local calendar dates and partial first weeks are not full target failures', async () => {
  const { editorialWeek, partialWeeklyPeriod } = await import('../lib/goals/editorial-week.ts')
  const m = {mode:'count',period:'week',target:4,start:'2027-01-01'}
  assert.deepEqual(editorialWeek('2027-01-01').map(d=>d.key), ['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'])
  assert.equal(partialWeeklyPeriod(m,'2027-01-03'),'opening')
  assert.equal(partialWeeklyPeriod(m,'2027-01-04'),null)
  assert.equal(partialWeeklyPeriod({...m,end:'2027-01-06'},'2027-01-08'),'closing')
  const readings = [1,2,3].map(d=>({date:`2027-01-0${d}`,value:1}))
  assert.equal(calculateMetricProgress(m,readings,'2027-01-03').actual,3)
  assert.equal(calculateMetricProgress(m,readings,'2027-01-04').actual,null)
})
