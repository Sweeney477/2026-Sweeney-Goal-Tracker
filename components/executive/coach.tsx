'use client'
import {useState} from 'react'
import type {ScorecardObjective} from '@/lib/executive/data'
import {coachingPrompts} from '@/lib/executive/coaching'
import {Button} from '@/components/ui/button'

const base=process.env.NEXT_PUBLIC_BASE_PATH||''
export function ExecutiveCoach({quarter,objectives,historical}:{quarter:string;objectives:ScorecardObjective[]|null;historical:boolean}){
  const [pending,setPending]=useState(false),[error,setError]=useState(''),[suggestions,setSuggestions]=useState<{title:string;advice:string}[]>([])
  const active=objectives?.filter(o=>o.state==='active')||[]
  async function requestCoach(){
    setPending(true);setError('');setSuggestions([])
    try{
      const response=await fetch(base+'/api/ai/executive-coach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({quarter,consent:true})})
      const result=await response.json()
      if(!response.ok)throw new Error(result.error||'AI coaching is unavailable.')
      setSuggestions(result.suggestions)
    }catch(e){setError(e instanceof Error?e.message:'AI coaching is unavailable.')}
    finally{setPending(false)}
  }
  return <section className="rounded-xl border border-border p-4">
    <h2 className="font-semibold">Executive coaching prompts</h2>
    <p className="mt-1 text-xs text-muted-foreground">Based on your recorded scorecard. No invented outcomes or automatic changes.</p>
    {objectives===null?<p className="mt-3 text-sm">Progress data unavailable.</p>:<ul className="mt-3 list-disc pl-4 space-y-2 text-sm">{coachingPrompts(objectives).map((p,i)=><li className="break-words" key={i}>{p}</li>)}</ul>}
    {!historical&&active.length>0&&<div className="mt-4 pt-3 border-t border-border space-y-2">
      <p className="text-xs text-muted-foreground">Optional AI guidance sends anonymized completion percentages and planning flags to OpenAI, not titles, notes, or raw readings.</p>
      <Button type="button" variant="outline" className="rounded-full" onClick={requestCoach} disabled={pending}>{pending?'Preparing suggestions…':'Get AI suggestions'}</Button>
      {error&&<p role="alert" className="text-sm text-muted-foreground">{error}</p>}
      {suggestions.length>0&&<div aria-live="polite" className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI suggestions · review before acting</p>{suggestions.map((s,i)=><div className="text-sm break-words" key={i}><strong>{s.title}</strong><p>{s.advice}</p></div>)}</div>}
    </div>}
  </section>
}
