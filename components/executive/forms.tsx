'use client'
import { useState, type ReactNode, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PILLARS, type Objective, type Evidence, type Review, type Period } from '@/lib/executive/domain'
import { saveObjective, addKeyResult, saveExecutiveReview, saveEvidence, removeEvidence } from '@/app/(app)/goals/strategy/actions'
import { readClosedWeeklyRitual } from '@/lib/review/weekly-ritual'

const inputClass='min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-base md:text-sm'
const value=(fd:FormData,key:string)=>String(fd.get(key)??'')
const numberInput=(fd:FormData,key:string)=>value(fd,key).trim()===''?null:Math.round(Number(value(fd,key))*60)

export function Field({label,children,hint}:{label:string;children:ReactNode;hint?:string}){
  return <label className="block space-y-1.5 text-sm font-medium"><span>{label}</span>{children}{hint&&<span className="block text-xs font-normal text-muted-foreground">{hint}</span>}</label>
}
function Area({name,initial='',required=false,placeholder,max=2000}:{name:string;initial?:string;required?:boolean;placeholder?:string;max?:number}){
  return <textarea className={inputClass+' min-h-20 resize-y'} name={name} defaultValue={initial} required={required} placeholder={placeholder} rows={3} maxLength={max}/>
}
function PillarSelect({initial='career'}:{initial?:string}){
  return <select name="pillar" defaultValue={initial} className={inputClass}>{PILLARS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select>
}
function useSave(){
  const [pending,setPending]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
  const router=useRouter()
  async function submit(e:FormEvent<HTMLFormElement>, action:(fd:FormData)=>Promise<{error:string|null}>, done?:()=>void){
    e.preventDefault();if(pending)return
    const form=e.currentTarget,fd=new FormData(form)
    setPending(true);setError('');setSaved(false)
    try{
      const result=await action(fd)
      if(result.error){setError(result.error);return}
      setSaved(true);done?.();router.refresh()
    }catch{setError('Could not save. Your draft is still here. Please try again.')}
    finally{setPending(false)}
  }
  return {pending,error,saved,submit}
}
function SaveStatus({pending,error,saved,label='Save'}:{pending:boolean;error:string;saved:boolean;label?:string}){
  return <div className="space-y-2"><Button className="rounded-full" type="submit" disabled={pending}>{pending?'Saving…':label}</Button>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{saved&&<p role="status" className="text-sm font-medium text-brand">Saved to your account.</p>}</div>
}

export function ObjectiveForm({quarter,objective}:{quarter:string;objective?:Objective}){
  const [open,setOpen]=useState(false),s=useSave()
  if(!open)return <Button type="button" variant={objective?'outline':'default'} size={objective?'sm':'default'} className="rounded-full" onClick={()=>setOpen(true)}>{objective?'Edit objective':'New objective'}</Button>
  return <form className="mt-3 space-y-4 rounded-xl border border-border bg-card/40 p-4" onSubmit={e=>s.submit(e,fd=>saveObjective({
    id:objective?.id,quarter_start:quarter,pillar:value(fd,'pillar'),title:value(fd,'title'),rationale:value(fd,'rationale'),next_action:value(fd,'next_action'),obstacle_plan:value(fd,'obstacle_plan'),state:value(fd,'state'),confidence:value(fd,'confidence')
  }),()=>setOpen(false))}>
    <Field label="Strategic pillar"><PillarSelect initial={objective?.pillar}/></Field>
    <Field label="Objective" hint="Describe the outcome, not a list of tasks."><Input name="title" required maxLength={160} defaultValue={objective?.title} placeholder="Demonstrate readiness for greater responsibility"/></Field>
    <Field label="Why it matters"><Area name="rationale" initial={objective?.rationale} placeholder="What will be different if this succeeds?"/></Field>
    <Field label="Next concrete action"><Area name="next_action" initial={objective?.next_action} max={1000} placeholder="What will you do next, and when?"/></Field>
    <Field label="If–then plan"><Area name="obstacle_plan" initial={objective?.obstacle_plan} max={1000} placeholder="If an urgent meeting interrupts my focus block, then I will reschedule it."/></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Objective state"><select name="state" defaultValue={objective?.state||'active'} className={inputClass}><option value="active">Active</option><option value="paused">Paused</option><option value="closed">Closed</option></select></Field>
      <Field label="Your confidence" hint="Your judgment, separate from measured progress."><select name="confidence" defaultValue={objective?.confidence||'unassessed'} className={inputClass}><option value="unassessed">Not assessed</option><option value="on_track">On track</option><option value="at_risk">At risk</option></select></Field>
    </div>
    <div className="flex flex-wrap items-start gap-2"><SaveStatus {...s} label={objective?'Save objective':'Create objective'}/><Button type="button" variant="ghost" onClick={()=>setOpen(false)} disabled={s.pending}>Cancel</Button></div>
  </form>
}

export function KeyResultForm({objectiveId}:{objectiveId:string}){
  const [open,setOpen]=useState(false),[mode,setMode]=useState<'latest'|'sum'|'count'>('sum'),s=useSave()
  if(!open)return <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={()=>setOpen(true)}>Add key result</Button>
  return <form className="mt-3 space-y-3 rounded-xl border border-border p-4" onSubmit={e=>s.submit(e,fd=>addKeyResult({objectiveId,title:value(fd,'title'),mode,unit:value(fd,'unit'),target:value(fd,'target'),baseline:value(fd,'baseline')}),()=>setOpen(false))}>
    <Field label="Key result" hint="Choose a measurable outcome or milestone, not merely a task."><Input name="title" required maxLength={160} placeholder="e.g. Deliver two validated pilot outcomes"/></Field>
    <Field label="Measure"><select className={inputClass} value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="sum">Quarter total</option><option value="latest">Baseline to target</option><option value="count">Number of completed days</option></select></Field>
    {mode!=='count'&&<Field label="Unit"><Input name="unit" required maxLength={40} placeholder="e.g. validated pilots"/></Field>}
    <div className="grid gap-3 sm:grid-cols-2">{mode==='latest'&&<Field label="Baseline"><Input name="baseline" type="number" step="any" required/></Field>}
      <Field label="Quarter target"><Input name="target" type="number" step={mode==='count'?'1':'any'} required min={mode==='count'?1:undefined}/></Field></div>
    <p className="text-xs text-muted-foreground">This result is also a goal. Log a daily value from Today, Goals or this scorecard; it counts once for the same day.</p>
    <div className="flex items-start gap-2"><SaveStatus {...s} label="Create key result"/><Button type="button" variant="ghost" onClick={()=>setOpen(false)} disabled={s.pending}>Cancel</Button></div>
  </form>
}

const asHours=(n:number|null|undefined)=>n==null?'':Number((n/60).toFixed(2))
export function ReviewForm({period,start,existing,userId,prior}:{period:Period;start:string;existing?:Review;userId:string;prior?:Review}){
  const s=useSave(),[legacy,setLegacy]=useState<{wins:string;adjust:string;note:string}|null>(null),[importChecked,setImportChecked]=useState(false)
  return <div className="space-y-4">
    {!existing&&period==='week'&&<div className="text-sm">
      {!importChecked?<button type="button" className="text-brand underline underline-offset-2" onClick={()=>{const old=readClosedWeeklyRitual(userId,start);setImportChecked(true);if(old)setLegacy({wins:old.wentWell,adjust:old.adjust,note:old.note})}}>Import a review saved on this device</button>:<p role="status" className="text-muted-foreground">{legacy?'Local notes loaded into this draft. Save to sync.':'No local notes for this week on this device.'}</p>}
    </div>}
    <form key={legacy?'legacy':'saved'} className="space-y-5" onSubmit={e=>s.submit(e,fd=>saveExecutiveReview({
      period,period_start:start,revision:existing?.revision??0,wins:value(fd,'wins'),adjust:value(fd,'adjust'),next_actions:value(fd,'next_actions'),if_then:value(fd,'if_then'),feedback:value(fd,'feedback'),note:value(fd,'note'),
      planned_minutes:numberInput(fd,'planned_hours'),actual_minutes:numberInput(fd,'actual_hours'),total_minutes:numberInput(fd,'total_hours')
    }))}>
      {prior?.next_actions&&!existing&&<div className="rounded-xl border border-border p-4"><p className="text-xs uppercase tracking-widest text-muted-foreground">Previous commitments</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{prior.next_actions}</p></div>}
      <Field label="What moved forward?" hint="Record actual results or meaningful small wins."><Area name="wins" initial={legacy?.wins??existing?.wins} max={4000} required placeholder="What changed because of your effort?"/></Field>
      <Field label="What needs to change?" hint="What got in the way? What should you stop, delegate or adjust?"><Area name="adjust" initial={legacy?.adjust??existing?.adjust} max={4000} required placeholder="Name the constraint and what you can change."/></Field>
      <Field label={period==='week'?'Next week’s commitments':period==='month'?'Next month’s commitments':'Next quarter’s decisions and commitments'} hint="Choose your top 1–3 actions, with an owner and a date."><Area name="next_actions" initial={existing?.next_actions} max={4000} required placeholder="1. … by …"/></Field>
      <details className="rounded-xl border border-border p-3"><summary className="cursor-pointer font-semibold text-sm text-brand">Optional: recovery plan, feedback &amp; time audit</summary><div className="mt-4 space-y-4">
      <Field label="If–then recovery plan"><Area name="if_then" initial={existing?.if_then} placeholder="If … happens, then I will …"/></Field>
      <Field label="Feedback and leadership growth"><Area name="feedback" initial={existing?.feedback} placeholder="What did I learn, and whose feedback should I seek?"/></Field>
      <fieldset className="space-y-3 border-t border-border pt-4"><legend className="pr-2 font-semibold text-sm">Strategic time audit (optional)</legend><p className="text-sm text-muted-foreground">Estimate hours for the selected period, using the same scope for each field. Leave unknown values blank; zero is a real value.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Priority hours planned"><Input name="planned_hours" type="number" min={0} step="any" defaultValue={asHours(existing?.planned_minutes)}/></Field>
        <Field label="Priority hours spent"><Input name="actual_hours" type="number" min={0} step="any" defaultValue={asHours(existing?.actual_minutes)}/></Field>
        <Field label="Total hours tracked"><Input name="total_hours" type="number" min={0} step="any" defaultValue={asHours(existing?.total_minutes)}/></Field>
      </div></fieldset>
      <Field label="Other notes"><Area name="note" initial={legacy?.note??existing?.note} max={4000}/></Field>
      </div></details>
      <SaveStatus {...s} label={existing?'Update review':'Save review'}/>
    </form>
  </div>
}

export function EvidenceForm({today,entry}:{today:string;entry?:Evidence}){
  const [open,setOpen]=useState(false),s=useSave(),[confirm,setConfirm]=useState(false),[removeError,setRemoveError]=useState('')
  const router=useRouter()
  if(!open)return <Button type="button" size={entry?'sm':'default'} variant={entry?'outline':'default'} className="rounded-full" onClick={()=>setOpen(true)}>{entry?'Edit entry':'Record a win'}</Button>
  return <form className="mt-3 space-y-4 rounded-xl border border-border p-4" onSubmit={e=>s.submit(e,fd=>saveEvidence({id:entry?.id,occurred_on:value(fd,'date'),pillar:value(fd,'pillar'),title:value(fd,'title'),impact:value(fd,'impact'),evidence:value(fd,'evidence'),lesson:value(fd,'lesson')}),()=>setOpen(false))}>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Date"><Input type="date" name="date" defaultValue={entry?.occurred_on||today} max={today} required/></Field><Field label="Strategic pillar"><PillarSelect initial={entry?.pillar}/></Field></div>
    <Field label="Achievement or feedback"><Input name="title" required maxLength={160} defaultValue={entry?.title} placeholder="e.g. Cross-functional pilot received stakeholder endorsement"/></Field>
    <Field label="Impact" hint="Quantify the outcome when possible; distinguish estimates from verified results."><Area name="impact" initial={entry?.impact} max={4000} required/></Field>
    <Field label="Evidence reference (optional)" hint="Use a nonconfidential reference, not sensitive files or employer details."><Area name="evidence" initial={entry?.evidence}/></Field>
    <Field label="What I learned / next step"><Area name="lesson" initial={entry?.lesson}/></Field>
    <div className="flex flex-wrap items-start gap-2"><SaveStatus {...s} label="Save evidence"/><Button type="button" variant="ghost" onClick={()=>setOpen(false)} disabled={s.pending}>Cancel</Button></div>
    {entry&&<div className="border-t border-border pt-3">{confirm?<div className="space-y-2"><p className="text-sm">Remove this entry permanently?</p><Button type="button" variant="destructive" onClick={async()=>{const r=await removeEvidence(entry.id);if(r.error)setRemoveError(r.error);else router.refresh()}}>Remove entry</Button> <Button type="button" variant="ghost" onClick={()=>setConfirm(false)}>Keep entry</Button></div>:<button type="button" className="text-sm text-destructive" onClick={()=>setConfirm(true)}>Remove entry…</button>}{removeError&&<p role="alert" className="text-destructive text-sm">{removeError}</p>}</div>}
  </form>
}
