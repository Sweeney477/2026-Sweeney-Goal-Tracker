import test from 'node:test'
import assert from 'node:assert/strict'
import { isDay, periodStart, periodEnd, shiftPeriod, currentQuarter, quarterLabel, scoreLabel, timeShare,periodMinutes } from '../lib/executive/domain.ts'
import {coachingFacts, coachingPrompts} from '../lib/executive/coaching.ts'
test('period calendar handles early workspace, leap days and year boundaries',()=>{
  assert.equal(currentQuarter('2026-12-27'),'2027-01-01')
  assert.equal(periodStart('2027-01-01','week'),'2026-12-28')
  assert.equal(periodEnd('2026-12-28','week'),'2027-01-03')
  assert.equal(periodStart('2027-12-31','quarter'),'2027-10-01')
  assert.equal(shiftPeriod('2027-10-01','quarter',1),'2028-01-01')
  assert.equal(periodEnd('2028-01-01','quarter'),'2028-03-31')
  assert.equal(quarterLabel('2027-10-01'),'Q4 2027')
  assert.equal(periodMinutes('2028-02-01','month'),29*1440)
  assert.equal(isDay('2027-02-29'),false)
  assert.equal(isDay('2028-02-29'),true)
})
test('actual progress not a calendar-based grade',()=>{
  assert.equal(scoreLabel(null,'2026-12-27','2027-03-31','2027-01-01'),'Planned')
  assert.equal(scoreLabel(null,'2027-02-01','2027-03-31','2027-01-01'),'Not measured')
  assert.equal(scoreLabel(0,'2027-03-30','2027-03-31','2027-01-01'),'In progress')
  assert.equal(scoreLabel(50,'2027-04-01','2027-03-31','2027-01-01'),'Period ended')
  assert.equal(scoreLabel(100,'2027-04-01','2027-03-31','2027-01-01'),'Target reached')
})
test('time audit distinguishes unknown, zero and invalid',()=>{
  assert.equal(timeShare(null,100),null); assert.equal(timeShare(0,100),0)
  assert.equal(timeShare(80,120),67);assert.equal(timeShare(121,120),null)
  assert.equal(timeShare(0,0),null)
})
test('coach only references actual evidence and sends no title, note or identifiers',()=>{
  const objective={id:'private-id', title:'Private achievement',rationale:'Confidential note',next_action:'',obstacle_plan:'',state:'active',confidence:'at_risk',results:[{progress:{outcomePercent:null,actual:null,available:true}}]}
  assert.deepEqual(coachingFacts([objective]),[{ref:1,confidence:'at_risk',hasNextAction:false,hasObstaclePlan:false,results:[{percent:null,hasReading:false,available:true}]}])
  assert.match(coachingPrompts([objective]).join(' '),/Unknown progress is not zero/)
  assert.match(coachingPrompts([objective]).join(' '),/blocker/)
  assert.match(coachingPrompts([{...objective,state:'paused'}])[0],/Choose one/)
})
