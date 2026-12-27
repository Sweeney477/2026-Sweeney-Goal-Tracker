import Link from 'next/link'
import {createClient} from '@/lib/supabase/server'
import {resolveTimezone,localDayKey} from '@/lib/dates'
import {visualReviewDate} from '@/lib/supabase/visual-mock'
import {periodStart,periodEnd,shiftPeriod,currentQuarter,quarterLabel,dateLabel,isDay,timeShare,type Period,type Review} from '@/lib/executive/domain'
import {loadScorecard} from '@/lib/executive/data'
import {ReviewForm} from '@/components/executive/forms'
import {ExecutiveCoach} from '@/components/executive/coach'

export const dynamic='force-dynamic'
const periods:Period[]=['week','month','quarter']
const names={week:'Weekly',month:'Monthly',quarter:'Quarterly'}
const hours=(mins:number)=>Number((mins/60).toFixed(1))
export default async function ReviewPage({searchParams}:{searchParams?:{period?:string;start?:string}}){
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user)return null
  const {data:profile}=await client.from('profiles').select('timezone').eq('user_id',user.id).maybeSingle()
  const today=visualReviewDate()||localDayKey(resolveTimezone(profile?.timezone))
  const period=periods.includes(searchParams?.period as Period)?searchParams!.period as Period:'week'
  const current=periodStart(today,period)
  const req=searchParams?.start
  const start=req&&isDay(req)&&req>='2026-01-01'&&req<=current&&periodStart(req,period)===req?req:current
  const end=periodEnd(start,period)
  const asOf=today<end?today:end
  const quarter=currentQuarter(asOf)
  const [{data:row,error},{data:prior},{data:history, error:historyError}]=await Promise.all([
    client.from('executive_reviews').select('*').eq('user_id',user.id).eq('period',period).eq('period_start',start).maybeSingle(),
    client.from('executive_reviews').select('*').eq('user_id',user.id).eq('period',period).eq('period_start',shiftPeriod(start,period,-1)).maybeSingle(),
    client.from('executive_reviews').select('period,period_start,updated_at').eq('user_id',user.id).order('period_start',{ascending:false}).limit(12)
  ])
  let objectives
  try{objectives=await loadScorecard(client,user.id,quarter,asOf)}catch{objectives=null}
  if(error)return <div role="alert"><h1 className="editorial-title text-4xl">Executive review</h1><p className="mt-4">Your review could not be loaded. Refresh before editing; no data has been changed.</p></div>
  const existing=row as Review|null
  const share=timeShare(existing?.actual_minutes??null,existing?.total_minutes??null)
  const nav=(d:string)=>'/review?period='+period+'&start='+d
  const scoreResults=objectives?.flatMap(o=>o.results)||[]
  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="border-b border-border pb-5"><p className="text-xs font-semibold tracking-[.16em] uppercase text-muted-foreground">Your operating rhythm</p><h1 className="editorial-title text-4xl sm:text-5xl tracking-tight mt-1">Executive review</h1><p className="text-sm text-muted-foreground mt-2">Make time to reflect, decide and recommit. Your reviews sync with your account.</p>
      <nav aria-label="Review cadence" className="mt-4 flex gap-2 flex-wrap">{periods.map(p=><Link key={p} aria-current={period===p?'page':undefined} href={'/review?period='+p} className={'text-sm rounded-full px-4 py-2 '+(p===period?'bg-brand text-brand-foreground':'border border-border text-muted-foreground')}>{names[p]}</Link>)}</nav>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-lg">{dateLabel(start)} – {dateLabel(end)}</h2><p className="text-xs text-muted-foreground">{existing?'Saved to your account':period==='week'?'20-minute weekly review':period==='month'?'45-minute monthly review':'60–90 minute personal business review'}{end>today?' · In progress':''}</p></div><nav aria-label="Review dates" className="flex flex-wrap gap-2 text-sm"><Link className="rounded-full border border-border px-3 py-2" href={nav(shiftPeriod(start,period,-1))}>← Earlier</Link>{start<current&&<Link className="rounded-full border border-border px-3 py-2" href={nav(shiftPeriod(start,period,1))}>Later →</Link>}{start!==current&&<Link className="self-center font-medium text-brand" href={'/review?period='+period}>Current</Link>}</nav></div>
    <div className="grid lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
      <section className="rounded-xl bg-card/30 border border-border p-4 sm:p-6">
        <h2 className="editorial-title text-2xl mb-4">Reflect & decide</h2>
        <ReviewForm key={period+start} period={period} start={start} existing={existing||undefined} prior={prior as Review|undefined} userId={user.id}/>
      </section>
      <aside className="space-y-4">
        <section className="rounded-xl border border-border p-4">
          <div className="flex flex-wrap justify-between items-center gap-2"><h2 className="font-semibold">{quarterLabel(quarter)} scorecard</h2><Link className="text-sm text-brand font-medium" href={'/goals/strategy?quarter='+quarter}>Open →</Link></div>
          <p className="mt-1 text-xs text-muted-foreground">Cumulative results as of {dateLabel(asOf)}; not a score for this review period.</p>
          {objectives===null?<p className="mt-3 text-sm">Scorecard unavailable.</p>:scoreResults.length?<ul className="divide-y divide-border mt-2">{scoreResults.map(r=><li key={r.id} className="py-2"><p className="font-medium text-sm break-words">{r.title}</p><p className="text-xs text-muted-foreground">{r.progress.outcomeLabel}{r.progress.outcomePercent!==null?' · '+r.progress.outcomePercent+'%':''}</p></li>)}</ul>:<p className="mt-3 text-sm text-muted-foreground">No key results recorded for this quarter.</p>}
        </section>
        <section className="rounded-xl border border-border p-4"><h2 className="font-semibold">Time alignment</h2>
          {share===null?<p className="mt-2 text-sm text-muted-foreground">Save actual priority hours and total hours to calculate the share. No estimates are assumed.</p>:<><div className="editorial-numeral text-3xl mt-2">{share}%</div><p className="text-xs text-muted-foreground">of tracked time spent on priorities</p><div className="mt-3 h-2 rounded-full overflow-hidden bg-muted"><div className="h-full bg-brand" style={{width:share+'%'}}/></div></>}
          {existing?.actual_minutes!=null&&existing?.planned_minutes!=null&&<p className="mt-3 text-sm">{hours(existing.actual_minutes)}h actual / {hours(existing.planned_minutes)}h planned</p>}
        </section>
        <ExecutiveCoach quarter={quarter} objectives={objectives} historical={start!==current||quarter!==currentQuarter(today)} />
        <section className="rounded-xl border border-border p-4"><h2 className="font-semibold">Leadership evidence</h2><p className="mt-1 text-sm text-muted-foreground">Capture wins, feedback, verified impact and lessons while they’re fresh.</p><Link className="mt-3 inline-flex text-sm font-semibold text-brand" href="/review/portfolio">Open evidence journal →</Link></section>
        <section className="rounded-xl border border-border p-4"><h2 className="font-semibold">Recent reviews</h2>{historyError?<p className="text-sm mt-2">History unavailable.</p>:history?.length?<ul className="mt-2 divide-y divide-border">{history.map(r=><li key={r.period+r.period_start} className="py-2"><Link className="text-sm text-brand font-medium" href={'/review?period='+r.period+'&start='+r.period_start}>{names[r.period as Period]} · {dateLabel(r.period_start)}</Link></li>)}</ul>:<p className="mt-2 text-sm text-muted-foreground">Your saved reviews will appear here.</p>}</section>
      </aside>
    </div>
  </div>
}
