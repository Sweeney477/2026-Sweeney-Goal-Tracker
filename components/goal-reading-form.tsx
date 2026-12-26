'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { logGoalReading } from '@/app/(app)/goals/log-reading'
export function GoalReadingForm({ goalId, today, start, end, mode, unit, compact = false, title }: {goalId:string;today:string;start:string;end?:string;mode:'latest'|'sum'|'count';unit:string;compact?:boolean;title?:string}) {
  const router = useRouter()
  const [date,setDate] = useState(end && end < today ? end : today)
  const [value,setValue] = useState('')
  const [pending,setPending] = useState(false)
  const [message,setMessage] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open,setOpen] = useState(false)
  useEffect(() => { if (open && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal() }, [open])
  if (today < start) return null
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setPending(true);setMessage('')
    try {
      const result = await logGoalReading(goalId,date,value)
      setMessage(result.error || 'Progress saved.')
      if (!result.error) {setValue('');router.refresh(); if (compact) { dialogRef.current?.close(); setOpen(false) }}
    } catch {setMessage('Could not save progress. Please try again.')}
    finally {setPending(false)}
  }
  const form = <form className="mt-3 space-y-3" onSubmit={submit}>
      <div><Label htmlFor={`reading-date-${goalId}`}>Date</Label><Input id={`reading-date-${goalId}`} type="date" required min={start} max={end && end < today ? end : today} value={date} onChange={e=>setDate(e.target.value)}/></div>
      {mode !== 'count' && <div><Label htmlFor={`reading-value-${goalId}`}>{mode==='sum'?'Daily total':'Measured value'} ({unit})</Label><Input id={`reading-value-${goalId}`} type="number" step="any" required min={mode==='sum'?0:undefined} value={value} onChange={e=>setValue(e.target.value)}/></div>}
      <Button type="submit" size="sm" disabled={pending}>{pending?'Saving…':mode==='count'?'Mark day complete':'Save reading'}</Button>
      <p className="text-xs text-muted-foreground">Saving the same date updates its existing reading.</p>
      <p role="status" className="text-sm">{message}</p>
    </form>
  if (compact) return <>
    <Button type="button" size="sm" aria-label={title ? `Log ${title}` : 'Log progress'} className="min-h-11 shrink-0 rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand-deep" onClick={()=>{setMessage('');setDate(end && end < today ? end : today);setOpen(true)}}>Log</Button>
    {open && <dialog ref={dialogRef} onClose={()=>setOpen(false)} aria-labelledby={`log-heading-${goalId}`} className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/45"><div className="flex items-center justify-between gap-3"><h2 id={`log-heading-${goalId}`} className="text-lg font-semibold">{title ? `Log ${title}` : 'Log progress'}</h2><Button type="button" variant="ghost" onClick={()=>dialogRef.current?.close()}>Cancel</Button></div>{form}</dialog>}
  </>
  return <details className="mt-3 rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium text-brand">Log progress</summary>{form}</details>
}
