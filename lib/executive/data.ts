import type {SupabaseClient} from '@supabase/supabase-js'
import { measuredProgress } from '../goals/measured-progress'
import type { MetricFields } from '../goals/definition'
import { periodEnd, type Objective } from './domain'

export type KeyResult = MetricFields & { id:string; executive_objective_id:string; title:string; category:string; start_date:string; end_date:string; progress:Awaited<ReturnType<typeof measuredProgress>> }
export type ScorecardObjective = Objective & { results:KeyResult[] }

export async function loadScorecard(client:SupabaseClient,userId:string,quarter:string,today:string):Promise<ScorecardObjective[]> {
  const {data: rows,error} = await client.from('executive_objectives').select('id,quarter_start,pillar,title,rationale,next_action,obstacle_plan,state,confidence,created_at').eq('user_id',userId).eq('quarter_start',quarter).order('created_at').limit(101)
  if(error || !rows || rows.length>100) throw new Error('Could not load your objectives.')
  if(!rows.length) return []
  const {data: goals,error: goalError}=await client.from('goals').select('id,executive_objective_id,title,category,start_date,end_date,metric_mode,metric_period,metric_unit,metric_target,metric_baseline').eq('user_id',userId).in('executive_objective_id',rows.map(r=>r.id)).order('created_at').limit(501)
  if(goalError || !goals || goals.length>500) throw new Error('Could not load your key results.')
  const asOf=today<periodEnd(quarter,'quarter')?today:periodEnd(quarter,'quarter')
  const results:KeyResult[]=await Promise.all(goals.map(async g=>({
    ...g,progress:await measuredProgress(client,g,asOf)
  })))
  return (rows as Objective[]).map(r=>({...r,results:results.filter(g=>g.executive_objective_id===r.id)}))
}
