export const PILLARS = [
  {id:'career',label:'Career & leadership'},
  {id:'finance',label:'Financial independence'},
  {id:'health',label:'Health & energy'},
  {id:'innovation',label:'AI, learning & entrepreneurship'},
  {id:'life',label:'Relationships & creativity'},
] as const
export type Pillar = typeof PILLARS[number]['id']
export type Period = 'week'|'month'|'quarter'
export type Objective = {
  id:string; quarter_start:string; pillar:Pillar; title:string; rationale:string;
  next_action:string; obstacle_plan:string; state:'active'|'paused'|'closed';
  confidence:'unassessed'|'on_track'|'at_risk'; created_at:string
}
export type Review = {
  id:string; period:Period; period_start:string; wins:string; adjust:string; next_actions:string;
  if_then:string; feedback:string; note:string; planned_minutes:number|null; actual_minutes:number|null;
  total_minutes:number|null; revision:number; updated_at:string
}
export type Evidence = {id:string; occurred_on:string; pillar:Pillar; title:string; impact:string; evidence:string; lesson:string}
export function isDay(s:string):boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s+'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===s
}
const key=(d:Date)=>d.toISOString().slice(0,10)
export function periodStart(day:string, period:Period):string {
  const d = new Date(day+'T00:00:00Z')
  if(period==='week') d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7))
  else if(period==='month') d.setUTCDate(1)
  else d.setUTCMonth(Math.floor(d.getUTCMonth()/3)*3,1)
  return key(d)
}
export function shiftPeriod(start:string, period:Period, step:number):string {
  const d=new Date(start+'T00:00:00Z')
  if(period==='week') d.setUTCDate(d.getUTCDate()+7*step)
  else d.setUTCMonth(d.getUTCMonth()+(period==='quarter'?3:1)*step)
  return key(d)
}
export function periodEnd(start:string, period:Period):string {
  const d=new Date(shiftPeriod(start,period,1)+'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()-1)
  return key(d)
}
export function currentQuarter(today:string):string { return periodStart(today<'2027-01-01'?'2027-01-01':today,'quarter') }
export function quarterLabel(quarter:string):string { return 'Q'+(Math.floor((Number(quarter.slice(5,7))-1)/3)+1)+' '+quarter.slice(0,4) }
export const dateLabel=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const pillarLabel=(id:string)=>PILLARS.find(p=>p.id===id)?.label || 'General'
export function scoreLabel(percent:number|null, today:string, end:string, start:string):string {
  if(today<start) return 'Planned'
  if(percent===null) return 'Not measured'
  if(percent>=100) return 'Target reached'
  if(today>end) return 'Period ended'
  return 'In progress'
}
export function timeShare(actual:number|null,total:number|null) {
  return actual===null || total===null || total<=0 || actual<0 || actual>total ? null : Math.round(actual/total*100)
}
export function periodMinutes(start:string,period:Period):number {
  return Math.round((Date.parse(periodEnd(start,period)+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000+1)*1440
}
