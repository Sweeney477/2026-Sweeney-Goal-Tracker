import type { ScorecardObjective } from './data'
export function coachingFacts(objectives:ScorecardObjective[]){
  return objectives.filter(o=>o.state==='active').map((o,index)=>({
    ref:index+1, confidence:o.confidence, hasNextAction:!!o.next_action.trim(), hasObstaclePlan:!!o.obstacle_plan.trim(),
    results:o.results.map(r=>({percent:r.progress.outcomePercent,hasReading:r.progress.actual!==null,available:r.progress.available}))
  }))
}
export function coachingPrompts(objectives:ScorecardObjective[]){
  const active=objectives.filter(o=>o.state==='active')
  if(!active.length)return ['Choose one important outcome for the quarter, then define what measurable success looks like.']
  const prompts:string[]=[]
  if(active.length>3)prompts.push('More than three active objectives compete for your attention. Decide which can pause without undermining your strategy.')
  for(const o of active){
    if(!o.results.length)prompts.push(o.title+': define a measurable key result before evaluating progress.')
    else if(o.results.some(r=>!r.progress.available))prompts.push(o.title+': check when measurement begins or whether progress data is available.')
    else if(o.results.some(r=>r.progress.actual===null))prompts.push(o.title+': record an actual baseline or reading. Unknown progress is not zero.')
    if(o.confidence==='at_risk')prompts.push(o.title+': name the blocker and choose one action you control.')
    if(!o.next_action.trim())prompts.push(o.title+': choose a specific next action and protect time for it.')
    if(!o.obstacle_plan.trim())prompts.push(o.title+': write a recovery plan for a likely interruption.')
  }
  return prompts.length?prompts.slice(0,4):['Review your evidence, confirm that your next commitments still matter, and protect the time to act.']
}
