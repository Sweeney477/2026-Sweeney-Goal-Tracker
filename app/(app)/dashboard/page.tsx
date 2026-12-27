import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { WeightChart } from '@/components/weight-chart'
import { SoftCard } from '@/components/soft-ui'
import { currentQuarter, quarterLabel, shiftPeriod } from '@/lib/executive/domain'
import { EditorialToday } from '@/components/dashboard/editorial-today'
import { TodayRoutine, type TodayActivityCard } from '@/components/dashboard/today-routine'
import { calculateDailyStreak } from '@/lib/checkins/streak'
import { buildDailyWinChecklist } from '@/lib/checkins/domain'
import {
  resolveYesterdayCatchUp,
  yesterdayDayKey,
} from '@/lib/checkins/yesterday-catchup'
import { measuredProgress } from '@/lib/goals/measured-progress'
import { selectWorkspaceGoals, workspaceYearForDay } from '@/lib/goals/workspace'
import { dashboardTrackers, streakTracker } from '@/lib/config/trackers'
import { toneFromPastel } from '@/components/soft-ui'
import { normalizeUnits, weightUnitLabel } from '@/lib/units'
import { formatLocalDay, localDayKey, resolveTimezone } from '@/lib/dates'
import {
  ritualWeekStart,
} from '@/lib/review/weekly-ritual'
import { isVisualReview, visualReviewDate } from '@/lib/supabase/visual-mock'

function firstName(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  const meta = (user.user_metadata?.full_name || user.user_metadata?.name || '') as string
  if (meta.trim()) return meta.trim().split(/\s+/)[0]
  const local = (user.email || '').split('@')[0]
  const part = local.split(/[.\-_]/).filter(Boolean)[0]
  return part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : 'there'
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { demo?: string }
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('step_goal, coding_goal_minutes, calorie_goal, units, timezone')
    .eq('user_id', user.id)
    .maybeSingle()

  const timeZone = resolveTimezone(profile?.timezone)
  const today = visualReviewDate() || localDayKey(timeZone)
  const workspaceYear = workspaceYearForDay(today)
  const weekStart = ritualWeekStart(today, timeZone)
  const yesterday = yesterdayDayKey(timeZone, today)
  /** Visual-review only: `?demo=sunday` forces the Sunday Review hero for screenshots. */
  const isSunday =
    new Date(today+'T12:00:00Z').getUTCDay() === 0 ||
    (isVisualReview() && searchParams?.demo === 'sunday')
  const streakDef = streakTracker()
  const streakType = streakDef?.checkinType ?? 'weight'
  const name = firstName(user)

  const thirtyDaysAgo = (() => {
    const d = new Date(`${today}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() - 30)
    return localDayKey(timeZone, d)
  })()

  const [
    { data: todayCheckins },
    { data: yesterdayCheckins },
    { data: streakCheckins },
    { data: latestWeight },
    { data: weightData },
    { data: recentCheckins },
    { data: goals },
    { data: projectData },
    { data: strategy, error: strategyError },
    { data: syncedReview, error: reviewError },
    { data: previousReview },
  ] = await Promise.all([
    supabase.from('checkins').select('*').eq('user_id', user.id).eq('date', today),
    supabase.from('checkins').select('*').eq('user_id', user.id).eq('date', yesterday),
    supabase
      .from('checkins')
      .select('date')
      .eq('user_id', user.id)
      .eq('type', streakType)
      .order('date', { ascending: false })
      .limit(60),
    supabase
      .from('checkins')
      .select('value_json')
      .eq('user_id', user.id)
      .eq('type', 'weight')
      .order('date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('checkins')
      .select('date, value_json')
      .eq('user_id', user.id)
      .eq('type', 'weight')
      .gte('date', thirtyDaysAgo)
      .order('date', { ascending: true }),
    supabase
      .from('checkins')
      .select('type, value_json, date')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .limit(40),
    supabase
      .from('goals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('projects')
      .select('name, status, week_start')
      .eq('user_id', user.id)
      .order('week_start', { ascending: false })
      .limit(5),
    supabase.from('executive_objectives').select('id,title,state,next_action').eq('user_id',user.id).eq('quarter_start',currentQuarter(today)).order('created_at'),
    supabase.from('executive_reviews').select('id').eq('user_id',user.id).eq('period','week').eq('period_start',weekStart).maybeSingle(),
    supabase.from('executive_reviews').select('next_actions').eq('user_id',user.id).eq('period','week').eq('period_start',shiftPeriod(weekStart,'week',-1)).maybeSingle(),
  ])

  const units = normalizeUnits(profile?.units)

  const streak = calculateDailyStreak(
    (streakCheckins || []).map((c) => c.date),
    today
  )
  const checklist = buildDailyWinChecklist(todayCheckins || [], today)
  const catchUp = resolveYesterdayCatchUp(yesterdayCheckins || [], yesterday, {
    priorStreakDates: (streakCheckins || []).map((c) => c.date),
  })

  const chartData =
    weightData?.map((item) => ({
      date: item.date,
      value: Number(item.value_json?.value) || 0,
    })) || []

  const valueFor = (type: string) =>
    todayCheckins?.find((c) => c.type === type)?.value_json?.value
  const latestWeightValue = latestWeight?.value_json?.value
  const stepsToday = valueFor('steps')
  const caloriesToday = valueFor('calories')
  const codingToday = valueFor('coding_minutes')
  const workoutToday = todayCheckins?.find((c) => c.type === 'workout')

  const latestSteps =
    stepsToday != null
      ? Number(stepsToday)
      : recentCheckins?.find((c) => c.type === 'steps')?.value_json?.value
  const latestCoding =
    codingToday != null
      ? Number(codingToday)
      : recentCheckins?.find((c) => c.type === 'coding_minutes')?.value_json?.value
  const activeProject =
    (projectData || []).find((p) => p.status === 'in_progress') || (projectData || [])[0] || null

  const activityCards: TodayActivityCard[] = dashboardTrackers().map((tracker) => {
    const tone = toneFromPastel(tracker.accent)
    const href = `/check-ins?type=${tracker.queryAliases[0]}`
    const done = checklist.find((c) => c.id === tracker.id)?.done ?? false

    if (tracker.id === 'weight') {
      const raw =
        latestWeightValue != null && latestWeightValue !== ''
          ? Number(latestWeightValue)
          : null
      return {
        id: tracker.id,
        label: tracker.label,
        href,
        tone,
        done,
        value: latestWeightValue ?? '—',
        unit: weightUnitLabel(units),
        title: done ? 'Logged' : 'Log weight',
        rawValue: Number.isFinite(raw) ? raw : null,
      }
    }
    if (tracker.id === 'steps') {
      const value = stepsToday != null ? Number(stepsToday) : null
      return {
        id: tracker.id,
        label: tracker.label,
        href,
        tone,
        done,
        value: value != null ? value.toLocaleString() : '—',
        unit: 'steps',
        title: done ? 'Logged' : 'Log steps',
        rawValue: value,
      }
    }
    if (tracker.id === 'food') {
      return {
        id: tracker.id,
        label: tracker.label,
        href,
        tone,
        done,
        value: caloriesToday ?? '—',
        unit: 'cal',
        title: done ? 'Meals logged' : 'Log food',
      }
    }
    if (tracker.id === 'workout') {
      return {
        id: tracker.id,
        label: tracker.label,
        href,
        tone,
        done,
        value: workoutToday?.value_json?.type || (workoutToday ? 'Done' : '—'),
        unit: undefined,
        title: done ? 'Session done' : 'Log workout',
      }
    }
    const value = codingToday != null ? Number(codingToday) : null
    return {
      id: tracker.id,
      label: tracker.label,
      href,
      tone,
      done,
      value: value != null ? (value / 60).toFixed(1) : '—',
      unit: value != null ? 'hr' : undefined,
      title: done ? 'Deep work' : 'Log coding',
      rawValue: value,
    }
  })

  const currentActive = new Set((strategy||[]).filter(o=>o.state==='active').map(o=>o.id))
  const workspaceGoals = selectWorkspaceGoals(goals || [], workspaceYear)
    .filter(g => !g.executive_objective_id || (!strategyError && currentActive.has(g.executive_objective_id)))
    .sort((a,b)=>Number(Boolean(b.executive_objective_id))-Number(Boolean(a.executive_objective_id)))
  const activeGoals = await Promise.all(workspaceGoals.map(async (goal) => ({
    ...goal,
    progress: await measuredProgress(supabase, goal, today),
  })))

  const suggestions = {
    weight: latestWeightValue != null ? String(latestWeightValue) : '',
    steps: latestSteps != null ? String(latestSteps) : '',
    codingMinutes: latestCoding != null ? String(latestCoding) : '',
    project: activeProject?.name || '',
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
      <EditorialToday name={name} today={today} year={workspaceYear} goals={activeGoals} />
      <aside aria-label="Additional activity" className="space-y-5 lg:border-l lg:border-border lg:pl-7">
        <section className="rounded-xl border border-border bg-card/40 p-4">
          <div className="flex justify-between gap-2"><h2 className="font-semibold">Quarterly strategy</h2><Link href="/goals/strategy" className="text-sm text-brand font-medium">Scorecard →</Link></div>
          <p className="mt-1 text-xs text-muted-foreground">{quarterLabel(currentQuarter(today))} · {strategyError?'Unavailable':currentActive.size+' active objectives'}</p>
          {strategyError?<p className="mt-2 text-sm">Could not load objectives.</p>:currentActive.size>0?<ul className="mt-3 space-y-3">{(strategy||[]).filter(o=>o.state==='active').slice(0,3).map(o=><li key={o.id}><p className="font-medium text-sm break-words">{o.title}</p>{o.next_action&&<p className="mt-1 text-xs text-muted-foreground break-words whitespace-pre-wrap">{o.next_action}</p>}</li>)}</ul>:<p className="mt-3 text-sm text-muted-foreground">Choose up to three strategic priorities for the quarter.</p>}
          <div className="mt-4 pt-3 border-t border-border"><Link href="/review" className="font-medium text-sm text-brand">{reviewError?'Open review':syncedReview?'Weekly review saved':'Weekly executive review'} →</Link>{previousReview?.next_actions&&<div className="mt-2"><p className="text-xs font-semibold text-muted-foreground">This week’s commitments</p><p className="mt-1 text-sm whitespace-pre-wrap break-words">{previousReview.next_actions}</p></div>}</div>
        </section>
        <details className="rounded-xl border border-border p-4" open={searchParams?.demo==='sunday' && isVisualReview() ? true : undefined}>
          <summary className="cursor-pointer text-sm font-semibold text-brand">Health &amp; activity logs</summary>
          <div className="mt-4 space-y-5">
            <TodayRoutine
        name={name}
        userId={user.id}
        timeZone={timeZone}
        today={today}
        weekStart={weekStart}
        syncedWeekReview={Boolean(syncedReview)}
        isSunday={isSunday}
        dayLabel={formatLocalDay(timeZone, 'long',new Date(today+'T12:00:00Z'))}
        units={units}
        streak={streak}
        checklistLength={checklist.length}
        initialCards={activityCards}
        suggestions={suggestions}
        catchUp={catchUp}
      />
          </div>
        </details>
        <section aria-label="Health trend">
        <SoftCard className="rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">Weight trend</div>
              <div className="text-xs text-muted-foreground">
                Last 30 days · {weightUnitLabel(units)}
              </div>
            </div>
            <Link href="/check-ins?type=weight" className="text-sm font-medium text-brand">
              Log
            </Link>
          </div>
          <div className="mt-3">
            <WeightChart data={chartData} unit={weightUnitLabel(units)} />
          </div>
        </SoftCard>
      </section>
      </aside>
    </div>
  )
}
