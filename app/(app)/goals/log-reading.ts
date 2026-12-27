'use server'
import { createClient } from '@/lib/supabase/server'
import { getMetric } from '@/lib/goals/definition'
import { visualReviewDate } from '@/lib/supabase/visual-mock'
import { localDayKey, resolveTimezone } from '@/lib/dates'
import { revalidatePath } from 'next/cache'
export async function logGoalReading(goalId: string, date: string, rawValue: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  const [{ data: goal }, { data: profile }] = await Promise.all([
    supabase.from('goals').select('*').eq('id', goalId).eq('user_id', user.id).maybeSingle(),
    supabase.from('profiles').select('timezone').eq('user_id', user.id).maybeSingle(),
  ])
  const metric = goal && getMetric(goal)
  if (!metric) return { error: 'A valid measured goal is required.' }
  const today = visualReviewDate() || localDayKey(resolveTimezone(profile?.timezone))
  const parsed = new Date(date + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date ||
    date < metric.start || date > today || (metric.end && date > metric.end)) return { error: 'Date must fall within your goal and cannot be in the future.' }
  const value = metric.mode === 'count' ? 1 : Number(rawValue)
  if ((metric.mode !== 'count' && !rawValue.trim()) || !Number.isFinite(value) || Math.abs(value) > 1e12 || (metric.mode === 'sum' && value < 0)) return {error:'Enter a valid measured value.'}
  const {error} = await supabase.from('goal_readings').upsert({goal_id:goalId,date,value}, {onConflict:'goal_id,date'})
  if (error) return {error:'Could not save progress. Please try again.'}
  revalidatePath('/goals')
  revalidatePath('/dashboard')
  revalidatePath('/goals/strategy')
  revalidatePath('/review')
  return { error: null }
}
