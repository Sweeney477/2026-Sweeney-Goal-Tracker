import Link from 'next/link'
import {createClient} from '@/lib/supabase/server'
import {localDayKey,resolveTimezone} from '@/lib/dates'
import {visualReviewDate} from '@/lib/supabase/visual-mock'
import {dateLabel,pillarLabel,type Evidence} from '@/lib/executive/domain'
import {EvidenceForm} from '@/components/executive/forms'
export const dynamic='force-dynamic'
export default async function PortfolioPage({searchParams}:{searchParams?:{page?:string}}){
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user)return null
  const raw=Number(searchParams?.page||'1');const page=Number.isSafeInteger(raw)&&raw>=1&&raw<=1000?raw:1
  const [{data:profile},{data:entries,error}]=await Promise.all([client.from('profiles').select('timezone').eq('user_id',user.id).maybeSingle(),client.from('executive_evidence').select('id,occurred_on,pillar,title,impact,evidence,lesson').eq('user_id',user.id).order('occurred_on',{ascending:false}).order('id').range((page-1)*30,page*30)])
  const today=visualReviewDate()||localDayKey(resolveTimezone(profile?.timezone))
  return <div className="mx-auto max-w-3xl space-y-5">
    <header className="border-b border-border pb-5"><Link href="/review" className="text-sm font-medium text-brand">← Executive review</Link><p className="mt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Leadership development</p><h1 className="editorial-title text-4xl sm:text-5xl mt-1">Evidence journal</h1><p className="mt-3 text-sm text-muted-foreground">A private record of achievements, stakeholder feedback, stretch experiences and lessons. Use nonconfidential summaries; don’t upload employer or client materials.</p></header>
    {error?<p role="alert">Could not load your portfolio. Refresh to try again.</p>:<>
      <EvidenceForm today={today}/>
      {entries?.length?<div className="space-y-4">{(entries as Evidence[]).slice(0,30).map(entry=><article key={entry.id} className="rounded-xl border border-border bg-card/30 p-4 sm:p-5"><p className="text-xs uppercase font-semibold tracking-widest text-brand">{pillarLabel(entry.pillar)} · {dateLabel(entry.occurred_on)}</p><h2 className="editorial-title text-2xl break-words mt-2">{entry.title}</h2><p className="mt-3 text-sm whitespace-pre-wrap break-words">{entry.impact}</p>{entry.evidence&&<p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap break-words"><strong>Evidence:</strong> {entry.evidence}</p>}{entry.lesson&&<p className="mt-3 text-sm whitespace-pre-wrap break-words"><strong>Lesson:</strong> {entry.lesson}</p>}<div className="mt-4"><EvidenceForm today={today} entry={entry}/></div></article>)}</div>:<div className="rounded-xl border border-dashed border-border p-6"><h2 className="editorial-title text-2xl">Keep the evidence, not just the memory.</h2><p className="text-sm text-muted-foreground mt-2">Your first win can be a small, meaningful improvement.</p></div>}
      <nav className="flex gap-3">{page>1&&<Link className="text-sm text-brand" href={'/review/portfolio?page='+(page-1)}>← Newer</Link>}{(entries?.length||0)>30&&<Link className="text-sm text-brand" href={'/review/portfolio?page='+(page+1)}>Older →</Link>}</nav>
    </>}
  </div>
}
