import Link from 'next/link'
import { BookOpen, CalendarDays, Check, Footprints, Laptop, Target } from 'lucide-react'
import { GoalReadingForm } from '@/components/goal-reading-form'
import { editorialWeek } from '@/lib/goals/editorial-week'
import type { MetricFields } from '@/lib/goals/definition'
import type { measuredProgress } from '@/lib/goals/measured-progress'

type Priority = MetricFields & {
  id: string
  executive_objective_id?: string | null
  title: string
  category: string
  target?: string | null
  start_date?: string | null
  end_date?: string | null
  progress: Awaited<ReturnType<typeof measuredProgress>>
}
function goalIcon(goal: Priority) {
  const text = (goal.category + ' ' + goal.title).toLowerCase()
  if (/read|book|learn/.test(text)) return BookOpen
  if (/fitness|walk|move|run|exercise/.test(text)) return Footprints
  if (/project|code|work/.test(text)) return Laptop
  return Target
}
const dateLabel = (day: string) => new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})

export function EditorialToday({ name, today, year, goals }: {name:string; today:string; year:number; goals:Priority[]}) {
  // Current-year and date eligible only. Order by actual logged state, then stable goal order.
  const eligible = goals.filter(g => g.metric_mode && g.start_date && g.start_date <= today && (!g.end_date || g.end_date >= today))
  const priorities = [...eligible].sort((a,b) => Number(a.progress.loggedToday === true) - Number(b.progress.loggedToday === true) || Number(Boolean(b.executive_objective_id))-Number(Boolean(a.executive_objective_id))).slice(0,3)
  const known = priorities.every(g => g.progress.loggedToday !== null)
  const logged = priorities.filter(g => g.progress.loggedToday === true).length
  const weekGoal = eligible.find(g=>g.metric_period==='week')
  return <div className="editorial-today space-y-4" data-testid="editorial-today">
    <section aria-label="Today" className="border-b border-border pb-4">
      <p className="text-lg font-medium tracking-tight">Hello, {name}</p>
      <h1 className="editorial-title mt-1 text-[clamp(3.9rem,14vw,5.65rem)] font-normal leading-[.93] tracking-[-.055em]">Today</h1>
      <p className="mt-3 text-base font-medium text-muted-foreground">{dateLabel(today)}</p>
      <ol aria-label="Current week" className="mt-5 grid grid-cols-7 gap-1">
       {editorialWeek(today).map(d => <li key={d.key} aria-current={d.key===today?'date':undefined} className="flex flex-col items-center gap-2 border-r border-border last:border-0">
        <span className="text-xs font-semibold text-muted-foreground">{d.weekday}</span>
        <span className={`editorial-numeral flex h-9 w-9 items-center justify-center rounded-md text-xl ${d.key===today?'bg-brand text-brand-foreground':'text-foreground'}`}>{d.number}</span>
       </li>)}
      </ol>
    </section>
    <section aria-labelledby="priorities-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="priorities-title" className="text-xl font-semibold tracking-tight">Your priorities</h2>
        {priorities.length>0 && known && <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-brand">{logged} / {priorities.length} logged</span>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Small steps toward your bigger goals.</p>
      {priorities.length ? <div className="mt-3 space-y-2">
        {priorities.map(g => {
          const Icon = goalIcon(g)
          return <div key={g.id} className="rounded-xl border border-border bg-card/30 p-3" data-testid="priority-row">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-brand"><Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold leading-snug">{g.title}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">{g.progress.loggedToday ? 'Logged today' : g.progress.available ? g.category : 'Progress unavailable'}</p>
              </div>
              {g.progress.loggedToday && <Check className="h-4 w-4 shrink-0 text-brand" aria-label="Logged"/>}
              <GoalReadingForm compact title={g.title} goalId={g.id} today={today} start={g.start_date!} end={g.end_date||undefined} mode={g.metric_mode!} unit={g.metric_unit||'units'}/>
            </div>
          </div>
        })}
      </div> : <div className="mt-4 rounded-xl border border-border bg-card/30 p-4">
        <h3 className="font-semibold">{goals.length ? 'Plan your next action' : `Your ${year} fresh start`}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{goals.length ? 'Your future goals and goals without measurements are ready to review.' : 'Choose the goals you want to work toward. Your earlier goals remain in History.'}</p>
        <Link className="mt-3 inline-flex min-h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-foreground" href={goals.length?'/goals':'/goals/new'}>{goals.length?'View goals':'Create goal'}</Link>
      </div>}
      {eligible.length>3 && <Link href="/goals" className="mt-3 inline-flex text-sm font-semibold text-brand">View all goals</Link>}
    </section>
    <section className="border-t border-border pt-4" aria-labelledby="week-title">
      <div className="flex justify-between gap-2"><h2 id="week-title" className="text-xl font-semibold tracking-tight">This week</h2><Link className="self-center text-sm font-medium text-brand" href="/review">Review</Link></div>
      <div className="mt-3 flex items-center gap-4 rounded-xl bg-brand p-4 text-brand-foreground">
        <CalendarDays className="h-8 w-8 shrink-0" strokeWidth={1.5} aria-hidden/>
        <div className="min-w-0 border-l border-brand-foreground/35 pl-4">
          <p className="text-xs font-medium opacity-90">{weekGoal?.title||'Weekly goal progress'}</p>
          {weekGoal && weekGoal.progress.available ? <>
            <p className="editorial-numeral mt-1 text-2xl font-semibold tracking-tight">{weekGoal.progress.actual == null ? (weekGoal.metric_mode==='count'?'0':'—') : Number(weekGoal.progress.actual.toFixed(2)).toLocaleString()} / {weekGoal.metric_target?.toLocaleString()} {weekGoal.metric_unit}</p>
            <p className="mt-1 text-xs opacity-90">{weekGoal.progress.partialWeek? `Short ${weekGoal.progress.partialWeek} week · not scored as a full week` : weekGoal.progress.loggedToday ? 'Today’s reading is saved.' : 'Log your progress as you go.'}</p>
          </> : <><p className="mt-1 text-base font-semibold">{weekGoal?'Progress unavailable':'Set a weekly target'}</p><Link href="/goals" className="mt-1 block text-xs underline underline-offset-2">Open your goals</Link></>}
        </div>
      </div>
    </section>
  </div>
}
