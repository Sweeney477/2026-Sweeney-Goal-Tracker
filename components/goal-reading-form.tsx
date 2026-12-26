'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { logGoalReading } from '@/app/(app)/goals/log-reading'
export function GoalReadingForm({ goalId, today, start, end, mode, unit }: {goalId:string;today:string;start:string;end?:string;mode:'latest'|'sum'|'count';unit:string}) {
  const router = useRouter()
  const [date,setDate] = useState(end && end < today ? end : today)
  const [value,setValue] = useState('')
  const [pending,setPending] = useState(false)
  const [message,setMessage] = useState('')
  if (today < start) return null
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setPending(true);setMessage('')
    try {
      const result = await logGoalReading(goalId,date,value)
      setMessage(result.error || 'Progress saved.')
      if (!result.error) {setValue('');router.refresh()}
    } catch {setMessage('Could not save progress. Please try again.')}
    finally {setPending(false)}
  }
  return <details className="mt-3 rounded-lg border p-3">
    <summary className="cursor-pointer text-sm font-medium text-brand">Log progress</summary>
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <div><Label htmlFor={`reading-date-${goalId}`}>Date</Label><Input id={`reading-date-${goalId}`} type="date" required min={start} max={end && end < today ? end : today} value={date} onChange={e=>setDate(e.target.value)}/></div>
      {mode !== 'count' && <div><Label htmlFor={`reading-value-${goalId}`}>{mode==='sum'?'Daily total':'Measured value'} ({unit})</Label><Input id={`reading-value-${goalId}`} type="number" step="any" required min={mode==='sum'?0:undefined} value={value} onChange={e=>setValue(e.target.value)}/></div>}
      <Button type="submit" size="sm" disabled={pending}>{pending?'Saving…':mode==='count'?'Mark day complete':'Save reading'}</Button>
      <p className="text-xs text-muted-foreground">Saving the same date updates its existing reading.</p>
      <p role="status" className="text-sm">{message}</p>
    </form>
  </details>
}
