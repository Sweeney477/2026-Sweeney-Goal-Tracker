import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { localDayKey,resolveTimezone } from '@/lib/dates'
import { visualReviewDate } from '@/lib/supabase/visual-mock'
import { currentQuarter,periodStart,periodEnd,shiftPeriod,quarterLabel,dateLabel,pillarLabel,isDay,scoreLabel } from '@/lib/executive/domain'
import { loadScorecard } from '@/lib/executive/data'
import { ObjectiveForm,KeyResultForm } from '@/components/executive/forms'
import { GoalReadingForm } from '@/components/goal-reading-form'

export const dynamic='force-dynamic'
export default async function StrategyPage({searchParams}:{searchParams?:{quarter?:string}}){
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user)return null
  const {data:profile}=await client.from('profiles').select('timezone').eq('user_id',user.id).maybeSingle()
  const today=visualReviewDate()||localDayKey(resolveTimezone(profile?.timezone))
  const current=currentQuarter(today)
  const requested=searchParams?.quarter
  const quarter=requested&&isDay(requested)&&requested>='2027-01-01'&&requested<'2100-01-01'&&periodStart(requested,'quarter')===requested?requested:current
  const end=periodEnd(quarter,'quarter')
  let objectives
  try{objectives=await loadScorecard(client,user.id,quarter,today)}catch{return <div role="alert"><h1 className="editorial-title text-4xl">Quarterly scorecard</h1><p className="mt-3">Could not load your scorecard. Refresh to try again.</p><Link href="/goals" className="text-brand underline">Back to goals</Link></div>}
  const active=objectives.filter(o=>o.state==='active')
  const results=active.flatMap(o=>o.results)
  const reached=results.filter(r=>r.progress.outcomePercent===100).length
  const measured=results.filter(r=>r.progress.outcomePercent!==null).length
  return <div className="mx-auto max-w-4xl space-y-6">
    <header className="border-b border-border pb-5">
      <Link href="/goals" className="text-sm font-semibold text-brand">← All goals</Link>
      <div className="mt-4 flex flex-wrap justify-between items-end gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">Executive planning · {quarterLabel(quarter)}</p><h1 className="editorial-title mt-1 text-4xl sm:text-5xl tracking-tight">Quarterly scorecard</h1><p className="mt-2 text-sm text-muted-foreground">{dateLabel(quarter)} – {dateLabel(end)}</p></div>
      <nav aria-label="Select quarter" className="flex gap-2 text-sm">
        {quarter>'2027-01-01'&&<Link className="rounded-full border border-border px-3 py-2" href={'/goals/strategy?quarter='+shiftPeriod(quarter,'quarter',-1)}>← Previous</Link>}
        <Link className="rounded-full border border-border px-3 py-2" href={'/goals/strategy?quarter='+shiftPeriod(quarter,'quarter',1)}>Next →</Link>
        {quarter!==current&&<Link href="/goals/strategy" className="text-brand self-center">Current</Link>}
      </nav></div>
    </header>
    <section aria-label="Scorecard summary" className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card/40 py-3">
      {[[active.length+'/3','Active priorities'],[reached+'/'+results.length,'Targets reached'],[String(results.length-measured),'Awaiting readings']].map(([n,label])=><div key={label} className="px-3 sm:px-5"><div className="editorial-numeral text-2xl sm:text-3xl">{n}</div><div className="text-xs text-muted-foreground">{label}</div></div>)}
    </section>
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="max-w-md"><h2 className="font-semibold text-lg">Choose what matters</h2><p className="text-sm text-muted-foreground">Aim for up to three active objectives, each with 1–3 meaningful measurable results. Keep routine habits in Goals.</p>{active.length>3&&<p className="mt-2 text-sm font-semibold text-brand">Consider pausing an objective to protect your focus.</p>}</div><div className="w-full"><ObjectiveForm quarter={quarter}/></div></div>
    {objectives.length===0&&<section className="rounded-xl border border-dashed border-border p-6"><h2 className="editorial-title text-2xl">Start with the outcome.</h2><p className="mt-2 text-sm text-muted-foreground">Pick a strategic pillar and what you want to be different by the end of the quarter. No goals have been chosen for you.</p></section>}
    <div className="space-y-5">{objectives.map(o=><article key={o.id} className="rounded-xl border border-border bg-card/35 p-4 sm:p-6">
      <div className="flex flex-wrap justify-between gap-2"><p className="text-xs font-semibold tracking-[.13em] uppercase text-brand">{pillarLabel(o.pillar)}</p><span className="text-xs font-medium text-muted-foreground">{o.state==='active'?'Active':o.state==='paused'?'Paused':'Closed'} · {o.confidence==='on_track'?'On track (self-rated)':o.confidence==='at_risk'?'At risk (self-rated)':'Confidence not assessed'}</span></div>
      <h2 className="editorial-title mt-2 text-2xl break-words">{o.title}</h2>
      {o.rationale&&<p className="mt-2 text-sm whitespace-pre-wrap break-words text-muted-foreground">{o.rationale}</p>}
      <div className="mt-4 border-t border-border pt-3"><h3 className="text-sm font-semibold">Key results</h3>
        {o.results.length===0?<p className="mt-2 text-sm text-muted-foreground">No key results yet. Define how success will be measured.</p>:<ul className="divide-y divide-border mt-2">{o.results.map(r=><li className="py-3 space-y-2" key={r.id}>
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><Link href={'/goals/'+r.id+'/edit'} className="font-semibold text-sm break-words hover:underline">{r.title}</Link><p className="text-xs text-muted-foreground mt-1">{r.progress.outcomeLabel}</p></div><span className="shrink-0 text-xs font-semibold text-brand">{r.progress.outcomePercent===null?'—':r.progress.outcomePercent+'%'}</span></div>
          {r.progress.outcomePercent!==null&&<div className="h-1.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label={r.title} aria-valuenow={r.progress.outcomePercent} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-brand" style={{width:r.progress.outcomePercent+'%'}}/></div>}
          <div className="flex justify-between items-center gap-2"><span className="text-xs text-muted-foreground">{scoreLabel(r.progress.outcomePercent,today,end,quarter)}</span>{r.metric_mode&&r.start_date<=today&&<GoalReadingForm compact title={r.title} goalId={r.id} mode={r.metric_mode} unit={r.metric_unit||'units'} today={today} start={r.start_date} end={r.end_date}/>}</div>
        </li>)}</ul>}
        {o.state==='active'&&<KeyResultForm objectiveId={o.id}/>}
      </div>
      {(o.next_action||o.obstacle_plan)&&<div className="mt-4 rounded-lg bg-muted/50 p-3 space-y-2">{o.next_action&&<p className="text-sm whitespace-pre-wrap break-words"><strong>Next action:</strong> {o.next_action}</p>}{o.obstacle_plan&&<p className="text-sm whitespace-pre-wrap break-words"><strong>If–then:</strong> {o.obstacle_plan}</p>}</div>}
      <div className="mt-4"><ObjectiveForm quarter={quarter} objective={o}/></div>
    </article>)}</div>
    <section className="border-t border-border pt-4 flex flex-wrap justify-between gap-3"><Link href="/review" className="text-sm font-semibold text-brand">Open executive review →</Link><Link href="/review/portfolio" className="text-sm font-semibold text-brand">Leadership evidence journal →</Link></section>
  </div>
}
