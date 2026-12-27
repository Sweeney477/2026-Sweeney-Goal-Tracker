import {NextResponse, type NextRequest} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {localDayKey,resolveTimezone} from '@/lib/dates'
import {currentQuarter} from '@/lib/executive/domain'
import {loadScorecard} from '@/lib/executive/data'
import {coachingFacts} from '@/lib/executive/coaching'
import {defaultOpenAIModel,getOpenAI} from '@/lib/ai/openai'
import {z} from 'zod'
const result=z.object({suggestions:z.array(z.object({ref:z.number().int().positive(),advice:z.string().trim().min(1).max(500)})).min(1).max(3)})
export async function POST(request:NextRequest){
  try{
    const client=await createClient()
    const {data:{user}}=await client.auth.getUser()
    if(!user)return NextResponse.json({error:'Sign in again.'},{status:401})
    const body=await request.json()
    if(body?.consent!==true)return NextResponse.json({error:'Consent is required.'},{status:400})
    if(!process.env.OPENAI_API_KEY)return NextResponse.json({error:'AI coaching is not configured. The built-in review prompts are available.'},{status:503})
    const {data:profile,error}=await client.from('profiles').select('timezone').eq('user_id',user.id).maybeSingle()
    if(error)return NextResponse.json({error:'Could not load your account.'},{status:503})
    const today=localDayKey(resolveTimezone(profile?.timezone)),quarter=currentQuarter(today)
    if(body.quarter!==quarter)return NextResponse.json({error:'Open the current quarter.'},{status:400})
    const objectives=await loadScorecard(client,user.id,quarter,today)
    const facts=coachingFacts(objectives)
    if(!facts.length)return NextResponse.json({error:'Create an active objective first.'},{status:400})
    const since=new Date(Date.now()-3600000).toISOString()
    const quota=await client.from('rate_limits').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('route_key','weekly-review').gte('created_at',since)
    if(quota.error||quota.count===null)return NextResponse.json({error:'Coaching is temporarily unavailable.'},{status:503})
    if(quota.count>=5)return NextResponse.json({error:'Coaching request limit reached. Try again later.'},{status:429})
    const {error:limitError}=await client.from('rate_limits').insert({user_id:user.id,route_key:'weekly-review'})
    if(limitError)return NextResponse.json({error:'Coaching is temporarily unavailable.'},{status:503})
    // No user name, objective title, raw readings, notes, employer data or direct identifiers leave the app.
    const completion=await getOpenAI().chat.completions.create({model:defaultOpenAIModel(),messages:[
      {role:'system',content:'You are a pragmatic executive planning coach. Only use the anonymized facts provided. Null means unknown, never zero. Confidence is the user’s own view, not a forecast. Do not invent outcomes, cite external claims, predict achievement, or give financial or medical advice. Suggest one specific process adjustment per cited objective. Return JSON {"suggestions":[{"ref":1,"advice":"..."}]} with 1–3 items, each under 500 characters and referencing a given ref. Recommendations only; never take actions.'},
      {role:'user',content:JSON.stringify(facts)}
    ],response_format:{type:'json_object'},max_tokens:600})
    const raw=completion.choices[0]?.message?.content
    if(!raw)throw new Error('Empty coach response')
    const parsed=result.parse(JSON.parse(raw))
    if(parsed.suggestions.some(s=>!facts.some(f=>f.ref===s.ref)))throw new Error('Invalid objective reference')
    const active=objectives.filter(o=>o.state==='active')
    return NextResponse.json({suggestions:parsed.suggestions.map(s=>({title:active[s.ref-1].title,advice:s.advice}))},{headers:{'Cache-Control':'private, no-store'}})
  }catch{return NextResponse.json({error:'AI advice is unavailable right now. Use the review prompts below.'},{status:503})}
}
