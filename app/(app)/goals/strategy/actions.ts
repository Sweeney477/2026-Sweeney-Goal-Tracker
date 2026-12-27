'use server'
import { createClient } from '@/lib/supabase/server'
import { localDayKey, resolveTimezone } from '@/lib/dates'
import { visualReviewDate } from '@/lib/supabase/visual-mock'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isDay, periodStart, periodEnd, periodMinutes, pillarLabel } from '@/lib/executive/domain'
import { serializeMetric, type MetricDraft } from '@/lib/goals/definition'

const text=(max:number)=>z.string().trim().max(max)
const req=(max:number)=>text(max).min(1)
const uuid=z.string().uuid()
const day=z.string().refine(isDay)
const pillar=z.enum(['career','finance','health','innovation','life'])
const period=z.enum(['week','month','quarter'])
const state=z.enum(['active','paused','closed'])
const confidence=z.enum(['unassessed','on_track','at_risk'])
const minutes=z.number().int().min(0).max(132480).nullable()
const objectiveSchema=z.object({id:uuid.optional(),quarter_start:day,pillar,title:req(160),rationale:text(2000),next_action:text(1000),obstacle_plan:text(1000),state,confidence})
const resultSchema=z.object({objectiveId:uuid,title:req(160),mode:z.enum(['latest','sum','count']),unit:text(40),target:req(50),baseline:text(50)})
const reviewSchema=z.object({period,period_start:day,wins:req(4000),adjust:req(4000),next_actions:req(4000),if_then:text(2000),feedback:text(2000),note:text(4000),planned_minutes:minutes,actual_minutes:minutes,total_minutes:minutes,revision:z.number().int().nonnegative()})
const evidenceSchema=z.object({id:uuid.optional(),occurred_on:day,pillar,title:req(160),impact:req(4000),evidence:text(2000),lesson:text(2000)})

async function context(){
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user) throw new Error('Please sign in again.')
  const {data:profile,error}=await client.from('profiles').select('timezone').eq('user_id',user.id).maybeSingle()
  if(error) throw new Error('Could not load your account time zone.')
  return {client,userId:user.id,today:visualReviewDate()||localDayKey(resolveTimezone(profile?.timezone))}
}
const failed=(error:string)=>({error})
const ok=()=>({error:null})
function refresh(){
  revalidatePath('/goals/strategy')
  revalidatePath('/goals')
  revalidatePath('/dashboard')
  revalidatePath('/review')
  revalidatePath('/review/portfolio')
}

export async function saveObjective(raw:unknown) {
  const parsed=objectiveSchema.safeParse(raw)
  if(!parsed.success) return failed('Enter a title and valid objective details.')
  const {id,...row}=parsed.data
  if(periodStart(row.quarter_start,'quarter')!==row.quarter_start||row.quarter_start<'2027-01-01') return failed('Choose a valid quarter.')
  try{
    const {client,userId}=await context()
    if(id){
      // A quarter is immutable once an objective is created; its results keep their dates.
      const {quarter_start,...updates}=row
      const {data,error}=await client.from('executive_objectives').update(updates).eq('id',id).eq('user_id',userId).eq('quarter_start',quarter_start).select('id').maybeSingle()
      if(error || !data) return failed('Could not update this objective.')
    }else{
      const {error}=await client.from('executive_objectives').insert({...row,user_id:userId})
      if(error) return failed('Could not create your objective.')
    }
    refresh();return ok()
  }catch{return failed('Could not save your objective. Please try again.')}
}

export async function addKeyResult(raw:unknown) {
  const parsed=resultSchema.safeParse(raw)
  if(!parsed.success) return failed('Enter a title and valid measurement.')
  try{
    const {client,userId}=await context()
    const {objectiveId,title,mode,unit,target,baseline}=parsed.data
    const {data:o,error}=await client.from('executive_objectives').select('id,quarter_start,pillar,state').eq('user_id',userId).eq('id',objectiveId).maybeSingle()
    if(error||!o||o.state!=='active')return failed('Choose an active objective.')
    const metric:MetricDraft={mode,period:'lifetime',unit,target,baseline}
    let fields
    try{fields=serializeMetric(metric)}catch(e){return failed(e instanceof Error?e.message:'Invalid measurement.')}
    const end=periodEnd(o.quarter_start,'quarter')
    if(mode==='count' && Number(target)>periodMinutes(o.quarter_start,'quarter')/1440)return failed('Target days exceed the quarter.')
    const {error:saveError}=await client.from('goals').insert({user_id:userId,executive_objective_id:o.id,title,category:pillarLabel(o.pillar),start_date:o.quarter_start,end_date:end,...fields})
    if(saveError)return failed('Could not create your key result.')
    refresh();return ok()
  }catch{return failed('Could not save your key result.')}
}

export async function saveExecutiveReview(raw:unknown) {
  const parsed=reviewSchema.safeParse(raw)
  if(!parsed.success)return failed('Complete wins, adjustments and next commitments; enter valid time estimates.')
  const {revision,...row}=parsed.data
  if(periodStart(row.period_start,row.period)!==row.period_start)return failed('Select a valid review period.')
  const max=periodMinutes(row.period_start,row.period)
  if([row.planned_minutes,row.actual_minutes,row.total_minutes].some(v=>v!==null&&v>max))return failed('Time exceeds the length of this period.')
  if(row.actual_minutes!==null&&row.total_minutes!==null&&row.actual_minutes>row.total_minutes)return failed('Priority time cannot exceed total time.')
  try{
    const {client,userId,today}=await context()
    if(row.period_start>today)return failed('This period has not started.')
    if(revision===0){
      const {error}=await client.from('executive_reviews').insert({...row,user_id:userId})
      if(error)return failed(error.code==='23505'?'A review was saved on another device. Refresh before editing.':'Could not save the review.')
    }else{
      const {data,error}=await client.from('executive_reviews').update({...row,revision:revision+1,updated_at:new Date().toISOString()}).eq('user_id',userId).eq('period',row.period).eq('period_start',row.period_start).eq('revision',revision).select('id').maybeSingle()
      if(error||!data)return failed('This review may have changed on another device. Copy your draft, refresh and try again.')
    }
    refresh();return ok()
  }catch{return failed('Could not save your review. Please try again.')}
}

export async function saveEvidence(raw:unknown){
  const parsed=evidenceSchema.safeParse(raw)
  if(!parsed.success)return failed('Enter a date, achievement and meaningful impact.')
  const {id,...row}=parsed.data
  try{
    const {client,userId,today}=await context()
    if(row.occurred_on>today)return failed('Choose today or an earlier date.')
    if(id){
      const {error,data}=await client.from('executive_evidence').update(row).eq('user_id',userId).eq('id',id).select('id').maybeSingle()
      if(error||!data)return failed('Could not update this entry.')
    }else{
      const {error}=await client.from('executive_evidence').insert({...row,user_id:userId})
      if(error)return failed('Could not save this entry.')
    }
    refresh();return ok()
  }catch{return failed('Could not save your evidence.')}
}

export async function removeEvidence(id:string){
  if(!uuid.safeParse(id).success)return failed('Invalid entry.')
  try{
    const {client,userId}=await context()
    const {error,data}=await client.from('executive_evidence').delete().eq('user_id',userId).eq('id',id).select('id').maybeSingle()
    if(error||!data)return failed('Could not remove this entry.')
    refresh();return ok()
  }catch{return failed('Could not remove this entry.')}
}
