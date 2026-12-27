import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Stable paginated export: never silently truncate at the hosted row limit.
async function exportRows(client: SupabaseClient, table: string, userId?: string, keys = ['id']) {
  const result: Record<string, unknown>[] = []
  for (let offset = 0; ; offset += 500) {
    let query = client.from(table).select('*')
    if (userId) query = query.eq('user_id', userId)
    for (const key of keys) query = query.order(key, {ascending:true})
    const {data,error} = await query.range(offset,offset+499)
    if (error || !data) throw new Error('Could not export ' + table)
    result.push(...data)
    if (data.length < 500) return result
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // The child tables are owner-scoped via their parent goal's RLS.
    const [checkins, meals, workouts, photos, projects, goals, goalPlans, goalReadings, objectives, reviews, evidence] = await Promise.all([
      ...['checkins','meals','workouts','photos','projects','goals'].map(table => exportRows(supabase,table,user.id)),
      exportRows(supabase,'goal_plans'),
      exportRows(supabase,'goal_readings',undefined,['goal_id','date']),
      exportRows(supabase,'executive_objectives',user.id),
      exportRows(supabase,'executive_reviews',user.id),
      exportRows(supabase,'executive_evidence',user.id),
    ])

    const exportData = {
      exported_at: new Date().toISOString(),
      user_id: user.id,
      email: user.email,
      data: {
        checkins: checkins,
        meals: meals,
        workouts: workouts,
        photos: photos,
        projects: projects,
        goals,
        goal_plans: goalPlans,
        goal_readings: goalReadings,
        executive_objectives: objectives,
        executive_reviews: reviews,
        executive_evidence: evidence,
      },
    }

    return NextResponse.json(exportData, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="goaltracker-export-${new Date().toISOString().split('T')[0]}.json"`,
      },
    })
  } catch (error: any) {
    console.error('Error exporting data:', error)
    return NextResponse.json({ error: 'Failed to export data' }, { status: 500 })
  }
}

